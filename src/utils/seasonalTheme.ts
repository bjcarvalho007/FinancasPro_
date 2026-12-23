export type SeasonKind = 'christmas' | 'new_year';

export interface SeasonalConfig {
  kind: SeasonKind;
  year: number;
  isEveOrDay: boolean;
  shortLabel: string;
  headline: string;
  subtitle: string;
  splashTag: string;
}

/**
 * Automatically returns the active holiday theme config for Christmas and New Year,
 * or null outside the festive window so the application automatically returns to normal.
 *
 * - Christmas: December 1 through December 26 (inclusive)
 * - New Year:  December 27 through January 6 (inclusive)
 */
export function getActiveSeasonalConfig(referenceDate: Date = new Date()): SeasonalConfig | null {
  const month = referenceDate.getMonth(); // 0 = Jan, 11 = Dec
  const day = referenceDate.getDate();
  const year = referenceDate.getFullYear();

  // Christmas window: Dec 1 – Dec 26
  if (month === 11 && day >= 1 && day <= 26) {
    const isEveOrDay = day === 24 || day === 25;
    return {
      kind: 'christmas',
      year,
      isEveOrDay,
      shortLabel: 'Feliz Natal',
      headline: isEveOrDay ? 'Feliz Natal!' : 'Feliz Natal e Boas Festas!',
      subtitle: isEveOrDay
        ? 'Que a paz, a união e a prosperidade iluminem o seu lar.'
        : 'Celebrando suas conquistas e preparando um novo ciclo próspero.',
      splashTag: 'Especial de Natal'
    };
  }

  // New Year window: Dec 27 – Jan 6
  if ((month === 11 && day >= 27) || (month === 0 && day <= 6)) {
    const targetYear = month === 11 ? year + 1 : year;
    const isEveOrDay = (month === 11 && day === 31) || (month === 0 && day === 1);
    return {
      kind: 'new_year',
      year: targetYear,
      isEveOrDay,
      shortLabel: `Feliz ${targetYear}`,
      headline: `Feliz Ano Novo ${targetYear}!`,
      subtitle: isEveOrDay
        ? `Que ${targetYear} traga saúde, realizações e metas alcançadas.`
        : `Brindando a ${targetYear} com mais organização e tranquilidade financeira.`,
      splashTag: `Bem-vindo ${targetYear}`
    };
  }

  // Outside festive dates: system behaves 100% normally
  return null;
}
