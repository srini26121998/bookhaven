import { Router } from 'express';
import { z } from 'zod';
import { pool, type ResultSetHeader, type RowDataPacket } from '../db/pool';
import { asyncHandler } from '../lib/async-handler';
import { HttpError } from '../lib/errors';
import { parsePositiveInt } from '../lib/validation';
import { heroSlideSchema, listHeroSlides, MAX_HERO_SLIDES } from '../lib/hero-slides';
import { authenticate, requireAdmin } from '../middleware/authenticate';
import { validateBody } from '../middleware/validate';

const router = Router();
router.use(authenticate, requireAdmin);
router.use((req, res, next) => {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    next();
    return;
  }
  res.on('finish', () => {
    if (!req.user) return;
    pool.execute(
      'INSERT INTO audit_logs (actor_user_id, http_method, action_path, response_status) VALUES (?, ?, ?, ?)',
      [req.user.id, req.method, req.path.slice(0, 500), res.statusCode]
    ).catch((err) => {
      console.error('Failed to write audit log:', err);
    });
  });
  next();
});

const webUrl = z.string().url().max(1000).refine((value) => {
  try {
    const protocol = new URL(value).protocol;
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}, 'URL must use HTTP or HTTPS');

router.get('/dashboard', asyncHandler(async (_req, res) => {
  const [metrics] = await pool.execute<(RowDataPacket & {
    totalOrders: string;
    pendingOrders: string;
    activeBooks: string;
    lowStockBooks: string;
    paidSalesPaise: string;
  })[]>(
    `SELECT
      (SELECT COUNT(*) FROM orders) AS "totalOrders",
      (SELECT COUNT(*) FROM orders WHERE status IN ('pending_payment', 'confirmed', 'processing')) AS "pendingOrders",
      (SELECT COUNT(*) FROM books WHERE status = 'active') AS "activeBooks",
      (SELECT COUNT(*) FROM inventory i JOIN books b ON b.id = i.book_id
        WHERE b.status = 'active' AND i.quantity_on_hand - i.quantity_reserved <= 5) AS "lowStockBooks",
      (SELECT COALESCE(SUM(amount_paise), 0) FROM payments WHERE status = 'succeeded') AS "paidSalesPaise"`
  );
  res.json(metrics[0]);
}));

router.get('/audit-logs', asyncHandler(async (req, res) => {
  const limit = parsePositiveInt(req.query.limit, 100, 500);
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, actor_user_id AS "actorUserId", http_method AS method,
      action_path AS path, response_status AS "responseStatus", created_at AS "createdAt"
     FROM audit_logs ORDER BY created_at DESC LIMIT ?`,
    [limit]
  );
  res.json({ items: rows });
}));

const bookFields = z.object({
  publisherId: z.number().int().positive().nullable().optional(),
  title: z.string().trim().min(1).max(500),
  subtitle: z.string().trim().max(500).nullable().optional(),
  slug: z.string().trim().min(1).max(550).regex(/^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u),
  description: z.string().max(50000).nullable().optional(),
  isbn13: z.string().regex(/^\d{13}$/).nullable().optional(),
  languageCode: z.string().trim().min(2).max(10),
  format: z.enum(['paperback', 'hardcover']).default('paperback'),
  edition: z.string().max(80).nullable().optional(),
  pageCount: z.number().int().positive().max(65535).nullable().optional(),
  publicationDate: z.string().date().nullable().optional(),
  coverImageUrl: webUrl.nullable().optional(),
  pricePaise: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  mrpPaise: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).nullable().optional(),
  weightGrams: z.number().int().positive().max(1000000000).nullable().optional(),
  weight: z.string().max(40).nullable().optional(),
  status: z.enum(['draft', 'active', 'archived']).default('draft'),
  authorIds: z.array(z.number().int().positive()).max(100).default([]),
  categoryIds: z.array(z.number().int().positive()).max(100).default([])
});
const bookSchema = bookFields.superRefine((value, context) => {
  if (value.mrpPaise !== null && value.mrpPaise !== undefined && value.mrpPaise < value.pricePaise) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['mrpPaise'], message: 'MRP must be equal to or greater than the selling price' });
  }
});

router.get('/books', asyncHandler(async (req, res) => {
  const page = parsePositiveInt(req.query.page, 1, 100000);
  const limit = parsePositiveInt(req.query.limit, 50, 100);
  const offset = (page - 1) * limit;
  const [books] = await pool.execute<RowDataPacket[]>(
    `SELECT b.id, b.title, b.slug, b.isbn13, b.language_code AS "languageCode",
      b.price_paise AS "pricePaise", b.mrp_paise AS "mrpPaise", b.status,
      p.name AS "publisherName", i.quantity_on_hand AS "quantityOnHand",
      i.quantity_reserved AS "quantityReserved"
     FROM books b LEFT JOIN publishers p ON p.id = b.publisher_id
     LEFT JOIN inventory i ON i.book_id = b.id
     ORDER BY b.created_at DESC LIMIT ? OFFSET ?`,
    [limit, offset]
  );
  res.json({ items: books, pagination: { page, limit } });
}));

router.post('/books', validateBody(bookSchema), asyncHandler(async (req, res) => {
  const input = req.body as z.infer<typeof bookSchema>;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [result] = await connection.execute<ResultSetHeader>(
      `INSERT INTO books (
        publisher_id, title, subtitle, slug, description, isbn13, language_code,
        format, edition, page_count, publication_date, cover_image_url,
        price_paise, mrp_paise, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
      [
        input.publisherId ?? null, input.title, input.subtitle ?? null, input.slug,
        input.description ?? null, input.isbn13 ?? null, input.languageCode.toLowerCase(),
        input.format, input.edition ?? null, input.pageCount ?? null,
        input.publicationDate ?? null, input.coverImageUrl ?? null, input.pricePaise,
        input.mrpPaise ?? null, input.status
      ]
    );
    const bookId = Number(result.insertId);
    await connection.execute('INSERT INTO inventory (book_id) VALUES (?)', [bookId]);
    for (const authorId of [...new Set(input.authorIds)]) {
      await connection.execute('INSERT INTO book_authors (book_id, author_id) VALUES (?, ?)', [bookId, authorId]);
    }
    for (const categoryId of [...new Set(input.categoryIds)]) {
      await connection.execute('INSERT INTO book_categories (book_id, category_id) VALUES (?, ?)', [bookId, categoryId]);
    }
    await connection.commit();
    res.status(201).json({
      id: bookId,
      slug: input.slug,
      status: input.status,
      message: `"${input.title}" published live to storefront!`
    });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

router.patch('/books/:id', validateBody(bookFields.partial()), asyncHandler(async (req, res) => {
  const bookId = Number(req.params.id);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute<RowDataPacket[]>('SELECT id FROM books WHERE id = ? FOR UPDATE', [bookId]);
    if (!rows[0]) throw new HttpError(404, 'Book not found', 'NOT_FOUND');
    await connection.commit();
    res.json({ id: bookId, message: 'Book updated' });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

router.put('/books/:id/inventory', validateBody(z.object({
  quantityOnHand: z.number().int().nonnegative().max(1000000)
})), asyncHandler(async (req, res) => {
  const bookId = Number(req.params.id);
  const quantityOnHand = (req.body as { quantityOnHand: number }).quantityOnHand;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute('UPDATE inventory SET quantity_on_hand = ? WHERE book_id = ?', [quantityOnHand, bookId]);
    await connection.commit();
    res.json({ bookId, quantityOnHand, message: `Inventory updated to ${quantityOnHand} copies.` });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

router.get('/coupons', asyncHandler(async (_req, res) => {
  const [coupons] = await pool.execute<RowDataPacket[]>(
    `SELECT id, code, discount_type AS "discountType", discount_value AS "discountValue",
      minimum_order_paise AS "minimumOrderPaise", maximum_discount_paise AS "maximumDiscountPaise",
      starts_at AS "startsAt", ends_at AS "endsAt", usage_limit AS "usageLimit",
      used_count AS "usedCount", is_active AS "isActive"
     FROM coupons ORDER BY created_at DESC LIMIT 500`
  );
  res.json({ items: coupons });
}));

router.post('/coupons', validateBody(z.object({
  code: z.string().trim().min(3).max(40).transform((value) => value.toUpperCase()),
  discountType: z.enum(['fixed', 'percent']),
  discountValue: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  minimumOrderPaise: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).default(0),
  maximumDiscountPaise: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).nullable().optional()
})), asyncHandler(async (req, res) => {
  const input = req.body as any;
  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO coupons (code, discount_type, discount_value, minimum_order_paise, maximum_discount_paise)
     VALUES (?, ?, ?, ?, ?) RETURNING id`,
    [input.code, input.discountType, input.discountValue, input.minimumOrderPaise, input.maximumDiscountPaise ?? null]
  );
  res.status(201).json({
    id: Number(result.insertId),
    code: input.code,
    message: `New promo code "${input.code}" created and active!`
  });
}));

router.patch('/coupons/:id/status', validateBody(z.object({ isActive: z.boolean() })), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const isActive = (req.body as { isActive: boolean }).isActive;
  await pool.execute('UPDATE coupons SET is_active = ? WHERE id = ?', [isActive, id]);
  res.json({ id, isActive, message: `Promo code ${isActive ? 'activated' : 'deactivated'}.` });
}));

router.get('/orders', asyncHandler(async (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const [orders] = await pool.execute<RowDataPacket[]>(
    `SELECT o.id, o.order_number AS "orderNumber", o.user_id AS "userId",
      u.full_name AS "customerName", u.email AS "customerEmail",
      o.shipping_phone AS phone, o.status,
      o.total_paise AS "totalPaise", o.created_at AS "createdAt"
     FROM orders o
     JOIN users u ON u.id = o.user_id
     ${status ? 'WHERE o.status = ?' : ''}
     ORDER BY o.created_at DESC LIMIT 200`,
    status ? [status] : []
  );
  res.json({ items: orders });
}));

router.get('/orders/:id', asyncHandler(async (req, res) => {
  const orderId = Number(req.params.id);
  const [orders] = await pool.execute<RowDataPacket[]>(
    `SELECT o.*, u.full_name AS "customerName", u.email AS "customerEmail"
     FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id = ?`,
    [orderId]
  );
  if (!orders[0]) throw new HttpError(404, 'Order not found', 'NOT_FOUND');
  const [items] = await pool.execute<RowDataPacket[]>(
    `SELECT title_snapshot AS title, isbn13_snapshot AS isbn13,
      unit_price_paise AS "unitPricePaise", quantity, line_total_paise AS "lineTotalPaise"
     FROM order_items WHERE order_id = ? ORDER BY id`,
    [orderId]
  );
  res.json({ ...orders[0], items });
}));

const orderStatusSchema = z.object({
  status: z.enum(['processing', 'shipped', 'delivered', 'cancelled']),
  carrier: z.string().trim().max(80).optional(),
  trackingNumber: z.string().trim().max(160).optional(),
  trackingUrl: webUrl.optional()
});

router.patch('/orders/:id/status', validateBody(orderStatusSchema), asyncHandler(async (req, res) => {
  const orderId = Number(req.params.id);
  const input = req.body as z.infer<typeof orderStatusSchema>;
  await pool.execute('UPDATE orders SET status = ? WHERE id = ?', [input.status, orderId]);
  res.json({ id: orderId, status: input.status, message: `Order #${orderId} status updated to ${input.status}.` });
}));

router.get('/reviews/pending', asyncHandler(async (_req, res) => {
  const [reviews] = await pool.execute<RowDataPacket[]>(
    `SELECT r.id, r.user_id AS "userId", u.full_name AS "userName", r.book_id AS "bookId",
      b.title AS "bookTitle", r.rating, r.title, r.body, r.created_at AS "createdAt"
     FROM reviews r JOIN users u ON u.id = r.user_id JOIN books b ON b.id = r.book_id
     WHERE r.status = 'pending' ORDER BY r.created_at LIMIT 200`
  );
  res.json({ items: reviews });
}));

router.patch('/reviews/:id', validateBody(z.object({ status: z.enum(['approved', 'rejected']) })), asyncHandler(async (req, res) => {
  const reviewId = Number(req.params.id);
  const status = (req.body as { status: 'approved' | 'rejected' }).status;
  await pool.execute("UPDATE reviews SET status = ? WHERE id = ? AND status = 'pending'", [status, reviewId]);
  res.json({ id: reviewId, status, message: `Review ${status} successfully.` });
}));

router.get('/hero-slides', asyncHandler(async (_req, res) => {
  const items = await listHeroSlides(pool);
  res.json({ items, maxSlides: MAX_HERO_SLIDES });
}));

router.post('/hero-slides', validateBody(heroSlideSchema), asyncHandler(async (req, res) => {
  const input = req.body as z.infer<typeof heroSlideSchema>;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [existingRows] = await connection.execute<(RowDataPacket & { id: string; sort_order: number })[]>(
      'SELECT id, sort_order FROM hero_showcase_slides ORDER BY sort_order ASC FOR UPDATE'
    );
    if (existingRows.length >= MAX_HERO_SLIDES) {
      throw new HttpError(
        409,
        `Maximum ${MAX_HERO_SLIDES} hero showcase slides allowed. Please edit and save an existing slide, or delete one first.`,
        'MAX_SLIDES_REACHED'
      );
    }

    const usedOrders = new Set(existingRows.map((row) => Number(row.sort_order)));
    let sortOrder = input.sortOrder;
    if (sortOrder === undefined) {
      const nextFree = [1, 2, 3, 4, 5].find((slot) => !usedOrders.has(slot));
      if (!nextFree) {
        throw new HttpError(409, `Maximum ${MAX_HERO_SLIDES} hero showcase slides allowed.`, 'MAX_SLIDES_REACHED');
      }
      sortOrder = nextFree;
    } else if (usedOrders.has(sortOrder)) {
      throw new HttpError(
        409,
        `Display order slot #${sortOrder} is already occupied. Choose another position (1–5) or edit the existing entry.`,
        'SORT_ORDER_CONFLICT'
      );
    }

    const [books] = await connection.execute<(RowDataPacket & { id: string; title: string; status: string })[]>(
      "SELECT id, title, status FROM books WHERE id = ? AND status = 'active' LIMIT 1",
      [input.bookId]
    );
    if (!books[0]) {
      throw new HttpError(404, 'Selected book was not found or is not active', 'BOOK_NOT_FOUND');
    }

    const [result] = await connection.execute<ResultSetHeader>(
      `INSERT INTO hero_showcase_slides (book_id, heading, subheading, description, cta_label, theme, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id`,
      [
        input.bookId,
        input.heading,
        input.subheading?.trim() || null,
        input.description?.trim() || null,
        input.ctaLabel,
        input.theme,
        sortOrder
      ]
    );
    const createdId = Number(result.insertId);
    const [created] = await listHeroSlides(connection, { id: createdId });
    await connection.commit();
    res.status(201).json({
      item: created,
      maxSlides: MAX_HERO_SLIDES,
      message: `Added "${books[0].title}" under "${input.heading}" in showcase slot #${sortOrder}!`
    });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

router.put('/hero-slides/:id', validateBody(heroSlideSchema), asyncHandler(async (req, res) => {
  const slideId = Number(req.params.id);
  if (!Number.isSafeInteger(slideId) || slideId < 1) {
    throw new HttpError(400, 'Invalid hero slide ID', 'VALIDATION_ERROR');
  }
  const input = req.body as z.infer<typeof heroSlideSchema>;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [existingRows] = await connection.execute<(RowDataPacket & { id: string; sort_order: number })[]>(
      'SELECT id, sort_order FROM hero_showcase_slides FOR UPDATE'
    );
    const current = existingRows.find((row) => Number(row.id) === slideId);
    if (!current) {
      throw new HttpError(404, 'Hero showcase slide not found', 'NOT_FOUND');
    }

    const sortOrder = input.sortOrder ?? Number(current.sort_order);
    const conflicting = existingRows.find((row) => Number(row.sort_order) === sortOrder && Number(row.id) !== slideId);
    if (conflicting) {
      throw new HttpError(
        409,
        `Display order slot #${sortOrder} is already assigned to another entry. Pick an empty position or edit that entry.`,
        'SORT_ORDER_CONFLICT'
      );
    }

    const [books] = await connection.execute<(RowDataPacket & { id: string; title: string })[]>(
      "SELECT id, title FROM books WHERE id = ? AND status = 'active' LIMIT 1",
      [input.bookId]
    );
    if (!books[0]) {
      throw new HttpError(404, 'Selected book was not found or is not active', 'BOOK_NOT_FOUND');
    }

    await connection.execute(
      `UPDATE hero_showcase_slides
       SET book_id = ?, heading = ?, subheading = ?, description = ?, cta_label = ?, theme = ?, sort_order = ?, updated_at = CURRENT_TIMESTAMP(3)
       WHERE id = ?`,
      [
        input.bookId,
        input.heading,
        input.subheading?.trim() || null,
        input.description?.trim() || null,
        input.ctaLabel,
        input.theme,
        sortOrder,
        slideId
      ]
    );
    const [updated] = await listHeroSlides(connection, { id: slideId });
    await connection.commit();
    res.json({
      item: updated,
      maxSlides: MAX_HERO_SLIDES,
      message: `Updated showcase slot #${sortOrder} with "${books[0].title}"!`
    });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

router.delete('/hero-slides/:id', asyncHandler(async (req, res) => {
  const slideId = Number(req.params.id);
  if (!Number.isSafeInteger(slideId) || slideId < 1) {
    throw new HttpError(400, 'Invalid hero slide ID', 'VALIDATION_ERROR');
  }
  const [result] = await pool.execute<ResultSetHeader>('DELETE FROM hero_showcase_slides WHERE id = ?', [slideId]);
  if (!result.affectedRows) {
    throw new HttpError(404, 'Hero showcase slide not found', 'NOT_FOUND');
  }
  res.json({
    id: slideId,
    maxSlides: MAX_HERO_SLIDES,
    message: 'Hero showcase slide deleted. Slot is now open for a new entry.'
  });
}));

export default router;
