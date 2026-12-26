import { Role } from '../api/user.models';

/** Zones de l'application et modules disponibles dans chacune. Un module n'est listé que lorsque ses pages existent. */
export type Area = 'patient' | 'admin' | 'medecin' | 'nutritionniste' | 'coach' | 'pharmacien';
export type StaffArea = Exclude<Area, 'patient'>;

export interface NavItem {
  label: string;
  icon: string;
  path: string;
  /** Actif seulement sur l'URL exacte (page d'accueil du module). */
  exact?: boolean;
}

export interface ModuleNav {
  id: string;
  label: string;
  icon: string;
  /** Variable CSS d'accent du module (styles.css). */
  accent: string;
  items: NavItem[];
}

const ANALYSES_PATIENT: ModuleNav = {
  id: 'analyses',
  label: 'Analyses',
  icon: 'flask',
  accent: 'var(--mod-analyses)',
  items: [
    { label: 'Synthèse', icon: 'grid', path: '/patient/synthese' },
    { label: 'Résultats', icon: 'clipboard', path: '/patient/resultats' },
    { label: 'Évolution', icon: 'activity', path: '/patient/evolution' },
    { label: 'Analyses', icon: 'flask', path: '/patient/analyses' },
  ],
};

const ACCUEIL_PATIENT: ModuleNav = {
  id: 'accueil',
  label: 'Accueil',
  icon: 'grid',
  accent: 'var(--primary)',
  items: [
    { label: 'Accueil', icon: 'grid', path: '/patient', exact: true },
    { label: 'Profil', icon: 'user', path: '/patient/profil' },
  ],
};

const ACCUEIL_ADMIN: ModuleNav = {
  id: 'accueil',
  label: 'Accueil',
  icon: 'grid',
  accent: 'var(--primary)',
  items: [{ label: 'Tableau de bord', icon: 'grid', path: '/admin', exact: true }],
};

const ACCUEIL_MEDECIN: ModuleNav = {
  id: 'accueil',
  label: 'Accueil',
  icon: 'grid',
  accent: 'var(--primary)',
  items: [{ label: 'Tableau de bord', icon: 'grid', path: '/medecin', exact: true }],
};

const UTILISATEURS_ADMIN: ModuleNav = {
  id: 'utilisateurs',
  label: 'Utilisateurs',
  icon: 'users',
  accent: 'var(--mod-users)',
  items: [
    { label: 'Utilisateurs', icon: 'users', path: '/admin/utilisateurs' },
    { label: 'Dossier patient', icon: 'activity', path: '/admin/dossier' },
  ],
};

const DOSSIER_MEDECIN: ModuleNav = {
  id: 'dossier',
  label: 'Dossier patient',
  icon: 'users',
  accent: 'var(--mod-users)',
  items: [{ label: 'Dossier patient', icon: 'activity', path: '/medecin/dossier' }],
};

const ANALYSES_ADMIN: ModuleNav = {
  id: 'analyses',
  label: 'Analyses',
  icon: 'flask',
  accent: 'var(--mod-analyses)',
  items: [
    { label: 'Tableau de bord', icon: 'grid', path: '/admin/synthese-analyses' },
    { label: 'Analyses', icon: 'flask', path: '/admin/analyses' },
    { label: 'Résultats', icon: 'clipboard', path: '/admin/resultats' },
  ],
};

const SUPERVISION: ModuleNav = {
  id: 'supervision',
  label: 'Supervision',
  icon: 'server',
  accent: 'var(--mod-users)',
  items: [{ label: 'Supervision', icon: 'server', path: '/admin/supervision' }],
};

const SANTE_ACCENT = 'var(--mod-sante)';

const SANTE_PATIENT: ModuleNav = {
  id: 'sante',
  label: 'Santé quotidienne',
  icon: 'heart',
  accent: SANTE_ACCENT,
  items: [
    { label: 'Aujourd’hui', icon: 'plus', path: '/patient/sante', exact: true },
    { label: 'Historique', icon: 'clipboard', path: '/patient/sante/historique' },
    { label: 'Tendances', icon: 'activity', path: '/patient/sante/tendances' },
    { label: 'Analyse de symptômes', icon: 'search', path: '/patient/sante/symptomes' },
    { label: 'Activité', icon: 'heart', path: '/patient/sante/activite' },
  ],
};

const SANTE_MEDECIN: ModuleNav = {
  id: 'sante',
  label: 'Santé quotidienne',
  icon: 'heart',
  accent: SANTE_ACCENT,
  items: [{ label: 'Suivi d’un patient', icon: 'heart', path: '/medecin/sante' }],
};

const SANTE_ADMIN: ModuleNav = {
  id: 'sante',
  label: 'Santé quotidienne',
  icon: 'heart',
  accent: SANTE_ACCENT,
  items: [
    { label: 'Suivi d’un patient', icon: 'heart', path: '/admin/sante', exact: true },
    { label: 'Symptômes', icon: 'clipboard', path: '/admin/sante/symptomes' },
  ],
};

