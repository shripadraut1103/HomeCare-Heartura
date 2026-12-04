import { formatDistance, straightLineMiles } from '@/domain/notes/places';

const whiteHouse = { lat: 38.8977, lng: -77.0365 };
const statueOfLiberty = { lat: 40.6892, lng: -74.0445 };

describe('places', () => {
  it('measures the straight-line miles between the stops, like the web', () => {
    expect(formatDistance(straightLineMiles([whiteHouse, statueOfLiberty])).value).toBe('201.4');
    expect(straightLineMiles([whiteHouse])).toBe(0);
  });

  it('adds up every leg of a trip with more stops', () => {
    const there = straightLineMiles([whiteHouse, statueOfLiberty]);
    expect(straightLineMiles([whiteHouse, statueOfLiberty, whiteHouse])).toBeCloseTo(there * 2, 6);
  });

  it('follows the organization’s units and rounding', () => {
    expect(formatDistance(10.04)).toEqual({ value: '10.0', unit: 'mi' });
    expect(formatDistance(10.6, 'miles', '1')).toEqual({ value: '11', unit: 'mi' });
    expect(formatDistance(10, 'km')).toEqual({ value: '16.1', unit: 'km' });
  });
});
