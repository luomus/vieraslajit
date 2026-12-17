import { Injectable, Injector } from '@angular/core';
import { HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { removePersonTokenFromLocalStorage } from '../../local-storage';
import { UserService } from '../service/user.service';

@Injectable()
export class InvalidTokenInterceptor implements HttpInterceptor {
  constructor(private injector: Injector) {}

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    if (!req.url.startsWith(environment.lajiApi.url)) {
      return next.handle(req);
    }
    return next.handle(req).pipe(
      catchError((err: unknown) => {
        if (err instanceof HttpErrorResponse && err.error?.code === 'INVALID TOKEN') {
          removePersonTokenFromLocalStorage();
          this.injector.get(UserService).logout();
        }
        return throwError(err);
      })
    );
  }
}
