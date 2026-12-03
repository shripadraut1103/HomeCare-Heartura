import { createAsyncThunk } from '@reduxjs/toolkit';

import type {
  ApiAnswers,
  ApiAssessment,
  ApiAssessmentListItem,
  ApiCptCode,
  ApiEvvClockRequest,
  ApiEvvClockResult,
  ApiGoal,
  ApiLibraryItem,
  ApiNoteType,
  ApiNoteWriteResult,
  ApiProgressDue,
  ApiStartOptions,
} from '@/domain/notes/interfaces/AssessmentApi';
import AssessmentService from '@/domain/notes/store/services/AssessmentServices';
import type { ApiPage } from '@/domain/patients/interfaces/PatientApi';
import { ASSESSMENTS_REDUCER } from '@/store/constants/StoreConstants';
import type { RootState } from '@/store/storeConfig';
import type { ServiceResult } from '@/types/ServiceInterfaces';

type Config = { state: RootState };
type Write = ServiceResult<ApiNoteWriteResult>;

export const NOTES_PAGE_SIZE = 20;

export const fetchAssessmentAction = createAsyncThunk<
  ServiceResult<ApiAssessment>,
  { id: string },
  Config
>(ASSESSMENTS_REDUCER + '/fetch', async ({ id }) => AssessmentService.getAssessment(id));

export const fetchStartOptionsAction = createAsyncThunk<
  ServiceResult<ApiStartOptions>,
  { appointment: string; noteType?: ApiNoteType },
  Config
>(ASSESSMENTS_REDUCER + '/startOptions', async ({ appointment, noteType }) =>
  AssessmentService.getStartOptions(appointment, noteType)
);

export const startAssessmentAction = createAsyncThunk<
  Write,
  { appointment: string; template: string },
  Config
>(ASSESSMENTS_REDUCER + '/start', async ({ appointment, template }) =>
  AssessmentService.start(appointment, template)
);

export const saveAssessmentAction = createAsyncThunk<
  Write,
  { id: string; answers: ApiAnswers; version: number },
  Config
>(ASSESSMENTS_REDUCER + '/save', async ({ id, answers, version }) =>
  AssessmentService.save(id, answers, version)
);

export const signAssessmentAction = createAsyncThunk<
  Write,
  { id: string; answers: ApiAnswers; version: number },
  Config
>(ASSESSMENTS_REDUCER + '/sign', async ({ id, answers, version }) =>
  AssessmentService.sign(id, answers, version)
);

export const addAmendmentAction = createAsyncThunk<Write, { id: string; text: string }, Config>(
  ASSESSMENTS_REDUCER + '/amend',
  async ({ id, text }) => AssessmentService.addAmendment(id, text)
);

export const fetchComponentLibraryAction = createAsyncThunk<
  ServiceResult<ApiPage<ApiLibraryItem>>,
  { id: string; search: string },
  Config
>(ASSESSMENTS_REDUCER + '/library', async ({ id, search }) =>
  AssessmentService.getLibrary(id, search)
);

export const addComponentAction = createAsyncThunk<
  Write,
  { id: string; component: string; version: number },
  Config
>(ASSESSMENTS_REDUCER + '/addComponent', async ({ id, component, version }) =>
  AssessmentService.addComponent(id, component, version)
);

export const removeComponentAction = createAsyncThunk<
  Write,
  { id: string; componentId: string; version: number },
  Config
>(ASSESSMENTS_REDUCER + '/removeComponent', async ({ id, componentId, version }) =>
  AssessmentService.removeComponent(id, componentId, version)
);

export const copyPreviousAction = createAsyncThunk<Write, { id: string; version: number }, Config>(
  ASSESSMENTS_REDUCER + '/copyPrevious',
  async ({ id, version }) => AssessmentService.copyPrevious(id, version)
);

export const changeKindAction = createAsyncThunk<
  Write,
  { id: string; noteType: 'progress_note' | 'discharge_summary'; version: number },
  Config
>(ASSESSMENTS_REDUCER + '/changeKind', async ({ id, noteType, version }) =>
  AssessmentService.changeKind(id, noteType, version)
);

export const changeTemplateAction = createAsyncThunk<
  Write,
  { id: string; template: string; version: number },
  Config
>(ASSESSMENTS_REDUCER + '/changeTemplate', async ({ id, template, version }) =>
  AssessmentService.changeTemplate(id, template, version)
);

export const evvClockAction = createAsyncThunk<
  ServiceResult<ApiEvvClockResult>,
  { id: string; body: ApiEvvClockRequest },
  Config
>(ASSESSMENTS_REDUCER + '/evvClock', async ({ id, body }) => AssessmentService.evvClock(id, body));

export const fetchPatientNotesAction = createAsyncThunk<
  ServiceResult<ApiPage<ApiAssessmentListItem>>,
  { patientId: string; noteTypes: string; page: number },
  Config
>(ASSESSMENTS_REDUCER + '/patientNotes', async ({ patientId, noteTypes, page }) =>
  AssessmentService.getPatientNotes(patientId, {
    note_type: noteTypes,
    ordering: '-visit_date',
    page,
    page_size: NOTES_PAGE_SIZE,
  })
);

export const fetchProgressScheduleAction = createAsyncThunk<
  ServiceResult<ApiProgressDue[]>,
  { patientId: string },
  Config
>(ASSESSMENTS_REDUCER + '/progressSchedule', async ({ patientId }) =>
  AssessmentService.getProgressSchedule(patientId)
);

export const searchGoalsAction = createAsyncThunk<
  ServiceResult<ApiPage<ApiGoal>>,
  { search: string; service?: string },
  Config
>(ASSESSMENTS_REDUCER + '/goals', async ({ search, service }) =>
  AssessmentService.searchGoals(search, service)
);

export const searchCptCodesAction = createAsyncThunk<
  ServiceResult<ApiPage<ApiCptCode>>,
  { search: string; service?: string },
  Config
>(ASSESSMENTS_REDUCER + '/cptCodes', async ({ search, service }) =>
  AssessmentService.searchCptCodes(search, service)
);
