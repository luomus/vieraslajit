import { ApplicationRef, Component, OnInit, Inject, PLATFORM_ID } from '@angular/core';
import { TranslateService, LangChangeEvent } from '@ngx-translate/core';
import { UserService } from './shared/service/user.service';
import { Router, NavigationEnd, NavigationStart } from '@angular/router';
import { StateService } from './state.service';
import { SwUpdate } from '@angular/service-worker';
import { LoaderService } from './shared/service/loader.service';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Meta, Title } from '@angular/platform-browser';
import { environment } from 'environments/environment';
import { interval } from 'rxjs';
import { filter, first } from 'rxjs/operators';
import { getLanguageFromLocalStorage, setLanguageInLocalStorage } from './local-storage';

/**
 * Main component that acts as a container for navigation, content and footer.
 */

@Component({
  selector: 'vrs-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent implements OnInit {
  prefix = 'vrs';
  isPopState = false;
  hideFooter = false;
  displaySwUpdate = false;
  useAnalytics = false;

  private navLoaderIdx;
  private readonly swUpdateCheckInterval = 60 * 60 * 1000;

  /**
  * Initializes TranslateService
  * 1. Use English if a particular translation element is not found
  * 2. Use either the default language or language stored in localStorage
  */
  constructor(
    state: StateService,
    private translate: TranslateService,
    private userService: UserService,
    private router: Router,
    private swUpdate: SwUpdate,
    private appRef: ApplicationRef,
    private loaderService: LoaderService,
    private meta: Meta,
    private title: Title,
    @Inject(DOCUMENT) private document: Document,
    @Inject(PLATFORM_ID) private platformId: object
  ) {
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationStart) {
        this.loaderService.reset();
        this.navLoaderIdx = this.loaderService.register();
      }
      if (event instanceof NavigationEnd) {
        if (this.navLoaderIdx) this.loaderService.complete(this.navLoaderIdx);
        this.hideFooter = !state.footerEnabled;
        this.meta.updateTag(
          {
            property: "og:url",
            content: environment.baseUrl + this.router.url
          }
        );
      }
    });

    /**
    * Use Finnish if translation is not found
    */
    translate.setDefaultLang('fi');

    this.translate.onLangChange.subscribe((e: LangChangeEvent) => {
      if (isPlatformBrowser(this.platformId)) {
        this.document.documentElement.lang = e.lang;
      }
    })

    /**
    * User's language choice is stored in localStorage, if language is not found
    * or is no longer supported (e.g. English) then use Finnish
    */
    const storedLang = getLanguageFromLocalStorage();
    const lang = storedLang === 'fi' || storedLang === 'sv' ? storedLang : 'fi';
    if (storedLang !== null && storedLang !== lang) {
      setLanguageInLocalStorage(lang);
    }
    translate.use(lang);

    if (UserService.getPersonToken()) {
      userService.updateUserProperties();
    }

    this.meta.addTags([
      {
        property: "og:url",
        content: environment.baseUrl + this.router.url
      },
      {
        property: "og:type",
        content: "website"
      },
      {
        property: "og:title",
        content: this.title.getTitle()
      },
      {
        property: "og:description",
        content: this.translate.instant('og.home.description')
      },
      {
        property: "description",
        content: this.translate.instant('og.home.description')
      },
      {
        property: "og:image",
        content: environment.baseUrl + "/assets/images/logos/vieraslajit_logo.png"
      }
    ])
  }
  ngOnInit() {
    if (!isPlatformBrowser(this.platformId) || !this.swUpdate.isEnabled) {
      return;
    }

    this.swUpdate.versionUpdates.pipe(filter(e => e.type === 'VERSION_READY')).subscribe(() => {
        window.location.reload();
    });
    this.swUpdate.unrecoverable.subscribe(() => window.location.reload());

    this.appRef.isStable.pipe(first(isStable => isStable)).subscribe(() => {
      this.checkForServiceWorkerUpdate();
      interval(this.swUpdateCheckInterval).subscribe(() => this.checkForServiceWorkerUpdate());

      window.addEventListener('focus', this.checkForServiceWorkerUpdate);
      this.document.addEventListener('visibilitychange', () => {
        if (this.document.visibilityState === 'visible') {
          this.checkForServiceWorkerUpdate();
        }
      });
    });
  }

  private checkForServiceWorkerUpdate = () => {
    this.swUpdate.checkForUpdate().catch(() => undefined);
  }
}
