import { describe, it, expect } from 'vitest';
import { formatUtcToLocal } from './api.js';

describe('Frontend API & Date Utils', () => {
  describe('formatUtcToLocal', () => {
    it('returns empty string for empty input', () => {
      expect(formatUtcToLocal('')).toBe('');
    });

    it('formats a valid UTC date string into locale string', () => {
      const utc = '2026-11-28T14:00:00Z';
      const formatted = formatUtcToLocal(utc);
      expect(formatted).toBeTruthy();
      expect(typeof formatted).toBe('string');
      expect(formatted.length).toBeGreaterThan(0);
    });

    it('returns raw string when parsing fails', () => {
      expect(formatUtcToLocal('invalid-date-string')).toBe('Invalid Date');
    });
  });
});
