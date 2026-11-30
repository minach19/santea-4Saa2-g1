import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { SanteQuotidienneApi } from '../../../core/api/sante-quotidienne.api';
import { Symptome } from '../../../core/api/sante.models';
import { ApiError, isApiError } from '../../../core/http/api-error';
import { ConfirmService } from '../../../core/ui/confirm.service';
import { ToastService } from '../../../core/ui/toast.service';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { SanteStore } from '../data/sante-store';
import { textOrNull } from '../data/sante-utils';

/** Catalogue de symptômes proposé aux patients (administration) : liste, ajout, modification, suppression. */
@Component({
  selector: 'app-symptomes-admin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, EmptyStateComponent, ErrorStateComponent, IconComponent, PageHeaderComponent],
  templateUrl: './symptomes-admin.html',
})
export class SymptomesAdminPage {
  private readonly api = inject(SanteQuotidienneApi);
  private readonly store = inject(SanteStore);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly query = signal('');
  protected readonly editing = signal<Symptome | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal<ApiError | null>(null);

  protected readonly form = this.fb.group({
    nomSymptome: ['', [Validators.required, Validators.maxLength(100)]],
    description: [''],
  });

  protected readonly catalogue = this.store.catalogue;
  protected readonly error = this.store.catalogueError;
  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.store.catalogue().filter((s) => !q || `${s.nomSymptome} ${s.description ?? ''}`.toLowerCase().includes(q));
  });

  constructor() { this.reload(); }

  protected reload(): void {
    this.store.loadCatalogue(true);
  }

  protected edit(s: Symptome | null): void {
    this.editing.set(s);
    this.formError.set(null);
    this.form.reset({ nomSymptome: s?.nomSymptome ?? '', description: s?.description ?? '' });
  }

  protected submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const body = { nomSymptome: v.nomSymptome.trim(), description: textOrNull(v.description) };
    const current = this.editing();
    this.saving.set(true);
    this.formError.set(null);
    (current ? this.api.updateSymptome(current.id, body) : this.api.createSymptome(body)).subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.success(current ? 'Symptôme modifié.' : 'Symptôme ajouté.');
        this.edit(null);
        this.store.loadCatalogue(true);
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.formError.set(isApiError(e) ? e : { status: -1, title: 'Erreur', detail: 'Une erreur inattendue est survenue.' });
      },
    });
  }

  protected async remove(s: Symptome): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Supprimer ce symptôme ?',
      message: `« ${s.nomSymptome} » sera retiré du catalogue. Impossible s’il est déjà utilisé dans une journée.`,
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    this.api.deleteSymptome(s.id).subscribe({
      next: () => {
        this.toast.success('Symptôme supprimé.');
        this.store.loadCatalogue(true);
      },
      error: (e: unknown) => this.toast.error(isApiError(e) ? e.detail : 'Suppression impossible.'),
    });
  }
}
