import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { BookService } from '../../core/services/book.service';

interface DirectoryEntry {
  id: number;
  slug?: string;
  initial: string;
  tamilInitial: string;
  name: string;
  nameTamil?: string;
  note: string;
  bookCount: number;
  notable: string[];
  type: 'Author' | 'Publisher';
  photo: string;
}

@Component({
  selector: 'app-discovery',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  template: `
<main class="container discover-page">
  <!-- PAGE HEADER -->
  <div class="discover-head">
    <div class="eyebrow">A–Z DIRECTORY & CATALOGUE EXPLORER</div>
    <h1 class="page-title">{{ kind }} worth knowing.</h1>
    <p class="muted">Follow the voices, thinkers, and independent publishing houses shaping the Tamil and global reading world.</p>
  </div>

  <!-- MODE TABS & LIVE SEARCH -->
  <div class="discover-controls">
    <div class="kind-tabs">
      <button [class.active]="kind === 'Authors'" (click)="setKind('Authors')">Authors ({{ authorList.length }})</button>
      <button [class.active]="kind === 'Publishers'" (click)="setKind('Publishers')">Publishers ({{ publisherList.length }})</button>
    </div>
    <div class="search-box">
      <span class="search-icon">🔍</span>
      <input [(ngModel)]="searchTerm" placeholder="Search {{ kind.toLowerCase() }} by name..." />
    </div>
  </div>

  <!-- BILINGUAL A-Z JUMP BAR (FE-02 STEP 6) -->
  <div class="jump-bars">
    <div class="jump-row tamil-jump">
      <span class="jump-label">தமிழ்:</span>
      <button (click)="filterLetter('')" [class.active]="activeLetter === ''">அனைத்தும்</button>
      @for (l of tamilLetters; track l) {
        <button (click)="filterLetter(l)" [class.active]="activeLetter === l">{{ l }}</button>
      }
    </div>
    <div class="jump-row latin-jump">
      <span class="jump-label">A–Z:</span>
      <button (click)="filterLetter('')" [class.active]="activeLetter === ''">All</button>
      @for (l of latinLetters; track l) {
        <button (click)="filterLetter(l)" [class.active]="activeLetter === l">{{ l }}</button>
      }
    </div>
  </div>

  <!-- DIRECTORY GRID -->
  @if (filteredList.length > 0) {
    <div class="directory-grid">
      @for (entry of filteredList; track entry.id) {
        <div class="directory-card">
          <div class="card-cover-bar">
            <div class="entry-avatar">
              <span>{{ entry.tamilInitial || entry.initial }}</span>
            </div>
            <span class="book-badge">{{ entry.bookCount }} titles</span>
          </div>

          <div class="entry-content">
            <h3 class="entry-name">{{ entry.nameTamil || entry.name }}</h3>
            @if (entry.nameTamil) {
              <div class="entry-sub">{{ entry.name }}</div>
            }
            <p class="entry-note">{{ entry.note }}</p>

            <div class="notable-block">
              <span class="notable-label">Notable Works:</span>
              <div class="notable-chips">
                @for (n of entry.notable; track n) {
                  <span class="chip-item">{{ n }}</span>
                }
              </div>
            </div>

            <div class="entry-footer">
              <a [routerLink]="kind === 'Authors' ? ['/authors', entry.slug || 'kalki'] : ['/publishers', entry.slug || 'kalachuvadu']" class="explore-link">
                View profile & books ↗
              </a>
            </div>
          </div>
        </div>
      }
    </div>
  } @else {
    <div class="empty-results">
      <div class="empty-icon">📖</div>
      <h3>No {{ kind.toLowerCase() }} found under '{{ activeLetter || searchTerm }}'</h3>
      <p>Try clicking "All" on the jump bar or clearing your search filter.</p>
      <button class="btn btn-sm btn-outline" (click)="resetFilters()">Clear Filters</button>
    </div>
  }
</main>
`,
  styles: [`
    .discover-page { padding: 45px 0 65px; }
    .discover-head { margin-bottom: 28px; border-bottom: 1px solid var(--line); padding-bottom: 20px; }
    .discover-controls { display: flex; justify-content: space-between; align-items: center; gap: 16px; margin-bottom: 22px; flex-wrap: wrap; }
    .kind-tabs { display: flex; gap: 10px; }
    .kind-tabs button { border: 1px solid var(--line); background: #fff; padding: 10px 18px; border-radius: 4px; font-weight: 700; font-size: 13px; color: var(--forest); cursor: pointer; transition: all .2s; }
    .kind-tabs button.active { background: var(--forest); color: #fff; border-color: var(--forest); }
    .search-box { display: flex; align-items: center; background: #fff; border: 1px solid var(--line); border-radius: 4px; padding: 0 12px; width: min(100%, 320px); }
    .search-icon { font-size: 14px; color: var(--muted); margin-right: 8px; }
    .search-box input { border: none; outline: none; padding: 10px 0; font-size: 12px; width: 100%; color: var(--ink); }

    .jump-bars { background: #faf8f5; border: 1px solid var(--line); border-radius: 6px; padding: 14px 18px; margin-bottom: 32px; display: flex; flex-direction: column; gap: 10px; }
    .jump-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .jump-label { font-size: 11px; font-weight: 700; color: var(--forest); min-width: 45px; }
    .jump-row button { border: none; background: transparent; padding: 4px 8px; font-size: 11px; border-radius: 3px; cursor: pointer; color: var(--forest); }
    .jump-row button:hover { background: rgba(36,61,53,0.08); }
    .jump-row button.active { background: var(--terra); color: #fff; font-weight: 700; }

    .directory-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 24px; }
    .directory-card { background: #fff; border: 1px solid var(--line); border-radius: 6px; overflow: hidden; display: flex; flex-direction: column; transition: transform .2s, box-shadow .2s; }
    .directory-card:hover { transform: translateY(-3px); box-shadow: var(--shadow-md); }
    .card-cover-bar { background: var(--forest); padding: 24px 18px 18px; position: relative; display: flex; justify-content: space-between; align-items: flex-start; }
    .entry-avatar { width: 52px; height: 52px; border-radius: 50%; background: var(--gold); color: var(--forest); display: grid; place-items: center; font: 700 24px 'Playfair Display'; border: 2px solid #fff; }
    .book-badge { background: rgba(255,255,255,0.2); color: #fff; font-size: 10px; font-weight: 700; padding: 3px 8px; border-radius: 12px; }
    .entry-content { padding: 18px; display: flex; flex-direction: column; flex: 1; }
    .entry-name { font: 600 18px 'Playfair Display'; color: var(--forest); margin: 0 0 2px; }
    .entry-sub { font-size: 11px; color: var(--muted); margin-bottom: 8px; }
    .entry-note { font-size: 12px; color: var(--muted); line-height: 1.5; margin-bottom: 14px; }
    .notable-block { margin-top: auto; padding-top: 10px; border-top: 1px solid var(--line); }
    .notable-label { font-size: 9px; text-transform: uppercase; font-weight: 700; color: var(--muted); letter-spacing: .08em; display: block; margin-bottom: 6px; }
    .notable-chips { display: flex; flex-wrap: wrap; gap: 4px; }
    .chip-item { font-size: 10px; background: #faf8f5; border: 1px solid var(--line); padding: 2px 6px; border-radius: 2px; color: var(--forest); }
    .entry-footer { margin-top: 16px; padding-top: 10px; }
    .explore-link { font-size: 11px; font-weight: 700; color: var(--terra); text-decoration: none; border-bottom: 1px solid var(--gold); padding-bottom: 2px; }
    .explore-link:hover { color: var(--forest); }

    .empty-results { text-align: center; padding: 60px 20px; background: #fff; border: 1px solid var(--line); border-radius: 6px; }
    .empty-icon { font-size: 40px; margin-bottom: 10px; }
    .empty-results h3 { font: 600 22px 'Playfair Display'; color: var(--forest); }
    .empty-results p { font-size: 12px; color: var(--muted); margin-bottom: 16px; }

    @media (max-width: 1024px) {
      .directory-grid { grid-template-columns: repeat(3, 1fr); }
    }
    @media (max-width: 760px) {
      .directory-grid { grid-template-columns: repeat(2, 1fr); gap: 14px; }
      .discover-controls { flex-direction: column; align-items: stretch; }
      .search-box { width: 100%; }
    }
    @media (max-width: 480px) {
      .directory-grid { grid-template-columns: 1fr; }
    }
  `]
})
export class DiscoveryComponent implements OnInit {
  private route = inject(ActivatedRoute);

