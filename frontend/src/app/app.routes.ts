import { Routes } from '@angular/router';
import { HomeComponent } from './features/home/home.component';
import { CatalogComponent } from './features/catalog/catalog.component';
import { BookDetailsComponent } from './features/book-details/book-details.component';
import { CartComponent } from './features/cart/cart.component';
import { CheckoutComponent } from './features/checkout/checkout.component';
import { AuthComponent } from './features/auth/auth.component';
import { AccountComponent } from './features/account/account.component';
import { WishlistComponent } from './features/account/wishlist.component';
import { DiscoveryComponent } from './features/discovery/discovery.component';
import { ProfileDetailComponent } from './features/discovery/profile-detail.component';
import { ArticlesComponent } from './features/editorial/articles.component';
import { EventsComponent } from './features/events/events.component';
import { StaticPageComponent } from './features/static/static-page.component';
import { GiftCardsComponent } from './features/gifting/gift-cards.component';
import { AdminDashboardComponent } from './admin/dashboard/admin-dashboard.component';
import { AdminListComponent } from './admin/dashboard/admin-list.component';
import { NotFoundComponent } from './features/not-found/not-found.component';
import { adminGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: '', component: HomeComponent, title: 'BookHaven — Stories worth keeping' },
  { path: 'books', component: CatalogComponent, title: 'Books | BookHaven' },
  { path: 'search', component: CatalogComponent, title: 'Search books | BookHaven' },
  { path: 'books/:slug', component: BookDetailsComponent, title: 'Book details | BookHaven' },
  // Clean alias redirect (FE-27 step 4)
  { path: 'book/:slug', redirectTo: 'books/:slug', pathMatch: 'full' },
  { path: 'cart', component: CartComponent, title: 'Shopping bag | BookHaven' },
  { path: 'checkout', component: CheckoutComponent, title: 'Checkout | BookHaven' },
  { path: 'sign-in', component: AuthComponent, title: 'Sign in | BookHaven' },
  { path: 'account', component: AccountComponent, title: 'My account | BookHaven' },
  { path: 'account/orders', component: AccountComponent, title: 'My orders | BookHaven' },
  { path: 'account/profile', component: AccountComponent, title: 'Profile | BookHaven' },
  { path: 'wishlist', component: WishlistComponent, title: 'Wishlist | BookHaven' },
  { path: 'authors', component: DiscoveryComponent, data: { kind: 'Authors' }, title: 'Authors | BookHaven' },
  { path: 'authors/:slug', component: ProfileDetailComponent, title: 'Author Profile | BookHaven' },
  { path: 'publishers', component: DiscoveryComponent, data: { kind: 'Publishers' }, title: 'Publishers | BookHaven' },
  { path: 'publishers/:slug', component: ProfileDetailComponent, title: 'Publisher Profile | BookHaven' },
  { path: 'articles', component: ArticlesComponent, title: 'Book Reviews & Articles | BookHaven' },
  { path: 'articles/:slug', component: ArticlesComponent, title: 'Article | BookHaven' },
  { path: 'events', component: EventsComponent, title: 'Events & Community | BookHaven' },
  { path: 'offers', component: StaticPageComponent, title: 'Offers, Combos & Deals | BookHaven' },
  { path: 'gift-cards', component: GiftCardsComponent, title: 'Literary Gift Cards | BookHaven' },
  { path: 'refer', redirectTo: 'account' },
  
  // Documentary and static policy pages (FE-25)
  { path: 'about', component: StaticPageComponent, title: 'About BookHaven | Tamil & World Literature' },
  { path: 'contact', component: StaticPageComponent, title: 'Contact Us & Store Location | BookHaven' },
  { path: 'delivery', component: StaticPageComponent, title: 'Shipping & Delivery Policy | BookHaven' },
  { path: 'shipping', component: StaticPageComponent, title: 'Shipping Policy | BookHaven' },
  { path: 'returns', component: StaticPageComponent, title: 'Returns & Refunds | BookHaven' },
  { path: 'international-shipping', component: StaticPageComponent, title: 'International Shipping & Diaspora Care | BookHaven' },
  { path: 'faq', component: StaticPageComponent, title: 'Frequently Asked Questions | BookHaven' },
  { path: 'privacy', component: StaticPageComponent, title: 'Privacy Policy | BookHaven' },
  { path: 'terms', component: StaticPageComponent, title: 'Terms & Conditions of Sale | BookHaven' },
  { path: 'sitemap', component: StaticPageComponent, title: 'Storefront Sitemap & Category Index | BookHaven' },
  { path: 'brands', component: StaticPageComponent, title: 'Heritage Publishing Brands | BookHaven' },

  // Role-gated Admin Console UI (FE-28)
  { path: 'admin', component: AdminDashboardComponent, canActivate: [adminGuard], title: 'Admin Console | BookHaven' },
  { path: 'admin/books', component: AdminListComponent, canActivate: [adminGuard], data: { title: 'Books' }, title: 'Manage Books | BookHaven' },
  { path: 'admin/orders', component: AdminListComponent, canActivate: [adminGuard], data: { title: 'Orders' }, title: 'Manage Orders | BookHaven' },
  { path: 'admin/inventory', component: AdminListComponent, canActivate: [adminGuard], data: { title: 'Inventory' }, title: 'Inventory | BookHaven' },
  { path: 'admin/customers', component: AdminListComponent, canActivate: [adminGuard], data: { title: 'Customers' }, title: 'Customers | BookHaven' },

  // 404 Page Not Found with Search Box (FE-01 step 9)
  { path: '404', component: NotFoundComponent, title: 'Page Not Found | BookHaven' },
  { path: '**', component: NotFoundComponent }
];
