import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize, tap } from 'rxjs';
import { LoadingService } from '../services/loading.service';

export const loadingInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.headers.has('X-Skip-Loader')) {
    return next(req.clone({ headers: req.headers.delete('X-Skip-Loader') }));
  }

  const loadingService = inject(LoadingService);
  let completed = false;

  const stopLoader = () => {
    if (!completed) {
      completed = true;
      loadingService.hide();
    }
  };

  loadingService.show();

  return next(req).pipe(
    tap(event => {
      if (event instanceof HttpResponse) {
        stopLoader();
      }
    }),
    finalize(() => stopLoader())
  );
};
