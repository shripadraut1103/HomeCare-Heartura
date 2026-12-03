import { callApi } from '@/config/ApiError';
import { del, get, patch, post } from '@/config/AxiosConfig';
import type {
  ApiAnswers,
  ApiAssessment,
  ApiAssessmentListItem,
  ApiCptCode,
  ApiEvvClockRequest,
  ApiEvvClockResult,
  ApiGoal,
  ApiLibraryItem,
  ApiNoteFacets,
  ApiNoteListQuery,
  ApiNoteType,
  ApiNoteWriteResult,
  ApiProgressDue,
  ApiStartOptions,
} from '@/domain/notes/interfaces/AssessmentApi';
import type { ApiPage } from '@/domain/patients/interfaces/PatientApi';
import type { ServiceResult } from '@/types/ServiceInterfaces';

export const ASSESSMENT_ENDPOINTS = {
  assessments: '/api/assessments/',
  start: '/api/assessments/start/',
  assessment: (id: string) => `/api/assessments/${id}/`,
  sign: (id: string) => `/api/assessments/${id}/sign/`,
  amendments: (id: string) => `/api/assessments/${id}/amendments/`,
  library: (id: string) => `/api/assessments/${id}/component-library/`,
  components: (id: string) => `/api/assessments/${id}/components/`,
  component: (id: string, componentId: string) =>
    `/api/assessments/${id}/components/${componentId}/`,
  copyPrevious: (id: string) => `/api/assessments/${id}/copy-previous/`,
  evvClock: (id: string) => `/api/assessments/${id}/evv-clock/`,
  kind: (id: string) => `/api/assessments/${id}/kind/`,
  template: (id: string) => `/api/assessments/${id}/template/`,
  patientNotes: (patientId: string) => `/api/patients/${patientId}/assessments/`,
  patientNoteFacets: (patientId: string) => `/api/patients/${patientId}/assessments/facets/`,
  progressSchedule: (patientId: string) => `/api/patients/${patientId}/progress-schedule/`,
  goals: '/api/master-data/goals/',
  cptCodes: '/api/master-data/cpt-codes/',
} as const;

export const LIBRARY_PAGE_SIZE = 50;
const LOOKUP_PAGE_SIZE = 100;

class AssessmentService {
  async getStartOptions(
    appointment: string,
    noteType?: ApiNoteType
  ): Promise<ServiceResult<ApiStartOptions>> {
    return callApi(() =>
      get<ApiStartOptions>(ASSESSMENT_ENDPOINTS.start, {
        params: { appointment, ...(noteType ? { note_type: noteType } : {}) },
      })
    );
  }

  async start(appointment: string, template: string): Promise<ServiceResult<ApiNoteWriteResult>> {
    return callApi(() =>
      post<ApiNoteWriteResult>(ASSESSMENT_ENDPOINTS.assessments, { appointment, template })
    );
  }

  async getAssessment(id: string): Promise<ServiceResult<ApiAssessment>> {
    return callApi(() => get<ApiAssessment>(ASSESSMENT_ENDPOINTS.assessment(id)));
  }

  async save(
    id: string,
    answers: ApiAnswers,
    version: number
  ): Promise<ServiceResult<ApiNoteWriteResult>> {
    return callApi(() =>
      patch<ApiNoteWriteResult>(ASSESSMENT_ENDPOINTS.assessment(id), { answers, version })
    );
  }

  async sign(
    id: string,
    answers: ApiAnswers,
    version: number
  ): Promise<ServiceResult<ApiNoteWriteResult>> {
    return callApi(() =>
      post<ApiNoteWriteResult>(ASSESSMENT_ENDPOINTS.sign(id), { answers, version })
    );
  }

  async addAmendment(id: string, text: string): Promise<ServiceResult<ApiNoteWriteResult>> {
    return callApi(() => post<ApiNoteWriteResult>(ASSESSMENT_ENDPOINTS.amendments(id), { text }));
  }

