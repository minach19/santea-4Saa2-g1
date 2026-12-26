import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, catchError, map, of, switchMap, tap, throwError } from 'rxjs';
import { Consultation, StatusRendezVous } from '../../../core/api/rdv.models';
import { RdvNutrition, RdvNutritionApi } from '../../../core/api/rdv-nutrition.api';
import { GoogleApi, googleConnectError, openGoogle } from '../../../core/api/google.api';
import { UserApi } from '../../../core/api/user.api';
import { User } from '../../../core/api/user.models';
import { isApiError } from '../../../core/http/api-error';
import { AuthSession } from '../../../core/session/auth-session';
import { ConfirmService } from '../../../core/ui/confirm.service';
import { ToastService } from '../../../core/ui/toast.service';
import { formatDateFr, toIsoDate } from '../../../core/util/dates';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { HeaderStat, PageHeaderComponent } from '../../../shared/ui/page-header';
import { SlideOverComponent } from '../../../shared/ui/slide-over';
import { SectionState } from '../../dossier/data/section-state';
import { UserDirectory } from '../data/user-directory';
import { tomorrowIso } from '../data/rdv-utils';
import { ConsultationFormComponent } from '../ui/consultation-form';
import { RdvStatusComponent } from '../ui/rdv-status';

/** Rendez-vous nutritionnels : le patient réserve et relie son agenda Google ; le nutritionniste confirme, reporte ou annule. */
@Component({
  selector: 'app-rdv-nutrition-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, ReactiveFormsModule, EmptyStateComponent, ErrorStateComponent, IconComponent, PageHeaderComponent, SlideOverComponent, RdvStatusComponent, ConsultationFormComponent, RouterLink],
  template: `
    <div class="page" style="--acc: var(--mod-rdv)">
      <app-page-header [title]="patient() ? 'Mes rendez-vous nutrition' : admin() ? 'Rendez-vous nutrition' : 'Mes consultations'"
        [subtitle]="patient() ? 'Rencontrez un nutritionniste et gardez vos dates dans votre agenda.' : admin() ? 'Toutes les consultations de nutrition de la plateforme.' : 'Confirmez, reportez ou annulez les demandes de vos patients.'"
        [crumbs]="patient() ? [{ label: 'Accueil', link: '/patient' }, { label: 'Rendez-vous', link: '/patient/rendez-vous' }, { label: 'Nutrition' }] : [admin() ? { label: 'Administration', link: '/admin' } : { label: 'Nutritionniste', link: '/nutritionniste' }, { label: 'Rendez-vous' }]"
        [stats]="stats()">
        @if (patient()) { <a class="btn btn-ghost" routerLink="/patient/rendez-vous/consultations"><app-icon name="clipboard" size="sm" /> Mes consultations</a> <button type="button" class="btn btn-primary" (click)="openForm(null)"><app-icon name="plus" size="sm" /> Réserver</button> }
      </app-page-header>

      @if (patient()) {
        <section class="card gcal" aria-labelledby="gcal-t">
          <span class="ic"><app-icon name="calendar" /></span>
          <div>
            <h2 id="gcal-t">Google Agenda</h2>
            <p class="muted">{{ calendar() === 'connected' ? 'Votre agenda est relié : vos rendez-vous nutrition peuvent y être ajoutés.' : calendar() === 'unavailable' ? 'Le service d’agenda ne répond pas pour le moment.' : 'Reliez votre agenda pour y retrouver vos rendez-vous nutrition.' }}</p>
          </div>
          @if (calendar() === 'connected') {
            <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="syncCalendar()"><app-icon name="refresh" size="sm" /> Synchroniser</button>
            <button type="button" class="btn btn-ghost" [disabled]="busy()" (click)="disconnectCalendar()">Déconnecter</button>
          } @else if (calendar() === 'disconnected') {
            <button type="button" class="btn btn-ghost" [disabled]="busy()" (click)="connectCalendar()"><app-icon name="link" size="sm" /> Relier mon agenda</button>
          }
        </section>
      }

      @switch (rdvs.status()) {
        @case ('error') { <app-error-state [error]="rdvs.error()" title="Rendez-vous indisponibles" (retry)="load()" /> }
        @case ('ready') {
          @if (sorted().length === 0) {
            <app-empty-state art="chart" title="Aucun rendez-vous" [message]="patient() ? 'Réservez votre premier rendez-vous avec un nutritionniste.' : 'Les demandes des patients apparaîtront ici.'" />
          } @else {
            <ul class="list">
              @for (r of sorted(); track r.id) {
                <li class="card" [class.off]="r.status === 'CANCELLED' || r.status === 'COMPLETED'">
                  <time [attr.datetime]="r.dateRendezVous + 'T' + r.heureDebut"><b>{{ r.dateRendezVous | date: 'dd' }}</b><span>{{ r.dateRendezVous | date: 'MMM yyyy' }}</span></time>
                  <div class="body">
                    <strong>{{ dir.name(patient() ? r.nutritionistId : r.patientId) }}</strong>
                    <span class="muted"><span class="num">{{ r.heureDebut }}</span> · {{ r.motif }}@if (admin()) { · avec {{ dir.name(r.nutritionistId) }} }</span>
                  </div>
                  <app-rdv-status [status]="r.status" />
                  @if (open(r)) {
                    <div class="acts">
                      @if (!patient() && r.status === 'PENDING') { <button type="button" class="btn btn-primary btn-sm" [disabled]="busy()" (click)="confirmRdv(r)"><app-icon name="check" size="sm" /> Confirmer</button> }
                      @if (!patient() && r.status === 'CONFIRMED') { <button type="button" class="btn btn-primary btn-sm" [disabled]="busy()" (click)="openReport(r)"><app-icon name="clipboard" size="sm" /> Rédiger le compte rendu</button> }
                      <button type="button" class="btn btn-ghost btn-sm" [disabled]="busy()" (click)="openForm(r)">Reporter</button>
                      <button type="button" class="btn btn-ghost btn-sm del" [disabled]="busy()" (click)="cancel(r)">Annuler</button>
                    </div>
                  } @else if (r.status === 'COMPLETED') {
                    <div class="acts"><button type="button" class="btn btn-ghost btn-sm" [disabled]="busy()" (click)="openReport(r)"><app-icon name="clipboard" size="sm" /> Compte rendu</button></div>
                  } @else if (!patient()) {
                    <div class="acts"><button type="button" class="btn btn-ghost btn-sm del" [disabled]="busy()" (click)="remove(r)"><app-icon name="trash" size="sm" /> Supprimer</button></div>
                  }
                </li>
              }
            </ul>
          }
        }
        @default { <div class="card" aria-busy="true" aria-label="Chargement"><div class="skeleton" style="height:180px"></div></div> }
      }
    </div>

    @if (report(); as rp) {
      <app-slide-over title="Compte rendu" [subtitle]="dir.name(patient() ? rp.rdv.nutritionistId : rp.rdv.patientId) + ' · ' + day(rp.rdv.dateRendezVous)" (closed)="report.set(null)">
        @if (rp.edit) {
          <app-consultation-form [nutrition]="true" [rdv]="rp.rdv" [consultation]="rp.consultation" (saved)="reportSaved()" (cancelled)="report.set(null)" />
        } @else if (rp.consultation; as c) {
          <dl class="cr">
            <div><dt>Bilan nutritionnel</dt><dd>{{ c.diagnostic }}</dd></div>
            <div><dt>Observations</dt><dd>{{ c.observations || '—' }}</dd></div>
            <div class="reco"><dt>Recommandations</dt><dd>{{ c.recommandations || '—' }}</dd></div>
          </dl>
          <p class="muted">Consultation du {{ day(c.dateConsultation) }} · {{ c.duree }} min</p>
          @if (!patient()) { <div class="form-actions"><button type="button" class="btn btn-primary" (click)="report.set({ rdv: rp.rdv, consultation: c, edit: true })"><app-icon name="edit" size="sm" /> Modifier</button></div> }
        } @else {
          <app-empty-state art="chart" title="Aucun compte rendu" message="Aucun compte rendu n’est enregistré pour ce rendez-vous." />
        }
      </app-slide-over>
    }

    @if (formOpen()) {
      <app-slide-over [title]="editing() ? 'Reporter le rendez-vous' : 'Réserver un rendez-vous'" (closed)="formOpen.set(false)">
        <form [formGroup]="form" (ngSubmit)="save()" novalidate>
          @if (error()) { <p class="banner danger" role="alert">{{ error() }}</p> }
          @if (!editing()) {
            <div class="field">
              <label for="rn-n">Nutritionniste *</label>
              <select id="rn-n" class="select" formControlName="nutritionistId">
                <option value="" disabled>{{ people.status() === 'loading' ? 'Chargement…' : 'Sélectionnez' }}</option>
                @for (u of nutritionists(); track u.id) { <option [value]="u.id">{{ u.prenom }} {{ u.nom }}{{ u.specialite ? ' · ' + u.specialite : '' }}</option> }
              </select>
              @if (people.status() === 'error') { <p class="err" role="alert">Impossible de charger la liste.</p> }
            </div>
          }
          <div class="two">
            <div class="field"><label for="rn-d">Date *</label><input id="rn-d" class="input" type="date" [min]="minDate" formControlName="dateRendezVous" /></div>
            <div class="field"><label for="rn-h">Heure *</label><input id="rn-h" class="input" type="time" formControlName="heureDebut" /></div>
          </div>
          <div class="field"><label for="rn-m">Motif *</label><textarea id="rn-m" class="textarea" maxlength="300" formControlName="motif" placeholder="Ex. Bilan nutritionnel"></textarea></div>
          <div class="form-actions">
            <button type="button" class="btn btn-ghost" (click)="formOpen.set(false)">Fermer</button>
            <button type="submit" class="btn btn-primary" [disabled]="busy()">{{ busy() ? 'Enregistrement…' : 'Enregistrer' }}</button>
          </div>
        </form>
      </app-slide-over>
    }
  `,
  styles: `
    .gcal { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2); margin-bottom: var(--s3); }
    .gcal > div { flex: 1 1 260px; }
    .gcal h2 { font-size: 1.05rem; }
    .gcal p { margin: 2px 0 0; }
    .ic { display: grid; place-items: center; width: 46px; height: 46px; border-radius: 14px; color: var(--mod-rdv); background: color-mix(in srgb, var(--mod-rdv) 14%, transparent); }
    .list { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
    .list li { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2); }
    .off { opacity: .68; }
    time { display: grid; justify-items: center; min-width: 84px; padding: 10px; border-radius: 14px; background: color-mix(in srgb, var(--mod-rdv) 12%, transparent); }
    time b { font-size: 1.5rem; line-height: 1.1; }
    time span { font-size: .78rem; font-weight: 600; }
    .body { flex: 1 1 220px; display: grid; gap: 2px; min-width: 0; overflow-wrap: anywhere; }
    .acts { display: flex; flex-wrap: wrap; gap: 8px; }
    .del { color: var(--danger-text); }
    .cr { display: grid; gap: 12px; margin: 0 0 var(--s2); }
    .cr div { padding: 14px 16px; border-radius: 14px; background: var(--surface-2); }
    .cr .reco { background: color-mix(in srgb, var(--mod-nutrition) 12%, transparent); }
    .cr dt { margin-bottom: 4px; color: var(--muted); font-size: .8rem; font-weight: 650; }
    .cr dd { margin: 0; overflow-wrap: anywhere; white-space: pre-line; }
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s2); }
  `,
})
export class RdvNutritionPage {
  readonly mode = input.required<'patient' | 'nutritionniste' | 'admin'>();
  protected readonly admin = computed(() => this.mode() === 'admin');
  protected readonly patient = computed(() => this.mode() === 'patient');

