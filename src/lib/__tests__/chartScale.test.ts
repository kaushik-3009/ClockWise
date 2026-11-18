import { describe, it, expect } from 'vitest';
import { formatAxisDuration, niceTicks } from '../chartScale';

describe('niceTicks', () => {
  it('uses round duration steps', () => {
    expect(niceTicks(50 * 60, 'duration')).toEqual([0, 900, 1800, 2700, 3600]);
    expect(niceTicks(5 * 3600, 'duration')).toEqual([0, 7200, 14400, 21600]);
    expect(niceTicks(7 * 3600, 'duration').map(formatAxisDuration)).toEqual([
      '0',
      '2h',
      '4h',
      '6h',
      '8h',
    ]);
  });

  it('uses whole numbers for counts', () => {
    expect(niceTicks(3, 'count')).toEqual([0, 1, 2, 3]);
    expect(niceTicks(17, 'count')).toEqual([0, 5, 10, 15, 20]);
  });

  it('has a sensible scale when everything is zero', () => {
    expect(niceTicks(0, 'count')).toEqual([0, 1]);
  });
});
