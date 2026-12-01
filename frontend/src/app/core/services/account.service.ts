import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BackendAddress } from '../models/api.model';

@Injectable({ providedIn: 'root' })
export class AccountService {
  constructor(private http: HttpClient) {}

  getAddresses(): Observable<{ items: BackendAddress[] }> {
    return this.http.get<{ items: BackendAddress[] }>(`${environment.apiUrl}/account/addresses`);
  }

  createAddress(address: {
    recipientName: string;
    phone: string;
    addressLine1: string;
    addressLine2?: string | null;
    locality?: string | null;
    city: string;
    state: string;
    postalCode: string;
    countryCode?: string;
    isDefault?: boolean;
  }): Observable<BackendAddress> {
    return this.http.post<BackendAddress>(`${environment.apiUrl}/account/addresses`, address);
  }

  updateAddress(id: number, address: Partial<BackendAddress>): Observable<{ id: number; message: string }> {
    return this.http.patch<{ id: number; message: string }>(`${environment.apiUrl}/account/addresses/${id}`, address);
  }

  setDefaultAddress(id: number): Observable<{ id: number; isDefault: boolean; message?: string }> {
    return this.http.post<{ id: number; isDefault: boolean; message?: string }>(`${environment.apiUrl}/account/addresses/${id}/default`, {});
  }

  deleteAddress(id: number): Observable<{ id?: number; message?: string } | void> {
    return this.http.delete<{ id?: number; message?: string } | void>(`${environment.apiUrl}/account/addresses/${id}`);
  }

  getWishlist(): Observable<{ items: Array<{ id: number; title: string; slug: string; coverImageUrl: string; pricePaise: number; mrpPaise: number; addedAt: string }> }> {
    return this.http.get<{ items: any[] }>(`${environment.apiUrl}/account/wishlist`);
  }

  addToWishlist(bookId: number): Observable<{ bookId?: number; message?: string } | void> {
    return this.http.post<{ bookId?: number; message?: string } | void>(`${environment.apiUrl}/account/wishlist/${bookId}`, {});
  }

  removeFromWishlist(bookId: number): Observable<{ bookId?: number; message?: string } | void> {
    return this.http.delete<{ bookId?: number; message?: string } | void>(`${environment.apiUrl}/account/wishlist/${bookId}`);
  }
}
