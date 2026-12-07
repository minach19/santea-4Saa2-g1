export interface GoogleHealthStatus {
  connected: boolean;
  lastSyncedAt: string | null;
  dailyGoalSteps: number;
}

export interface GoogleHealthDay {
  date: string;
  steps: number | null;
  caloriesBurned: number | null;
}

export interface GoogleHealthSyncResult {
  history: GoogleHealthDay[];
  totalStepsToday: number | null;
  dailyGoalSteps: number;
  progressPercent: number | null;
  lastSyncedAt: string | null;
  noData: boolean;
}
