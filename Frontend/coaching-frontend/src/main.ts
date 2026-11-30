import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { CoachingShell } from './app/coaching/coaching-shell';

bootstrapApplication(CoachingShell, appConfig)
  .catch((err) => console.error(err));
