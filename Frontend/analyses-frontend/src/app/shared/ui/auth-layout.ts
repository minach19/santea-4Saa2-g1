import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ThemeService } from '../../core/ui/theme.service';
import { IconComponent } from './icon';
import { LogoComponent } from './logo';
import { PulseLineComponent } from './pulse-line';
import { Scene3dComponent } from './scene3d/scene-3d';

/** Mise en page des pages publiques (connexion, inscription) : panneau apaisant à gauche, formulaire (contenu projeté) à droite. */
@Component({
  selector: 'app-auth-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, LogoComponent, PulseLineComponent, Scene3dComponent],
  template: `
    <div class="auth">
      <aside class="side">
        <span class="brand"><app-logo /></span>
        <app-scene-3d class="helix" shape="connexion" />
        <div class="msg">
          <h2>Votre santé, au calme et en un seul endroit.</h2>
          <p>Analyses, rendez-vous et suivi quotidien réunis dans un espace simple et sécurisé.</p>
          <ul>
            <li><app-icon name="check" size="sm" /> Vos résultats toujours à portée de main</li>
            <li><app-icon name="check" size="sm" /> Des rendez-vous en quelques clics</li>
            <li><app-icon name="check" size="sm" /> Un suivi pensé pour vous, sans jargon</li>
          </ul>
        </div>
        <app-pulse-line class="pulse" aria-hidden="true" />
      </aside>

      <main class="panel" id="main">
        <div class="top">
          <button type="button" class="btn-icon" (click)="theme.toggle()"
                  [attr.aria-label]="theme.theme() === 'dark' ? 'Passer au thème clair' : 'Passer au thème sombre'">
            <app-icon [name]="theme.theme() === 'dark' ? 'sun' : 'moon'" />
          </button>
        </div>
        <div class="card rise"><ng-content /></div>
        <p class="legal">Ces services ne remplacent pas l’avis de votre médecin.</p>
      </main>
    </div>
  `,
  styles: `
    :host { display: block; }
    .auth { min-height: 100dvh; display: grid; grid-template-columns: minmax(320px, 5fr) minmax(0, 6fr); background: var(--bg); }
    .side {
      display: flex; flex-direction: column; justify-content: space-between; gap: var(--s3); padding: var(--s5); height: 100dvh; position: sticky; top: 0;
      color: #E6F2F5; overflow: hidden;
      background:
        radial-gradient(120% 70% at 0% 0%, rgba(15, 157, 143, .45), transparent 60%),
        radial-gradient(90% 60% at 100% 100%, rgba(34, 184, 207, .28), transparent 60%),
        var(--navy);
    }
    .brand { color: #fff; text-decoration: none; display: inline-block; }
    .msg { display: grid; gap: var(--s2); max-width: 420px; }
    .msg h2 { font-size: clamp(1.6rem, 2.6vw, 2.1rem); color: #fff; line-height: 1.2; }
    .msg p { color: #B7D3DC; font-size: 1.05rem; }
    ul { list-style: none; margin: var(--s1) 0 0; padding: 0; display: grid; gap: 10px; }
    li { display: flex; align-items: center; gap: 10px; color: #CFE3EA; }
    li app-icon { color: #67E8F9; }
    .helix { flex: 1; min-height: 0; margin: 0 calc(var(--s5) * -1); }
    .pulse { display: block; height: 56px; color: #67E8F9; opacity: .9; }
    .panel { display: grid; grid-template-rows: auto 1fr auto; align-items: center; padding: var(--s3) var(--s4); gap: var(--s2); min-width: 0; }
    .top { display: flex; align-items: center; justify-content: flex-end; }
    .card { width: min(480px, 100%); justify-self: center; padding: var(--s4); border-radius: 24px; box-shadow: var(--shadow-2); }
    .legal { text-align: center; color: var(--muted); font-size: .85rem; margin: 0; }
    @media (max-width: 900px) {
      .auth { grid-template-columns: 1fr; }
      .side { position: static; height: auto; padding: var(--s3); flex-direction: row; align-items: center; gap: var(--s2); }
      .msg, .pulse, .helix { display: none; }
      .panel { padding: var(--s2); }
      .card { padding: var(--s3); }
    }
  `,
})
export class AuthLayoutComponent {
  protected readonly theme = inject(ThemeService);
}
