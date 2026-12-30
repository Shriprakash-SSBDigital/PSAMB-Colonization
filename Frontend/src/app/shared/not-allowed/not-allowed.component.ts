import { DOCUMENT } from '@angular/common';
import { Component, Inject } from '@angular/core';

@Component({
  selector: 'app-not-allowed',
  standalone: true,
  templateUrl: './not-allowed.component.html',
  styleUrl: './not-allowed.component.scss',
})
export class NotAllowedComponent {
  constructor(@Inject(DOCUMENT) private readonly document: Document) {}

  refresh(): void {
    const browserWindow = this.document.defaultView;
    if (!browserWindow) {
      return;
    }

    const storedReturnUrl = browserWindow.sessionStorage.getItem('devtoolsReturnUrl');
    const returnUrl =
      storedReturnUrl ?? browserWindow.history.state?.returnUrl;
    browserWindow.sessionStorage.removeItem('devtoolsReturnUrl');

    if (
      typeof returnUrl === 'string' &&
      returnUrl.startsWith('/') &&
      !returnUrl.startsWith('//')
    ) {
      const target = new URL(returnUrl, browserWindow.location.origin);
      if (target.origin === browserWindow.location.origin && target.pathname !== '/devtools-detected') {
        browserWindow.location.replace(`${target.pathname}${target.search}${target.hash}`);
        return;
      }
    }

    browserWindow.location.reload();
  }
}
