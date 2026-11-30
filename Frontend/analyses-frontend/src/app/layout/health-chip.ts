import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { HealthService } from '../core/ui/health.service';

/** Pastille d'état du service (sondage /actuator/health toutes les 30 s) avec infobulle des composants. */
@Component({
  selector: 'app-health-chip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe],
  template: `
    <div class="wrap" (keydown.escape)="open.set(false)">
      <button type="button" class="chip" [class]="state()" aria-describedby="health-tip"
              (pointerenter)="open.set(true)" (pointerleave)="open.set(false)"
              (focus)="open.set(true)" (blur)="open.set(false)">
        <span class="dot" aria-hidden="true"></span>
        <span class="txt">{{ label() }}</span>
      </button>
      <div id="health-tip" role="tooltip" class="tip" [class.show]="open()">
        <strong>analyse-service : {{ status() }}</strong>
        @for (c of components(); track c.name) {
          <div class="row"><span>{{ c.name }}</span><span class="st" [class.bad]="c.status !== 'UP'">{{ c.status }}</span></div>
        } @empty {
          <div class="row muted">Aucun détail disponible</div>
        }
        @if (health.lastCheck(); as d) { <small>Vérifié à {{ d | date: 'HH:mm:ss' }} · actualisé toutes les 30 s</small> }
      </div>
    </div>
  `,
  styles: `
    .wrap { position: relative; }
    .chip { display: inline-flex; align-items: center; gap: 8px; min-height: 36px; padding: 0 14px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); font-weight: 600; font-size: .85rem; box-shadow: var(--shadow-1); }
    .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--muted); }
    .chip.up .dot { background: var(--success); box-shadow: 0 0 0 0 color-mix(in srgb, var(--success) 60%, transparent); animation: ping 2s infinite; }
    .chip.down { background: var(--danger-bg); color: var(--danger-text); border-color: transparent; }
    .chip.down .dot { background: var(--danger); }
    .tip { position: absolute; right: 0; top: calc(100% + 8px); z-index: 40; min-width: 260px; padding: 14px 16px; border-radius: 12px; background: var(--navy); color: #E6F2F5; box-shadow: var(--shadow-3); font-size: .85rem; display: grid; gap: 6px; opacity: 0; visibility: hidden; transform: translateY(-4px); transition: opacity .15s, transform .15s, visibility .15s; }
    .tip.show { opacity: 1; visibility: visible; transform: none; }
    .row { display: flex; justify-content: space-between; gap: 16px; }
    .row.muted { color: #B7D3DC; }
    .st { color: #6EE7A0; font-weight: 700; }
    .st.bad { color: #FF9FA2; }
    small { color: #B7D3DC; margin-top: 4px; }
    @keyframes ping { 70% { box-shadow: 0 0 0 7px transparent; } 100% { box-shadow: 0 0 0 0 transparent; } }
    @media (max-width: 560px) { .txt { display: none; } .chip { padding: 0 12px; } }
  `,
})
export class HealthChipComponent {
  protected readonly health = inject(HealthService);
  protected readonly open = signal(false);

  protected readonly status = computed(() => this.health.health()?.status ?? '…');
  protected readonly state = computed(() => {
    const s = this.health.health()?.status;
    return s === 'UP' ? 'up' : s ? 'down' : 'wait';
  });
  protected readonly label = computed(() => {
    const s = this.state();
    return s === 'up' ? 'Service opérationnel' : s === 'down' ? 'Service indisponible' : 'Vérification…';
  });
  protected readonly components = computed(() =>
    Object.entries(this.health.health()?.components ?? {}).map(([name, c]) => ({ name, status: c.status })),
  );
}
