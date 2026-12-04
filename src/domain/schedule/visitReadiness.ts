import type { ApiAssessmentListItem } from '@/domain/notes/interfaces/AssessmentApi';
import type { ApiUnitsSummary } from '@/domain/schedule/interfaces/BookingApi';

export type Intake = { evaluation: boolean; carePlan: boolean };

export function intakeFrom(notes: readonly ApiAssessmentListItem[], service: string): Intake {
  const active = notes.filter(
    (note) =>
      note.service_code === service && note.status === 'signed' && note.standing === 'active'
  );
  return {
    evaluation: active.some((note) => note.note_type === 'evaluation'),
    carePlan: active.some((note) => note.note_type === 'care_plan'),
  };
}

export function createVisitLabel(intake: Intake | null, isDsp: boolean) {
  if (isDsp || !intake) return 'Create Visit';
  if (!intake.evaluation) return 'Start Evaluation';
  if (!intake.carePlan) return 'Start Care Plan';
  return 'Create Visit';
}

type ReadinessInput = {
  roleType: string | undefined;
  intake: Intake | null;
  patientName: string;
  patientStatus: string | undefined;
  statusNote: string | undefined;
  payer: string | null;
  units: ApiUnitsSummary | null;
};

export function readinessBlock({
  roleType,
  intake,
  patientName,
  patientStatus,
  statusNote,
  payer,
  units,
}: ReadinessInput): string | null {
  if (patientStatus === 'suspended' && payer !== 'private_pay') {
    const reason = statusNote ? ` (${statusNote})` : '';
    return `${patientName} is suspended${reason}. Set the payer to Private pay, or ask the office to reactivate the patient.`;
  }
  if (roleType === 'assistant' && intake && (!intake.evaluation || !intake.carePlan)) {
    return 'This patient has no active evaluation and care plan. Only therapists can create those.';
  }
  if (units && units.remaining !== null && units.visit > units.remaining) {
    return `This visit needs ${units.visit} units but only ${units.remaining} are available now. Shorten the visit, or ask the office about the authorization.`;
  }
  return null;
}
