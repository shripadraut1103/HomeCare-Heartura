import { parseIsoDate } from '@/utils/dateFormat';

export const LICENSE_WARNING_DAYS = 90;
const DAY_MS = 86_400_000;

export type LicenseExpiry = { kind: 'expired' | 'expiring'; days: number } | null;

export function licenseExpiry(expiresOn: string | undefined, now = new Date()): LicenseExpiry {
  if (!expiresOn) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((parseIsoDate(expiresOn).getTime() - today.getTime()) / DAY_MS);
  if (days < 0) return { kind: 'expired', days };
  if (days <= LICENSE_WARNING_DAYS) return { kind: 'expiring', days };
  return null;
}
