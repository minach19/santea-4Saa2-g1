
import { Component, computed, inject } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { DatePipe } from '@angular/common';

import {
  LucideAngularModule,
  CalendarDays,
  UserRound
} from 'lucide-angular';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [LucideAngularModule, DatePipe],
  templateUrl: './header.html',
  styleUrl: './header.css'
})
export class Header {

  readonly CalendarDays = CalendarDays;
  readonly UserRound = UserRound;

  readonly today = new Date();

  private router = inject(Router);

  private currentUrl = toSignal(
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd),
      map(() => this.router.url)
    ),
    { initialValue: this.router.url }
  );

  readonly pageTitle = computed(() => {

    const url = this.currentUrl();

    if (url.startsWith('/plans/')) {
      return 'Détails du plan';
    }

    if (url.startsWith('/plans')) {
      return 'Plans nutritionnels';
    }

    if (url.startsWith('/repas')) {
      return 'Repas planifiés';
    }

    return 'Tableau de bord';

  });
}
