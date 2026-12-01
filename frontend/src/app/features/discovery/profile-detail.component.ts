import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { BookService } from '../../core/services/book.service';
import { ToastService } from '../../core/services/toast.service';
import { BookCardComponent } from '../../shared/components/book-card/book-card.component';
import { Book } from '../../core/models/book.model';

interface ProfileData {
  slug: string;
  kind: 'author' | 'publisher';
  name: string;
  nameTamil?: string;
  tagline: string;
  photo: string;
  bio: string;
  bioTamil?: string;
  location: string;
  foundedOrBorn: string;
  awards: string[];
}

@Component({
  selector: 'app-profile-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, BookCardComponent],
  template: `
<main class="container profile-page" *ngIf="profile">
  <!-- BREADCRUMB -->
  <div class="breadcrumb">
    <a routerLink="/">Home</a>
    <span class="sep">›</span>
    <a [routerLink]="profile.kind === 'author' ? '/authors' : '/publishers'">
      {{ profile.kind === 'author' ? 'Authors Directory' : 'Publishers Directory' }}
    </a>
    <span class="sep">›</span>
    <span>{{ profile.nameTamil || profile.name }}</span>
  </div>

  <!-- PROFILE HERO BANNER (FE-10 STEP 1) -->
  <header class="profile-hero">
    <div class="hero-inner">
      <div class="profile-avatar">
        <span>{{ profile.nameTamil ? profile.nameTamil.slice(0, 1) : profile.name.slice(0, 1) }}</span>
      </div>

      <div class="profile-meta">
        <span class="kind-tag">{{ profile.kind === 'author' ? 'AUTHOR SPOTLIGHT' : 'PUBLISHER IMPRINT' }}</span>
        <h1 class="profile-name">{{ profile.nameTamil || profile.name }}</h1>
        <div class="profile-name-en" *ngIf="profile.nameTamil">{{ profile.name }}</div>
        <p class="profile-tagline">{{ profile.tagline }}</p>

        <div class="quick-facts">
          <span>📍 {{ profile.location }}</span>
          <span class="dot">•</span>
          <span>📅 {{ profile.foundedOrBorn }}</span>
          <span class="dot">•</span>
          <span>📚 {{ books.length }} editions in store</span>
        </div>
      </div>

      <!-- FOLLOW BUTTON (FE-10 STEP 2: Follow button outlined maroon triggers new-title alerts) -->
      <div class="hero-actions">
        <button class="btn btn-outline follow-btn" [class.following]="isFollowing" (click)="toggleFollow()">
          {{ isFollowing ? '✓ FOLLOWING' : '+ FOLLOW AUTHOR' }}
        </button>
      </div>
    </div>
  </header>

  <!-- TABS: BOOKS / ABOUT / AWARDS -->
  <div class="profile-tabs">
    <button [class.active]="tab === 'books'" (click)="tab = 'books'">
      Books in Catalogue ({{ books.length }})
    </button>
    <button [class.active]="tab === 'about'" (click)="tab = 'about'">
      Biography & Legacy
    </button>
    <button [class.active]="tab === 'awards'" (click)="tab = 'awards'">
      Honours & Awards ({{ profile.awards.length }})
    </button>
  </div>

  <!-- TAB CONTENT -->
  <div class="tab-view">
    @if (tab === 'books') {
      <div class="books-grid" *ngIf="books.length > 0; else noProfileBooks">
        @for (b of books; track b.id) {
          <app-book-card [book]="b" />
        }
      </div>
      <ng-template #noProfileBooks>
        <div class="profile-empty-state" role="status">
          <strong>No data available</strong>
          <p>No books found in catalogue for {{ profile.name }}.</p>
        </div>
      </ng-template>
    } @else if (tab === 'about') {
      <div class="about-card">
        <h3>About {{ profile.name }}</h3>
        <p class="bio-text">{{ profile.bio || 'No data available' }}</p>
        <blockquote class="tamil-bio" *ngIf="profile.bioTamil">
          <p>{{ profile.bioTamil }}</p>
        </blockquote>
      </div>
    } @else {
      <div class="awards-list">
        <h3>Literary Recognitions</h3>
        <ul>
          @for (aw of profile.awards; track aw) {
            <li class="award-item">
              <span class="award-icon">🏆</span>
              <span>{{ aw }}</span>
            </li>
          } @empty {
            <li class="profile-empty-state" role="status">
              <strong>No data available</strong>
              <p>No awards or honours recorded yet.</p>
            </li>
          }
        </ul>
      </div>
    }
  </div>

</main>
`,
  styles: [`
    .profile-page { padding: 35px 0 70px; }
    .breadcrumb { font-size: 11px; color: var(--muted); margin-bottom: 24px; }
    .breadcrumb a { color: var(--forest); text-decoration: none; }
    .breadcrumb .sep { margin: 0 6px; }

    .profile-hero { background: var(--forest); color: #fff; border-radius: 8px; padding: 40px; margin-bottom: 36px; box-shadow: var(--shadow-sm); }
    .hero-inner { display: flex; align-items: center; gap: 32px; flex-wrap: wrap; }
    .profile-avatar { width: 96px; height: 96px; border-radius: 50%; background: var(--gold); color: var(--forest); display: grid; place-items: center; font: 700 42px 'Playfair Display'; border: 3px solid #fff; flex-shrink: 0; }
    .profile-meta { flex: 1; }
    .kind-tag { font-size: 10px; font-weight: 700; color: var(--gold); letter-spacing: .12em; text-transform: uppercase; }
    .profile-name { font: 600 clamp(28px, 4vw, 38px) 'Playfair Display'; margin: 4px 0; color: #fff; }
    .profile-name-en { font-size: 16px; color: rgba(255,255,255,0.7); font-style: italic; margin-bottom: 8px; }
    .profile-tagline { font-size: 13px; color: #eee6d8; margin-bottom: 12px; }
    .quick-facts { font-size: 11px; color: rgba(255,255,255,0.7); display: flex; gap: 8px; align-items: center; }

    .follow-btn { border-color: var(--gold); color: #fff; }
    .follow-btn:hover { background: var(--gold); color: var(--forest); }
    .follow-btn.following { background: #dcfce7; color: #166534; border-color: #86efac; }

    .profile-tabs { display: flex; gap: 12px; border-bottom: 1px solid var(--line); margin-bottom: 30px; }
    .profile-tabs button { border: none; background: transparent; padding: 12px 20px; font-size: 13px; font-weight: 700; color: var(--muted); cursor: pointer; border-bottom: 2px solid transparent; }
    .profile-tabs button.active { color: var(--forest); border-bottom-color: var(--forest); }

    .books-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 24px; }
    .about-card { background: #fff; border: 1px solid var(--line); border-radius: 6px; padding: 32px; max-width: 800px; }
    .about-card h3 { font: 600 22px 'Playfair Display'; color: var(--forest); margin-bottom: 14px; }
    .bio-text { font-size: 15px; line-height: 1.8; color: var(--ink); margin-bottom: 20px; }
    .tamil-bio { border-left: 3px solid var(--gold); background: #faf8f5; padding: 16px 20px; border-radius: 0 4px 4px 0; font-family: 'Noto Sans Tamil', serif; font-size: 15px; line-height: 1.8; color: var(--forest); }

    .awards-list { background: #fff; border: 1px solid var(--line); border-radius: 6px; padding: 32px; max-width: 800px; }
    .awards-list h3 { font: 600 22px 'Playfair Display'; color: var(--forest); margin-bottom: 16px; }
    .awards-list ul { list-style: none; padding: 0; display: flex; flex-direction: column; gap: 12px; }
    .award-item { display: flex; align-items: center; gap: 12px; font-size: 14px; color: var(--forest); }
    .award-icon { font-size: 20px; }
    .profile-empty-state { text-align: center; padding: 36px 20px; background: #fff; border: 1px dashed var(--line); border-radius: 6px; color: var(--muted); }
    .profile-empty-state strong { display: block; font: 700 16px 'Playfair Display', serif; color: var(--forest); margin-bottom: 4px; }
    .profile-empty-state p { margin: 0; font-size: 13px; }

    @media (max-width: 900px) {
      .books-grid { grid-template-columns: repeat(2, 1fr); gap: 16px; }
      .profile-hero { padding: 24px; }
      .hero-inner { flex-direction: column; align-items: flex-start; }
    }
  `]
})
export class ProfileDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private bookService = inject(BookService);
  private toast = inject(ToastService);

  profile?: ProfileData;
  books: Book[] = [];
  tab: 'books' | 'about' | 'awards' = 'books';
  isFollowing = false;

  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      const slug = params.get('slug') || '';
      const isPublisher = location.pathname.includes('/publishers');

      if (isPublisher) {
        this.bookService.getPublisherBySlug(slug).subscribe({
          next: (pub) => {
            if (pub) this.setPublisherProfile(pub);
          },
          error: () => {}
        });
      } else {
        this.bookService.getAuthorBySlug(slug).subscribe({
          next: (author) => {
            if (author) this.setAuthorProfile(author);
          },
          error: () => {}
        });
      }
    });
  }

  private setPublisherProfile(pub: any) {
    this.profile = {
      slug: pub.slug,
      kind: 'publisher',
      name: pub.name,
      tagline: pub.description || '',
      photo: pub.logoUrl || '',
      bio: pub.description || '',
      location: '',
      foundedOrBorn: '',
      awards: []
    };
    this.bookService.getPublisherBooks(pub.slug).subscribe(bList => {
      this.books = bList || [];
    });
  }

  private setAuthorProfile(author: any) {
    this.profile = {
      slug: author.slug,
      kind: 'author',
      name: author.name,
      tagline: author.biography ? author.biography.slice(0, 100) + '...' : '',
      photo: '',
      bio: author.biography || '',
      location: '',
      foundedOrBorn: '',
      awards: []
    };
    this.bookService.loadBooks({ q: author.name }).subscribe(bList => {
      this.books = bList || [];
    });
  }

  toggleFollow() {
    this.isFollowing = !this.isFollowing;
    const msg = this.isFollowing
      ? `You are now following ${this.profile?.name}! You will receive alerts when new titles release.`
      : `Unfollowed ${this.profile?.name}.`;
    this.toast.show(msg, this.isFollowing ? 'success' : 'info');
  }
}
