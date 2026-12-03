import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import {
  fetchPatientNotesAction,
  fetchProgressScheduleAction,
} from '@/domain/notes/store/async-actions/AssessmentAsyncActions';
import { noteListKey } from '@/domain/notes/store/AssessmentsReducer';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

export function usePatientNotes(patientId: string | undefined, noteTypes: string) {
  const dispatch = useAppDispatch();
  const list = useAppSelector((state) =>
    patientId ? state.assessments.lists[noteListKey(patientId, noteTypes)] : undefined
  );

  const refresh = useCallback(() => {
    if (patientId) void dispatch(fetchPatientNotesAction({ patientId, noteTypes, page: 1 }));
  }, [dispatch, noteTypes, patientId]);

  useFocusEffect(refresh);

  const loadMore = () => {
    if (!patientId || !list || !list.hasMore || list.loading || list.error) return;
    void dispatch(fetchPatientNotesAction({ patientId, noteTypes, page: list.page + 1 }));
  };

  return {
    notes: list?.items ?? [],
    loading: list?.loading ?? false,
    loaded: list?.loaded ?? false,
    error: list?.error ?? null,
    hasMore: list?.hasMore ?? false,
    refresh,
    loadMore,
  };
}

export function useProgressSchedule(patientId: string | undefined, enabled: boolean) {
  const dispatch = useAppDispatch();
  const entry = useAppSelector((state) =>
    patientId ? state.assessments.progress[patientId] : undefined
  );

  useFocusEffect(
    useCallback(() => {
      if (patientId && enabled) void dispatch(fetchProgressScheduleAction({ patientId }));
    }, [dispatch, enabled, patientId])
  );

  return {
    items: entry?.items ?? [],
    loading: entry?.loading ?? false,
    error: entry?.error ?? null,
  };
}
