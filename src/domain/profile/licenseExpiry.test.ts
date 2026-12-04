import { licenseExpiry } from '@/domain/profile/licenseExpiry';

const now = new Date(2026, 11, 4, 15, 30);

describe('licenseExpiry', () => {
  it('warns from 90 days before the expiry date', () => {
    expect(licenseExpiry('2027-03-04', now)).toEqual({ kind: 'expiring', days: 90 });
    expect(licenseExpiry('2026-12-04', now)).toEqual({ kind: 'expiring', days: 0 });
    expect(licenseExpiry('2027-03-05', now)).toBeNull();
  });

  it('flags an expired license and ignores a missing date', () => {
    expect(licenseExpiry('2026-12-01', now)).toEqual({ kind: 'expired', days: -3 });
    expect(licenseExpiry(undefined, now)).toBeNull();
  });
});
