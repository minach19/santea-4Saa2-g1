import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Role } from '../../core/api/user.models';
import { IconComponent } from '../../shared/ui/icon';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { ProfessionalsTableComponent } from './professionals-table';

@Component({
  selector: 'app-professionnels-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, PageHeaderComponent, ProfessionalsTableComponent],
  template: `
    <div class="page" [style.--acc]="accent()">
      <app-page-header [title]="heading()" [subtitle]="subtitle()" [crumbs]="[{ label: areaLabel() }, { label: heading() }]" />
      <app-professionals-table [role]="role()" [icon]="icon()" [accent]="accent()" [adminLinks]="adminLinks()"
        [emptyTitle]="'Aucun ' + singular()" [emptyMessage]="'Les comptes ' + plural() + ' apparaîtront ici.'" />
      @if (note()) {
        <p class="banner info" role="status" style="margin-top:var(--s3)"><app-icon name="info" size="sm" /> <span>{{ note() }}</span></p>
      }
    </div>
  `,
})
export class ProfessionnelsPage {
  readonly heading = input.required<string>();
  readonly subtitle = input('');
  readonly role = input.required<Role>();
  readonly areaLabel = input.required<string>();
  readonly icon = input('users');
  readonly accent = input('var(--primary)');
  readonly singular = input('professionnel');
  readonly plural = input('professionnels');
  readonly note = input('');
  readonly adminLinks = input(false);
}