const RDV_ACCENT = 'var(--mod-rdv)';

const RDV_PATIENT: ModuleNav = {
  id: 'rendezvous',
  label: 'Rendez-vous',
  icon: 'calendar',
  accent: RDV_ACCENT,
  items: [
    { label: 'Mes rendez-vous', icon: 'calendar', path: '/patient/rendez-vous', exact: true },
    { label: 'Réserver', icon: 'plus', path: '/patient/rendez-vous/nouveau' },
    { label: 'Nutrition', icon: 'leaf', path: '/patient/rendez-vous/nutrition' },
  ],
};

const RDV_MEDECIN: ModuleNav = {
  id: 'rendezvous',
  label: 'Rendez-vous',
  icon: 'calendar',
  accent: RDV_ACCENT,
  items: [
    { label: 'Agenda', icon: 'calendar', path: '/medecin/rendez-vous', exact: true },
    { label: 'Nouveau rendez-vous', icon: 'plus', path: '/medecin/rendez-vous/nouveau' },
  ],
};

const RDV_ADMIN: ModuleNav = {
  id: 'rendezvous',
  label: 'Rendez-vous',
  icon: 'calendar',
  accent: RDV_ACCENT,
  items: [
    { label: 'Rendez-vous', icon: 'calendar', path: '/admin/rendez-vous', exact: true },
    { label: 'Nouveau rendez-vous', icon: 'plus', path: '/admin/rendez-vous/nouveau' },
  ],
};

const NUTRITION_ACCENT = 'var(--mod-nutrition)';

const NUTRITION_PATIENT: ModuleNav = {
  id: 'nutrition',
  label: 'Nutrition',
  icon: 'leaf',
  accent: NUTRITION_ACCENT,
  items: [
    { label: 'Ma nutrition', icon: 'leaf', path: '/patient/nutrition', exact: true },
    { label: 'Mes plans', icon: 'clipboard', path: '/patient/nutrition/plans' },
    { label: 'Recettes', icon: 'search', path: '/patient/nutrition/recettes' },
  ],
};

const NUTRITION_ADMIN: ModuleNav = {
  id: 'nutrition',
  label: 'Nutrition',
  icon: 'leaf',
  accent: NUTRITION_ACCENT,
  items: [
    { label: 'Nutritionnistes', icon: 'leaf', path: '/admin/nutrition', exact: true },
    { label: 'Plans nutritionnels', icon: 'clipboard', path: '/admin/nutrition/plans' },
    { label: 'Rendez-vous nutrition', icon: 'calendar', path: '/admin/nutrition/rendez-vous' },
  ],
};

const COACHING_ADMIN: ModuleNav = {
  id: 'coaching',
  label: 'Coaching',
  icon: 'dumbbell',
  accent: 'var(--mod-coach)',
  items: [
    { label: 'Programmes sportifs', icon: 'dumbbell', path: '/admin/programmes', exact: true },
    { label: 'Nouveau programme', icon: 'plus', path: '/admin/programmes/nouveau' },
    { label: 'Coachs sportifs', icon: 'users', path: '/admin/coaching', exact: true },
  ],
};

const PHARMACIE_ADMIN: ModuleNav = {
  id: 'pharmacie',
  label: 'Pharmacie',
  icon: 'pill',
  accent: 'var(--mod-pharmacie)',
  items: [
    { label: 'Pharmacies', icon: 'pill', path: '/admin/pharmacie', exact: true },
    { label: 'Produits et stocks', icon: 'clipboard', path: '/admin/pharmacie/produits' },
  ],
};

const ACCUEIL_NUTRITIONNISTE: ModuleNav = {
  id: 'accueil',
  label: 'Accueil',
  icon: 'grid',
  accent: 'var(--primary)',
  items: [{ label: 'Tableau de bord', icon: 'grid', path: '/nutritionniste', exact: true }],
};

const NUTRITION_NUTRITIONNISTE: ModuleNav = {
  id: 'nutrition',
  label: 'Nutrition',
  icon: 'leaf',
  accent: NUTRITION_ACCENT,
  items: [
    { label: 'Rendez-vous', icon: 'calendar', path: '/nutritionniste/rendez-vous' },
    { label: 'Patients', icon: 'users', path: '/nutritionniste/patients' },
    { label: 'Plans nutritionnels', icon: 'clipboard', path: '/nutritionniste/plans' },
  ],
};

const COACHING_COACH: ModuleNav = {
  id: 'coaching',
  label: 'Coaching',
  icon: 'dumbbell',
  accent: 'var(--mod-coach)',
  items: [
    { label: 'Programmes sportifs', icon: 'dumbbell', path: '/coach/programmes', exact: true },
    { label: 'Nouveau programme', icon: 'plus', path: '/coach/programmes/nouveau' },
    { label: 'Coachs sportifs', icon: 'users', path: '/coach/annuaire', exact: true },
  ],
};