  private readonly api = inject(RdvNutritionApi);
  private readonly google = inject(GoogleApi);
  private readonly users = inject(UserApi);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly dir = inject(UserDirectory);
  private readonly meId = inject(AuthSession).user()?.id ?? 0;

  protected readonly rdvs = new SectionState<RdvNutrition[]>();
  protected readonly people = new SectionState<User[]>();
  protected readonly calendar = signal<'unknown' | 'connected' | 'disconnected' | 'unavailable'>('unknown');
  protected readonly formOpen = signal(false);
  protected readonly report = signal<{ rdv: RdvNutrition; consultation: Consultation | null; edit: boolean } | null>(null);
  protected readonly day = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? formatDateFr(d) : d);
  protected readonly editing = signal<RdvNutrition | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly minDate = tomorrowIso();
  protected readonly nutritionists = computed(() => (this.people.data() ?? []).filter((u) => u.statut === 'ACTIF'));
  protected readonly form = inject(FormBuilder).nonNullable.group({
    nutritionistId: ['', Validators.required],
    dateRendezVous: ['', Validators.required],
    heureDebut: ['', Validators.required],
    motif: ['', [Validators.required, Validators.pattern(/\S/)]],
  });

  /** À venir d'abord (du plus proche au plus lointain), puis terminés et annulés. */
  protected readonly sorted = computed(() =>
    [...(this.rdvs.data() ?? [])].sort((a, b) => Number(!this.open(a)) - Number(!this.open(b)) || (a.dateRendezVous + a.heureDebut).localeCompare(b.dateRendezVous + b.heureDebut)),
  );
  protected readonly stats = computed<HeaderStat[]>(() => {
    const l = this.rdvs.data();
    const today = toIsoDate(new Date());
    return l?.length
      ? [
          { label: 'À venir', value: l.filter((r) => this.open(r) && r.dateRendezVous >= today).length },
          { label: 'À confirmer', value: l.filter((r) => r.status === 'PENDING').length },
          { label: 'Au total', value: l.length },
        ]
      : [];
  });

  ngOnInit(): void {
    this.load();
    if (!this.patient()) return;
    this.google.calendarStatus().subscribe({ next: (s) => this.calendar.set(s.connected ? 'connected' : 'disconnected'), error: () => this.calendar.set('unavailable') });
    const q = this.route.snapshot.queryParamMap;
    if (q.has('googleCalendar')) {
      if (q.get('googleCalendar') === 'error') this.toast.error(q.get('googleCalendarMessage') || 'Connexion à Google Agenda impossible.');
      void this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
    }
  }

  protected load(): void { this.rdvs.load(this.fetch()); }
  protected open(r: RdvNutrition): boolean { return r.status === 'PENDING' || r.status === 'CONFIRMED'; }

  protected openForm(r: RdvNutrition | null): void {
    this.editing.set(r);
    this.error.set('');
    this.form.reset(r ? { nutritionistId: r.nutritionistId, dateRendezVous: r.dateRendezVous, heureDebut: r.heureDebut, motif: r.motif } : undefined);
    if (!r && this.people.status() !== 'ready') this.people.load(this.users.list('NUTRITIONNISTE'));
    this.formOpen.set(true);
  }

  protected save(): void {
    const v = this.form.getRawValue();
    if (this.form.invalid) { this.error.set('Veuillez remplir tous les champs.'); return; }
    if (v.dateRendezVous < this.minDate) { this.error.set('Choisissez une date à partir de demain.'); return; }
    const r = this.editing();
    const body = { ...v, nutritionistId: String(v.nutritionistId), motif: v.motif.trim(), patientId: r?.patientId ?? String(this.meId) };
    this.error.set('');
    const saved = (x: RdvNutrition) =>
      x.nutritionistId === body.nutritionistId && x.dateRendezVous === body.dateRendezVous && x.heureDebut === body.heureDebut && x.motif === body.motif && this.open(x);
    this.run(r ? this.api.update(r.id, body) : this.api.create(body), saved, r ? 'Rendez-vous reporté.' : 'Demande de rendez-vous envoyée.', (m) => this.error.set(m), () => this.formOpen.set(false));
  }

  protected confirmRdv(r: RdvNutrition): void {
    this.change(r, this.api.confirm(r.id), 'CONFIRMED', 'Rendez-vous confirmé.');
  }

  protected async cancel(r: RdvNutrition): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Annuler ce rendez-vous ?', message: 'Le créneau sera libéré.', confirmLabel: 'Annuler le rendez-vous', danger: true });
    if (ok) this.change(r, this.api.cancel(r.id), 'CANCELLED', 'Rendez-vous annulé.');
  }

  /** Rendez-vous confirmé : saisie. Rendez-vous terminé : lecture du compte rendu enregistré. */
  protected openReport(r: RdvNutrition): void {
    if (r.status === 'CONFIRMED') { this.report.set({ rdv: r, consultation: null, edit: true }); return; }
    this.busy.set(true);
    this.api.details(r.id).subscribe({
      next: (d) => { this.busy.set(false); this.report.set({ rdv: r, consultation: d.consultation, edit: false }); },
      error: (e: unknown) => this.failed(e),
    });
  }

  protected reportSaved(): void {
    this.report.set(null);
    this.load();
  }

  protected async remove(r: RdvNutrition): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Supprimer ce rendez-vous ?', message: 'Il sera supprimé définitivement de la liste.', confirmLabel: 'Supprimer', danger: true });
    if (!ok) return;
    this.busy.set(true);
    this.api.delete(r.id).subscribe({ next: () => { this.busy.set(false); this.toast.success('Rendez-vous supprimé.'); this.load(); }, error: (e: unknown) => this.failed(e) });
  }

  protected connectCalendar(): void {
    this.busy.set(true);
    this.google.calendarUrl().subscribe({
      next: (r) => { this.busy.set(false); if (!openGoogle(r.authorizationUrl)) this.toast.error('Adresse de connexion Google inattendue.'); },
      error: (e: unknown) => { this.busy.set(false); this.toast.error(googleConnectError(e)); },
    });
  }

  protected syncCalendar(): void {
    this.busy.set(true);
    this.google.calendarSync().subscribe({ next: (r) => { this.busy.set(false); this.toast.success(`${r.synchronizedCount} rendez-vous ajouté(s) à votre agenda.`); this.load(); }, error: (e: unknown) => this.failed(e) });
  }

  protected disconnectCalendar(): void {
    this.busy.set(true);
    this.google.calendarDisconnect().subscribe({ next: () => { this.busy.set(false); this.calendar.set('disconnected'); this.toast.success('Google Agenda déconnecté.'); }, error: (e: unknown) => this.failed(e) });
  }

  private change(r: RdvNutrition, call: Observable<RdvNutrition>, status: StatusRendezVous, message: string): void {
    this.run(call, (x) => x.id === r.id && x.status === status, message, (m) => this.toast.error(m), () => undefined);
  }

  /**
   * Le service enregistre le rendez-vous avant de prévenir RabbitMQ : s'il répond une erreur 5xx, on relit la liste
   * pour savoir si le changement a été enregistré, au lieu d'annoncer un échec à tort.
   */
  private run(call: Observable<RdvNutrition>, isSaved: (x: RdvNutrition) => boolean, message: string, onError: (m: string) => void, onDone: () => void): void {
    this.busy.set(true);
    call
      .pipe(
        map(() => true),
        catchError((e: unknown) => (isApiError(e) && (e.status >= 500 || e.status === 0) ? this.fetch().pipe(switchMap((l) => (l.some(isSaved) ? of(false) : throwError(() => e)))) : throwError(() => e))),
      )
      .subscribe({
        next: (notified) => {
          this.busy.set(false);
          onDone();
          this.toast.success(notified ? message : `${message} Les notifications sont momentanément indisponibles.`);
          this.load();
        },
        error: (e: unknown) => { this.busy.set(false); onError(isApiError(e) ? e.detail : 'Opération impossible.'); },
      });
  }

  private fetch(): Observable<RdvNutrition[]> {
    return (this.patient() ? this.api.ofPatient(this.meId) : this.admin() ? this.api.all() : this.api.ofNutritionist(this.meId)).pipe(tap((l) => this.dir.ensure(l.flatMap((r) => [r.patientId, r.nutritionistId]))));
  }

  private failed(e: unknown): void {
    this.busy.set(false);
    this.toast.error(isApiError(e) ? e.detail : 'Opération impossible.');
  }
}
