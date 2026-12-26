import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Pharmacy, PharmacyApi, PharmacyRequest } from '../../core/api/pharmacy.api';
import { UserApi } from '../../core/api/user.api';
import { User } from '../../core/api/user.models';
import { isApiError } from '../../core/http/api-error';
import { IconComponent } from '../../shared/ui/icon';
import { SectionState } from '../dossier/data/section-state';
import { savedDespiteError } from './pharmacie-save';

/** Création ou modification d'une pharmacie (administration). */
@Component({
  selector: 'app-pharmacie-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, IconComponent],
  template: `
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      @if (error()) { <p class="banner danger" role="alert"><app-icon name="alert" size="sm" /> <span>{{ error() }}</span></p> }
      <div class="field"><label for="ph-nom">Nom *</label><input id="ph-nom" class="input" maxlength="150" formControlName="nom" placeholder="Ex. Pharmacie El Amen" [class.invalid]="bad('nom')" /></div>
      <div class="field"><label for="ph-adr">Adresse *</label><input id="ph-adr" class="input" maxlength="255" formControlName="adresse" placeholder="Rue, ville" [class.invalid]="bad('adresse')" /></div>
      <div class="two">
        <div class="field"><label for="ph-tel">Téléphone</label><input id="ph-tel" class="input" type="tel" maxlength="20" formControlName="telephone" placeholder="+216 71 000 000" [class.invalid]="bad('telephone')" /></div>
        <div class="field"><label for="ph-mail">E-mail</label><input id="ph-mail" class="input" type="email" maxlength="100" formControlName="email" [class.invalid]="bad('email')" /></div>
      </div>
      <div class="field"><label for="ph-hor">Horaires</label><input id="ph-hor" class="input" maxlength="255" formControlName="horaires" placeholder="Ex. Lun-Sam 8h-20h" /></div>
      <div class="field">
        <label for="ph-pro">Pharmacien responsable</label>
        <select id="ph-pro" class="select" formControlName="pharmacienId">
          <option value="">{{ pros.status() === 'loading' ? 'Chargement…' : 'Aucun' }}</option>
          @for (u of choices(); track u.id) { <option [value]="u.id">{{ u.prenom }} {{ u.nom }}</option> }
        </select>
      </div>
      <div class="two">
        <div class="field"><label for="ph-lat">Latitude</label><input id="ph-lat" class="input" type="number" step="any" min="-90" max="90" formControlName="latitude" [class.invalid]="bad('latitude')" /></div>
        <div class="field"><label for="ph-lon">Longitude</label><input id="ph-lon" class="input" type="number" step="any" min="-180" max="180" formControlName="longitude" [class.invalid]="bad('longitude')" /></div>
      </div>
      <label class="check"><input type="checkbox" formControlName="isActive" /> Pharmacie ouverte</label>
      <div class="form-actions">
        <button type="button" class="btn btn-ghost" (click)="cancelled.emit()">Annuler</button>
        <button type="submit" class="btn btn-primary" [disabled]="saving()">{{ saving() ? 'Enregistrement…' : pharmacie() ? 'Enregistrer' : 'Ajouter la pharmacie' }}</button>
      </div>
    </form>
  `,
  styles: `.two { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s2); } .check { display: flex; align-items: center; gap: 10px; margin: 4px 0 var(--s2); font-weight: 600; } .check input { width: 18px; height: 18px; accent-color: var(--mod-pharmacie); }`,
})
export class PharmacieFormComponent {
  readonly pharmacie = input<Pharmacy | null>(null);
  readonly existing = input<readonly Pharmacy[]>([]);
  readonly saved = output<void>();
  readonly cancelled = output<void>();

  private readonly api = inject(PharmacyApi);
  protected readonly pros = new SectionState<User[]>();
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly form = inject(FormBuilder).nonNullable.group({
    nom: ['', [Validators.required, Validators.pattern(/\S/)]],
    adresse: ['', [Validators.required, Validators.pattern(/\S/)]],
    telephone: ['', Validators.pattern(/^\+?[0-9 ]{8,20}$/)],
    email: ['', Validators.email],
    horaires: [''],
    pharmacienId: [''],
    latitude: [null as number | null, [Validators.min(-90), Validators.max(90)]],
    longitude: [null as number | null, [Validators.min(-180), Validators.max(180)]],
    isActive: [true],
  });
  /** Pharmaciens actifs, plus le responsable déjà enregistré même s'il est suspendu. */
  protected readonly choices = computed(() => (this.pros.data() ?? []).filter((u) => u.statut === 'ACTIF' || u.id === this.pharmacie()?.pharmacienId));

  constructor() { this.pros.load(inject(UserApi).list('PHARMACIEN')); }

  ngOnInit(): void {
    const p = this.pharmacie();
    if (!p) return;
    this.form.setValue({
      nom: p.nom, adresse: p.adresse, telephone: p.telephone ?? '', email: p.email ?? '', horaires: p.horaires ?? '',
      pharmacienId: p.pharmacienId ? String(p.pharmacienId) : '', latitude: p.latitude, longitude: p.longitude, isActive: p.isActive,
    });
  }

  protected bad(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && c.touched;
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Indiquez le nom et l’adresse, et vérifiez les champs en rouge.');
      return;
    }
    const v = this.form.getRawValue();
    const text = (s: string) => s.trim() || null;
    const p = this.pharmacie();
    const body: PharmacyRequest = {
      nom: v.nom.trim(), adresse: v.adresse.trim(), telephone: text(v.telephone), email: text(v.email), horaires: text(v.horaires),
      pharmacienId: v.pharmacienId ? Number(v.pharmacienId) : null, latitude: v.latitude, longitude: v.longitude, isActive: v.isActive,
      imageName: p?.imageName ?? null, stocks: p?.stocks ?? [],
    };
    const others = this.existing().filter((x) => x.id !== p?.id);
    if (body.telephone && others.some((x) => x.telephone === body.telephone)) { this.error.set('Ce téléphone est déjà utilisé par une autre pharmacie.'); return; }
    if (body.email && others.some((x) => x.email === body.email)) { this.error.set('Cet e-mail est déjà utilisé par une autre pharmacie.'); return; }

    const known = new Set(this.existing().map((x) => x.id));
    const same = (x: Pharmacy) =>
      (p ? x.id === p.id : !known.has(x.id)) &&
      (['nom', 'adresse', 'telephone', 'email', 'horaires', 'pharmacienId', 'latitude', 'longitude', 'isActive'] as const).every((k) => x[k] === body[k]);
    this.saving.set(true);
    this.error.set('');
    savedDespiteError(p ? this.api.update(p.id, body) : this.api.create(body), this.api.list(), (l) => l.some(same)).subscribe({
      next: () => this.saved.emit(),
      error: (e: unknown) => { this.saving.set(false); this.error.set(isApiError(e) ? e.detail : 'Impossible d’enregistrer cette pharmacie.'); },
    });
  }
}
