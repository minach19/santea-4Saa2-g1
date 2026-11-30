import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CommandPaletteComponent } from './shared/ui/command-palette';
import { ConfirmHostComponent } from './shared/ui/confirm-host';
import { ToastHostComponent } from './shared/ui/toast-host';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, ToastHostComponent, ConfirmHostComponent, CommandPaletteComponent],
  template: `
    <router-outlet />
    <app-toast-host />
    <app-confirm-host />
    <app-command-palette />
  `,
})
export class App {}