  async getLibrary(id: string, search: string): Promise<ServiceResult<ApiPage<ApiLibraryItem>>> {
    return callApi(() =>
      get<ApiPage<ApiLibraryItem>>(ASSESSMENT_ENDPOINTS.library(id), {
        params: { page: 1, page_size: LIBRARY_PAGE_SIZE, ...(search ? { search } : {}) },
      })
    );
  }

  async addComponent(
    id: string,
    component: string,
    version: number
  ): Promise<ServiceResult<ApiNoteWriteResult>> {
    return callApi(() =>
      post<ApiNoteWriteResult>(ASSESSMENT_ENDPOINTS.components(id), { component, version })
    );
  }

  async removeComponent(
    id: string,
    componentId: string,
    version: number
  ): Promise<ServiceResult<ApiNoteWriteResult>> {
    return callApi(() =>
      del<ApiNoteWriteResult>(ASSESSMENT_ENDPOINTS.component(id, componentId), {
        params: { version },
      })
    );
  }

  async copyPrevious(id: string, version: number): Promise<ServiceResult<ApiNoteWriteResult>> {
    return callApi(() =>
      post<ApiNoteWriteResult>(ASSESSMENT_ENDPOINTS.copyPrevious(id), { version })
    );
  }

  async evvClock(id: string, body: ApiEvvClockRequest): Promise<ServiceResult<ApiEvvClockResult>> {
    return callApi(() => post<ApiEvvClockResult>(ASSESSMENT_ENDPOINTS.evvClock(id), body));
  }

  async changeKind(
    id: string,
    noteType: 'progress_note' | 'discharge_summary',
    version: number
  ): Promise<ServiceResult<ApiNoteWriteResult>> {
    return callApi(() =>
      post<ApiNoteWriteResult>(ASSESSMENT_ENDPOINTS.kind(id), { note_type: noteType, version })
    );
  }

  async changeTemplate(
    id: string,
    template: string,
    version: number
  ): Promise<ServiceResult<ApiNoteWriteResult>> {
    return callApi(() =>
      post<ApiNoteWriteResult>(ASSESSMENT_ENDPOINTS.template(id), { template, version })
    );
  }

  async getPatientNotes(
    patientId: string,
    query: ApiNoteListQuery
  ): Promise<ServiceResult<ApiPage<ApiAssessmentListItem>>> {
    return callApi(() =>
      get<ApiPage<ApiAssessmentListItem>>(ASSESSMENT_ENDPOINTS.patientNotes(patientId), {
        params: query,
      })
    );
  }

  async getPatientNoteFacets(
    patientId: string,
    noteType: string
  ): Promise<ServiceResult<ApiNoteFacets>> {
    return callApi(() =>
      get<ApiNoteFacets>(ASSESSMENT_ENDPOINTS.patientNoteFacets(patientId), {
        params: { note_type: noteType },
      })
    );
  }

  async getProgressSchedule(patientId: string): Promise<ServiceResult<ApiProgressDue[]>> {
    return callApi(() => get<ApiProgressDue[]>(ASSESSMENT_ENDPOINTS.progressSchedule(patientId)));
  }

  async searchGoals(search: string, service?: string): Promise<ServiceResult<ApiPage<ApiGoal>>> {
    return callApi(() =>
      get<ApiPage<ApiGoal>>(ASSESSMENT_ENDPOINTS.goals, {
        params: {
          page: 1,
          page_size: LOOKUP_PAGE_SIZE,
          status: 'active',
          ...(search ? { search } : {}),
          ...(service ? { service } : {}),
        },
      })
    );
  }

  async searchCptCodes(
    search: string,
    service?: string
  ): Promise<ServiceResult<ApiPage<ApiCptCode>>> {
    return callApi(() =>
      get<ApiPage<ApiCptCode>>(ASSESSMENT_ENDPOINTS.cptCodes, {
        params: {
          page: 1,
          page_size: LOOKUP_PAGE_SIZE,
          status: 'active',
          ...(search ? { search } : {}),
          ...(service ? { service } : {}),
        },
      })
    );
  }
}

export default new AssessmentService();
