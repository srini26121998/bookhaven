import { Component, Input, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Book } from '../../../core/models/book.model';
import { BookCardComponent } from '../book-card/book-card.component';

@Component({
  selector: 'app-shelf-carousel',
  standalone: true,
  imports: [CommonModule, RouterLink, BookCardComponent],
  template: `
<section class="shelf-wrapper">
  <div class="shelf-header">
    <div class="title-group">
      <div class="shelf-eyebrow">CURATED COLLECTION</div>
      <h2 class="shelf-title">{{title}}</h2>
      <div class="gold-accent-line"></div>
    </div>
    <a [routerLink]="viewAllLink" class="shelf-view-all">
      <span>Explore All</span>
      <svg class="arrow-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
        <line x1="5" y1="12" x2="19" y2="12"></line>
        <polyline points="12 5 19 12 12 19"></polyline>
      </svg>
    </a>
  </div>

  @if (books && books.length > 0) {
    <div class="carousel-container">
      <button class="nav-arrow nav-left" (click)="scrollLeft()" aria-label="Scroll left">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="15 18 9 12 15 6"></polyline></svg>
      </button>

      <div class="carousel-track" #track>
        <div class="carousel-cell" *ngFor="let b of books">
          <app-book-card [book]="b"/>
        </div>
      </div>

      <button class="nav-arrow nav-right" (click)="scrollRight()" aria-label="Scroll right">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"></polyline></svg>
      </button>
    </div>
  } @else {
    <div class="shelf-empty-state" role="status">
      <span class="shelf-empty-icon" aria-hidden="true">📚</span>
      <p class="shelf-empty-title">{{ emptyMessage }}</p>
      <small class="shelf-empty-sub">No titles are currently listed in this collection.</small>
    </div>
  }
</section>
`,
  styles: [`
.shelf-wrapper {
  margin: 52px 0;
  position: relative;
}
.shelf-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 24px;
  border-bottom: 1px solid var(--line);
  padding-bottom: 14px;
}
.title-group {
  display: flex;
  flex-direction: column;
}
.shelf-eyebrow {
  font-size: 10px;
  font-weight: 800;
  letter-spacing: .15em;
  color: var(--gold-dark);
  text-transform: uppercase;
  margin-bottom: 4px;
}
.shelf-title {
  font: 700 clamp(24px, 3vw, 32px)/1.15 'Playfair Display', Georgia, serif;
  color: var(--forest);
  margin: 0;
  letter-spacing: -0.01em;
}
.gold-accent-line {
  height: 2px;
  width: 42px;
  background: var(--gold);
  border-radius: 2px;
  margin-top: 6px;
}
.shelf-view-all {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
  color: var(--forest);
  letter-spacing: .04em;
  text-decoration: none;
  padding: 6px 14px;
  border-radius: var(--radius-pill);
  background: #ffffff;
  border: 1px solid var(--line);
  transition: all .25s ease;
  box-shadow: 0 1px 3px rgba(0,0,0,0.03);
}
.shelf-view-all:hover {
  background: var(--forest);
  color: #ffffff;
  border-color: var(--forest);
  transform: translateX(2px);
}
.arrow-svg {
  width: 14px;
  height: 14px;
  transition: transform .2s ease;
}
.shelf-view-all:hover .arrow-svg {
  transform: translateX(3px);
}
.carousel-container {
  position: relative;
}
.carousel-track {
  display: flex;
  gap: 22px;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  -webkit-overflow-scrolling: touch;
  padding: 10px 4px 24px;
  scrollbar-width: none;
}
.carousel-track::-webkit-scrollbar { display: none; }
.carousel-cell {
  min-width: 215px;
  max-width: 215px;
  scroll-snap-align: start;
  flex-shrink: 0;
}
.nav-arrow {
  position: absolute;
  top: 48%;
  transform: translateY(-50%);
  width: 42px;
  height: 42px;
  border-radius: 50%;
  border: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(8px);
  color: var(--forest);
  cursor: pointer;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 14px rgba(23, 51, 41, 0.12);
  transition: all .25s cubic-bezier(0.16, 1, 0.3, 1);
}
.nav-arrow svg {
  width: 18px;
  height: 18px;
}
.nav-arrow:hover {
  background: var(--forest);
  color: #ffffff;
  border-color: var(--forest);
  transform: translateY(-50%) scale(1.08);
  box-shadow: 0 6px 20px rgba(23, 51, 41, 0.2);
}
.nav-left { left: -18px; }
.nav-right { right: -18px; }

.shelf-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 36px 20px;
  background: #ffffff;
  border: 1px dashed var(--line);
  border-radius: var(--radius-md);
  color: var(--muted);
}
.shelf-empty-icon {
  font-size: 28px;
  margin-bottom: 8px;
  opacity: 0.85;
}
.shelf-empty-title {
  font: 700 16px 'Playfair Display', Georgia, serif;
  color: var(--forest);
  margin: 0 0 4px;
}
.shelf-empty-sub {
  font-size: 12.5px;
  color: var(--muted);
}

@media (max-width: 768px) {
  .carousel-cell { min-width: 175px; max-width: 175px; }
  .nav-arrow { display: none; }
  .shelf-wrapper { margin: 38px 0; }
}
  `]
})
export class ShelfCarouselComponent {
  @Input() title = '';
  @Input() books: Book[] = [];
  @Input() viewAllLink = '/books';
  @Input() emptyMessage = 'No data available';
  @ViewChild('track') track!: ElementRef<HTMLDivElement>;

  scrollLeft() {
    this.track.nativeElement.scrollBy({ left: -460, behavior: 'smooth' });
  }
  scrollRight() {
    this.track.nativeElement.scrollBy({ left: 460, behavior: 'smooth' });
  }
}
