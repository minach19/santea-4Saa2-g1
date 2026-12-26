import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs';
import { UserExtrasApi } from '../../core/api/user-extras.api';

/** Pays déduit du numéro de téléphone (rien si inconnu). */
@Component({
  selector: 'app-user-country',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (pays()?.pays; as nom) { <span class="badge plain info">{{ pays()?.drapeau }} {{ nom }}</span> }`,
})
export class UserCountryComponent {
  private readonly api = inject(UserExtrasApi);
  readonly userId = input.required<number>();
  protected readonly pays = toSignal(toObservable(this.userId).pipe(switchMap((id) => this.api.pays(id))), { initialValue: null });
}
