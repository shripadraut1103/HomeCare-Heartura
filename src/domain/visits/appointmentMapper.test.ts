import {
  isWithinApiLimit,
  monthRange,
  toStartsAt,
  unitsLines,
  toVisit,
} from '@/domain/visits/appointmentMapper';
import type { ApiAppointment } from '@/domain/visits/interfaces/AppointmentApi';

const appointment: ApiAppointment = {
  id: 'a1',
  patient: {
    id: 'p1',
    name: 'Aisha Vance',
    mrn: 'HCT-10431',
    dob: '1994-04-12',
    sex: 'F',
    phone: '(201) 555-0311',
    address: '512 Prospect Ave, Hackensack, NJ 07601',
    place_of_service: '12',
    services: ['PT'],
    status: 'active',
    residence: null,
  },
  provider: {
    id: 'm1',
    name: 'Helena Ruiz, DPT',
    discipline: 'pt',
    discipline_label: 'Physical therapy',
    role: 'therapist',
    supervisor: '',
  },
  service_code: 'S8990',
  service_label: 'PT',
  visit_type: 'daily',
  visit_type_label: 'Daily visit',
  date: '2026-11-18',
  start_time: '09:30',
  end_time: '10:15',
  duration_min: 45,
  units: 3,
  place_of_service: '12',
  place_label: 'Private home',
  address: { id: 'ad1', line: '600 First Ave, Raritan, NJ 08869' },
  evv_required: true,
  payer: 'medicaid',
  payer_label: 'NJ Medicaid',
  insurer: '',
  status: 'no_show',
  status_label: 'No-show',
  status_note: '',
  notes: '',
  series: null,
  authorization: {
    id: 'au1',
    pa_number: '26041988',
    start_date: '2026-09-01',
    end_date: null,
    total_units: 418,
    units_per_week: 8,
    unit_type: '15min',
  },
  rescheduled_from: null,
  rescheduled_to: null,
  conflict_overridden: false,
  conflict_reason: '',
  created_by_name: 'Helena Ruiz',
  next_step: {
    note_type: 'evaluation',
    action: 'start',
    label: 'Start evaluation',
    assessment: null,
  },
  note_status: { evaluation: null, care_plan: null, daily_note: null },
  is_first_visit: true,
  version: 3,
  created_at: '2026-11-01T10:00:00Z',
  updated_at: '2026-11-01T10:00:00Z',
};

describe('appointmentMapper', () => {
  it('reads the date and HH:MM time as local wall-clock time', () => {
    const startsAt = new Date(toStartsAt('2026-11-18', '09:30'));
    expect([startsAt.getHours(), startsAt.getMinutes(), startsAt.getDate()]).toEqual([9, 30, 18]);
  });

  it('turns an API appointment into the visit the screens show', () => {
    expect(toVisit(appointment)).toMatchObject({
      id: 'a1',
      version: 3,
      patientName: 'Aisha Vance',
      patientTag: 'HCT-10431',
      durationMinutes: 45,
      status: 'noShow',
      summary: 'PT · Daily visit · NJ Medicaid',
      location: 'Private home · EVV required',
      address: '600 First Ave, Raritan, NJ 08869',
      payer: 'NJ Medicaid · PA 26041988',
      units: { summary: '3 units (45 min)', detail: 'Authorized 8 units a week.' },
      notes: undefined,
    });
  });

  it('keeps the codes a reschedule or edit sends back', () => {
    expect(toVisit({ ...appointment, start_time: '09:30:00' }).booking).toEqual({
      providerId: 'm1',
      serviceCode: 'S8990',
      visitType: 'daily',
      placeOfService: '12',
      addressId: 'ad1',
      payer: 'medicaid',
      date: '2026-11-18',
      startTime: '09:30',
      notes: '',
      rescheduledTo: null,
    });
  });

  it('reads the next note step, the insurer and whether a note is signed', () => {
    const visit = toVisit({
      ...appointment,
      insurer: 'Horizon NJ Health',
      note_status: { evaluation: 'signed', care_plan: 'draft', daily_note: null },
      next_step: {
        note_type: 'care_plan',
        action: 'continue',
        label: 'Continue care plan',
        assessment: 'n2',
      },
    });
    expect(visit.payer).toBe('NJ Medicaid · Horizon NJ Health · PA 26041988');
    expect(visit.hasSignedNote).toBe(true);
    expect(visit.nextStep).toEqual({
      label: 'Continue care plan',
      noteType: 'care_plan',
      assessmentId: 'n2',
    });
    expect(toVisit({ ...appointment, next_step: null }).hasSignedNote).toBe(false);
  });

  it('shows a scheduled visit with a draft note as in visit, and a finished one as completed', () => {
    const step = (action: 'start' | 'continue' | 'view') => ({
      ...appointment,
      status: 'scheduled',
      next_step: { note_type: 'daily_note' as const, action, label: '', assessment: null },
    });
    expect(toVisit(step('start')).status).toBe('scheduled');
    expect(toVisit(step('continue')).status).toBe('inProgress');
    expect(toVisit(step('view')).status).toBe('completed');
    expect(toVisit({ ...step('continue'), status: 'cancelled' }).status).toBe('cancelled');
  });

  it('names the next step and what documents are on file', () => {
    const at = (
      note_type: 'evaluation' | 'care_plan' | 'daily_note',
      action: 'start' | 'continue'
    ) =>
      toVisit({
        ...appointment,
        next_step: { note_type, action, label: 'Continue evaluation', assessment: null },
      });
    expect(at('evaluation', 'start')).toMatchObject({
      nextStep: { label: 'Start evaluation' },
      documents: 'Evaluation due · then the care plan and the daily note',
    });
    expect(at('care_plan', 'start')).toMatchObject({
      nextStep: { label: 'Add care plan' },
      documents: 'Evaluation done · care plan due, then the daily note',
    });
    expect(at('daily_note', 'start').nextStep?.label).toBe('Start daily visit');
    expect(at('evaluation', 'continue').nextStep?.label).toBe('Continue evaluation');
    const dsp = toVisit({ ...appointment, provider: { ...appointment.provider, role: 'dsp' } });
    expect(dsp.documents).toBe('Plan of care from the office');
  });

  it('describes the week’s units, what is left and the makeup bucket', () => {
    const units = {
      unit_type: '15 min',
      visit: 4,
      week_start: '2026-11-16',
      week_allowed: 8,
      week_used: 6,
      makeup: 2,
      makeup_until: '2026-11-30',
      remaining: 40,
      total_allowed: 52,
      total_used: 12,
    };
    expect(unitsLines(units)).toEqual([
      'This week: 6 of 8 used',
      '40 units left',
      '2 makeup units until 11/30',
    ]);
    expect(unitsLines({ ...units, week_allowed: null, remaining: null, makeup: 0 })).toEqual([
      'This week: 6 units used',
    ]);
  });

  it('falls back to the patient’s address and keeps unknown statuses scheduled', () => {
    const visit = toVisit({ ...appointment, address: null, status: 'something_new' });
    expect(visit.address).toBe('512 Prospect Ave, Hackensack, NJ 07601');
    expect(visit.status).toBe('scheduled');
  });

  it('asks for the six weeks a month view shows, within the 62-day limit', () => {
    const range = monthRange(new Date(2026, 10, 18));
    expect(range).toEqual({ from: '2026-11-01', to: '2026-12-12' });
    expect(isWithinApiLimit(range.from, range.to)).toBe(true);
  });
});
