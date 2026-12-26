import { CoachingError } from '../coaching-error';

/** Adresse du type /programmes/abc : aucun appel au serveur n'est utile. */
export function adresseProgrammeInvalide(): CoachingError {
  return new CoachingError(
    'introuvable',
    404,
    'Programme introuvable',
    'Cette adresse ne correspond à aucun programme.',
  );
}
