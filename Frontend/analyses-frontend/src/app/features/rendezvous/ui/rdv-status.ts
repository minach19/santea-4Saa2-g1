import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { StatusRendezVous } from '../../../core/api/rdv.models';
import { STATUS_LABEL, STATUS_TONE } from '../data/rdv-utils';

/** Badge de statut d'un rendez-vous. */
@Component({
  selector: 'app-rdv-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="badge" [class]="'badge ' + tone()">{{ label() }}</span>`,
})
export class RdvStatusComponent {
  readonly status = input.required<StatusRendezVous>();
  protected readonly label = computed(() => STATUS_LABEL[this.status()]);
  protected readonly tone = computed(() => STATUS_TONE[this.status()]);
}
