
import { Routes } from '@angular/router';

import { Login } from './features/auth/login/login';

// ================== PATIENT ==================

import { PatientLayout } from './features/patient/layout/patient-layout';
import { Dashboard } from './features/patient/dashboard/dashboard';
import { Appointments } from './features/patient/appointments/appointments';
import { Consultations } from './features/patient/consultations/consultations';
import { HealthTracking } from './features/patient/health-tracking/health-tracking';
import { Profile } from './features/patient/profile/profile';
import { Nutrition } from './features/patient/nutrition/nutrition';
import { Symptoms } from './features/patient/symptoms/symptoms';
import { AnalysesComponent } from './features/patient/analyses/analyses';

// ================== DOCTOR ==================

import { DoctorLayout } from './features/doctor/layout/doctor-layout';
import { DoctorDashboard } from './features/doctor/dashboard/dashboard';
import { DoctorAppointments } from './features/doctor/appointments/appointments';
import { DoctorConsultations } from './features/consultations/consultations';
import { DoctorRendezVous } from './features/doctor/rendez_vous/rendez_vous';
import { DoctorAnalyses } from './features/doctor/analyses/analyses';

// ================== NUTRITIONIST ==================

import { NutritionistLayout } from './features/nutritionist/layout/nutritionist-layout';
import { NutritionistDashboard } from './features/nutritionist/dashboard/dashboard';
import { MesPatients } from './features/nutritionist/patients/mes-patients';
import { PlansNutritionnels } from './features/nutritionist/plans-nutritionnels/plans-nutritionnels';
import { NutritionistConsultations } from './features/nutritionist/consultations/consultations';

export const routes: Routes = [

  // ================== AUTHENTIFICATION ==================

  {
    path: '',
    component: Login
  },
  {
    path: 'login',
    component: Login
  },

  // ================== ESPACE PATIENT ==================

  {
    path: 'patient',
    component: PatientLayout,
    children: [
      { path: 'dashboard', component: Dashboard },
      { path: 'appointments', component: Appointments },
      { path: 'consultations', component: Consultations },
      { path: 'health-tracking', component: HealthTracking },
      { path: 'profile', component: Profile },
      { path: 'nutrition', component: Nutrition },
      { path: 'symptoms', component: Symptoms },
      { path: 'analyses', component: AnalysesComponent },

      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      }
    ]
  },

  // ================== ESPACE MÉDECIN ==================

  {
    path: 'doctor',
    component: DoctorLayout,
    children: [
      { path: 'dashboard', component: DoctorDashboard },
      { path: 'appointments', component: DoctorAppointments },
      { path: 'rendezvous', component: DoctorRendezVous },
      { path: 'consultations', component: DoctorConsultations },
      { path: 'analyses', component: DoctorAnalyses },

      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      }
    ]
  },

  // ================== ESPACE NUTRITIONNISTE ==================

  {
    path: 'nutritionist',
    component: NutritionistLayout,
    children: [
      { path: 'dashboard', component: NutritionistDashboard },
      { path: 'patients', component: MesPatients },
      { path: 'plans-nutritionnels', component: PlansNutritionnels },
      { path: 'consultations', component: NutritionistConsultations },

      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      }
    ]
  },

  // ================== ROUTE INCONNUE ==================

  {
    path: '**',
    redirectTo: 'login'
  }

];
