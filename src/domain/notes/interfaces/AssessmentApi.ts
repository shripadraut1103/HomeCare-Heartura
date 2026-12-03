export type ApiNoteType =
  'evaluation' | 'care_plan' | 'daily_note' | 'progress_note' | 'discharge_summary';

export type ApiFieldType =
  | 'heading'
  | 'short_text'
  | 'paragraph'
  | 'number'
  | 'email'
  | 'phone'
  | 'ssn'
  | 'zip'
  | 'checkboxes'
  | 'single'
  | 'dropdown'
  | 'multiselect'
  | 'chips'
  | 'yes_no'
  | 'yes_no_unknown'
  | 'date'
  | 'time'
  | 'datetime'
  | 'address'
  | 'hidden'
  | 'acknowledgment'
  | 'signature'
  | 'grid'
  | 'table'
  | 'rating'
  | 'goals'
  | 'cpt_codes'
  | 'trip'
  | 'text'
  | 'bullets'
  | 'callout'
  | 'divider'
  | 'link'
  | 'record';

export type ApiTableColumnType = 'short_text' | 'number' | 'checkbox' | 'days' | 'date' | 'time';

export interface ApiComponentField {
  key: string;
  type: ApiFieldType;
  label?: string;
  options?: string[];
  rows?: string[];
  columns?: string[];
  cell?: 'dropdown' | 'single' | 'number' | 'short_text';
  column_types?: ApiTableColumnType[];
  unit?: string;
  source?: string;
  max?: number;
  value?: string;
  text?: string;
  tone?: 'info' | 'warning' | 'neutral';
  items?: string[];
  url?: string;
  default_now?: boolean;
  variant?: 'notes' | 'billing' | 'units';
  width?: 'full' | 'half' | 'third';
  required?: boolean;
  print_empty?: boolean;
}

export interface ApiComponentSettings {
  wizard?: boolean;
  number_questions?: boolean;
  columns?: number;
  requires_acknowledgment?: boolean;
  requires_signature?: boolean;
  repeat_days?: number | null;
}

export interface ApiNoteComponent {
  id: string;
  name: string;
  category: string;
  source: 'template' | 'added' | string;
  position: number;
  schema: { fields: ApiComponentField[] };
  settings: ApiComponentSettings;
}

export type ApiAnswerValue = unknown;
export type ApiSectionAnswers = Record<string, ApiAnswerValue>;
export type ApiAnswers = Record<string, ApiSectionAnswers>;

export interface ApiPersonRef {
  id: string;
  name: string;
}

export interface ApiEvvClockPoint {
  at: string;
  lat: number;
  lng: number;
  accuracy_m: number | null;
}

export interface ApiEvvState {
  clock_in: ApiEvvClockPoint | null;
  clock_out: ApiEvvClockPoint | null;
}

export interface ApiVisitEvv {
  required: boolean;
  status: string;
  status_label: string;
  reason: string;
  label: string;
}

export interface ApiNoteVisit {
  id: string;
  date: string;
  start_time: string;
  end_time: string;
  duration_min: number;
  units: number;
  place_of_service: string;
  place_label: string;
  units_week: { allowed: number | null; used: number; makeup: number | null; visit: number } | null;
  service_code: string;
  visit_type: string;
  provider: {
    id: string;
    name: string;
    discipline: string;
    discipline_label: string;
    role: string;
    supervisor: string;
  };
  authorization: {
    id: string;
    pa_number: string;
    start_date: string;
    end_date: string | null;
    total_units: number | null;
    units_per_week: number | null;
    unit_type: string;
  } | null;
  evv: ApiVisitEvv;
}

export interface ApiPatientSummary {
  id: string;
  name: string;
  mrn: string;
  dob: string | null;
  sex: string;
  phone: string;
  address: string;
  place_of_service: string;
  services: string[];
  status: string;
}

export interface ApiNoteSummary {
  period_from: string | null;
  period_to: string | null;
  discharge_date: string | null;
  discharge_reason: string | null;
  discharge_reason_details: string | null;
}

export interface ApiVisitDetails {
  units: number;
  minutes: number;
  code: string;
  location: string;
  authorization: string;
  diagnosis: string;
  care_plan: string;
}

export interface ApiAssessmentListItem {
  id: string;
  patient: string;
  appointment: string | null;
  template: string;
  template_name: string;
  note_type: ApiNoteType;
  note_type_label: string;
  service_code: string;
  status: 'draft' | 'signed' | string;
  status_label: string;
  visit_date: string;
  author: ApiPersonRef | null;
  signed_by: ApiPersonRef | null;
  signed_at: string | null;
  plan_valid_to: string | null;
  start_time: string | null;
  end_time: string | null;
  summary: ApiNoteSummary | null;
  evv_label: string | null;
  visit_details: ApiVisitDetails | null;
  standing: 'active' | 'inactive' | 'draft';
  care_plan: { id: string; visit_date: string; plan_valid_to: string | null } | null;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface ApiAmendment {
  id: string;
  text: string;
  author: ApiPersonRef;
  created_at: string;
}

export interface ApiAssessment extends ApiAssessmentListItem {
  patient_summary: ApiPatientSummary;
  visit: ApiNoteVisit | null;
  components: ApiNoteComponent[];
  answers: ApiAnswers | null;
  next: { note_type: ApiNoteType; label: string; assessment: string | null } | null;
  record: Record<string, string>;
  can_edit_components: boolean;
  evv: ApiEvvState | null;
  amendments: ApiAmendment[];
  can_amend: boolean;
  template_options: { id: string; name: string; is_built_in: boolean }[];
  previous: { id: string; visit_date: string } | null;
}

export interface ApiNoteWriteResult {
  message: string;
  id: string;
  version: number;
  updated_at: string;
}

export interface ApiStartOptions {
  note_type: ApiNoteType;
  patient_summary: ApiPatientSummary;
  visit: ApiNoteVisit;
  services: { value: string; label: string }[];
  templates: { id: string; name: string; disciplines: string[]; is_built_in: boolean }[];
  default_template: string | null;
  assessment: string | null;
}

export interface ApiLibraryItem {
  id: string;
  name: string;
  category: string;
  description: string;
  field_count: number;
}

export interface ApiEvvClockRequest {
  action: 'in' | 'out';
  lat: number;
  lng: number;
  accuracy_m?: number | null;
}

export interface ApiEvvClockResult {
  message: string;
  evv: ApiEvvState;
}

export interface ApiProgressDue {
  service: string;
  state: 'due' | 'upcoming' | string;
  visit_number: number;
  visits_per_note: number;
  period_from: string;
  period_to: string;
  due_on: string | null;
  next_visit_on: string | null;
  appointment: string | null;
}

export interface ApiNoteFacets {
  groups: Record<string, { value: string; label: string }[]>;
  total: number;
}

export interface ApiNoteListQuery {
  note_type: string;
  ordering?: string;
  service?: string;
  status?: string;
  search?: string;
  page: number;
  page_size: number;
}

export interface ApiGoal {
  id: string;
  text: string;
  area_of_concern: string;
  tracking: string;
  is_active: boolean;
}

export interface ApiCptCode {
  id: string;
  code: string;
  description: string;
  is_active: boolean;
}
