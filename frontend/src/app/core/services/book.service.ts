import { Injectable, signal, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { Book, parseWeightGrams } from '../models/book.model';
import {
  BackendAuthor,
  BackendBookDetail,
  BackendBooksResponse,
  BackendBookSummary,
  BackendCategory,
  BackendHeroSlide,
  BackendHeroSlidesResponse,
  BackendPublisher,
  BackendReviewsResponse
} from '../models/api.model';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class BookService {
  private readonly all = signal<Book[]>([]);
  readonly books = this.all.asReadonly();
  private readonly heroSlidesState = signal<BackendHeroSlide[]>([]);
  readonly heroSlides = this.heroSlidesState.asReadonly();
  private readonly heroSlidesLoadedState = signal(false);
  readonly heroSlidesLoaded = this.heroSlidesLoadedState.asReadonly();
  private readonly maxHeroSlidesState = signal(5);
  readonly maxHeroSlides = this.maxHeroSlidesState.asReadonly();

  constructor(private http: HttpClient) {
    this.refreshCatalog();
    this.refreshHeroSlides();
  }

  refreshCatalog(): void {
    this.loadBooks({ limit: 100 }).subscribe(books => {
      if (books && books.length > 0) {
        this.all.set(books);
      }
    });
  }

  getHeroSlides(): Observable<BackendHeroSlidesResponse> {
    return this.http.get<BackendHeroSlidesResponse>(`${environment.apiUrl}/hero-slides`).pipe(
      catchError(() => of({ items: [], maxSlides: 5 }))
    );
  }

  refreshHeroSlides(): void {
    this.getHeroSlides().subscribe(res => {
      const sorted = [...(res.items || [])].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
      this.heroSlidesState.set(sorted);
      this.maxHeroSlidesState.set(res.maxSlides || 5);
      this.heroSlidesLoadedState.set(true);
    });
  }

  loadBooks(params?: {
    q?: string;
    category?: string;
    language?: string;
    publisher?: string;
    minPricePaise?: number;
    maxPricePaise?: number;
    inStock?: boolean;
    sort?: string;
    page?: number;
    limit?: number;
  }): Observable<Book[]> {
    let httpParams = new HttpParams();
    if (params?.q?.trim()) httpParams = httpParams.set('q', params.q.trim());
    if (params?.category && params.category !== 'All') httpParams = httpParams.set('category', params.category);
    if (params?.language && params.language !== 'All') {
      const code = params.language.toLowerCase().startsWith('ta') ? 'ta' : params.language.toLowerCase().startsWith('en') ? 'en' : params.language.toLowerCase();
      httpParams = httpParams.set('language', code);
    }
    if (params?.publisher) httpParams = httpParams.set('publisher', params.publisher);
    if (params?.minPricePaise !== undefined) httpParams = httpParams.set('minPrice', String(params.minPricePaise));
    if (params?.maxPricePaise !== undefined) httpParams = httpParams.set('maxPrice', String(params.maxPricePaise));
    if (params?.inStock) httpParams = httpParams.set('inStock', 'true');
    if (params?.sort) {
      const sortMap: Record<string, string> = {
        'price-low': 'price_asc',
        'price-high': 'price_desc',
        'price_asc': 'price_asc',
        'price_desc': 'price_desc',
        'newest': 'newest',
        'title': 'title'
      };
      if (sortMap[params.sort]) httpParams = httpParams.set('sort', sortMap[params.sort]);
    }
    if (params?.page) httpParams = httpParams.set('page', String(params.page));
    if (params?.limit) httpParams = httpParams.set('limit', String(params.limit));

    return this.http.get<BackendBooksResponse>(`${environment.apiUrl}/books`, { params: httpParams }).pipe(
      map(res => (res.items || []).map(item => this.mapSummaryToBook(item))),
      tap(books => {
        if (!params?.q && (!params?.category || params.category === 'All') && (!params?.language || params.language === 'All')) {
          if (books.length > 0) this.all.set(books);
        }
      }),
      catchError(() => of([]))
    );
  }

  getBookBySlug(slug: string): Observable<Book | undefined> {
    return this.http.get<BackendBookDetail>(`${environment.apiUrl}/books/${slug}`).pipe(
      map(detail => this.mapDetailToBook(detail)),
      catchError(() => of(undefined))
    );
  }

  getCategories(): Observable<BackendCategory[]> {
    return this.http.get<{ items: BackendCategory[] }>(`${environment.apiUrl}/categories`).pipe(
      map(res => res.items || []),
      catchError(() => of([]))
    );
  }

  getPublishers(): Observable<BackendPublisher[]> {
    return this.http.get<{ items: BackendPublisher[] }>(`${environment.apiUrl}/publishers`).pipe(
      map(res => res.items || []),
      catchError(() => of([]))
    );
  }

  getPublisherBySlug(slug: string): Observable<BackendPublisher | null> {
    return this.http.get<BackendPublisher>(`${environment.apiUrl}/publishers/${slug}`).pipe(
      catchError(() => of(null))
    );
  }

  getPublisherBooks(slug: string, page = 1, limit = 24): Observable<Book[]> {
    const params = new HttpParams().set('page', String(page)).set('limit', String(limit));
    return this.http.get<{ publisher: any; items: BackendBookSummary[] }>(`${environment.apiUrl}/publishers/${slug}/books`, { params }).pipe(
      map(res => (res.items || []).map(b => this.mapSummaryToBook(b))),
      catchError(() => of([]))
    );
  }

  getAuthors(): Observable<BackendAuthor[]> {
    return this.http.get<{ items: BackendAuthor[] }>(`${environment.apiUrl}/authors`).pipe(
      map(res => res.items || []),
      catchError(() => of([]))
    );
  }

  getAuthorBySlug(slug: string): Observable<BackendAuthor | null> {
    return this.http.get<BackendAuthor & { books?: BackendBookSummary[] }>(`${environment.apiUrl}/authors/${slug}`).pipe(
      catchError(() => of(null))
    );
  }

  getReviews(bookId: number): Observable<BackendReviewsResponse> {
    return this.http.get<BackendReviewsResponse>(`${environment.apiUrl}/books/${bookId}/reviews`).pipe(
      catchError(() => of({ summary: { averageRating: 0, reviewCount: 0 }, items: [] }))
    );
  }

  submitReview(bookId: number, rating: number, title?: string, body?: string): Observable<{ id: number; status: string; message?: string }> {
    return this.http.post<{ id: number; status: string; message?: string }>(`${environment.apiUrl}/books/${bookId}/reviews`, {
      rating,
      title: title?.trim(),
      body: body?.trim()
    });
  }

  addBook(newBook: Partial<Book>): Book {
    const grams = newBook.weightGrams ?? parseWeightGrams(newBook.weight);
    const weightStr = newBook.weight || (grams >= 1000 ? `${(grams / 1000).toFixed(1)}kg` : `${grams}g`);
    const book: Book = {
      id: Date.now(),
      slug: (newBook.title || 'book').toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''),
      title: newBook.title || '',
      titleTamil: newBook.titleTamil,
      author: newBook.author || '',
      publisher: newBook.publisher || '',
      language: (newBook.language as any) || 'Tamil',
      category: newBook.category || '',
      price: newBook.price || 0,
      mrp: newBook.mrp || 0,
      rating: 0,
      reviews: 0,
      stock: newBook.stock !== undefined ? newBook.stock : 0,
      cover: newBook.cover || '',
      description: newBook.description || '',
      isbn: newBook.isbn || '',
      pages: newBook.pages || 0,
      year: newBook.year || new Date().getFullYear(),
      weight: weightStr,
      weightGrams: grams
    };
    this.all.update(list => [book, ...list]);
    return book;
  }

  updateStock(id: number, delta: number) {
    this.all.update(list => list.map(b => {
      if (b.id === id) {
        return { ...b, stock: Math.max(0, b.stock + delta) };
      }
      return b;
    }));
  }

  getBySlug(slug: string): Book | undefined {
    return this.all().find(b => b.slug === slug);
  }

  getByAuthor(author: string): Book[] {
    return this.all().filter(b => b.author.toLowerCase().includes(author.toLowerCase()));
  }

  search(term: string, category = 'All', language = 'All', sort = 'featured'): Book[] {
    let rows = this.all().filter(b => {
      const q = term.trim().toLowerCase();
      return (!q || [b.title, b.titleTamil ?? '', b.author, b.publisher, b.isbn].join(' ').toLowerCase().includes(q)) &&
        (category === 'All' || b.category === category) &&
        (language === 'All' || b.language === language);
    });
    if (sort === 'price-low') rows = [...rows].sort((a, b) => a.price - b.price);
    if (sort === 'price-high') rows = [...rows].sort((a, b) => b.price - a.price);
    if (sort === 'rating') rows = [...rows].sort((a, b) => b.rating - a.rating);
    return rows;
  }

  private mapSummaryToBook(s: BackendBookSummary): Book {
    const isTa = s.languageCode?.toLowerCase() === 'ta';
    const authorName = (s as any).authors?.[0]?.name || '';
    const categoryName = (s as any).categories?.[0]?.name || '';
    return {
      id: Number(s.id),
      slug: s.slug,
      title: s.title,
      titleTamil: s.subtitle || (isTa ? s.title : undefined),
      author: authorName,
      publisher: s.publisherName || '',
      language: isTa ? 'Tamil' : (s.languageCode?.toLowerCase() === 'en' ? 'English' : 'Tamil'),
      category: categoryName,
      price: Math.round(Number(s.pricePaise || 0) / 100),
      mrp: s.mrpPaise ? Math.round(Number(s.mrpPaise) / 100) : Math.round(Number(s.pricePaise || 0) / 100),
      rating: 0,
      reviews: 0,
      stock: Number(s.availableQuantity ?? 0),
      badge: Number(s.availableQuantity ?? 0) === 0 ? 'Out of Stock' : undefined,
      cover: s.coverImageUrl || '',
      description: s.subtitle || '',
      isbn: s.isbn13 || '',
      pages: s.pageCount || 0,
      year: 0,
      weight: s.weight || (s.weightGrams ? `${s.weightGrams}g` : ''),
      weightGrams: s.weightGrams || parseWeightGrams(s.weight) || 0
    };
  }

  private mapDetailToBook(d: BackendBookDetail): Book {
    const isTa = d.languageCode?.toLowerCase() === 'ta';
    const authorName = d.authors?.[0]?.name || '';
    const categoryName = d.categories?.[0]?.name || '';
    return {
      id: Number(d.id),
      slug: d.slug,
      title: d.title,
      titleTamil: d.subtitle || (isTa ? d.title : undefined),
      author: authorName,
      authorBio: authorName ? `Works by ${authorName}.` : undefined,
      publisher: d.publisherName || '',
      language: isTa ? 'Tamil' : (d.languageCode?.toLowerCase() === 'en' ? 'English' : 'Tamil'),
      category: categoryName,
      price: Math.round(Number(d.pricePaise || 0) / 100),
      mrp: d.mrpPaise ? Math.round(Number(d.mrpPaise) / 100) : Math.round(Number(d.pricePaise || 0) / 100),
      rating: 0,
      reviews: 0,
      stock: Number(d.availableQuantity ?? 0),
      badge: Number(d.availableQuantity ?? 0) === 0 ? 'Out of Stock' : undefined,
      cover: d.coverImageUrl || '',
      description: d.description || d.subtitle || '',
      isbn: d.isbn13 || '',
      pages: d.pageCount || 0,
      year: d.publicationDate ? new Date(d.publicationDate).getFullYear() : 0,
      edition: d.edition || undefined,
      weight: d.weight || (d.weightGrams ? `${d.weightGrams}g` : ''),
      weightGrams: d.weightGrams || parseWeightGrams(d.weight) || 0
    };
  }
}