  kind: 'Authors' | 'Publishers' = 'Authors';
  searchTerm = '';
  activeLetter = '';

  tamilLetters = ['அ', 'ஆ', 'இ', 'உ', 'எ', 'க', 'ச', 'த', 'ந', 'ப', 'ம', 'வ'];
  latinLetters = ['A', 'B', 'C', 'D', 'E', 'H', 'K', 'M', 'P', 'R', 'S', 'T', 'U', 'Y'];

  authorList: DirectoryEntry[] = [];
  publisherList: DirectoryEntry[] = [];

  private bookService = inject(BookService);

  ngOnInit() {
    this.route.data.subscribe(d => {
      if (d['kind']) this.kind = d['kind'];
      else if (location.pathname.includes('publisher')) this.kind = 'Publishers';
    });

    this.bookService.getAuthors().subscribe({
      next: (authors) => {
        if (authors?.length) {
          this.authorList = authors.map(a => ({
            id: a.id,
            slug: a.slug,
            initial: (a.name || 'A').slice(0, 1).toUpperCase(),
            tamilInitial: (a.name || 'A').slice(0, 1),
            name: a.name,
            note: a.biography || '',
            bookCount: a.bookCount || 0,
            notable: [],
            type: 'Author' as const,
            photo: ''
          }));
        }
      },
      error: () => {}
    });

    this.bookService.getPublishers().subscribe({
      next: (publishers) => {
        if (publishers?.length) {
          this.publisherList = publishers.map(p => ({
            id: p.id,
            slug: p.slug,
            initial: (p.name || 'P').slice(0, 1).toUpperCase(),
            tamilInitial: (p.name || 'P').slice(0, 1),
            name: p.name,
            note: p.description || '',
            bookCount: p.bookCount || 0,
            notable: [],
            type: 'Publisher' as const,
            photo: p.logoUrl || ''
          }));
        }
      },
      error: () => {}
    });
  }

  setKind(kind: 'Authors' | 'Publishers') {
    this.kind = kind;
    this.resetFilters();
  }

  filterLetter(letter: string) {
    this.activeLetter = letter;
  }

  resetFilters() {
    this.searchTerm = '';
    this.activeLetter = '';
  }

  get filteredList(): DirectoryEntry[] {
    const list = this.kind === 'Authors' ? this.authorList : this.publisherList;
    const q = this.searchTerm.trim().toLowerCase();
    const l = this.activeLetter;

    return list.filter(item => {
      const matchSearch = !q || (
        item.name.toLowerCase().includes(q) ||
        (item.nameTamil && item.nameTamil.toLowerCase().includes(q)) ||
        item.note.toLowerCase().includes(q)
      );

      const matchLetter = !l || (
        item.name.toUpperCase().startsWith(l) ||
        item.initial === l ||
        (item.nameTamil && item.nameTamil.startsWith(l)) ||
        item.tamilInitial === l
      );

      return matchSearch && matchLetter;
    });
  }
}
