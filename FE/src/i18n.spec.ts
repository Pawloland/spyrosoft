import { describe, it, expect } from 'vitest';
import { formatHoursLabel, getFuelName, translations } from './i18n.js';

describe('Frontend i18n & Localization', () => {
  describe('formatHoursLabel', () => {
    it('formats hours in English correctly', () => {
      expect(formatHoursLabel(1, 'en')).toBe('1 hour');
      expect(formatHoursLabel(2, 'en')).toBe('2 hours');
      expect(formatHoursLabel(5, 'en')).toBe('5 hours');
      expect(formatHoursLabel(6, 'en')).toBe('6 hours');
    });

    it('formats hours in Polish correctly according to grammar rules', () => {
      expect(formatHoursLabel(1, 'pl')).toBe('1 godzina');
      expect(formatHoursLabel(2, 'pl')).toBe('2 godziny');
      expect(formatHoursLabel(3, 'pl')).toBe('3 godziny');
      expect(formatHoursLabel(4, 'pl')).toBe('4 godziny');
      expect(formatHoursLabel(5, 'pl')).toBe('5 godzin');
      expect(formatHoursLabel(6, 'pl')).toBe('6 godzin');
    });
  });

  describe('getFuelName', () => {
    it('translates clean fuels into Polish', () => {
      expect(getFuelName('biomass', 'pl')).toBe('Biomasa');
      expect(getFuelName('nuclear', 'pl')).toBe('Atom (Jądrowa)');
      expect(getFuelName('hydro', 'pl')).toBe('Wodna');
      expect(getFuelName('wind', 'pl')).toBe('Wiatr');
      expect(getFuelName('solar', 'pl')).toBe('Fotowoltaika');
    });

    it('translates fossil & other fuels into Polish', () => {
      expect(getFuelName('gas', 'pl')).toBe('Gaz');
      expect(getFuelName('coal', 'pl')).toBe('Węgiel');
      expect(getFuelName('imports', 'pl')).toBe('Import');
      expect(getFuelName('other', 'pl')).toBe('Inne');
    });

    it('falls back to English name when language is English', () => {
      expect(getFuelName('wind', 'en')).toBe('Wind');
      expect(getFuelName('solar', 'en')).toBe('Solar');
    });

    it('returns original key if fuel is unknown', () => {
      expect(getFuelName('geothermal', 'pl')).toBe('geothermal');
    });
  });

  describe('translations dictionary parity', () => {
    it('en and pl dictionaries should have matching keys', () => {
      const enKeys = Object.keys(translations.en).sort();
      const plKeys = Object.keys(translations.pl).sort();

      expect(enKeys).toEqual(plKeys);
    });
  });
});
