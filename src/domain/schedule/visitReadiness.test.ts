import type { ApiAssessmentListItem } from '@/domain/notes/interfaces/AssessmentApi';
import type { ApiUnitsSummary } from '@/domain/schedule/interfaces/BookingApi';
import { createVisitLabel, intakeFrom, readinessBlock } from '@/domain/schedule/visitReadiness';

const note = (overrides: Partial<ApiAssessmentListItem>) =>
  ({
    service_code: 'pt',
    status: 'signed',
    standing: 'active',
    note_type: 'evaluation',
    ...overrides,
  }) as ApiAssessmentListItem;

const units = (visit: number, remaining: number | null) =>
  ({ visit, remaining }) as ApiUnitsSummary;

const base = {
  roleType: 'therapist',
  intake: { evaluation: true, carePlan: true },
  patientName: 'Theo Lindgren',
  patientStatus: 'active',
  statusNote: undefined,
  payer: 'medicaid',
  units: null,
};

describe('visitReadiness', () => {
  it('counts only signed, active notes of the same service', () => {
    const notes = [
      note({}),
      note({ note_type: 'care_plan', standing: 'inactive' }),
      note({ note_type: 'care_plan', service_code: 'ot' }),
    ];
    expect(intakeFrom(notes, 'pt')).toEqual({ evaluation: true, carePlan: false });
  });

  it('labels Create Visit with what is due, and never for a DSP', () => {
    expect(createVisitLabel({ evaluation: false, carePlan: false }, false)).toBe(
      'Start Evaluation'
    );
    expect(createVisitLabel({ evaluation: true, carePlan: false }, false)).toBe('Start Care Plan');
    expect(createVisitLabel({ evaluation: true, carePlan: true }, false)).toBe('Create Visit');
    expect(createVisitLabel({ evaluation: false, carePlan: false }, true)).toBe('Create Visit');
  });

  it('blocks a suspended patient unless private pay', () => {
    const suspended = { ...base, patientStatus: 'suspended', statusNote: 'Hospital stay' };
    expect(readinessBlock(suspended)).toBe(
      'Theo Lindgren is suspended (Hospital stay). Set the payer to Private pay, or ask the office to reactivate the patient.'
    );
    expect(readinessBlock({ ...suspended, payer: 'private_pay' })).toBeNull();
  });

  it('blocks an assistant when the evaluation or care plan is missing', () => {
    const intake = { evaluation: true, carePlan: false };
    expect(readinessBlock({ ...base, roleType: 'assistant', intake })).toMatch(
      /Only therapists can create those/
    );
    expect(readinessBlock({ ...base, intake })).toBeNull();
  });

  it('blocks a visit that needs more units than are left', () => {
    expect(readinessBlock({ ...base, units: units(4, 3) })).toMatch(
      /needs 4 units but only 3 are available/
    );
    expect(readinessBlock({ ...base, units: units(4, 4) })).toBeNull();
    expect(readinessBlock({ ...base, units: units(4, null) })).toBeNull();
  });
});
