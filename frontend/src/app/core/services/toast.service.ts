import { Injectable, signal } from '@angular/core';

export type ToastType = 'success' | 'error' | 'info' | 'loading';

export interface Toast {
  id: number;
  message: string;
  title: string;
  type: ToastType;
  duration: number;
  paused: boolean;
  closing: boolean;
  cycle: number;
}

interface ToastTimerState {
  timeoutId?: ReturnType<typeof setTimeout>;
  remaining: number;
  startedAt: number;
}

const DEFAULT_TITLES: Record<ToastType, string> = {
  success: 'Success',
  error: 'Error',
  info: 'Notice',
  loading: 'Processing'
};

@Injectable({ providedIn: 'root' })
export class ToastService {
  private _counter = 0;
  private readonly timers = new Map<number, ToastTimerState>();
  readonly toasts = signal<Toast[]>([]);

  /**
   * Displays a toast notification and returns its id.
   */
  show(
    message: string,
    type: ToastType = 'success',
    duration?: number,
    title?: string
  ): number {
    const id = ++this._counter;
    const resolvedDuration = duration ?? (type === 'loading' ? 0 : type === 'error' ? 5000 : 4000);
    const toast: Toast = {
      id,
      message,
      title: title || DEFAULT_TITLES[type],
      type,
      duration: resolvedDuration,
      paused: false,
      closing: false,
      cycle: 1
    };

    this.toasts.update(list => {
      const trimmed = list.slice(-3);
      return [...trimmed, toast];
    });

    if (resolvedDuration > 0) {
      this.scheduleDismiss(id, resolvedDuration);
    }

    return id;
  }

  success(message: string, title?: string, duration = 4000): number {
    return this.show(message, 'success', duration, title);
  }

  error(message: string, title?: string, duration = 5000): number {
    return this.show(message, 'error', duration, title);
  }

  info(message: string, title?: string, duration = 3800): number {
    return this.show(message, 'info', duration, title);
  }

  loading(message: string, title = 'Processing'): number {
    return this.show(message, 'loading', 0, title);
  }

  /**
   * Transitions an active toast (typically a loading toast) into a final state.
   */
  resolve(
    id: number,
    message: string,
    type: Exclude<ToastType, 'loading'> = 'success',
    duration?: number,
    title?: string
  ): void {
    const exists = this.toasts().some(t => t.id === id);
    if (!exists) {
      this.show(message, type, duration, title);
      return;
    }

    this.clearTimer(id);
    const resolvedDuration = duration ?? (type === 'error' ? 5000 : 4000);

    this.toasts.update(list =>
      list.map(t =>
        t.id === id
          ? {
              ...t,
              message,
              title: title || DEFAULT_TITLES[type],
              type,
              duration: resolvedDuration,
              paused: false,
              closing: false,
              cycle: t.cycle + 1
            }
          : t
      )
    );

    if (resolvedDuration > 0) {
      this.scheduleDismiss(id, resolvedDuration);
    }
  }

  /**
   * Extracts a human-readable message from an API success payload.
   */
  extractSuccessMessage(res: unknown, fallback = 'Action completed successfully.'): string {
    if (typeof res === 'string' && res.trim()) {
      return res.trim();
    }
    if (res && typeof res === 'object') {
      const payload = res as Record<string, any>;
      if (typeof payload['message'] === 'string' && payload['message'].trim()) {
        return payload['message'].trim();
      }
      if (typeof payload['data']?.['message'] === 'string' && payload['data']['message'].trim()) {
        return payload['data']['message'].trim();
      }
    }
    return fallback;
  }

  /**
   * Extracts a human-readable message from an Angular HttpErrorResponse or Error.
   */
  extractErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
    if (typeof err === 'string' && err.trim()) {
      return err.trim();
    }
    if (err && typeof err === 'object') {
      const httpErr = err as Record<string, any>;
      const nestedMsg = httpErr['error']?.['error']?.['message'];
      if (typeof nestedMsg === 'string' && nestedMsg.trim()) {
        return nestedMsg.trim();
      }
      const directBodyMsg = httpErr['error']?.['message'];
      if (typeof directBodyMsg === 'string' && directBodyMsg.trim()) {
        return directBodyMsg.trim();
      }
      if (
        typeof httpErr['error'] === 'string' &&
        httpErr['error'].trim() &&
        !httpErr['error'].trim().startsWith('<')
      ) {
        return httpErr['error'].trim();
      }
      if (httpErr['status'] === 0) {
        return 'Unable to connect to the server. Please check if the API is running.';
      }
      if (typeof httpErr['message'] === 'string' && httpErr['message'].trim() && !httpErr['message'].startsWith('Http failure response')) {
        return httpErr['message'].trim();
      }
    }
    return fallback;
  }

  fromApiSuccess(res: unknown, fallback = 'Action completed successfully.', title?: string): number {
    return this.success(this.extractSuccessMessage(res, fallback), title);
  }

  fromApiError(err: unknown, fallback = 'Request failed. Please try again.', title?: string): number {
    return this.error(this.extractErrorMessage(err, fallback), title);
  }

  pause(id: number): void {
    const state = this.timers.get(id);
    if (!state || !state.timeoutId) return;
    clearTimeout(state.timeoutId);
    const elapsed = Date.now() - state.startedAt;
    state.remaining = Math.max(200, state.remaining - elapsed);
    state.timeoutId = undefined;
    this.toasts.update(list => list.map(t => (t.id === id ? { ...t, paused: true } : t)));
  }

  resume(id: number): void {
    const toast = this.toasts().find(t => t.id === id);
    const state = this.timers.get(id);
    if (!toast || toast.duration <= 0 || toast.closing || !state || state.timeoutId) return;
    this.toasts.update(list => list.map(t => (t.id === id ? { ...t, paused: false } : t)));
    this.scheduleDismiss(id, state.remaining);
  }

  dismiss(id: number): void {
    this.clearTimer(id);
    const target = this.toasts().find(t => t.id === id);
    if (!target || target.closing) return;

    this.toasts.update(list => list.map(t => (t.id === id ? { ...t, closing: true } : t)));
    setTimeout(() => {
      this.toasts.update(list => list.filter(t => t.id !== id));
    }, 240);
  }

  private scheduleDismiss(id: number, delay: number): void {
    this.clearTimer(id);
    const state: ToastTimerState = {
      remaining: delay,
      startedAt: Date.now(),
      timeoutId: setTimeout(() => this.dismiss(id), delay)
    };
    this.timers.set(id, state);
  }

  private clearTimer(id: number): void {
    const existing = this.timers.get(id);
    if (existing?.timeoutId) {
      clearTimeout(existing.timeoutId);
    }
    if (existing) {
      this.timers.delete(id);
    }
  }
}
