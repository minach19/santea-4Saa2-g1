import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Observable, catchError, map, of, startWith } from 'rxjs';
import { User } from '../../core/api/user.models';
import { UserApi } from '../../core/api/user.api';
import { AuthSession } from '../../core/session/auth-session';
import { formatDateFr, initials } from '../../core/util/dates';
import { roleLabel } from '../../core/util/labels';
import { EmptyStateComponent } from '../../shared/ui/empty-state';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { UserAvatarComponent } from '../../shared/ui/user-avatar';

interface Etat { kind: 'loading' | 'ready' | 'error'; user: User | null; }

/** « Mon profil » des espaces du personnel : informations du compte connecté, en lecture seule. */
@Component({
  selector: 'app-mon-profil',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EmptyStateComponent, PageHeaderComponent, UserAvatarComponent],
  template: `
    <div class="page">
      <app-page-header title="Mon profil" subtitle="Les informations de votre compte." [crumbs]="[{ label: 'Accueil' }, { label: 'Mon profil' }]" />
      @switch (state().kind) {
        @case ('loading') { <div class="card" aria-busy="true"><div class="skeleton" style="height:180px"></div></div> }
        @case ('error') { <app-empty-state title="Profil indisponible" message="Réessayez dans un instant." /> }
        @default {
          @if (state().user; as u) {
            <section class="card fiche" aria-label="Mes informations">
              <div class="id">
                <app-user-avatar [userId]="u.id" [initials]="letters()" />
                <div><h2>{{ u.prenom }} {{ u.nom }}</h2><span class="badge plain info">{{ label() }}</span></div>
              </div>
              <dl>
                <div><dt>Adresse e-mail</dt><dd>{{ u.email }}</dd></div>
                <div><dt>Téléphone</dt><dd>{{ u.telephone || '—' }}</dd></div>
                <div><dt>Spécialité</dt><dd>{{ u.specialite || '—' }}</dd></div>
                <div><dt>Date de naissance</dt><dd>{{ u.dateNaissance ? date(u.dateNaissance) : '—' }}</dd></div>
                <div><dt>Compte créé le</dt><dd>{{ u.dateCreation ? date(u.dateCreation.slice(0, 10)) : '—' }}</dd></div>
              </dl>
            </section>
          }
        }
      }
    </div>
  `,
  styles: `
    .fiche { display: grid; gap: var(--s3); }
    .id { display: flex; align-items: center; gap: 18px; }
    .id h2 { margin: 0 0 6px; }
    dl { display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); margin: 0; }
    dl div { padding: 14px 16px; border-radius: 14px; background: var(--surface-2); }
    dt { color: var(--muted); font-size: .84rem; font-weight: 600; }
    dd { margin: 4px 0 0; font-weight: 650; overflow-wrap: anywhere; }
  `,
})
export class MonProfilPage {
  private readonly session = inject(AuthSession);
  protected readonly date = formatDateFr;
  protected readonly state = toSignal(
    inject(UserApi).get(this.session.user()?.id ?? 0).pipe(
      map((u): Etat => ({ kind: 'ready', user: u as User })),
      startWith<Etat>({ kind: 'loading', user: null }),
      catchError((): Observable<Etat> => of({ kind: 'error', user: null })),
    ),
    { requireSync: true },
  );
  protected readonly letters = computed(() => initials(this.state().user?.nom, this.state().user?.prenom));
  protected readonly label = computed(() => { const r = this.state().user?.role; return r ? roleLabel(r) : ''; });
}
