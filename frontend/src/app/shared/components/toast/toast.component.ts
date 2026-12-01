import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-toast',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="toast-container" aria-live="polite" aria-atomic="false">
      @for (toast of toastService.toasts(); track toast.id) {
        <div
          class="toast toast-{{ toast.type }}"
          [class.toast-closing]="toast.closing"
          [class.toast-paused]="toast.paused"
          role="alert"
          (mouseenter)="toastService.pause(toast.id)"
          (mouseleave)="toastService.resume(toast.id)"
        >
          <div class="toast-glow"></div>

          <div class="toast-content">
            <span class="toast-icon-bubble">
              @switch (toast.type) {
                @case ('loading') {
                  <svg class="toast-spinner" viewBox="0 0 24 24" fill="none">
                    <circle class="spinner-track" cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2.5" />
                    <path class="spinner-arc" d="M12 3a9 9 0 0 1 9 9" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
                  </svg>
                }
                @case ('success') {
                  <svg class="toast-svg-icon" viewBox="0 0 24 24" fill="none">
                    <path class="draw-check" d="M6.5 12.5l3.8 3.8 7.2-8.1" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                }
                @case ('error') {
                  <svg class="toast-svg-icon" viewBox="0 0 24 24" fill="none">
                    <path class="draw-cross-1" d="M7.5 7.5l9 9" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
                    <path class="draw-cross-2" d="M16.5 7.5l-9 9" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
                  </svg>
                }
                @default {
                  <svg class="toast-svg-icon" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="7.5" r="1.3" fill="currentColor" />
                    <path d="M12 11v6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
                  </svg>
                }
              }
            </span>

            <div class="toast-body">
              <div class="toast-title">{{ toast.title }}</div>
              <div class="toast-message">{{ toast.message }}</div>
            </div>

            <button
              type="button"
              class="toast-close"
              (click)="toastService.dismiss(toast.id)"
              aria-label="Dismiss notification"
            >
              <svg viewBox="0 0 16 16" fill="none">
                <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
              </svg>
            </button>
          </div>

          <div class="toast-loader-track">
            @if (toast.type === 'loading' || toast.duration === 0) {
              <div class="toast-loader-indeterminate"></div>
            } @else {
              <div
                class="toast-loader-fill"
                [attr.data-cycle]="toast.cycle"
                [style.animationDuration.ms]="toast.duration"
              ></div>
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .toast-container {
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 10002;
      display: flex;
      flex-direction: column;
      gap: 12px;
      width: min(400px, calc(100vw - 32px));
      pointer-events: none;
    }

    .toast {
      position: relative;
      overflow: hidden;
      pointer-events: all;
      border-radius: 14px;
      color: #ffffff;
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1px solid rgba(255, 255, 255, 0.16);
      box-shadow:
        0 18px 40px -12px rgba(9, 20, 16, 0.45),
        0 4px 12px rgba(0, 0, 0, 0.18);
      animation: toastEnter 0.38s cubic-bezier(0.16, 1, 0.3, 1) both;
      transform-origin: bottom right;
      transition: transform 0.2s ease, box-shadow 0.2s ease;
    }

    .toast:hover {
      transform: translateY(-2px);
      box-shadow:
        0 22px 46px -12px rgba(9, 20, 16, 0.55),
        0 6px 16px rgba(0, 0, 0, 0.22);
    }

    .toast-closing {
      animation: toastExit 0.24s cubic-bezier(0.4, 0, 1, 1) forwards !important;
      pointer-events: none;
    }

    .toast-success {
      background: linear-gradient(135deg, rgba(16, 44, 34, 0.96) 0%, rgba(25, 67, 52, 0.96) 100%);
      border-color: rgba(110, 231, 183, 0.32);
    }

    .toast-error {
      background: linear-gradient(135deg, rgba(102, 18, 24, 0.96) 0%, rgba(145, 24, 34, 0.96) 100%);
      border-color: rgba(252, 165, 165, 0.35);
      animation:
        toastEnter 0.36s cubic-bezier(0.16, 1, 0.3, 1) both,
        toastShake 0.4s ease 0.14s both;
    }

    .toast-info {
      background: linear-gradient(135deg, rgba(22, 46, 94, 0.96) 0%, rgba(30, 64, 145, 0.96) 100%);
      border-color: rgba(147, 197, 253, 0.32);
    }

    .toast-loading {
      background: linear-gradient(135deg, rgba(23, 35, 31, 0.96) 0%, rgba(35, 56, 49, 0.96) 100%);
      border-color: rgba(212, 166, 90, 0.42);
    }

    .toast-glow {
      position: absolute;
      inset: 0;
      pointer-events: none;
      opacity: 0.25;
      background: radial-gradient(circle at top left, rgba(255, 255, 255, 0.35), transparent 55%);
    }

    .toast-content {
      position: relative;
      display: flex;
      align-items: flex-start;
      gap: 13px;
      padding: 14px 14px 15px 15px;
    }

    .toast-icon-bubble {
      width: 32px;
      height: 32px;
      margin-top: 1px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      animation: iconPop 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) both;
    }

    .toast-success .toast-icon-bubble {
      background: rgba(52, 211, 153, 0.18);
      color: #6ee7b7;
      box-shadow: 0 0 0 4px rgba(52, 211, 153, 0.08);
    }

    .toast-error .toast-icon-bubble {
      background: rgba(248, 113, 113, 0.2);
      color: #fca5a5;
      box-shadow: 0 0 0 4px rgba(248, 113, 113, 0.09);
    }

    .toast-info .toast-icon-bubble {
      background: rgba(96, 165, 250, 0.2);
      color: #93c5fd;
      box-shadow: 0 0 0 4px rgba(96, 165, 250, 0.09);
    }

    .toast-loading .toast-icon-bubble {
      background: rgba(212, 166, 90, 0.18);
      color: #e8c37c;
      box-shadow: 0 0 0 4px rgba(212, 166, 90, 0.08);
    }

    .toast-svg-icon,
    .toast-spinner {
      width: 18px;
      height: 18px;
    }

    .toast-spinner {
      animation: spinLoader 0.85s linear infinite;
    }

    .spinner-track {
      opacity: 0.24;
    }

    .draw-check {
      stroke-dasharray: 24;
      stroke-dashoffset: 24;
      animation: drawStroke 0.38s cubic-bezier(0.65, 0, 0.45, 1) 0.12s forwards;
    }

    .draw-cross-1 {
      stroke-dasharray: 16;
      stroke-dashoffset: 16;
      animation: drawStroke 0.24s ease 0.1s forwards;
    }

    .draw-cross-2 {
      stroke-dasharray: 16;
      stroke-dashoffset: 16;
      animation: drawStroke 0.24s ease 0.22s forwards;
    }

    .toast-body {
      flex: 1;
      min-width: 0;
    }

    .toast-title {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      opacity: 0.82;
      margin-bottom: 2px;
    }

    .toast-message {
      font-size: 13.5px;
      font-weight: 500;
      line-height: 1.42;
      color: rgba(255, 255, 255, 0.96);
      word-break: break-word;
    }

    .toast-close {
      background: transparent;
      border: none;
      color: rgba(255, 255, 255, 0.65);
      cursor: pointer;
      width: 26px;
      height: 26px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: 8px;
      flex-shrink: 0;
      transition: color 0.15s ease, background 0.15s ease, transform 0.15s ease;
    }

    .toast-close svg {
      width: 13px;
      height: 13px;
    }

    .toast-close:hover {
      color: #ffffff;
      background: rgba(255, 255, 255, 0.14);
      transform: scale(1.06);
    }

    .toast-loader-track {
      position: relative;
      height: 3.5px;
      width: 100%;
      background: rgba(255, 255, 255, 0.12);
      overflow: hidden;
    }

    .toast-loader-fill {
      height: 100%;
      width: 100%;
      transform-origin: left center;
      animation-name: toastCountdown;
      animation-timing-function: linear;
      animation-fill-mode: forwards;
    }

    .toast-paused .toast-loader-fill {
      animation-play-state: paused;
    }

    .toast-success .toast-loader-fill {
      background: linear-gradient(90deg, #34d399 0%, #e5be73 100%);
    }

    .toast-error .toast-loader-fill {
      background: linear-gradient(90deg, #f87171 0%, #fca5a5 100%);
    }

    .toast-info .toast-loader-fill {
      background: linear-gradient(90deg, #60a5fa 0%, #bfdbfe 100%);
    }

    .toast-loader-indeterminate {
      position: absolute;
      top: 0;
      left: 0;
      height: 100%;
      width: 42%;
      border-radius: 999px;
      background: linear-gradient(90deg, transparent 0%, #e5be73 50%, #f5e1b7 100%);
      animation: loadingShimmer 1.15s cubic-bezier(0.4, 0, 0.2, 1) infinite;
    }

    @keyframes toastEnter {
      from {
        transform: translate3d(48px, 12px, 0) scale(0.92);
        opacity: 0;
      }
      to {
        transform: translate3d(0, 0, 0) scale(1);
        opacity: 1;
      }
    }

    @keyframes toastExit {
      from {
        transform: translate3d(0, 0, 0) scale(1);
        opacity: 1;
      }
      to {
        transform: translate3d(48px, 0, 0) scale(0.94);
        opacity: 0;
      }
    }

    @keyframes toastShake {
      0%, 100% { transform: translateX(0); }
      20% { transform: translateX(-5px); }
      45% { transform: translateX(4px); }
      70% { transform: translateX(-3px); }
    }

    @keyframes iconPop {
      from {
        transform: scale(0.6);
        opacity: 0;
      }
      to {
        transform: scale(1);
        opacity: 1;
      }
    }

    @keyframes drawStroke {
      to {
        stroke-dashoffset: 0;
      }
    }

    @keyframes spinLoader {
      to {
        transform: rotate(360deg);
      }
    }

    @keyframes toastCountdown {
      from {
        transform: scaleX(1);
      }
      to {
        transform: scaleX(0);
      }
    }

    @keyframes loadingShimmer {
      0% {
        transform: translateX(-110%);
      }
      100% {
        transform: translateX(260%);
      }
    }

    @media (max-width: 520px) {
      .toast-container {
        bottom: 14px;
        right: 14px;
        left: 14px;
        width: auto;
      }
    }
  `]
})
export class ToastComponent {
  readonly toastService = inject(ToastService);
}
