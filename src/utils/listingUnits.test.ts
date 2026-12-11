import { describe, it, expect } from 'vitest';
import { unitsLabel, unitsOf } from './listingUnits';

describe('unitsOf', () => {
  it('treats a listing without unit fields as one unit, available', () => {
    expect(unitsOf({})).toEqual({ total: 1, available: 1 });
    expect(unitsOf(undefined)).toEqual({ total: 1, available: 1 });
  });

  it('assumes all units are available when only the total is known', () => {
    expect(unitsOf({ totalUnits: 4 })).toEqual({ total: 4, available: 4 });
  });

  it('never reports more available than the total, or fewer than zero', () => {
    expect(unitsOf({ totalUnits: 2, availableUnits: 9 })).toEqual({ total: 2, available: 2 });
    expect(unitsOf({ totalUnits: 2, availableUnits: -1 })).toEqual({ total: 2, available: 0 });
  });
});

describe('unitsLabel', () => {
  it('says nothing for an ordinary single apartment', () => {
    expect(unitsLabel({})).toBeNull();
    expect(unitsLabel({ totalUnits: 1, availableUnits: 1 })).toBeNull();
  });

  it('shows how many units are available', () => {
    expect(unitsLabel({ totalUnits: 5, availableUnits: 3 })).toBe('3 units available');
    expect(unitsLabel({ totalUnits: 5 })).toBe('5 units available');
  });

  it('flags the last unit of a multi-unit listing', () => {
    expect(unitsLabel({ totalUnits: 5, availableUnits: 1 })).toBe('Only 1 unit left');
  });

  it('says nothing when none are left', () => {
    expect(unitsLabel({ totalUnits: 5, availableUnits: 0 })).toBeNull();
  });

  it('says nothing for a shortlet, which is booked by date', () => {
    expect(unitsLabel({ propertyType: 'shortlet', totalUnits: 6, availableUnits: 4 })).toBeNull();
  });
});
