import { addDays, startOfMonth, startOfWeek } from '@/domain/schedule/calendar';
import type { ApiUnitsSummary } from '@/domain/schedule/interfaces/BookingApi';
import type { ApiAppointment, ApiVisitNextStep } from '@/domain/visits/interfaces/AppointmentApi';
import type { Visit, VisitStatus } from '@/domain/visits/interfaces/VisitInterfaces';
import type { ApiVisitStatusChange } from '@/domain/visits/store/services/VisitServices';
import { formatMonthDay, parseIsoDate, toIsoDate } from '@/utils/dateFormat';

const STATUSES: Record<string, VisitStatus> = {
  scheduled: 'scheduled',
  in_progress: 'inProgress',
  completed: 'completed',
  cancelled: 'cancelled',
  no_show: 'noShow',
  rescheduled: 'rescheduled',
};

const API_STATUS: Partial<Record<VisitStatus, ApiVisitStatusChange['status']>> = {
  scheduled: 'scheduled',
  cancelled: 'cancelled',
  noShow: 'no_show',
};

function visitStatus(appointment: ApiAppointment): VisitStatus {
  const status = STATUSES[appointment.status] ?? 'scheduled';
  if (status !== 'scheduled') return status;
  if (appointment.next_step?.action === 'continue') return 'inProgress';
  if (appointment.next_step?.action === 'view') return 'completed';
  return status;
}

const START_LABELS: Record<ApiVisitNextStep['note_type'], string> = {
  evaluation: 'Start evaluation',
  care_plan: 'Add care plan',
  daily_note: 'Start daily visit',
};

const DOCUMENTS: Record<ApiVisitNextStep['note_type'], string> = {
  evaluation: 'Evaluation due · then the care plan and the daily note',
  care_plan: 'Evaluation done · care plan due, then the daily note',
  daily_note: 'Evaluation and care plan on file',
};

const stepLabel = (next: ApiVisitNextStep) =>
  next.action === 'start' ? START_LABELS[next.note_type] : next.label;

function documentsLine(appointment: ApiAppointment) {
  if (appointment.provider.role === 'dsp') return 'Plan of care from the office';
  const next = appointment.next_step;
  if (!next) return undefined;
  if (next.action === 'view') return 'All notes signed';
  return DOCUMENTS[next.note_type];
}

export const toApiVisitStatus = (status: VisitStatus) => API_STATUS[status];

export function toStartsAt(date: string, time: string) {
  const [year, month, day] = date.split('-').map(Number);
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(year, month - 1, day, hours, minutes).toISOString();
}

export function toVisit(appointment: ApiAppointment): Visit {
  const { patient, provider, authorization, next_step: next, note_status: notes } = appointment;
  const payer = [appointment.payer_label, appointment.insurer].filter(Boolean).join(' · ');
  return {
    id: appointment.id,
    version: appointment.version,
    patientId: patient.id,
    patientName: patient.name,
    patientTag: patient.mrn,
    startsAt: toStartsAt(appointment.date, appointment.start_time),
    durationMinutes: appointment.duration_min,
    status: visitStatus(appointment),
    visitType: appointment.visit_type_label,
    discipline: provider.discipline_label,
    summary: [appointment.service_label, appointment.visit_type_label, appointment.payer_label]
      .filter(Boolean)
      .join(' · '),
    providerName: provider.name,
    location: [appointment.place_label, appointment.evv_required ? 'EVV required' : 'EVV exempt']
      .filter(Boolean)
      .join(' · '),
    address: appointment.address?.line ?? patient.address,
    phone: patient.phone,
    payer: authorization ? `${payer} · PA ${authorization.pa_number}` : payer,
    units: {
      summary: `${appointment.units} units (${appointment.duration_min} min)`,
      detail: authorization?.units_per_week
        ? `Authorized ${authorization.units_per_week} units a week.`
        : undefined,
    },
    notes: appointment.notes || undefined,
    booking: {
      providerId: provider.id,
      serviceCode: appointment.service_code,
      visitType: appointment.visit_type,
      placeOfService: appointment.place_of_service,
      addressId: appointment.address?.id ?? null,
      payer: appointment.payer,
      date: appointment.date,
      startTime: appointment.start_time.slice(0, 5),
      notes: appointment.notes,
      rescheduledTo: appointment.rescheduled_to,
    },
    nextStep: next
      ? { label: stepLabel(next), noteType: next.note_type, assessmentId: next.assessment }
      : undefined,
    documents: documentsLine(appointment),
    hasSignedNote: notes ? Object.values(notes).includes('signed') : false,
  };
}

const MAX_RANGE_DAYS = 62;

/** The weeks shown for a month, which always fits the API's 62-day limit. */
export function monthRange(day: Date) {
  const from = startOfWeek(startOfMonth(day));
  return { from: toIsoDate(from), to: toIsoDate(addDays(from, 41)) };
}

export const weekRange = (day: Date) => {
  const from = startOfWeek(day);
  return { from: toIsoDate(from), to: toIsoDate(addDays(from, 6)) };
};

export const isWithinApiLimit = (from: string, to: string) =>
  (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1 <= MAX_RANGE_DAYS;

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

export function unitsLines(units: ApiUnitsSummary): string[] {
  const lines = [
    units.week_allowed !== null
      ? `This week: ${units.week_used} of ${units.week_allowed} used`
      : `This week: ${plural(units.week_used, 'unit')} used`,
  ];
  if (units.remaining !== null) lines.push(`${plural(units.remaining, 'unit')} left`);
  if (units.makeup) {
    const until = units.makeup_until
      ? ` until ${formatMonthDay(parseIsoDate(units.makeup_until))}`
      : '';
    lines.push(`${plural(units.makeup, 'makeup unit')}${until}`);
  }
  return lines;
}
