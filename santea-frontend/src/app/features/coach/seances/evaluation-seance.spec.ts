import { TestBed } from '@angular/core/testing';

import { EvaluationSeance } from './evaluation-seance';

describe('EvaluationSeance (effort ressenti)', () => {
  beforeAll(() => {
    // jsdom ne gère pas encore <dialog>.showModal()
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
  });

  it('envoie la note choisie, ou null pour « Sans noter »', () => {
    TestBed.configureTestingModule({ imports: [EvaluationSeance] });
    const fixture = TestBed.createComponent(EvaluationSeance);
    fixture.componentRef.setInput('titre', 'Jogging');
    const notes: (number | null)[] = [];
    fixture.componentInstance.valider.subscribe((n) => notes.push(n));
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const boutons = () => Array.from(page.querySelectorAll<HTMLButtonElement>('.actions button'));

    expect(page.querySelectorAll('.note').length).toBe(10);
    expect(boutons()[2].disabled).toBe(true); // Enregistrer sans note choisie

    page.querySelectorAll<HTMLButtonElement>('.note')[8].click();
    fixture.detectChanges();
    expect(page.textContent).toContain('9 / 10 : Très difficile');
    boutons()[2].click();
    boutons()[1].click();

    expect(notes).toEqual([9, null]);
  });
});
