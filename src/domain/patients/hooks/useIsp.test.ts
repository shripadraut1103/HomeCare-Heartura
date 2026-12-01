import { newestFirst } from '@/domain/patients/hooks/useIsp';
import type { ApiPatientDocument } from '@/domain/patients/interfaces/PatientApi';

jest.mock('@/domain/patients/store/services/PatientServices', () => ({}));

const doc = (
  id: string,
  category: string,
  uploaded_at: string,
  document_date: string | null = null
): ApiPatientDocument => ({
  id,
  name: id,
  file_name: `${id}.pdf`,
  category,
  category_label: category.toUpperCase(),
  section: 'providers',
  section_label: 'Providers',
  status: 'active',
  status_label: 'Active',
  document_date,
  uploaded_at,
  uploaded_by: 'Kim',
  size: 1,
  mime_type: 'application/pdf',
  version: 1,
});

describe('newestFirst', () => {
  it('keeps only ISP documents, newest first by document date, then upload date', () => {
    const result = newestFirst([
      doc('old', 'isp', '2026-01-10T00:00:00Z'),
      doc('other', 'prescription', '2026-11-01T00:00:00Z'),
      doc('dated', 'isp', '2026-02-01T00:00:00Z', '2026-10-01'),
      doc('recent', 'isp', '2026-06-01T00:00:00Z'),
    ]);

    expect(result.map((document) => document.id)).toEqual(['dated', 'recent', 'old']);
  });
});
