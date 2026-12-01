import { Injectable, computed, signal, inject, effect } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Book, CartLine, parseWeightGrams } from '../models/book.model';
import { AuthService } from './auth.service';
import { ToastService } from './toast.service';
import { environment } from '../../../environments/environment';
import { BackendCartResponse } from '../models/api.model';

@Injectable({ providedIn: 'root' })
export class CartService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private toast = inject(ToastService);

  private lines = signal<CartLine[]>([]);
  readonly items = this.lines.asReadonly();

  // FE-12: Saved for later items
  private savedLines = signal<Book[]>([]);
  readonly savedItems = this.savedLines.asReadonly();

  // FE-13: Single-item temporary session for Buy Now
  private buyNowSession = signal<CartLine | null>(null);
  readonly buyNowItem = this.buyNowSession.asReadonly();

  // Wallet balance & Coupons
  readonly walletBalance = signal<number>(0);
  readonly useWallet = signal<boolean>(false);
  readonly appliedCoupon = signal<{ code: string; discountPct: number } | null>(null);
  readonly giftCardDiscount = signal<number>(0);

  // Gift wrap
  readonly useGiftWrap = signal<boolean>(false);
  readonly giftWrapFee = 40;

  // Mini-cart drawer toggle
  readonly isMiniCartOpen = signal<boolean>(false);

  // Recently viewed books
  private recentBooks = signal<Book[]>([]);
  readonly recentlyViewed = this.recentBooks.asReadonly();

  // Overall purchase amount greater than 2000 => free shipping
  readonly freeShippingThreshold = 2000;

  // Delivery destination for dynamic courier fee calculation
  readonly shippingState = signal<string>('');
  readonly shippingPin = signal<string>('');

  setShippingDestination(state: string, pin: string) {
    if (state !== undefined) this.shippingState.set(state);
    if (pin !== undefined) this.shippingPin.set(pin);
  }

  constructor() {
    try {
      const storedRecent = localStorage.getItem('bh_recently_viewed');
      if (storedRecent) {
        this.recentBooks.set(JSON.parse(storedRecent));
      }
    } catch {}

    // React to login/logout: fetch cart when token appears, clear when token is removed
    effect(() => {
      const token = this.auth.token();
      if (token) {
        this.fetchBackendCart();
      } else {
        // Clear user-specific data on logout
        this.lines.set([]);
        this.savedLines.set([]);
        this.appliedCoupon.set(null);
        this.giftCardDiscount.set(0);
        this.useWallet.set(false);
      }
    });
  }

  fetchBackendCart(): void {
    if (!this.auth.token()) return;
    this.http.get<BackendCartResponse>(`${environment.apiUrl}/cart`).subscribe({
      next: (res) => {
        if (res?.items) {
          const mapped: CartLine[] = res.items.map(item => ({
            book: {
              id: item.bookId,
              slug: item.slug,
              title: item.title,
              author: '',
              publisher: '',
              language: 'Tamil',
              category: '',
              price: Math.round(item.pricePaise / 100),
              mrp: item.mrpPaise ? Math.round(item.mrpPaise / 100) : Math.round(item.pricePaise / 100),
              rating: 0,
              reviews: 0,
              stock: item.availableQuantity,
              cover: item.coverImageUrl || '',
              description: item.title,
              isbn: '',
              pages: 0,
              year: 0,
              weight: item.weight || (item.weightGrams ? `${item.weightGrams}g` : ''),
              weightGrams: item.weightGrams || parseWeightGrams(item.weight) || 0
            },
            quantity: item.quantity
          }));
          this.lines.set(mapped);
        }
      },
      error: () => {
        // Fallback or guest mode
      }
    });
  }

  // Computed totals for standard cart
  readonly count = computed(() => this.lines().reduce((n, x) => n + x.quantity, 0));
  readonly rawSubtotal = computed(() => this.lines().reduce((n, x) => n + x.book.price * x.quantity, 0));

  // If Buy Now is active, compute based on Buy Now item; otherwise based on standard cart
  readonly activeSubtotal = computed(() => {
    const bn = this.buyNowSession();
    if (bn) return bn.book.price * bn.quantity;
    return this.rawSubtotal();
  });

  readonly couponDiscount = computed(() => {
    const c = this.appliedCoupon();
    if (!c) return 0;
    return Math.round((this.activeSubtotal() * c.discountPct) / 100);
  });

  readonly walletDeduction = computed(() => {
    if (!this.useWallet()) return 0;
    const current = this.activeSubtotal() - this.couponDiscount();
    return Math.min(this.walletBalance(), Math.max(0, current));
  });

  // Condition 1: Total book weight in cart
  readonly totalWeightGrams = computed(() => {
    const bn = this.buyNowSession();
    if (bn) {
      const w = bn.book.weightGrams ?? parseWeightGrams(bn.book.weight);
      return w * bn.quantity;
    }
    return this.lines().reduce((total, item) => {
      const w = item.book.weightGrams ?? parseWeightGrams(item.book.weight);
      return total + w * item.quantity;
    }, 0);
  });

  // Courier charges calculation based on:
  // 1) Book weight (scales with weight)
  // 2) Free if purchase amount > 2000
  // 3) Within Tamil Nadu flat base if <= 500g, outside TN varies by state & pincode
  readonly shippingDetails = computed(() => {
    const subtotal = this.activeSubtotal();
    const weight = this.totalWeightGrams();
    const state = (this.shippingState() || '').trim().toLowerCase();
    const pin = (this.shippingPin() || '').trim().replace(/\D/g, '');

    // Condition 2: Overall purchase amount greater than 2000 => free shipping
    if (subtotal > this.freeShippingThreshold || subtotal === 0) {
      return {
        fee: 0,
        isFree: true,
        zoneName: 'Complimentary Free Delivery',
        isTamilNadu: false,
        weightGrams: weight,
        description: subtotal === 0 ? 'Free Delivery' : 'FREE Courier Delivery (Order above ₹2,000)'
      };
    }

    // Condition 3: Check if within Tamil Nadu
    const isTN = /tamil\s*nadu|^tn$/i.test(state) || /^6[0-4]\d{4}$/.test(pin);

    let baseFee = 40;
    let incrementalFee = 20;
    let zoneName = 'Tamil Nadu (Local)';

    if (isTN) {
      // Within Tamil Nadu: <= 500g flat base rate (Rs 40), > 500g extra Rs 20 per 500g
      baseFee = 40;
      incrementalFee = 20;
      zoneName = 'Tamil Nadu (Local)';
    } else {
      // Other states: varies based on state and pincode
      if (
        /kerala|karnataka|andhra|telangana|puducherry|pondicherry/i.test(state) ||
        /^(5[0-3]|5[6-9]|6[7-9])/.test(pin)
      ) {
        baseFee = 60;
        incrementalFee = 30;
        zoneName = 'South Zone (Interstate)';
      } else if (
        /maharashtra|gujarat|goa|madhya\s*pradesh|chhattisgarh/i.test(state) ||
        /^(3[6-9]|4[0-9])/.test(pin)
      ) {
        baseFee = 80;
        incrementalFee = 40;
        zoneName = 'West & Central Zone';
      } else if (
        /delhi|haryana|punjab|uttar\s*pradesh|rajasthan|uttarakhand|himachal|chandigarh/i.test(state) ||
        /^(1[1-6]|2[0-8]|3[0-4])/.test(pin)
      ) {
        baseFee = 100;
        incrementalFee = 50;
        zoneName = 'North Zone';
      } else if (
        /west\s*bengal|bengal|bihar|jharkhand|odisha|orissa|assam|meghalaya|tripura|manipur|mizoram|nagaland|arunachal|sikkim|jammu|kashmir|ladakh|andaman/i.test(state) ||
        /^(7[0-9]|8[0-5]|1[8-9])/.test(pin)
      ) {
        baseFee = 120;
        incrementalFee = 60;
        zoneName = 'East & North-East Zone';
      } else {
        baseFee = 80;
        incrementalFee = 40;
        zoneName = 'Interstate Delivery';
      }
    }

    // Weight scaling
    let fee = baseFee;
    if (weight > 500) {
      const extraGrams = weight - 500;
      const extraUnits = Math.ceil(extraGrams / 500);
      fee += extraUnits * incrementalFee;
    }

    const weightDisplay = weight >= 1000 ? `${(weight / 1000).toFixed(2)} kg` : `${weight}g`;
    const description = isTN
      ? weight <= 500
        ? `Within Tamil Nadu (up to 500g): ₹${fee}`
        : `Within Tamil Nadu (${weightDisplay}): ₹${baseFee} base + extra weight = ₹${fee}`
      : `${zoneName} (${weightDisplay}): ₹${fee}`;

    return {
      fee,
      isFree: false,
      zoneName,
      isTamilNadu: isTN,
      weightGrams: weight,
      description
    };
  });

  readonly shippingFee = computed(() => this.shippingDetails().fee);

  readonly grandTotal = computed(() => {
    const base = this.activeSubtotal();
    if (base === 0) return 0;
    const discount = this.couponDiscount();
    const wallet = this.walletDeduction();
    const gc = this.giftCardDiscount();
    const ship = this.shippingFee();
    const wrap = this.useGiftWrap() ? this.giftWrapFee : 0;
    return Math.max(0, base - discount - wallet - gc + ship + wrap);
  });

  readonly freeShippingRemaining = computed(() => {
    const subtotal = this.activeSubtotal();
    if (subtotal > this.freeShippingThreshold) return 0;
    if (subtotal === 0) return this.freeShippingThreshold;
    return Math.max(1, Math.floor(this.freeShippingThreshold - subtotal) + 1);
  });

  readonly freeShippingProgress = computed(() => {
    const subtotal = this.activeSubtotal();
    if (subtotal > this.freeShippingThreshold) return 100;
    if (subtotal === this.freeShippingThreshold) return 99;
    return Math.min(99, Math.round((subtotal / this.freeShippingThreshold) * 100));
  });

  // Standard cart actions
  add(book: Book, quantity = 1) {
    this.lines.update(items => {
      const found = items.find(x => x.book.id === book.id);
      if (found) {
        const nextQty = Math.min(book.stock, found.quantity + quantity);
        return items.map(x => x.book.id === book.id ? { ...x, quantity: nextQty } : x);
      }
      return [...items, { book, quantity: Math.min(book.stock, quantity) }];
    });
    this.addRecentlyViewed(book);

    if (this.auth.token()) {
      this.http.post<{ message?: string }>(`${environment.apiUrl}/cart/items`, { bookId: book.id, quantity }).subscribe({
        error: (err) => {
          this.toast.fromApiError(err, 'Could not sync item with your bag.');
          this.fetchBackendCart();
        }
      });
    }
  }

  update(id: number, quantity: number) {
    this.lines.update(items => {
      if (quantity <= 0) return items.filter(x => x.book.id !== id);
      return items.map(x => {
        if (x.book.id === id) {
          const validQty = Math.min(x.book.stock, quantity);
          return { ...x, quantity: validQty };
        }
        return x;
      });
    });

    if (this.auth.token()) {
      if (quantity > 0) {
        this.http.patch<{ message?: string }>(`${environment.apiUrl}/cart/items/${id}`, { quantity }).subscribe({
          error: (err) => {
            this.toast.fromApiError(err, 'Could not update item quantity.');
            this.fetchBackendCart();
          }
        });
      } else {
        this.http.delete<{ message?: string }>(`${environment.apiUrl}/cart/items/${id}`).subscribe({
          next: (res) => this.toast.fromApiSuccess(res, 'Item removed from shopping bag.'),
          error: (err) => {
            this.toast.fromApiError(err, 'Could not remove item from bag.');
            this.fetchBackendCart();
          }
        });
      }
    }
  }

  remove(id: number) {
    this.update(id, 0);
  }

  clear() {
    this.lines.set([]);
    this.clearBuyNow();
  }

  // FE-13: Buy Now temporary checkout session
  setBuyNow(book: Book, quantity = 1) {
    this.buyNowSession.set({ book, quantity: Math.min(book.stock, quantity) });
    this.addRecentlyViewed(book);
  }

  clearBuyNow() {
    this.buyNowSession.set(null);
  }

  // FE-12: Save for later & move to cart
  saveForLater(id: number) {
    const item = this.lines().find(x => x.book.id === id);
    if (item) {
      this.lines.update(items => items.filter(x => x.book.id !== id));
      this.savedLines.update(saved => {
        if (saved.find(b => b.id === item.book.id)) return saved;
        return [...saved, item.book];
      });
    }
  }

  moveToCartFromSaved(book: Book) {
    this.savedLines.update(saved => saved.filter(b => b.id !== book.id));
    this.add(book, 1);
  }

  removeFromSaved(id: number) {
    this.savedLines.update(saved => saved.filter(b => b.id !== id));
  }

  // Coupon handling (validated server-side on checkout)
  applyCoupon(code: string): { success: boolean; message: string } {
    const clean = code.trim().toUpperCase();
    if (!clean) {
      return { success: false, message: 'Please enter a coupon code.' };
    }
    this.appliedCoupon.set({ code: clean, discountPct: 0 });
    return { success: true, message: `Coupon ${clean} attached — discount will be validated and applied at checkout.` };
  }

  removeCoupon() {
    this.appliedCoupon.set(null);
  }

  // Gift card redemption
  applyGiftCard(_code: string): { success: boolean; message: string } {
    return { success: false, message: 'Gift card redemption requires a live backend gift-card endpoint.' };
  }

  removeGiftCard() {
    this.giftCardDiscount.set(0);
  }

  // Mini-cart drawer
  toggleMiniCart(open?: boolean) {
    this.isMiniCartOpen.update(v => open !== undefined ? open : !v);
  }

  // Recently viewed tracker (FE-21)
  addRecentlyViewed(book: Book) {
    this.recentBooks.update(list => {
      const filtered = list.filter(b => b.id !== book.id);
      const next = [book, ...filtered].slice(0, 6);
      try {
        localStorage.setItem('bh_recently_viewed', JSON.stringify(next));
      } catch {}
      return next;
    });
  }
}
