import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, input } from '@angular/core';

/** Objet 3D décoratif qui remplit son conteneur. */
@Component({
  selector: 'app-scene-3d',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '',
  host: { 'aria-hidden': 'true' },
  styles: ':host { display: block; position: relative; }',
})
export class Scene3dComponent {
  readonly shape = input.required<string>();

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    let destroy: (() => void) | null = null, gone = false;
    afterNextRender(async () => {
      const { Scene } = await import('./scene');
      if (gone) return;
      const scene = new Scene();
      if (!scene.supported) return;
      destroy = () => scene.destroy();
      host.append(scene.canvas);
      scene.show(this.shape());
    });
    inject(DestroyRef).onDestroy(() => { gone = true; destroy?.(); });
  }
}
