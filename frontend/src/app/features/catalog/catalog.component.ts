import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Title, Meta } from '@angular/platform-browser';
import { BookService } from '../../core/services/book.service';
import { BookCardComponent } from '../../shared/components/book-card/book-card.component';
import { Book } from '../../core/models/book.model';

const RECENT_KEY = 'bh_recent_searches';
const MAX_RECENT = 5;

// Simple Tamil-aware spelling suggestion map
const SPELL_MAP: Record<string, string> = {
  'ponniyn': 'Ponniyin Selvan',
  'ponnyin': 'Ponniyin Selvan',
  'poniyin': 'Ponniyin Selvan',
  'alchimist': 'The Alchemist',
  'alchimest': 'The Alchemist',
  'sapians': 'Sapiens',
  'sapience': 'Sapiens',
  'thirukural': 'Thirukkural',
  'thirukural1': 'Thirukkural',
  'thirukkural': 'Thirukkural',
  'kahlil': 'Kalki',
  'kalki': 'Kalki Krishnamurthy',
  'rilka': 'Rilke',
  'coelo': 'Coelho',
};

function getSuggestion(term: string): string | null {
  const lower = term.trim().toLowerCase();
  for (const [typo, fix] of Object.entries(SPELL_MAP)) {
    if (lower.includes(typo) && !lower.includes(fix.toLowerCase())) {
      return fix;
    }
  }
  return null;
}

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, BookCardComponent],
  template: `
<main class="container catalog-page">
  <!-- Minimalist Breadcrumb -->
  <nav class="catalog-crumb" aria-label="Breadcrumb">
    <a routerLink="/">Home</a>
    <span class="crumb-sep">›</span>
    <span>Catalog</span>
    <span class="crumb-sep" *ngIf="category !== 'All'">›</span>
    <span *ngIf="category !== 'All'" class="crumb-current">{{ category }}</span>
  </nav>

  <!-- Page Header -->
  <div class="catalog-head">
    <div class="head-info">
      <div class="eyebrow">BOOKHAVEN SHELVES</div>
      <h1 class="page-title">{{category === 'All' ? 'Stories & Works for the Curious.' : category}}</h1>
      <p class="head-desc">Discover timeless Tamil classics, translations and award-winning literature.</p>
    </div>
    <div class="count-pill">
      <span class="count-num">{{filtered.length}}</span>
      <span>TITLES FOUND</span>
    </div>
  </div>

  <div class="catalog-layout">
    <!-- ═══ SIDEBAR FILTERS ═══ -->
    <aside class="filters-sidebar">
      <div class="filters-card modern-card">
        <div class="filter-header">
          <span class="filter-heading">REFINE SEARCH</span>
          <button class="reset-btn" (click)="clear()">Reset All</button>
        </div>

        <!-- Live Filter Search -->
        <div class="filter-group">
          <label class="filter-label">Search Keywords</label>
          <div class="search-field-wrap">
            <input
              class="form-control"
              [(ngModel)]="term"
              (ngModelChange)="onTermChange($event)"
              placeholder="Title, author, ISBN…"
              [attr.aria-label]="'Search books'"
            />
          </div>
          <div class="translit-hint">
            <span class="hint-icon">💡</span>
            <span>Search in Tamil (பொன்னியின்) or Latin script.</span>
          </div>
        </div>

        <!-- Recent searches -->
        <div class="recent-box" *ngIf="recentSearches().length">
          <div class="recent-head">
            <span class="recent-label">RECENT</span>
            <button class="recent-clear" (click)="clearRecent()" title="Clear recent searches">✕</button>
          </div>
          <div class="recent-pills">
            <button *ngFor="let r of recentSearches()" class="recent-pill-btn" (click)="applyRecent(r)">
              {{r}}
            </button>
          </div>
        </div>

        <!-- Category Dropdown -->
        <div class="filter-group">
          <label class="filter-label">Category</label>
          <select class="form-control custom-select" [(ngModel)]="category" (change)="apply()">
            <option>All</option>
            <option *ngFor="let x of categories">{{x}}</option>
          </select>
        </div>

        <!-- Language Dropdown -->
        <div class="filter-group">
          <label class="filter-label">Language</label>
          <select class="form-control custom-select" [(ngModel)]="language" (change)="apply()">
            <option>All</option>
            <option>Tamil</option>
            <option>English</option>
            <option>Malayalam</option>
            <option>Hindi</option>
          </select>
        </div>

        <!-- Price range -->
        <div class="filter-group">
          <label class="filter-label">Price Bracket</label>
          <select class="form-control custom-select" [(ngModel)]="price" (change)="apply()">
            <option value="all">All Prices</option>
            <option value="under200">Under ₹200</option>
            <option value="200-400">₹200 – ₹400</option>
            <option value="over400">Above ₹400</option>
          </select>
        </div>

        <div class="diaspora-note">
          <b>Diaspora Postal Dispatch</b>
          <p>We deliver globally to Singapore, Malaysia, USA, UK, UAE and Sri Lanka with careful archival packaging.</p>
        </div>
      </div>
    </aside>

    <!-- ═══ RESULTS SECTION ═══ -->
    <section class="results-section">
      <!-- Search term banner -->
      <div class="active-search-alert" *ngIf="term.trim()">
        <span>Showing results for: <strong>"{{term.trim()}}"</strong></span>
        <button class="clear-query-btn" (click)="term = ''; apply()">✕ Clear</button>
      </div>

      <!-- Spelling suggestion -->
      <div class="spelling-alert" *ngIf="spellSuggestion()">
        <span>Did you mean:</span>
        <button class="spell-suggest-btn" (click)="applySpelling()">{{spellSuggestion()}}</button>?
      </div>

      <!-- Results Toolbar -->
      <div class="results-toolbar">
        <div class="results-stats">
          <span>Showing <b>{{filtered.length}}</b> book{{filtered.length !== 1 ? 's' : ''}}</span>
        </div>
        <div class="sort-wrapper">
          <label class="sort-label">Sort by:</label>
          <select class="form-control sort-select" [(ngModel)]="sort" (change)="apply()">
            <option value="featured">Featured & Curated</option>
            <option value="price-low">Price: Low to High</option>
            <option value="price-high">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
          </select>
        </div>
      </div>

      <!-- Results Grid -->
      <div class="grid-books-catalog" *ngIf="filtered.length">
        <app-book-card *ngFor="let b of filtered" [book]="b"/>
      </div>

      <!-- Empty State -->
      <div class="catalog-empty" *ngIf="!filtered.length">
        <div class="empty-icon-wrap">📚</div>
        <h2 class="empty-heading">No books found for "{{term || category}}"</h2>
        <p class="empty-subtext">Try refining your search keyword, exploring our broad genres, or requesting a special print.</p>
        <div class="empty-suggestions">
          <a routerLink="/books" [queryParams]="{category:'Tamil Fiction'}" class="btn btn-outline btn-sm">Tamil Fiction</a>
          <a routerLink="/books" [queryParams]="{category:'Children'}" class="btn btn-outline btn-sm">Children's Books</a>
          <a routerLink="/contact" class="btn btn-gold btn-sm">Request a Book 📬</a>
        </div>
      </div>

      <!-- SEO Literary Content Block -->
      <section class="seo-literary-box modern-card">
        <h3>Curated Tamil & World Literature at BookHaven</h3>
        <p>BookHaven preserves and promotes over 73,000+ timeless titles spanning classical Sangam poetry, historic Chola epics by Kalki Krishnamurthy, modern realism by Sundara Ramaswamy, and celebrated international translations. Direct publisher prints guaranteed.</p>
        <div class="seo-links-row">
          <span class="seo-tag">Trending:</span>
          <a routerLink="/books" [queryParams]="{q:'Ponniyin Selvan'}">Ponniyin Selvan 5 Volumes</a> ·
          <a routerLink="/books" [queryParams]="{q:'Thirukkural'}">Thirukkural Bilingual</a> ·
          <a routerLink="/books" [queryParams]="{category:'Historical Fiction'}">Chola Dynasty Novels</a> ·
          <a routerLink="/books" [queryParams]="{q:'Sundara Ramaswamy'}">Sundara Ramaswamy Works</a> ·
          <a routerLink="/books" [queryParams]="{language:'Tamil'}">Modern Tamil Poetry</a>
        </div>
      </section>
    </section>
  </div>
</main>
`,
  styles: [`
.catalog-page {
  padding-top: 24px;
  padding-bottom: 72px;
}

/* Breadcrumb */
.catalog-crumb {
  font-size: 11.5px;
  color: var(--muted);
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 20px;
}
.catalog-crumb a {
  color: var(--forest);
  text-decoration: none;
  font-weight: 500;
}
.catalog-crumb a:hover { color: var(--terra); }
.crumb-sep { color: #d0c5b6; }
.crumb-current { color: var(--gold-dark); font-weight: 700; }

/* Page Header */
.catalog-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  border-bottom: 1px solid var(--line);
  padding-bottom: 24px;
  margin-bottom: 32px;
  flex-wrap: wrap;
  gap: 16px;
}
.head-desc {
  font-size: 13.5px;
  color: #63675f;
  margin-top: 4px;
}
.count-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  border-radius: var(--radius-pill);
  background: #ffffff;
  border: 1px solid var(--line);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: .08em;
  color: var(--forest);
  box-shadow: 0 1px 3px rgba(0,0,0,0.02);
}
.count-num {
  font-family: 'Playfair Display', serif;
  font-size: 16px;
  color: var(--terra);
}

/* Layout Grid */
.catalog-layout {
  display: grid;
  grid-template-columns: 260px 1fr;
  gap: 36px;
}

/* Filters Sidebar */
.filters-card {
  padding: 24px;
  background: #ffffff;
}
.filter-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--line);
  margin-bottom: 20px;
}
.filter-heading {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: .12em;
  color: var(--forest);
}
.reset-btn {
  background: none;
  border: none;
  font-size: 11px;
  font-weight: 700;
  color: var(--terra);
  cursor: pointer;
  text-decoration: underline;
}
.filter-group {
  margin-bottom: 20px;
}
.filter-label {
  display: block;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--ink-secondary);
  margin-bottom: 7px;
  letter-spacing: .02em;
}
.translit-hint {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: 11px;
  color: #7a756c;
  background: #fbf7ee;
  padding: 8px 10px;
  border-radius: 4px;
  border-left: 2.5px solid var(--gold);
  margin-top: 8px;
  line-height: 1.4;
}
.hint-icon { font-size: 12px; }

/* Recent Searches */
.recent-box {
  margin-bottom: 20px;
  padding-bottom: 16px;
  border-bottom: 1px dashed #e8dfd2;
}
.recent-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}
.recent-label {
  font-size: 9.5px;
  font-weight: 800;
  letter-spacing: .12em;
  color: var(--muted);
}
.recent-clear {
  border: none;
  background: none;
  color: var(--muted);
  cursor: pointer;
  font-size: 11px;
}
.recent-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.recent-pill-btn {
  padding: 4px 10px;
  border-radius: 12px;
  border: 1px solid var(--line);
  background: #fcf9f4;
  font-size: 11px;
  color: var(--forest);
  cursor: pointer;
  transition: all .2s;
}
.recent-pill-btn:hover {
  background: var(--forest);
  color: #fff;
  border-color: var(--forest);
}

.diaspora-note {
  background: #f9f5ed;
  border: 1px solid #ebdccb;
  border-radius: 6px;
  padding: 14px;
  margin-top: 24px;
  font-size: 11px;
  color: var(--forest);
}
.diaspora-note b { display: block; margin-bottom: 4px; }
.diaspora-note p { color: #666a62; line-height: 1.5; margin: 0; }

/* Results Section */
.results-section { min-width: 0; }

.active-search-alert {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1e40af;
  padding: 10px 16px;
  font-size: 12.5px;
  border-radius: var(--radius-sm);
  margin-bottom: 18px;
}
.clear-query-btn {
  background: none;
  border: none;
  color: #1e40af;
  font-weight: 700;
  cursor: pointer;
  font-size: 11px;
}

.spelling-alert {
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #92400e;
  padding: 10px 16px;
  font-size: 12.5px;
  border-radius: var(--radius-sm);
  margin-bottom: 18px;
}
.spell-suggest-btn {
  border: none;
  background: none;
  color: var(--terra);
  font-weight: 800;
  font-size: 13px;
  text-decoration: underline;
  cursor: pointer;
}

.results-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--line);
}
.results-stats {
  font-size: 12.5px;
  color: #63675f;
}
.sort-wrapper {
  display: flex;
  align-items: center;
  gap: 8px;
}
.sort-label {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--muted);
}
.sort-select {
  width: 180px;
  padding: 8px 12px;
  font-size: 12px;
}

.grid-books-catalog {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 26px;
}

/* Empty State */
.catalog-empty {
  text-align: center;
  padding: 64px 24px;
  background: #ffffff;
  border-radius: var(--radius-md);
  border: 1px solid var(--line);
}
.empty-icon-wrap { font-size: 64px; margin-bottom: 16px; }
.empty-heading { font: 700 24px 'Playfair Display', serif; color: var(--forest); margin-bottom: 8px; }
.empty-subtext { font-size: 14px; color: #666a62; max-width: 460px; margin: 0 auto 24px; line-height: 1.6; }
.empty-suggestions { display: flex; justify-content: center; gap: 12px; flex-wrap: wrap; }

/* SEO Block */
.seo-literary-box {
  margin-top: 54px;
  padding: 28px;
  background: #fbf7ee;
  border-left: 3px solid var(--gold);
}
.seo-literary-box h3 { font: 700 18px 'Playfair Display'; color: var(--forest); margin-bottom: 8px; }
.seo-literary-box p { font-size: 13px; color: #63675f; line-height: 1.75; margin-bottom: 14px; }
.seo-links-row { font-size: 11.5px; color: #7a7e76; }
.seo-tag { font-weight: 700; color: var(--forest); margin-right: 4px; }
.seo-links-row a { color: var(--terra); text-decoration: none; font-weight: 600; }
.seo-links-row a:hover { text-decoration: underline; }

@media (max-width: 960px) {
  .catalog-layout { grid-template-columns: 1fr; }
  .grid-books-catalog { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 560px) {
  .grid-books-catalog { grid-template-columns: 1fr; }
  .results-toolbar { flex-direction: column; align-items: flex-start; gap: 10px; }
}
  `]
})
export class CatalogComponent implements OnInit {
  private svc = inject(BookService);
  private route = inject(ActivatedRoute);
  private titleService = inject(Title);
  private meta = inject(Meta);

