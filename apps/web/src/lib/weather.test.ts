import { describe, it, expect } from 'vitest';
import { codeToWeather } from '@/lib/weather';

describe('weather codes', () => {
  it('treats snow as wet weather, as the models were trained to', () => {
    for (const c of [71, 73, 75, 77, 85, 86]) expect(codeToWeather(c), String(c)).toBe('Rainy');
  });
  it('keeps clear, fog and rain as they were', () => {
    expect([0, 3, 45, 61, 95].map(codeToWeather)).toEqual(['Clear', 'Clear', 'Foggy', 'Rainy', 'Rainy']);
  });
});
