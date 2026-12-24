import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, inject, signal, viewChild } from '@angular/core';
import { AuthSession } from '../../core/session/auth-session';

interface Reponse {
  texte: string;
  alerte: boolean;
  sujet: { code: string } | null;
  /** Identifiant de la réponse parlée, s'il y en a une. */
  voix: string | null;
}
interface Miku {
  ouvrir(): void;
  fermer(): void;
  detruire(): void;
}
interface ModuleMiku {
  monter(
    hote: HTMLElement,
    pont: {
      demander(message: string, historique: unknown[], sujet: unknown, oral: boolean): Promise<Reponse>;
      ecouter(son: Blob): Promise<{ texte: string }>;
      voix(id: string, arret: AbortSignal): Promise<Response>;
      accueil(): Promise<{ salut: string; voix: string | null; suggestions: string[] }>;
      fermer(): void;
    },
  ): Miku;
}

/**
 * Bouton flottant de Miku. Son visage et ses réponses viennent d'un service privé (/api/miku), qui ne les livre qu'à un
 * patient connecté : ce dépôt ne contient que ce bouton. Sans ce service, un simple message l'indique.
 * Les appels passent par fetch et non par HttpClient : un refus de Miku ne doit jamais fermer la session du patient.
 */
@Component({
  selector: 'app-miku-bouton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (absente(); as message) { <p class="absente" role="status">{{ message }}</p> }
    <button #bouton type="button" [hidden]="ouvert()" [disabled]="charge()" (click)="ouvrir()" aria-label="Parler à Miku" aria-haspopup="dialog">
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M24 5c10 0 15 7 15 16 0 12-7 22-15 22S9 33 9 21C9 12 14 5 24 5z" />
        <path d="M24 5v13l-5 11h10l-5-11M9 21l10 8M39 21l-10 8M19 29l5 14 5-14M9 21l15-3 15 3" class="fin" />
        <circle cx="17" cy="21" r="2.2" /><circle cx="31" cy="21" r="2.2" />
      </svg>
      <span>{{ charge() ? 'Un instant…' : 'Miku' }}</span>
    </button>
  `,
  styles: `
    :host { position: fixed; right: 24px; bottom: 24px; z-index: 35; display: grid; justify-items: end; gap: 10px; }
    button { display: flex; align-items: center; gap: 10px; min-height: 60px; padding: 7px 20px 7px 8px; border: 1px solid rgba(103, 232, 249, .35); border-radius: 99px; background: linear-gradient(135deg, #00121b, #0B3A4C); color: #fff; font-weight: 700; box-shadow: 0 14px 34px -10px rgba(0, 60, 80, .7); cursor: pointer; transition: transform .2s var(--ease), box-shadow .2s; }
    button[hidden] { display: none; }
    button:hover { transform: translateY(-3px); box-shadow: 0 20px 40px -10px rgba(0, 110, 140, .7); }
    button:focus-visible { outline: 3px solid var(--focus); outline-offset: 3px; }
    svg { width: 46px; height: 46px; fill: none; stroke: #00D4FF; stroke-width: 1.8; stroke-linejoin: round; }
    .fin { stroke-width: .8; opacity: .55; }
    circle { fill: #FF6B00; stroke: none; }
    .absente { max-width: 270px; margin: 0; padding: 12px 16px; border: 1px solid var(--border); border-radius: 16px; background: var(--surface); color: var(--text); font-size: .9rem; box-shadow: var(--shadow-3); }
    @media (max-width: 860px) { :host { right: 14px; bottom: calc(84px + env(safe-area-inset-bottom)); } button { padding: 6px; } button span { display: none; } }
    @media (prefers-reduced-motion: reduce) { button, button:hover { transition: none; transform: none; } }
    @media print { :host { display: none; } }
  `,
})
export class MikuBouton implements OnDestroy {
  private readonly session = inject(AuthSession);
  private readonly bouton = viewChild.required<ElementRef<HTMLButtonElement>>('bouton');
  private miku: Miku | null = null;
  private detruit = false;

  protected readonly ouvert = signal(false);
  protected readonly charge = signal(false);
  protected readonly absente = signal('');

  protected async ouvrir(): Promise<void> {
    this.absente.set('');
    if (this.miku) {
      this.ouvert.set(true);
      this.miku.ouvrir();
      return;
    }
    this.charge.set(true);
    try {
      const code = await (await this.appel('tete')).text();
      const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
      let module: ModuleMiku;
      try {
        module = (await import(/* @vite-ignore */ url)) as ModuleMiku;
      } finally {
        URL.revokeObjectURL(url);
      }
      if (this.detruit) return;
      const hote = document.createElement('div');
      document.body.append(hote);
      this.ouvert.set(true);
      this.miku = module.monter(hote, {
        demander: async (message, historique, sujet, oral) => (await this.appel('message', { message, historique, sujet, oral })).json(),
        ecouter: async (son) => (await this.appel('ecouter', son)).json(),
        voix: (id, arret) => this.appel(`voix?id=${encodeURIComponent(id)}`, undefined, arret),
        accueil: async () => (await this.appel('accueil')).json(),
        fermer: () => this.fermer(),
      });
    } catch (e) {
      this.ouvert.set(false);
      this.absente.set(e instanceof Error && e.name === 'Miku' ? e.message : 'Miku n’est pas disponible pour le moment.');
    } finally {
      this.charge.set(false);
    }
  }

  ngOnDestroy(): void {
    this.detruit = true;
    this.miku?.detruire();
  }

  private fermer(): void {
    this.miku?.fermer();
    this.ouvert.set(false);
    setTimeout(() => this.bouton().nativeElement.focus());
  }

  private async appel(chemin: string, corps?: unknown, signal?: AbortSignal): Promise<Response> {
    const jeton = await this.session.freshToken();
    const r = await fetch(`/api/miku/${chemin}`, {
      method: corps ? 'POST' : 'GET',
      headers: { ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}), ...(corps ? { 'Content-Type': corps instanceof Blob ? corps.type : 'application/json' } : {}) },
      body: corps instanceof Blob ? corps : corps ? JSON.stringify(corps) : undefined,
      signal,
    });
    if (r.ok) return r;
    const detail = await r.json().then((j: { detail?: string }) => j.detail, () => undefined);
    throw Object.assign(new Error(detail ?? 'Miku n’est pas disponible pour le moment.'), { name: 'Miku' });
  }
}