  term = '';
  category = 'All';
  language = 'All';
  price = 'all';
  sort = 'featured';
  filtered: Book[] = [];
  spellSuggestion = signal<string | null>(null);
  recentSearches = signal<string[]>([]);

  categories: string[] = [];

  ngOnInit() {
    this.loadRecent();
    this.svc.getCategories().subscribe({
      next: (cats) => {
        if (cats?.length) {
          this.categories = cats.map(c => c.name);
        }
      },
      error: () => {}
    });

    this.route.queryParamMap.subscribe(p => {
      this.category = p.get('category') || 'All';
      this.term = p.get('q') || '';
      this.sort = p.get('sort') || 'featured';
      this.apply();
      if (this.term.trim()) {
        this.spellSuggestion.set(getSuggestion(this.term));
      }
    });
  }

  onTermChange(val: string) {
    this.apply();
    this.spellSuggestion.set(val.trim() ? getSuggestion(val) : null);
  }

  apply() {
    this.filtered = this.svc.search(this.term, this.category, this.language, this.sort)
      .filter(b =>
        this.price === 'all' ||
        (this.price === 'under200' && b.price < 200) ||
        (this.price === '200-400' && b.price >= 200 && b.price <= 400) ||
        (this.price === 'over400' && b.price > 400)
      );
    if (this.term.trim()) {
      this.saveRecent(this.term.trim());
    }

    const pageTitle = this.category !== 'All'
      ? `${this.category} Books | BookHaven`
      : (this.term.trim() ? `"${this.term.trim()}" Search Results | BookHaven` : 'Tamil & World Literature Books Catalogue | BookHaven');
    this.titleService.setTitle(pageTitle);
    this.meta.updateTag({ name: 'description', content: `Browse our curated collection of ${this.category !== 'All' ? this.category : 'Tamil & World literature'} books. Fast shipping across India and international diaspora delivery.` });
    this.meta.updateTag({ property: 'og:title', content: pageTitle });
    this.meta.updateTag({ property: 'og:type', content: 'website' });
    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
  }

  applySpelling() {
    const s = this.spellSuggestion();
    if (s) { this.term = s; this.spellSuggestion.set(null); this.apply(); }
  }

  applyRecent(term: string) {
    this.term = term; this.apply();
    this.spellSuggestion.set(getSuggestion(term));
  }

  clear() {
    this.term = ''; this.category = 'All'; this.language = 'All';
    this.price = 'all'; this.sort = 'featured';
    this.spellSuggestion.set(null);
    this.apply();
  }

  private saveRecent(term: string) {
    let recent = this.getStored();
    recent = [term, ...recent.filter(r => r.toLowerCase() !== term.toLowerCase())].slice(0, MAX_RECENT);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(recent)); } catch {}
    this.recentSearches.set(recent);
  }

  private loadRecent() {
    this.recentSearches.set(this.getStored());
  }

  private getStored(): string[] {
    try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); } catch { return []; }
  }

  clearRecent() {
    try { localStorage.removeItem(RECENT_KEY); } catch {}
    this.recentSearches.set([]);
  }
}
