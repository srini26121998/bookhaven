import { Component, inject, OnInit } from '@angular/core';
import { CommonModule, CurrencyPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { BookService } from '../../core/services/book.service';
import { AdminService } from '../../core/services/admin.service';
import { ToastService } from '../../core/services/toast.service';
import { Book } from '../../core/models/book.model';

@Component({
  selector: 'app-admin-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, CurrencyPipe],
  template: `
<main class="container admin-list-container">
  <!-- BREADCRUMB -->
  <div class="breadcrumb">
    <a routerLink="/admin">Administration</a>
    <span class="sep">›</span>
    <span>{{ title }}</span>
  </div>

  <div class="list-head">
    <div>
      <div class="eyebrow">STORE MANAGEMENT · {{ title | uppercase }}</div>
      <h1 class="page-title">{{ title }}.</h1>
      <p class="muted">Manage and monitor live {{ title.toLowerCase() }} across BookHaven storefront.</p>
    </div>

    <!-- ACTION BUTTONS -->
    <div class="head-actions">
      @if (title === 'Books') {
        <button class="btn btn-gold btn-sm" (click)="showAddBookModal = true">+ ADD NEW BOOK 📚</button>
      } @else if (title === 'Inventory') {
        <button class="btn btn-sm" (click)="bulkRestock()">RESTOCK ALL LOW-STOCK 📦</button>
      }
    </div>
  </div>

  <!-- TOOLBAR WITH SEARCH FILTER -->
  <div class="toolbar">
    <div class="search-wrap">
      <input
        class="form-control"
        [(ngModel)]="searchQuery"
        placeholder="Filter records by name, author, SKU, or email..." />
    </div>
    <div class="count-badge">
      {{ filteredRows.length }} Records Found
    </div>
  </div>

  <!-- TABLE SECTION -->
  <div class="table-card">
    <div class="table-responsive">
      <table class="data-table">
        <!-- ═══ BOOKS TABLE ═══ -->
        @if (title === 'Books') {
          <thead>
            <tr>
              <th>BOOK TITLE</th>
              <th>AUTHOR & PUBLISHER</th>
              <th>CATEGORY & LANG</th>
              <th>WEIGHT</th>
              <th>PRICE / MRP</th>
              <th>STOCK</th>
              <th>ACTION</th>
            </tr>
          </thead>
          <tbody>
            @for (b of filteredBooks; track b.id) {
              <tr>
                <td>
                  <div class="book-cell">
                    <img [src]="b.cover || fallbackCover" [alt]="b.title" class="table-thumb" (error)="onImgError($event)" />
                    <div>
                      <b>{{ b.titleTamil || b.title }}</b>
                      <small *ngIf="b.titleTamil">{{ b.title }}</small>
                    </div>
                  </div>
                </td>
                <td>{{ b.author }}<br><small class="muted">{{ b.publisher }}</small></td>
                <td><span class="cat-pill">{{ b.category }}</span> · {{ b.language }}</td>
                <td><span style="font-size: 11px; font-weight: 700; color: var(--forest);">⚖️ {{ b.weight || (b.weightGrams ? b.weightGrams + 'g' : '300g') }}</span></td>
                <td>
                  <strong>{{ b.price | currency:'INR':'symbol':'1.0-0' }}</strong>
                  <small class="muted strike">{{ b.mrp | currency:'INR':'symbol':'1.0-0' }}</small>
                </td>
                <td>
                  <span class="stock-badge" [class.out]="b.stock === 0" [class.low]="b.stock > 0 && b.stock <= 15">
                    {{ b.stock === 0 ? 'Out of stock' : b.stock + ' units' }}
                  </span>
                </td>
                <td>
                  <a [routerLink]="['/books', b.slug]" target="_blank" class="text-link">View Page ↗</a>
                </td>
              </tr>
            }
          </tbody>
        }

        <!-- ═══ ORDERS TABLE ═══ -->
        @else if (title === 'Orders') {
          <thead>
            <tr>
              <th>ORDER ID</th>
              <th>CUSTOMER</th>
              <th>ITEMS & DETAILS</th>
              <th>TOTAL</th>
              <th>STATUS</th>
              <th>STATUS CHANGER</th>
            </tr>
          </thead>
          <tbody>
            @for (o of filteredOrders; track o.id) {
              <tr>
                <td><b>{{ o.id }}</b><br><small class="muted">{{ o.date }}</small></td>
                <td><b>{{ o.customer }}</b><br><small class="muted">{{ o.email }}</small></td>
                <td>{{ o.details }}</td>
                <td><strong>{{ o.total }}</strong></td>
                <td>
                  <span class="status-badge" [ngClass]="'status-' + o.status.toLowerCase()">
                    {{ o.status }}
                  </span>
                </td>
                <td>
                  <select class="form-control status-select" [ngModel]="o.status" (ngModelChange)="updateOrderStatus(o, $event)">
                    <option value="Processing">Processing</option>
                    <option value="Packed">Packed</option>
                    <option value="Shipped">Shipped</option>
                    <option value="Delivered">Delivered</option>
                  </select>
                </td>
              </tr>
            }
          </tbody>
        }

        <!-- ═══ INVENTORY TABLE ═══ -->
        @else if (title === 'Inventory') {
          <thead>
            <tr>
              <th>BOOK / TITLE</th>
              <th>SKU</th>
              <th>STOCK LEVEL</th>
              <th>STATUS</th>
              <th>QUICK ADJUST</th>
            </tr>
          </thead>
          <tbody>
            @for (inv of filteredInventory; track inv.id) {
              <tr>
                <td><b>{{ inv.title }}</b></td>
                <td><code>{{ inv.sku }}</code></td>
                <td><b>{{ inv.stock }} units</b></td>
                <td>
                  <span class="stock-badge" [class.out]="inv.stock === 0" [class.low]="inv.stock > 0 && inv.stock <= 15">
                    {{ inv.stock === 0 ? 'Out of stock' : (inv.stock <= 15 ? 'Low Stock ⚠️' : 'Healthy') }}
                  </span>
                </td>
                <td>
                  <div class="adjust-btns">
                    <button class="btn btn-outline btn-xs" (click)="adjustInvStock(inv, 10)">+10</button>
                    <button class="btn btn-outline btn-xs" (click)="adjustInvStock(inv, -5)">-5</button>
                  </div>
                </td>
              </tr>
            }
          </tbody>
        }

        <!-- ═══ CUSTOMERS TABLE ═══ -->
        @else {
          <thead>
            <tr>
              <th>READER NAME</th>
              <th>EMAIL & PHONE</th>
              <th>TOTAL ORDERS</th>
              <th>LIFETIME SPEND</th>
              <th>TIER</th>
            </tr>
          </thead>
          <tbody>
            @for (c of filteredCustomers; track c.email) {
              <tr>
                <td><b>{{ c.name }}</b></td>
                <td>{{ c.email }}<br><small class="muted">{{ c.phone }}</small></td>
                <td>{{ c.orders }} orders</td>
                <td><strong>{{ c.spent | currency:'INR':'symbol':'1.0-0' }}</strong></td>
                <td><span class="tier-pill">{{ c.tier }}</span></td>
              </tr>
            }
          </tbody>
        }
      </table>
    </div>
  </div>

  <!-- ADD BOOK MODAL (FE-28) -->
  @if (showAddBookModal) {
    <div class="modal-backdrop" (click)="showAddBookModal = false">
      <div class="book-modal" (click)="$event.stopPropagation()">
        <div class="modal-head">
          <h3>Add New Book to Catalogue</h3>
          <button class="close-btn" (click)="showAddBookModal = false">✕</button>
        </div>

        <form (ngSubmit)="submitNewBook()" class="modal-form">
          <div class="form-row-2">
            <label>Book Title (English) *
              <input class="form-control" [(ngModel)]="newBook.title" name="title" required placeholder="e.g. Sivagamiyin Sabatham" />
            </label>
            <label>Book Title (Tamil)
              <input class="form-control" [(ngModel)]="newBook.titleTamil" name="titleTamil" placeholder="e.g. சிவகாமியின் சபதம்" />
            </label>
          </div>

          <div class="form-row-2">
            <label>Author Name *
              <input class="form-control" [(ngModel)]="newBook.author" name="author" required placeholder="e.g. Kalki Krishnamurthy" />
            </label>
            <label>Publisher *
              <input class="form-control" [(ngModel)]="newBook.publisher" name="publisher" required placeholder="e.g. Kalki Publications" />
            </label>
          </div>

          <div class="form-row-3">
            <label>Language *
              <select class="form-control" [(ngModel)]="newBook.language" name="language">
                <option value="Tamil">Tamil</option>
                <option value="English">English</option>
                <option value="Malayalam">Malayalam</option>
                <option value="Hindi">Hindi</option>
              </select>
            </label>
            <label>Category *
              <select class="form-control" [(ngModel)]="newBook.category" name="category">
                <option value="Tamil Fiction">Tamil Fiction</option>
                <option value="Historical Fiction">Historical Fiction</option>
                <option value="World Literature">World Literature</option>
                <option value="Children">Children</option>
                <option value="Poetry">Poetry</option>
                <option value="History">History</option>
                <option value="Classics">Classics</option>
              </select>
            </label>
            <label>Initial Stock *
              <input class="form-control" type="number" [(ngModel)]="newBook.stock" name="stock" required />
            </label>
          </div>

          <div class="form-row-2">
            <label>Selling Price (₹) *
              <input class="form-control" type="number" [(ngModel)]="newBook.price" name="price" required />
            </label>
            <label>MRP (₹) *
              <input class="form-control" type="number" [(ngModel)]="newBook.mrp" name="mrp" required />
            </label>
          </div>

          <label>Book Courier Weight (e.g. 200g, 500g, 1000g, 1kg) *
            <input class="form-control" [(ngModel)]="newBook.weight" name="weight" placeholder="e.g. 500g or 1000g" />
            <small style="color: var(--muted); font-size: 10px; display: block; margin-top: 2px;">
              Courier charges will vary based on this weight and customer delivery location.
            </small>
          </label>

          <label>Book Blurb / Description
            <textarea class="form-control" [(ngModel)]="newBook.description" name="description" rows="3" placeholder="Short description of the plot or themes..."></textarea>
          </label>

          <div class="modal-foot">
            <button class="btn btn-gold" type="submit" [disabled]="!newBook.title || !newBook.author || !newBook.price">
              PUBLISH TITLE TO STORE ↗
            </button>
            <button class="btn btn-outline" type="button" (click)="showAddBookModal = false">Cancel</button>
          </div>
        </form>
      </div>
    </div>
  }
</main>
`,
  styles: [`
    .admin-list-container { padding: 40px 0 70px; }
    .breadcrumb { font-size: 11px; color: var(--muted); margin-bottom: 24px; }
    .breadcrumb a { color: var(--forest); text-decoration: none; }
    .breadcrumb .sep { margin: 0 6px; }

    .list-head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 1px solid var(--line); padding-bottom: 24px; margin-bottom: 28px; flex-wrap: wrap; gap: 16px; }

    .toolbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; gap: 16px; }
    .search-wrap { flex: 1; max-width: 420px; }
    .count-badge { font-size: 11px; font-weight: 700; color: var(--muted); }

    .table-card { background: #fff; border: 1px solid var(--line); border-radius: 6px; overflow: hidden; box-shadow: var(--shadow-sm); }
    .table-responsive { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 12px; text-align: left; }
    .data-table th { padding: 12px 16px; font-size: 9px; font-weight: 700; letter-spacing: .1em; color: var(--muted); border-bottom: 1px solid var(--line); background: #faf9f7; text-transform: uppercase; white-space: nowrap; }
    .data-table td { padding: 14px 16px; border-bottom: 1px solid var(--line); vertical-align: middle; }

    .book-cell { display: flex; align-items: center; gap: 12px; }
    .table-thumb { width: 36px; height: 50px; object-fit: cover; border-radius: 2px; }
    .strike { text-decoration: line-through; margin-left: 6px; }
    .cat-pill { background: #f3f4f6; color: #374151; font-size: 10px; font-weight: 600; padding: 2px 6px; border-radius: 2px; }

    .stock-badge { font-size: 10px; font-weight: 700; color: #166534; background: #dcfce7; padding: 3px 8px; border-radius: 3px; }
    .stock-badge.low { background: #ffedd5; color: #9a3412; }
    .stock-badge.out { background: #fee2e2; color: #dc2626; }

    .status-badge { font-size: 9px; font-weight: 800; letter-spacing: .08em; padding: 3px 8px; border-radius: 3px; text-transform: uppercase; }
    .status-processing { background: #fef3c7; color: #92400e; }
    .status-packed { background: #e0e7ff; color: #3730a3; }
    .status-shipped { background: #dbeafe; color: #1e40af; }
    .status-delivered { background: #dcfce7; color: #15803d; }
    .status-select { font-size: 11px; padding: 4px 8px; border: 1px solid var(--line); border-radius: 3px; width: 110px; }

    .adjust-btns { display: flex; gap: 6px; }
    .btn-xs { font-size: 10px; padding: 4px 8px; }

    .tier-pill { font-size: 10px; font-weight: 700; color: var(--forest); background: #fdfaf6; border: 1px solid var(--gold); padding: 2px 8px; border-radius: 12px; }

    /* MODAL */
    .modal-backdrop { position: fixed; inset: 0; background: rgba(36,61,53,0.6); z-index: 9999; display: grid; place-items: center; padding: 20px; }
    .book-modal { background: #fff; width: 100%; max-width: 600px; border-radius: 8px; padding: 32px; box-shadow: var(--shadow-lg); animation: popUp .2s ease; max-height: 90vh; overflow-y: auto; }
    @keyframes popUp { from { transform: scale(.95); opacity: 0; } to { transform: scale(1); opacity: 1; } }
    .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; border-bottom: 1px solid var(--line); padding-bottom: 14px; }
    .modal-head h3 { font: 600 22px 'Playfair Display'; color: var(--forest); margin: 0; }
    .close-btn { background: none; border: none; font-size: 18px; cursor: pointer; color: var(--muted); }
    .modal-form label { display: block; font-size: 11px; font-weight: 700; color: var(--forest); margin-bottom: 14px; }
    .modal-form .form-control { width: 100%; margin-top: 6px; }
    .form-row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .form-row-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 14px; }
    .modal-foot { display: flex; gap: 12px; margin-top: 24px; }
    .modal-foot .btn-gold { flex: 2; }
    .modal-foot .btn-outline { flex: 1; }

    @media (max-width: 760px) {
      .form-row-2, .form-row-3 { grid-template-columns: 1fr; }
      .list-head { flex-direction: column; align-items: flex-start; }
    }
  `]
})
export class AdminListComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private toast = inject(ToastService);
  bookService = inject(BookService);
  adminService = inject(AdminService);

  title = 'Books';
  searchQuery = '';
  showAddBookModal = false;

  newBook: Partial<Book> = {
    title: '',
    titleTamil: '',
    author: '',
    publisher: '',
    language: 'Tamil',
    category: 'Tamil Fiction',
    price: 299,
    mrp: 399,
    stock: 25,
    weight: '350g',
    description: ''
  };

  orders: any[] = [];
  inventory: any[] = [];
  customers: any[] = [];

  ngOnInit() {
    this.route.data.subscribe(d => {
      this.title = d['title'] || 'Books';
      this.fetchLiveData();
    });
  }

  fetchLiveData() {
    if (this.title === 'Orders') {
      this.adminService.getOrders().subscribe({
        next: res => {
          if (res?.items && res.items.length > 0) {
            this.orders = res.items.map(o => ({
              id: o.orderNumber || `#BH-${o.id}`,
              rawId: o.id,
              customer: o.customerName || `Customer #${o.userId}`,
              email: o.customerEmail || '',
              details: o.items && o.items.length > 0
                ? o.items.map(i => `${i.title} (x${i.quantity})`).join(', ')
                : '',
              total: '₹' + Math.round((o.totalPaise || 0) / 100).toLocaleString('en-IN'),
              status: o.status ? (o.status.charAt(0).toUpperCase() + o.status.slice(1)) : 'Processing',
              date: o.createdAt ? new Date(o.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''
            }));
          }
        },
        error: () => { }
      });
    } else if (this.title === 'Inventory' || this.title === 'Books') {
      this.adminService.getBooks(1, 50).subscribe({
        next: res => {
          if (res?.items && res.items.length > 0) {
            this.inventory = res.items.map(b => ({
              id: b.id,
              title: b.title,
              sku: b.isbn13 || `BH-BOOK-${b.id}`,
              stock: b.quantityOnHand ?? b.stock ?? 20
            }));
          }
        },
        error: () => { }
      });
    } else if (this.title === 'Customers') {
      this.adminService.getOrders().subscribe({
        next: res => {
          if (res?.items && res.items.length > 0) {
            const customerMap = new Map<number, any>();
            res.items.forEach(o => {
              const uid = o.userId || 0;
              const prev = customerMap.get(uid) || {
                name: o.customerName || `Reader #${uid}`,
                email: o.customerEmail || '',
                phone: o.phone || '',
                orders: 0,
                spent: 0,
                tier: 'Avid Reader'
              };
              prev.orders += 1;
              prev.spent += Math.round((o.totalPaise || 0) / 100);
              prev.tier = prev.spent > 5000 ? 'Patron' : 'Avid Reader';
              customerMap.set(uid, prev);
            });
            this.customers = Array.from(customerMap.values());
          }
        },
        error: () => { }
      });
    }
  }

  get filteredBooks(): Book[] {
    const q = this.searchQuery.toLowerCase().trim();
    const list = this.bookService.books();
    if (!q) return list;
    return list.filter(b => [b.title, b.titleTamil, b.author, b.publisher, b.category].join(' ').toLowerCase().includes(q));
  }

  get filteredOrders() {
    const q = this.searchQuery.toLowerCase().trim();
    if (!q) return this.orders;
    return this.orders.filter(o => [o.id, o.customer, o.email, o.details, o.status].join(' ').toLowerCase().includes(q));
  }

  get filteredInventory() {
    const q = this.searchQuery.toLowerCase().trim();
    if (!q) return this.inventory;
    return this.inventory.filter(i => [i.title, i.sku].join(' ').toLowerCase().includes(q));
  }

  readonly fallbackCover = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='420' viewBox='0 0 300 420'%3E%3Crect width='300' height='420' fill='%23173329'/%3E%3Crect x='18' y='18' width='264' height='384' fill='none' stroke='%23c69b62' stroke-width='2'/%3E%3Ctext x='150' y='210' fill='%23c69b62' font-family='serif' font-size='28' text-anchor='middle'%3EBookHaven%3C/text%3E%3C/svg%3E";

  onImgError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (img && img.src !== this.fallbackCover) {
      img.src = this.fallbackCover;
    }
  }

  get filteredCustomers() {
    const q = this.searchQuery.toLowerCase().trim();
    if (!q) return this.customers;
    return this.customers.filter(c => [c.name, c.email, c.phone, c.tier].join(' ').toLowerCase().includes(q));
  }

  get filteredRows() {
    if (this.title === 'Books') return this.filteredBooks;
    if (this.title === 'Orders') return this.filteredOrders;
    if (this.title === 'Inventory') return this.filteredInventory;
    return this.filteredCustomers;
  }

  updateOrderStatus(order: any, newStatus: string) {
    const rawId = order.rawId || Number(String(order.id).replace(/\D/g, ''));
    const backendStatus = newStatus.toLowerCase() as any;
    if (rawId) {
      const toastId = this.toast.loading(`Updating order ${order.id}...`);
      this.adminService.updateOrderStatus(rawId, { status: backendStatus }).subscribe({
        next: (res) => {
          order.status = newStatus;
          this.toast.resolve(toastId, this.toast.extractSuccessMessage(res, `Order ${order.id} status changed to ${newStatus}.`), 'success');
        },
        error: (err) => {
          this.toast.resolve(toastId, this.toast.extractErrorMessage(err, `Failed to update order ${order.id}.`), 'error');
        }
      });
    }
  }

  adjustInvStock(item: any, delta: number) {
    const nextStock = Math.max(0, item.stock + delta);
    const toastId = this.toast.loading(`Updating stock for ${item.title}...`);
    this.adminService.updateInventory(item.id, nextStock).subscribe({
      next: (res) => {
        item.stock = nextStock;
        this.bookService.updateStock(item.id, delta);
        this.toast.resolve(toastId, this.toast.extractSuccessMessage(res, `Adjusted ${item.title} stock by ${delta > 0 ? '+' : ''}${delta} units.`), 'success');
      },
      error: (err) => {
        this.toast.resolve(toastId, this.toast.extractErrorMessage(err, `Failed to adjust stock for ${item.title}.`), 'error');
      }
    });
  }

  bulkRestock() {
    this.inventory.forEach(i => {
      if (i.stock < 20) {
        i.stock += 25;
        this.adminService.updateInventory(i.id, i.stock).subscribe({ next: () => { }, error: () => { } });
      }
    });
    this.toast.show('Purchase order dispatched to publishers for all low-stock titles!', 'success');
  }

  submitNewBook() {
    if (!this.newBook.title || !this.newBook.author) return;

    const slug = (this.newBook.title || 'book')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    const backendPayload = {
      title: this.newBook.title,
      subtitle: this.newBook.titleTamil || null,
      slug: slug + '-' + Date.now().toString().slice(-4),
      description: this.newBook.description || null,
      isbn13: '978' + Math.floor(1000000000 + Math.random() * 9000000000),
      languageCode: (this.newBook.language || 'ta').substring(0, 2).toLowerCase(),
      format: 'paperback' as const,
      edition: '1st Edition',
      pageCount: 320,
      publicationDate: new Date().toISOString().split('T')[0],
      coverImageUrl: null,
      pricePaise: Math.round((this.newBook.price || 299) * 100),
      mrpPaise: Math.round((this.newBook.mrp || 399) * 100),
      weight: this.newBook.weight || '350g',
      status: 'active' as const,
      authorIds: [1],
      categoryIds: [1]
    };

    const titleSnapshot = this.newBook.title;
    const toastId = this.toast.loading(`Adding "${titleSnapshot}" to catalogue...`);
    this.adminService.createBook(backendPayload).subscribe({
      next: (res) => {
        this.bookService.refreshCatalog();
        this.toast.resolve(toastId, this.toast.extractSuccessMessage(res, `"${titleSnapshot}" successfully added to the catalogue!`), 'success');
        this.fetchLiveData();
      },
      error: (err) => {
        this.toast.resolve(toastId, this.toast.extractErrorMessage(err, 'Failed to add book to catalogue.'), 'error');
      }
    });

    this.showAddBookModal = false;
    this.newBook = {
      title: '',
      titleTamil: '',
      author: '',
      publisher: '',
      language: 'Tamil',
      category: 'Tamil Fiction',
      price: 299,
      mrp: 399,
      stock: 25,
      weight: '350g',
      description: ''
    };
  }
}
