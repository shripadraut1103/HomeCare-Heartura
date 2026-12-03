import { createSlice, isFulfilled } from '@reduxjs/toolkit';

import type {
  ApiAssessment,
  ApiAssessmentListItem,
  ApiGoal,
  ApiProgressDue,
} from '@/domain/notes/interfaces/AssessmentApi';
import {
  addAmendmentAction,
  addComponentAction,
  changeKindAction,
  changeTemplateAction,
  copyPreviousAction,
  evvClockAction,
  fetchAssessmentAction,
  fetchPatientNotesAction,
  fetchProgressScheduleAction,
  removeComponentAction,
  saveAssessmentAction,
  searchGoalsAction,
  signAssessmentAction,
} from '@/domain/notes/store/async-actions/AssessmentAsyncActions';
import { ASSESSMENTS_REDUCER } from '@/store/constants/StoreConstants';

export interface NoteEntry {
  data: ApiAssessment | null;
  loading: boolean;
  error: string | null;
}

export interface PatientNoteList {
  items: ApiAssessmentListItem[];
  page: number;
  hasMore: boolean;
  requestId: string | null;
  loading: boolean;
  loaded: boolean;
  error: string | null;
}

export interface ProgressScheduleEntry {
  items: ApiProgressDue[];
  loading: boolean;
  error: string | null;
}

export interface AssessmentsState {
  notes: Record<string, NoteEntry>;
  lists: Record<string, PatientNoteList>;
  progress: Record<string, ProgressScheduleEntry>;
  goals: Record<string, string>;
}

const initialState: AssessmentsState = { notes: {}, lists: {}, progress: {}, goals: {} };

export const noteListKey = (patientId: string, noteTypes: string) => `${patientId}:${noteTypes}`;

const emptyList = (): PatientNoteList => ({
  items: [],
  page: 0,
  hasMore: false,
  requestId: null,
  loading: false,
  loaded: false,
  error: null,
});

const WRITES = [
  saveAssessmentAction,
  signAssessmentAction,
  addAmendmentAction,
  addComponentAction,
  removeComponentAction,
  copyPreviousAction,
  changeKindAction,
  changeTemplateAction,
] as const;

const AssessmentsReducer = createSlice({
  name: ASSESSMENTS_REDUCER,
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAssessmentAction.pending, (state, action) => {
        const entry = (state.notes[action.meta.arg.id] ??= {
          data: null,
          loading: false,
          error: null,
        });
        entry.loading = true;
        entry.error = null;
      })
      .addCase(fetchAssessmentAction.fulfilled, (state, action) => {
        const entry = (state.notes[action.meta.arg.id] ??= {
          data: null,
          loading: false,
          error: null,
        });
        entry.loading = false;
        if ('error' in action.payload) {
          entry.error = action.payload.error;
          return;
        }
        entry.data = action.payload.data;
      })
      .addCase(fetchAssessmentAction.rejected, (state, action) => {
        const entry = state.notes[action.meta.arg.id];
        if (!entry) return;
        entry.loading = false;
        entry.error = 'Couldn’t load this note. Try again.';
      })
      .addCase(evvClockAction.fulfilled, (state, action) => {
        const note = state.notes[action.meta.arg.id]?.data;
        if (!note || 'error' in action.payload) return;
        note.evv = action.payload.data.evv;
      })
      .addCase(fetchPatientNotesAction.pending, (state, action) => {
        const { patientId, noteTypes } = action.meta.arg;
        const list = (state.lists[noteListKey(patientId, noteTypes)] ??= emptyList());
        list.requestId = action.meta.requestId;
        list.loading = true;
        list.error = null;
      })
      .addCase(fetchPatientNotesAction.fulfilled, (state, action) => {
        const { patientId, noteTypes, page } = action.meta.arg;
        const list = (state.lists[noteListKey(patientId, noteTypes)] ??= emptyList());
        if (list.requestId !== action.meta.requestId) return;
        list.requestId = null;
        list.loading = false;
        if ('error' in action.payload) {
          list.error = action.payload.error;
          return;
        }
        const { results, next } = action.payload.data;
        if (page === 1) {
          list.items = results;
        } else {
          const known = new Set(list.items.map((item) => item.id));
          list.items.push(...results.filter((item) => !known.has(item.id)));
        }
        list.page = page;
        list.hasMore = next !== null;
        list.loaded = true;
      })
      .addCase(fetchPatientNotesAction.rejected, (state, action) => {
        const { patientId, noteTypes } = action.meta.arg;
        const list = state.lists[noteListKey(patientId, noteTypes)];
        if (!list || list.requestId !== action.meta.requestId) return;
        list.requestId = null;
        list.loading = false;
        list.error = 'Couldn’t load notes. Try again.';
      })
      .addCase(fetchProgressScheduleAction.pending, (state, action) => {
        const entry = (state.progress[action.meta.arg.patientId] ??= {
          items: [],
          loading: false,
          error: null,
        });
        entry.loading = true;
        entry.error = null;
      })
      .addCase(fetchProgressScheduleAction.fulfilled, (state, action) => {
        const entry = state.progress[action.meta.arg.patientId];
        if (!entry) return;
        entry.loading = false;
        if ('error' in action.payload) entry.error = action.payload.error;
        else entry.items = action.payload.data;
      })
      .addCase(fetchProgressScheduleAction.rejected, (state, action) => {
        const entry = state.progress[action.meta.arg.patientId];
        if (!entry) return;
        entry.loading = false;
        entry.error = 'Couldn’t load the progress schedule.';
      })
      .addCase(searchGoalsAction.fulfilled, (state, action) => {
        if ('error' in action.payload) return;
        for (const goal of action.payload.data.results as ApiGoal[])
          state.goals[goal.id] = goal.text;
      })
      .addMatcher(isFulfilled(...WRITES), (state, action) => {
        if ('error' in action.payload) return;
        const note = state.notes[action.meta.arg.id]?.data;
        if (!note) return;
        note.version = action.payload.data.version;
        note.updated_at = action.payload.data.updated_at;
      });
  },
});

export default AssessmentsReducer.reducer;
