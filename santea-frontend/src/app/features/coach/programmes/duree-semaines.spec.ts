import { dureeEnSemaines } from './programme-formulaire';

describe('dureeEnSemaines', () => {
  it('déduit la durée des dates, arrondie à la semaine supérieure', () => {
    expect(dureeEnSemaines('2026-12-16', '2026-12-30')).toBe(2);
    expect(dureeEnSemaines('2026-12-01', '2027-01-31')).toBe(9);
    expect(dureeEnSemaines('2026-12-16', '2026-12-16')).toBe(1);
    expect(dureeEnSemaines('2026-12-16', '2026-12-24')).toBe(2);
  });

  it('ne calcule rien sans date de fin ou si la fin précède le début', () => {
    expect(dureeEnSemaines('2026-12-16', '')).toBeNull();
    expect(dureeEnSemaines('2026-12-30', '2026-12-16')).toBeNull();
  });
});
