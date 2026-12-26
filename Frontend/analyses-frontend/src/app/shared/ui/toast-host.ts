import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../../core/ui/toast.service';
import { IconComponent } from './icon';

@Component({
  selector: 'app-toast-host',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="host" aria-live="polite" aria-atomic="false">
      @for (t of toasts.toasts(); track t.id) {
        <div class="toast" [class]="t.kind" [attr.role]="t.kind === 'error' ? 'alert' : 'status'">
          <app-icon [name]="t.kind === 'success' ? 'check' : t.kind === 'error' ? 'alert' : 'info'" />
          <span>{{ t.message }}</span>
          <button type="button" class="btn-icon" aria-label="Fermer la notification" (click)="toasts.dismiss(t.id)"><app-icon name="x" size="sm" /></button>
        </div>
      }
    </div>
  `,
  styles: `
    .host { position: fixed; right: 16px; bottom: 16px; z-index: 90; display: grid; gap: 8px; width: min(380px, calc(100vw - 32px)); }
    .toast { display: flex; align-items: center; gap: 12px; padding: 12px 8px 12px 16px; border-radius: 12px; background: var(--surface); border: 1px solid var(--border); border-left: 4px solid var(--info); box-shadow: var(--shadow-3); animation: in .3s var(--ease) both; }
    .toast span { flex: 1; font-size: .92rem; }
    .toast.success { border-left-color: var(--success); }
    .toast.success > app-icon { color: var(--success-text); }
    .toast.error { border-left-color: var(--danger); }
    .toast.error > app-icon { color: var(--danger-text); }
    .toast.info > app-icon { color: var(--info-text); }
    .btn-icon { width: 32px; height: 32px; }
    @keyframes in { from { opacity: 0; transform: translateY(12px) scale(.98); } to { opacity: 1; transform: none; } }
    @media (max-width: 640px) { .host { right: 16px; left: 16px; width: auto; } }
  `,
})
export class ToastHostComponent {
  protected readonly toasts = inject(ToastService);
}
