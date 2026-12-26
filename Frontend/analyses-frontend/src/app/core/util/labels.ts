const ROLES: Record<string, string> = {
  PATIENT: 'Patient',
  MEDECIN: 'Médecin',
  NUTRITIONNISTE: 'Nutritionniste',
  COACH: 'Coach',
  PHARMACIEN: 'Pharmacien',
  ADMIN: 'Administrateur',
};

function capitalize(s: string): string {
  const t = s.toLowerCase().replace(/_/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function roleLabel(role: string | undefined | null): string {
  return role ? ROLES[role] ?? capitalize(role) : '—';
}

export function statutLabel(statut: string | undefined | null): string {
  return statut ? capitalize(statut) : '—';
}

/** ACTIF = succès ; tout autre statut (suspendu...) = avertissement. */
export function statutClass(statut: string | undefined | null): 'success' | 'warning' {
  return statut === 'ACTIF' ? 'success' : 'warning';
}
