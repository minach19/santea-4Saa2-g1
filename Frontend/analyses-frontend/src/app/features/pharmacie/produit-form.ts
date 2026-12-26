import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Produit, StockApi } from '../../core/api/stock.api';
import { isApiError } from '../../core/http/api-error';

/** Création ou modification d'un produit pharmaceutique. */
@Component({
  selector: 'app-produit-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      @if (error()) { <p class="banner danger" role="alert">{{ error() }}</p> }
      <div class="field"><label for="pr-nom">Nom *</label><input id="pr-nom" class="input" formControlName="nom" placeholder="Ex. Paracétamol" /></div>
      <div class="field">
        <label for="pr-cat">Catégorie *</label>
        <input id="pr-cat" class="input" formControlName="categorie" list="pr-cats" placeholder="Ex. Antalgique" />
        <datalist id="pr-cats"><option value="Antalgique"></option><option value="Antibiotique"></option><option value="Anti-inflammatoire"></option><option value="Vitamines"></option><option value="Dermatologie"></option></datalist>
      </div>
      <div class="two">
        <div class="field"><label for="pr-forme">Forme</label><input id="pr-forme" class="input" formControlName="formePharmaceutique" placeholder="Ex. Comprimé" /></div>
        <div class="field"><label for="pr-dos">Dosage</label><input id="pr-dos" class="input" formControlName="dosage" placeholder="Ex. 500 mg" /></div>
      </div>
      <div class="two">
        <div class="field"><label for="pr-lab">Laboratoire</label><input id="pr-lab" class="input" formControlName="laboratoire" /></div>
        <div class="field"><label for="pr-prix">Prix de référence (DT) *</label><input id="pr-prix" class="input" type="number" min="0" step="0.001" formControlName="prixReference" /></div>
      </div>
      <div class="two">
        <div class="field"><label for="pr-dci">Substance active (DCI)</label><input id="pr-dci" class="input" formControlName="dci" placeholder="Ex. Paracétamol" /></div>
        <div class="field"><label for="pr-rx">Code RxNorm</label><input id="pr-rx" class="input" formControlName="rxcui" placeholder="Ex. 161" /></div>
      </div>
      <div class="field"><label for="pr-desc">Description</label><textarea id="pr-desc" class="textarea" formControlName="description"></textarea></div>
      <label class="check"><input type="checkbox" formControlName="ordonnanceObligatoire" /> Ordonnance obligatoire</label>
      <div class="form-actions">
        <button type="button" class="btn btn-ghost" (click)="cancelled.emit()">Annuler</button>
        <button type="submit" class="btn btn-primary" [disabled]="saving()">{{ saving() ? 'Enregistrement…' : produit() ? 'Enregistrer' : 'Ajouter le produit' }}</button>
      </div>
    </form>
  `,
  styles: `.two { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s2); } .check { display: flex; align-items: center; gap: 10px; margin: 4px 0 var(--s2); font-weight: 600; } .check input { width: 18px; height: 18px; accent-color: var(--mod-pharmacie); }`,
})
export class ProduitFormComponent {
  readonly produit = input<Produit | null>(null);
  readonly saved = output<void>();
  readonly cancelled = output<void>();

  private readonly api = inject(StockApi);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly form = inject(FormBuilder).nonNullable.group({
    nom: ['', [Validators.required, Validators.pattern(/\S/)]],
    categorie: ['', [Validators.required, Validators.pattern(/\S/)]],
    formePharmaceutique: [''],
    dosage: [''],
    laboratoire: [''],
    dci: [''],
    rxcui: [''],
    prixReference: [null as number | null, [Validators.required, Validators.min(0)]],
    description: [''],
    ordonnanceObligatoire: [false],
  });

  ngOnInit(): void {
    const p = this.produit();
    if (p) {
      this.form.setValue({
        nom: p.nom, categorie: p.categorie, formePharmaceutique: p.formePharmaceutique ?? '', dosage: p.dosage ?? '', laboratoire: p.laboratoire ?? '', dci: p.dci ?? '', rxcui: p.rxcui ?? '',
        prixReference: p.prixReference, description: p.description ?? '', ordonnanceObligatoire: p.ordonnanceObligatoire,
      });
    }
  }

  protected save(): void {
    if (this.form.invalid) { this.error.set('Indiquez le nom, la catégorie et un prix positif.'); return; }
    const v = this.form.getRawValue();
    const text = (s: string) => s.trim() || null;
    const body = {
      nom: v.nom.trim(), categorie: v.categorie.trim(), formePharmaceutique: text(v.formePharmaceutique), dosage: text(v.dosage),
      laboratoire: text(v.laboratoire), dci: text(v.dci), rxcui: text(v.rxcui), prixReference: v.prixReference ?? 0, description: text(v.description), ordonnanceObligatoire: v.ordonnanceObligatoire,
    };
    const p = this.produit();
    this.saving.set(true);
    this.error.set('');
    (p ? this.api.update(p.id, body) : this.api.create(body)).subscribe({
      next: () => this.saved.emit(),
      error: (e: unknown) => { this.saving.set(false); this.error.set(isApiError(e) ? e.detail : 'Impossible d’enregistrer ce produit.'); },
    });
  }
}
