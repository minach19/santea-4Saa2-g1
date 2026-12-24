import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, debounceTime, distinctUntilChanged, map, of, switchMap } from 'rxjs';
import { NutritionApi, RecipeDetails, RecipeSearchResult } from '../../../core/api/nutrition.api';
import { ApiError, isApiError } from '../../../core/http/api-error';
import { EmptyStateComponent } from '../../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../../shared/ui/error-state';
import { IconComponent } from '../../../shared/ui/icon';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { SlideOverComponent } from '../../../shared/ui/slide-over';
import { SectionState } from '../../dossier/data/section-state';

/** Recherche de recettes et de leurs valeurs nutritionnelles (nutrition-service, API Spoonacular). */
@Component({
  selector: 'app-recettes-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, EmptyStateComponent, ErrorStateComponent, IconComponent, PageHeaderComponent, SlideOverComponent],
  template: `
    <div class="page" style="--acc: var(--mod-nutrition)">
      <app-page-header title="Recettes" subtitle="Des idées de plats et leurs informations nutritionnelles."
        [crumbs]="[{ label: 'Accueil', link: '/patient' }, { label: 'Nutrition', link: '/patient/nutrition' }, { label: 'Recettes' }]" />
      <div class="field">
        <label for="rc-q">Nom d’une recette ou d’un plat</label>
        <div class="search">
          <app-icon name="search" size="sm" />
          <input #q id="rc-q" class="input" type="search" autocomplete="off" placeholder="Ex. salade de quinoa" (input)="search(q.value)" />
        </div>
        @if (query().length < 2) { <p class="hint">Saisissez au moins 2 caractères.</p> }
      </div>

      @if (loading()) {
        <div class="card" aria-busy="true" aria-label="Recherche"><div class="skeleton" style="height:160px"></div></div>
      } @else if (error()) {
        <app-error-state [error]="error()" title="La recherche de recettes a échoué" (retry)="retry()" />
      } @else if (query().length >= 2 && results().length === 0) {
        <app-empty-state art="search" title="Aucune recette trouvée" message="Essayez un autre nom de plat." />
      } @else {
        <div class="cards">
          @for (r of results(); track r.id) {
            <button type="button" class="card recipe" (click)="open(r)">
              @if (r.image) { <img [src]="r.image" alt="" loading="lazy" /> }
              <span class="txt">
                <strong>{{ r.title }}</strong>
                <span class="muted">
                  @if (r.readyInMinutes !== null) { {{ r.readyInMinutes }} min }
                  @if (r.nutrition.calories !== null) { · {{ r.nutrition.calories | number: '1.0-0' }} kcal }
                  @if (r.nutrition.proteinGrams !== null) { · {{ r.nutrition.proteinGrams | number: '1.0-0' }} g protéines }
                </span>
              </span>
            </button>
          }
        </div>
      }
    </div>

    @if (selected(); as s) {
      <app-slide-over [title]="s.title" (closed)="selected.set(null)">
        @switch (details.status()) {
          @case ('loading') { <div class="skeleton" style="height:220px" aria-busy="true"></div> }
          @case ('error') { <app-error-state [error]="details.error()" title="Détails indisponibles" (retry)="open(s)" /> }
          @default {
            @if (details.data(); as d) {
              @if (d.image) { <img class="hero" [src]="d.image" alt="" /> }
              <p class="muted">@if (d.readyInMinutes !== null) { {{ d.readyInMinutes }} minutes } @if (d.servings !== null) { · {{ d.servings }} portions }</p>
              <dl class="facts">
                @if (d.nutrition.calories !== null) { <div><dt>Calories</dt><dd>{{ d.nutrition.calories | number: '1.0-0' }} kcal</dd></div> }
                @if (d.nutrition.proteinGrams !== null) { <div><dt>Protéines</dt><dd>{{ d.nutrition.proteinGrams | number: '1.0-1' }} g</dd></div> }
                @if (d.nutrition.carbohydratesGrams !== null) { <div><dt>Glucides</dt><dd>{{ d.nutrition.carbohydratesGrams | number: '1.0-1' }} g</dd></div> }
                @if (d.nutrition.fatGrams !== null) { <div><dt>Lipides</dt><dd>{{ d.nutrition.fatGrams | number: '1.0-1' }} g</dd></div> }
              </dl>
              @if (d.summary) { <h3>À propos</h3> <div [innerHTML]="d.summary"></div> }
              @if (d.ingredients.length) {
                <h3>Ingrédients</h3>
                <ul>@for (i of d.ingredients; track $index) { <li>{{ i.original || i.name }}</li> }</ul>
              }
              @if (d.instructions) { <h3>Préparation</h3> <div [innerHTML]="d.instructions"></div> }
            }
          }
        }
      </app-slide-over>
    }
  `,
  styles: `
    .cards { display: grid; gap: var(--s2); grid-template-columns: repeat(auto-fill, minmax(min(250px, 100%), 1fr)); }
    .recipe { padding: 0; overflow: hidden; text-align: left; display: flex; flex-direction: column; transition: transform .2s var(--ease), border-color .2s; }
    .recipe:hover { transform: translateY(-2px); border-color: var(--primary); }
    .recipe img { width: 100%; aspect-ratio: 16 / 10; object-fit: cover; }
    .txt { display: grid; gap: 4px; padding: var(--s2); }
    .txt .muted { font-size: .88rem; }
    .hero { width: 100%; border-radius: var(--radius); margin-bottom: var(--s2); }
    h3 { margin: var(--s3) 0 8px; }
    dl.facts { margin-top: var(--s2); }
  `,
})
export class RecettesPage {
  private readonly api = inject(NutritionApi);
  private readonly query$ = new Subject<string>();

  protected readonly query = signal('');
  protected readonly results = signal<RecipeSearchResult[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal<ApiError | null>(null);
  protected readonly selected = signal<RecipeSearchResult | null>(null);
  protected readonly details = new SectionState<RecipeDetails>();

  constructor() {
    this.query$
      .pipe(
        debounceTime(350),
        distinctUntilChanged(),
        switchMap((q) => {
          if (q.length < 2) return of({ list: [] as RecipeSearchResult[], error: null });
          this.loading.set(true);
          return this.run(q);
        }),
        takeUntilDestroyed(),
      )
      .subscribe((r) => this.show(r));
  }

  protected search(q: string): void {
    this.query.set(q.trim());
    this.query$.next(q.trim());
  }

  protected retry(): void {
    this.loading.set(true);
    this.run(this.query()).subscribe((r) => this.show(r));
  }

  protected open(r: RecipeSearchResult): void {
    this.selected.set(r);
    this.details.load(this.api.recipe(r.id));
  }

  private run(q: string) {
    return this.api.searchRecipes(q).pipe(
      map((list) => ({ list, error: null as ApiError | null })),
      catchError((e: unknown) => of({ list: [] as RecipeSearchResult[], error: isApiError(e) ? e : { status: -1, title: 'Erreur', detail: 'Réessayez dans quelques instants.' } })),
    );
  }

  private show(r: { list: RecipeSearchResult[]; error: ApiError | null }): void {
    this.results.set(r.list);
    this.error.set(r.error);
    this.loading.set(false);
  }
}
