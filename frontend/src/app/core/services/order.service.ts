import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BackendCheckoutResponse, BackendOrder } from '../models/api.model';

@Injectable({ providedIn: 'root' })
export class OrderService {
  constructor(private http: HttpClient) {}

  checkout(payload: {
    addressId: number;
    paymentMethod: 'razorpay' | 'cod';
    couponCode?: string;
  }): Observable<BackendCheckoutResponse> {
    return this.http.post<BackendCheckoutResponse>(`${environment.apiUrl}/orders`, payload);
  }

  getOrders(): Observable<{ items: BackendOrder[] }> {
    return this.http.get<{ items: BackendOrder[] }>(`${environment.apiUrl}/orders`);
  }

  getOrder(id: number): Observable<BackendOrder> {
    return this.http.get<BackendOrder>(`${environment.apiUrl}/orders/${id}`);
  }

  cancelOrder(id: number): Observable<{ id: number; status: string; message?: string }> {
    return this.http.post<{ id: number; status: string; message?: string }>(`${environment.apiUrl}/orders/${id}/cancel`, {});
  }

  createRazorpayOrder(orderId: number): Observable<{
    keyId: string;
    providerOrderId: string;
    amountPaise: number;
    currency: string;
  }> {
    return this.http.post<{
      keyId: string;
      providerOrderId: string;
      amountPaise: number;
      currency: string;
    }>(`${environment.apiUrl}/payments/razorpay/order`, { orderId });
  }
}
