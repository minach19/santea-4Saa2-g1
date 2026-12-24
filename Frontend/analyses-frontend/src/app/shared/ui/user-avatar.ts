import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs';
import { UserExtrasApi } from '../../core/api/user-extras.api';

/** Avatar de l'utilisateur ; ses initiales tant que l'image n'est pas disponible. */
@Component({
  selector: 'app-user-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="avatar lg" aria-hidden="true">@if (url(); as u) { <img [src]="u" alt="" /> } @else { {{ initials() }} }</span>`,
  styles: `.avatar { width: var(--size, 64px); height: var(--size, 64px); font-size: calc(var(--size, 64px) * .34); overflow: hidden; } img { width: 100%; height: 100%; display: block; }`,
})
export class UserAvatarComponent {
  private readonly api = inject(UserExtrasApi);
  readonly userId = input.required<number>();
  readonly initials = input('');
  protected readonly url = toSignal(toObservable(this.userId).pipe(switchMap((id) => this.api.avatar(id))), { initialValue: null });
}
