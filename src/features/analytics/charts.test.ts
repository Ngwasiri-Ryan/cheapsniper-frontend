import { describe, expect, test } from 'vitest';
import { bySlot } from './charts';

describe('bySlot', () => {
  test('adds up exams that share a weekday and an hour, Monday first', () => {
    // Local times, so the test gives the same answer in every time zone.
    const at = (day: number, hour: number) => new Date(2031, 5, day, hour).toISOString();
    const { counts, hours, most } = bySlot([
      { starts_at: at(2, 13), exams: 1 }, // Monday
      { starts_at: at(9, 13), exams: 2 }, // the Monday after
      { starts_at: at(8, 9), exams: 1 } // Sunday
    ]);
    expect(counts.get('0-13')).toBe(3);
    expect(counts.get('6-9')).toBe(1);
    expect(hours).toEqual([9, 13]);
    expect(most).toBe(3);
  });

  test('has nothing for no exams', () => {
    expect(bySlot([])).toEqual({ counts: new Map(), hours: [], most: 0 });
  });
});
