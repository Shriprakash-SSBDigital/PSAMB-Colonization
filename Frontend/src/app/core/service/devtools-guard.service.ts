import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  Inject,
  Injectable,
  NgZone,
  OnDestroy,
  PLATFORM_ID,
} from '@angular/core';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';

export interface DevtoolsGuardConfiguration {
  windowCheckIntervalMs: number;
  widthDifferenceThresholdPx: number;
  heightDifferenceThresholdPx: number;
  debuggerCheckEnabled: boolean;
  debuggerCheckIntervalMs: number;
  debuggerThresholdMs: number;
}

@Injectable({ providedIn: 'root' })
export class DevtoolsGuardService implements OnDestroy {
  readonly configuration: DevtoolsGuardConfiguration = {
    windowCheckIntervalMs: 1000,
    widthDifferenceThresholdPx: 160,
    heightDifferenceThresholdPx: 160,
    debuggerCheckEnabled: false,
    debuggerCheckIntervalMs: 2000,
    debuggerThresholdMs: 100,
  };

  private started = false;
  private detectionTriggered = false;
  private windowCheckIntervalId: ReturnType<typeof setInterval> | undefined;
  private debuggerCheckIntervalId: ReturnType<typeof setInterval> | undefined;
  private readonly browserWindow: Window | null;

  private readonly keydownListener = (event: KeyboardEvent): void => {
    if (this.isRestrictedKeyboardShortcut(event)) {
      event.preventDefault();
      event.stopPropagation();
      this.handleDetection();
    }
  };

  private readonly contextMenuListener = (event: MouseEvent): void => {
    event.preventDefault();
  };

  constructor(
    private readonly ngZone: NgZone,
    private readonly router: Router,
    @Inject(DOCUMENT) private readonly document: Document,
    @Inject(PLATFORM_ID) private readonly platformId: object,
  ) {
    this.browserWindow = isPlatformBrowser(this.platformId)
      ? this.document.defaultView
      : null;
  }

  start(): void {
    if (
      this.started ||
      !isPlatformBrowser(this.platformId) ||
      !environment.devtoolsEnabled ||
      !this.browserWindow
    ) {
      return;
    }

    this.started = true;
    this.ngZone.runOutsideAngular(() => {
      this.browserWindow?.addEventListener('keydown', this.keydownListener, true);
      this.document.addEventListener('keydown', this.keydownListener, true);
      this.document.addEventListener('contextmenu', this.contextMenuListener, true);

      this.windowCheckIntervalId = setInterval(
        () => this.checkWindowDimensions(),
        this.configuration.windowCheckIntervalMs,
      );

      if (this.configuration.debuggerCheckEnabled) {
        this.debuggerCheckIntervalId = setInterval(
          () => this.checkDebuggerTiming(),
          this.configuration.debuggerCheckIntervalMs,
        );
      }
    });
  }

  ngOnDestroy(): void {
    this.stop();
  }

  private isRestrictedKeyboardShortcut(event: KeyboardEvent): boolean {
    const key = event.key?.toLowerCase() ?? '';
    const code = event.code?.toLowerCase() ?? '';
    const shortcutKey = code.startsWith('key')
      ? code.slice(3)
      : key;

    if (key === 'f12' || code === 'f12') {
      return true;
    }

    const ctrlOrMeta = event.ctrlKey || event.metaKey;
    const devtoolsShortcutKeys = ['i', 'j', 'c', 'k', 'e'];

    if (ctrlOrMeta && event.shiftKey && devtoolsShortcutKeys.includes(shortcutKey)) {
      return true;
    }

    const safariDevtoolsShortcut =
      event.metaKey &&
      event.altKey &&
      ['i', 'j', 'c'].includes(shortcutKey);
    const viewSourceShortcut =
      ctrlOrMeta && !event.shiftKey && !event.altKey && shortcutKey === 'u';

    return safariDevtoolsShortcut || viewSourceShortcut;
  }

  private checkWindowDimensions(): void {
    if (!this.browserWindow || this.detectionTriggered) {
      return;
    }

    const widthDifference =
      this.browserWindow.outerWidth - this.browserWindow.innerWidth;
    const heightDifference =
      this.browserWindow.outerHeight - this.browserWindow.innerHeight;

    if (
      widthDifference >= this.configuration.widthDifferenceThresholdPx ||
      heightDifference >= this.configuration.heightDifferenceThresholdPx
    ) {
      this.handleDetection();
    }
  }

  private checkDebuggerTiming(): void {
    if (
      !this.configuration.debuggerCheckEnabled ||
      this.detectionTriggered ||
      typeof this.browserWindow?.performance?.now !== 'function'
    ) {
      return;
    }

    const startedAt = this.browserWindow.performance.now();
    debugger;
    const elapsedMs =
      this.browserWindow.performance.now() - startedAt;

    if (elapsedMs >= this.configuration.debuggerThresholdMs) {
      this.handleDetection();
    }
  }

  private handleDetection(): void {
    if (this.detectionTriggered) {
      return;
    }

    this.detectionTriggered = true;
    this.stop();

    this.ngZone.run(() => {
      const currentPath = this.router.url.split(/[?#]/, 1)[0];
      if (currentPath !== '/devtools-detected') {
        this.browserWindow?.sessionStorage.setItem(
          'devtoolsReturnUrl',
          this.router.url,
        );
        void this.router.navigateByUrl('/devtools-detected', {
          replaceUrl: true,
          state: { returnUrl: this.router.url },
        });
      }
    });
  }

  private stop(): void {
    this.browserWindow?.removeEventListener('keydown', this.keydownListener, true);
    this.document.removeEventListener('keydown', this.keydownListener, true);
    this.document.removeEventListener('contextmenu', this.contextMenuListener, true);

    if (this.windowCheckIntervalId !== undefined) {
      clearInterval(this.windowCheckIntervalId);
      this.windowCheckIntervalId = undefined;
    }

    if (this.debuggerCheckIntervalId !== undefined) {
      clearInterval(this.debuggerCheckIntervalId);
      this.debuggerCheckIntervalId = undefined;
    }
  }
}
