import { Component, ElementRef, OnDestroy, OnInit, signal, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, HealthEntry, Symptom } from './api.service';

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnDestroy, OnInit {
  connectionState = signal<'checking' | 'connected' | 'error'>('checking');
  symptoms = signal<Symptom[]>([]);
  entries = signal<HealthEntry[]>([]);
  loadingSymptoms = signal(false);
  loadingEntries = signal(false);
  savingEntry = signal(false);
  editingEntryId = signal<number | null>(null);
  deleteConfirmationId = signal<number | null>(null);
  deletingEntryId = signal<number | null>(null);
  notice = signal('');
  noticeType = signal<'success' | 'error'>('success');

  entry: HealthEntry = {
    userId: 1,
    date: this.today(),
  };
  selectedSymptomId: number | null = null;
  symptomIntensity = 'Modérée';

  @ViewChild('entryFormCard') private entryFormCard?: ElementRef<HTMLElement>;

  private imcRefreshTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly api: ApiService) {}

  get connectionLabel(): string {
    if (this.connectionState() === 'connected') return 'Backend connecté';
    if (this.connectionState() === 'error') return 'Backend indisponible';
    return 'Connexion au backend…';
  }

  ngOnInit(): void {
    this.loadSymptoms();
    this.loadEntries();
  }

  ngOnDestroy(): void {
    if (this.imcRefreshTimer !== null) clearTimeout(this.imcRefreshTimer);
  }

  loadSymptoms(): void {
    this.loadingSymptoms.set(true);
    this.api.getSymptoms().subscribe({
      next: (symptoms) => {
        this.symptoms.set(symptoms);
        this.connectionState.set('connected');
        this.loadingSymptoms.set(false);
      },
      error: (error: unknown) => {
        this.connectionState.set('error');
        this.loadingSymptoms.set(false);
        this.showError(error);
      },
    });
  }

  loadEntries(): void {
    if (this.imcRefreshTimer !== null) {
      clearTimeout(this.imcRefreshTimer);
      this.imcRefreshTimer = null;
    }
    this.fetchEntries(0);
  }

  isImcPending(entry: HealthEntry): boolean {
    return entry.imc == null && entry.poids != null && entry.taille != null && entry.taille > 0;
  }

  private fetchEntries(attempt: number): void {
    this.loadingEntries.set(attempt === 0);
    this.api.getEntries(this.entry.userId).subscribe({
      next: (entries) => {
        this.entries.set(entries);
        this.connectionState.set('connected');
        this.loadingEntries.set(false);
        if (attempt < 5 && entries.some((entry) => this.isImcPending(entry))) {
          this.imcRefreshTimer = setTimeout(() => {
            this.imcRefreshTimer = null;
            this.fetchEntries(attempt + 1);
          }, 1000);
        }
      },
      error: (error: unknown) => {
        this.connectionState.set('error');
        this.loadingEntries.set(false);
        this.imcRefreshTimer = null;
        this.showError(error);
      },
    });
  }

  createEntry(): void {
    const editingId = this.editingEntryId();
    if (editingId !== null) {
      this.updateEntry(editingId);
      return;
    }

    const symptomId = this.selectedSymptomId;
    this.savingEntry.set(true);
    this.api.createEntry(this.entry).subscribe({
      next: (created) => {
        if (symptomId === null) {
          this.finishEntryCreation(created.userId);
          this.showSuccess('Journée enregistrée avec succès.');
          return;
        }

        if (created.id === undefined) {
          this.finishEntryCreation(created.userId);
          this.showErrorMessage('La journée est enregistrée, mais son identifiant est absent. Le symptôme n’a pas pu être associé.');
          return;
        }

        this.api.addDailySymptom({
          userId: created.userId,
          journeeSanteId: created.id,
          symptomeId: symptomId,
          intensite: this.symptomIntensity,
          date: created.date,
        }).subscribe({
          next: () => {
            this.finishEntryCreation(created.userId);
            this.showSuccess('Journée enregistrée et symptôme ajouté aux symptômes du jour.');
          },
          error: (error: unknown) => {
            this.finishEntryCreation(created.userId);
            this.showErrorMessage(`Journée enregistrée, mais le symptôme n’a pas pu être associé : ${this.api.getErrorMessage(error)}`);
          },
        });
      },
      error: (error: unknown) => {
        this.savingEntry.set(false);
        this.showError(error);
      },
    });
  }

  editEntry(entry: HealthEntry): void {
    if (entry.id === undefined) {
      this.showErrorMessage('Impossible de modifier cette journée : son identifiant est manquant.');
      return;
    }

    this.entry = {
      userId: entry.userId,
      date: entry.date,
      poids: entry.poids,
      taille: entry.taille,
      tensionSystolique: entry.tensionSystolique,
      tensionDiastolique: entry.tensionDiastolique,
      sommeil: entry.sommeil,
      activitePhysique: entry.activitePhysique,
      eauBue: entry.eauBue,
      calories: entry.calories,
      stress: entry.stress,
      humeur: entry.humeur,
      alimentation: entry.alimentation,
    };
    this.selectedSymptomId = null;
    this.editingEntryId.set(entry.id);
    this.deleteConfirmationId.set(null);
    this.entryFormCard?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  cancelEdit(): void {
    this.entry = {
      userId: this.entry.userId,
      date: this.today(),
    };
    this.selectedSymptomId = null;
    this.symptomIntensity = 'Modérée';
    this.editingEntryId.set(null);
  }

  requestDelete(entry: HealthEntry): void {
    if (entry.id === undefined) {
      this.showErrorMessage('Impossible de supprimer cette journée : son identifiant est manquant.');
      return;
    }
    this.deleteConfirmationId.set(entry.id);
  }

  cancelDelete(): void {
    this.deleteConfirmationId.set(null);
  }

  confirmDelete(entry: HealthEntry): void {
    if (entry.id === undefined) {
      this.showErrorMessage('Impossible de supprimer cette journée : son identifiant est manquant.');
      return;
    }

    const id = entry.id;
    this.deletingEntryId.set(id);
    this.api.deleteEntry(id).subscribe({
      next: () => {
        this.deletingEntryId.set(null);
        this.deleteConfirmationId.set(null);
        if (this.editingEntryId() === id) this.cancelEdit();
        this.showSuccess('Journée de santé supprimée.');
        this.loadEntries();
      },
      error: (error: unknown) => {
        this.deletingEntryId.set(null);
        this.showError(error);
      },
    });
  }

  private updateEntry(id: number): void {
    this.savingEntry.set(true);
    this.api.updateEntry(id, this.entry).subscribe({
      next: () => {
        this.savingEntry.set(false);
        this.cancelEdit();
        this.showSuccess('Journée de santé modifiée.');
        this.loadEntries();
      },
      error: (error: unknown) => {
        this.savingEntry.set(false);
        this.showError(error);
      },
    });
  }

  private showSuccess(message: string): void {
    this.noticeType.set('success');
    this.notice.set(message);
  }

  private showErrorMessage(message: string): void {
    this.noticeType.set('error');
    this.notice.set(message);
  }

  private showError(error: unknown): void {
    this.noticeType.set('error');
    this.notice.set(this.api.getErrorMessage(error));
  }

  private finishEntryCreation(userId: number): void {
    this.savingEntry.set(false);
    this.entry = { userId, date: this.today() };
    this.selectedSymptomId = null;
    this.symptomIntensity = 'Modérée';
    this.loadEntries();
  }

  private today(): string {
    const now = new Date();
    const offset = now.getTimezoneOffset() * 60_000;
    return new Date(now.getTime() - offset).toISOString().slice(0, 10);
  }
}