const NUTRITION_COACH: ModuleNav = {
  id: 'nutrition',
  label: 'Nutrition',
  icon: 'leaf',
  accent: NUTRITION_ACCENT,
  items: [
    { label: 'Plans de mes patients', icon: 'clipboard', path: '/coach/nutrition/plans' },
    { label: 'Nutritionnistes', icon: 'leaf', path: '/coach/nutrition', exact: true },
  ],
};

const PHARMACIE_PHARMACIEN: ModuleNav = {
  id: 'pharmacie',
  label: 'Pharmacie',
  icon: 'pill',
  accent: 'var(--mod-pharmacie)',
  items: [
    { label: 'Produits et stocks', icon: 'pill', path: '/pharmacien/produits' },
    { label: 'Réservations', icon: 'clipboard', path: '/pharmacien/reservations' },
    { label: 'Outils', icon: 'shield', path: '/pharmacien/outils' },
    { label: 'Pharmacies', icon: 'grid', path: '/pharmacien', exact: true },
  ],
};

const ACCUEIL_COACH: ModuleNav = {
  id: 'accueil',
  label: 'Accueil',
  icon: 'grid',
  accent: 'var(--primary)',
  items: [{ label: 'Tableau de bord', icon: 'grid', path: '/coach', exact: true }],
};

const COACHING_PATIENT: ModuleNav = {
  id: 'coaching',
  label: 'Coach sportif',
  icon: 'dumbbell',
  accent: 'var(--mod-coach)',
  items: [{ label: 'Mes programmes', icon: 'dumbbell', path: '/patient/coaching' }],
};

const PHARMACIE_PATIENT: ModuleNav = {
  id: 'pharmacie',
  label: 'Pharmacie',
  icon: 'pill',
  accent: 'var(--mod-pharmacie)',
  items: [
    { label: 'Médicaments', icon: 'pill', path: '/patient/pharmacie', exact: true },
    { label: 'Mes réservations', icon: 'clipboard', path: '/patient/pharmacie/reservations' },
  ],
};

export const AREA_MODULES: Readonly<Record<Area, ModuleNav[]>> = {
  patient: [ACCUEIL_PATIENT, ANALYSES_PATIENT, RDV_PATIENT, SANTE_PATIENT, NUTRITION_PATIENT, COACHING_PATIENT, PHARMACIE_PATIENT],
  admin: [ACCUEIL_ADMIN, ANALYSES_ADMIN, RDV_ADMIN, SANTE_ADMIN, NUTRITION_ADMIN, COACHING_ADMIN, PHARMACIE_ADMIN, UTILISATEURS_ADMIN, SUPERVISION],
  medecin: [ACCUEIL_MEDECIN, RDV_MEDECIN, SANTE_MEDECIN, DOSSIER_MEDECIN],
  nutritionniste: [ACCUEIL_NUTRITIONNISTE, NUTRITION_NUTRITIONNISTE],
  coach: [ACCUEIL_COACH, COACHING_COACH, NUTRITION_COACH],
  pharmacien: [PHARMACIE_PHARMACIEN],
};

/** Le chemin « /admin/patients/:id » (dossier patient) appartient au module Analyses. */
const EXTRA_PREFIXES: Readonly<Record<string, string[]>> = {
  'admin:analyses': ['/admin/patients'],
  'admin:rendezvous': ['/admin/rendez-vous'],
  'patient:rendezvous': ['/patient/rendez-vous'],
  'medecin:rendezvous': ['/medecin/rendez-vous'],
  'admin:sante': ['/admin/sante'],
  'medecin:sante': ['/medecin/sante'],
  'patient:sante': ['/patient/sante'],
  'patient:nutrition': ['/patient/nutrition'],
  'coach:coaching': ['/coach/programmes'],
  'admin:coaching': ['/admin/programmes'],
  'nutritionniste:nutrition': ['/nutritionniste/patients'],
};

export function isModuleActive(area: Area, module: ModuleNav, url: string): boolean {
  const path = url.split(/[?#]/)[0];
  const under = (prefix: string) => path === prefix || path.startsWith(prefix + '/');
  return (
    module.items.some((i) => (i.exact ? path === i.path : under(i.path))) ||
    (EXTRA_PREFIXES[`${area}:${module.id}`] ?? []).some(under)
  );
}

/** Zone d'accueil de chaque rôle. */
const HOME_OF_ROLE: Readonly<Partial<Record<Role, string>>> = {
  ADMIN: '/admin',
  MEDECIN: '/medecin',
  PATIENT: '/patient',
  NUTRITIONNISTE: '/nutritionniste',
  COACH: '/coach',
  PHARMACIEN: '/pharmacien',
};

export function homeOfRole(role: Role): string | null {
  return HOME_OF_ROLE[role] ?? null;
}
