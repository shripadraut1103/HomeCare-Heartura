import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';

import { serviceError } from '@/config/ApiError';
import { currentLocation, LOCATION_MESSAGES } from '@/domain/notes/evvLocation';
import type {
  ApiAnswers,
  ApiAnswerValue,
  ApiAssessment,
  ApiNoteComponent,
  ApiNoteWriteResult,
} from '@/domain/notes/interfaces/AssessmentApi';
import {
  answerErrors,
  cleanAnswers,
  fieldErrorKey,
  followBillingUnits,
  withDefaults,
} from '@/domain/notes/noteAnswers';
import { NoteSaver, type SaveResult } from '@/domain/notes/noteSaver';
import {
  addAmendmentAction,
  addComponentAction,
  changeKindAction,
  changeTemplateAction,
  copyPreviousAction,
  evvClockAction,
  fetchAssessmentAction,
  removeComponentAction,
  saveAssessmentAction,
  signAssessmentAction,
} from '@/domain/notes/store/async-actions/AssessmentAsyncActions';
import { setToastMessage } from '@/store/common-reducer/ToastReducer';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import type { ServiceError, ServiceResult } from '@/types/ServiceInterfaces';
import { haptics } from '@/utils/haptics';

export const AUTOSAVE_DELAY_MS = 5000;
export const OFFLINE_RETRY_MS = 20_000;

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error' | 'conflict' | 'offline';

const OFFLINE_NOTE =
  'You’re offline. Keep this note open; your changes sync when you’re back online.';
const OFFLINE_CLOCK =
  'No signal. Clock in and out need internet for now. Try again when you’re back online.';

type WriteResult = ServiceResult<ApiNoteWriteResult>;

const NO_COMPONENTS: readonly ApiNoteComponent[] = [];
const UNKNOWN = serviceError('UNKNOWN_ERROR', 'Something went wrong. Please try again.');

const unwrap = <T>(payload: ServiceResult<T> | undefined | null) =>
  payload ?? ({ ...UNKNOWN } as ServiceError);

export function useNoteEditor(id: string | undefined) {
  const dispatch = useAppDispatch();
  const entry = useAppSelector((state) => (id ? state.assessments.notes[id] : undefined));
  const note = entry?.data ?? null;
  const readOnly = note ? note.status === 'signed' : true;

  const [answers, setAnswers] = useState<ApiAnswers>({});
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);

  const answersRef = useRef<ApiAnswers>({});
  const componentsRef = useRef<readonly ApiNoteComponent[]>(NO_COMPONENTS);
  const conflictRef = useRef(false);
  const offlineRef = useRef(false);
  const readOnlyRef = useRef(true);
  const billingUnitsRef = useRef<number | null>(null);

  const [saver] = useState(
    () =>
      new NoteSaver(async (next, version): Promise<SaveResult> => {
        if (!id) return { ok: false, error: UNKNOWN };
        const result = await dispatch(saveAssessmentAction({ id, answers: next, version }));
        const payload = saveAssessmentAction.fulfilled.match(result) ? result.payload : null;
        if (!payload) return { ok: false, error: UNKNOWN };
        return 'error' in payload
          ? { ok: false, error: payload }
          : { ok: true, version: payload.data.version };
      })
  );

  const toast = useCallback(
    (message: string, type?: 'error' | 'warning') =>
      dispatch(setToastMessage({ message, ...(type ? { type } : {}) })),
    [dispatch]
  );

  const init = useCallback(
    (data: ApiAssessment) => {
      const server = data.answers ?? {};
      componentsRef.current = data.components;
      readOnlyRef.current = data.status === 'signed';
      conflictRef.current = false;
      saver.reset(cleanAnswers(data.components, server), data.version);
      const initial = data.status === 'signed' ? server : withDefaults(data.components, server);
      answersRef.current = initial;
      setAnswers(initial);
      setFieldErrors({});
      setStatus('idle');
      setSavedAt(new Date(data.updated_at));
      setLoaded(true);
    },
    [saver]
  );

  const reload = useCallback(async () => {
    if (!id) return false;
    await saver.idle();
    const result = await dispatch(fetchAssessmentAction({ id }));
    const payload = fetchAssessmentAction.fulfilled.match(result) ? result.payload : null;
    if (payload && 'data' in payload) {
      init(payload.data);
      return true;
    }
    return false;
  }, [dispatch, id, init, saver]);

  useEffect(() => {
    if (!id) return;
    let active = true;
    void dispatch(fetchAssessmentAction({ id })).then((result) => {
      const payload = fetchAssessmentAction.fulfilled.match(result) ? result.payload : null;
      if (active && payload && 'data' in payload) init(payload.data);
    });
    return () => {
      active = false;
    };
  }, [dispatch, id, init]);

  const fail = useCallback(
    (error: ServiceError) => {
      if (error.code === 'NETWORK_ERROR') {
        if (!offlineRef.current) toast(OFFLINE_NOTE, 'warning');
        offlineRef.current = true;
        setStatus('offline');
        return;
      }
      haptics.error();
      if (error.code === 'EDIT_CONFLICT') {
        conflictRef.current = true;
        setStatus('conflict');
        Alert.alert(
          'This note was changed somewhere else',
          'Reload to see the latest version. Changes you made here since the last save will be lost.',
          [{ text: 'Reload', onPress: () => void reload() }]
        );
        return;
      }
      if (error.code === 'NOTE_SIGNED') {
        toast('This note is already signed.', 'warning');
        void reload();
        return;
      }
      if (error.code === 'VALIDATION_ERROR') setFieldErrors(answerErrors(error.details));
      setStatus('error');
      toast(error.error, 'error');
    },
    [reload, toast]
  );

  const current = useCallback(() => cleanAnswers(componentsRef.current, answersRef.current), []);

  const flush = useCallback(async (): Promise<boolean> => {
    if (!loaded || readOnlyRef.current) return true;
    if (conflictRef.current) return false;
    if (saver.isSaved(current())) return true;
    setStatus('saving');
    const outcome = await saver.flush(current);
    if (outcome.kind === 'failed') {
      fail(outcome.error);
      return false;
    }
    if (offlineRef.current) {
      offlineRef.current = false;
      toast('Back online · your changes are saved');
    }
    if (outcome.kind === 'saved') setSavedAt(new Date());
    setStatus(saver.isSaved(current()) ? 'saved' : 'idle');
    return true;
  }, [current, fail, loaded, saver, toast]);

  useEffect(() => {
    if (!loaded || readOnly || conflictRef.current) return;
    if (saver.isSaved(cleanAnswers(componentsRef.current, answers))) return;
    const timer = setTimeout(() => void flush(), AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [answers, flush, loaded, readOnly, saver]);

  useEffect(() => {
    if (status !== 'offline') return;
    const timer = setInterval(() => void flush(), OFFLINE_RETRY_MS);
    return () => clearInterval(timer);
  }, [flush, status]);

  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || offlineRef.current) void flushRef.current();
    });
    return () => {
      subscription.remove();
      void flushRef.current();
    };
  }, []);

  const setValue = useCallback((componentId: string, key: string, value: ApiAnswerValue) => {
    if (readOnlyRef.current) return;
    setAnswers((previous) => {
      const next = { ...previous, [componentId]: { ...previous[componentId], [key]: value } };
      answersRef.current = next;
      return next;
    });
    setFieldErrors((previous) => {
      const errorKey = fieldErrorKey(componentId, key);
      if (!(errorKey in previous)) return previous;
      const next = { ...previous };
      delete next[errorKey];
      return next;
    });
    setStatus((previous) => (previous === 'saved' ? 'idle' : previous));
  }, []);

  const followUnits = useCallback((units: number, locked: boolean) => {
    if (readOnlyRef.current) return;
    const previous = billingUnitsRef.current;
    billingUnitsRef.current = units;
    setAnswers((current) => {
      const next = followBillingUnits(componentsRef.current, current, units, previous, locked);
      if (next === current) return current;
      answersRef.current = next;
      return next;
    });
  }, []);

  const runWrite = useCallback(
    async (
      label: string,
      write: (version: number) => Promise<WriteResult | null>,
      fallbackMessage: string
    ): Promise<boolean> => {
      if (busy) return false;
      setBusy(label);
      try {
        if (!(await flush())) return false;
        await saver.idle();
        const result = unwrap(await write(saver.version));
        if ('error' in result) {
          fail(result);
          return false;
        }
        await reload();
        haptics.success();
        toast(result.data.message || fallbackMessage);
        return true;
      } finally {
        setBusy(null);
      }
    },
    [busy, fail, flush, reload, saver, toast]
  );

  const sign = useCallback(
    () =>
      runWrite(
        'sign',
        async (version) => {
          if (!id) return null;
          const result = await dispatch(signAssessmentAction({ id, answers: current(), version }));
          return signAssessmentAction.fulfilled.match(result) ? result.payload : null;
        },
        'Note signed.'
      ),
    [current, dispatch, id, runWrite]
  );

  const addComponent = useCallback(
    (component: string) =>
      runWrite(
        'component',
        async (version) => {
          if (!id) return null;
          const result = await dispatch(addComponentAction({ id, component, version }));
          return addComponentAction.fulfilled.match(result) ? result.payload : null;
        },
        'Section added.'
      ),
    [dispatch, id, runWrite]
  );

  const removeComponent = useCallback(
    (componentId: string) =>
      runWrite(
        'component',
        async (version) => {
          if (!id) return null;
          const result = await dispatch(removeComponentAction({ id, componentId, version }));
          return removeComponentAction.fulfilled.match(result) ? result.payload : null;
        },
        'Section removed.'
      ),
    [dispatch, id, runWrite]
  );

  const copyPrevious = useCallback(
    () =>
      runWrite(
        'copy',
        async (version) => {
          if (!id) return null;
          const result = await dispatch(copyPreviousAction({ id, version }));
          return copyPreviousAction.fulfilled.match(result) ? result.payload : null;
        },
        'Copied from the previous note.'
      ),
    [dispatch, id, runWrite]
  );

  const changeTemplate = useCallback(
    (template: string) =>
      runWrite(
        'template',
        async (version) => {
          if (!id) return null;
          const result = await dispatch(changeTemplateAction({ id, template, version }));
          return changeTemplateAction.fulfilled.match(result) ? result.payload : null;
        },
        'Template changed.'
      ),
    [dispatch, id, runWrite]
  );

  const changeKind = useCallback(
    (noteType: 'progress_note' | 'discharge_summary') =>
      runWrite(
        'kind',
        async (version) => {
          if (!id) return null;
          const result = await dispatch(changeKindAction({ id, noteType, version }));
          return changeKindAction.fulfilled.match(result) ? result.payload : null;
        },
        'Note type changed.'
      ),
    [dispatch, id, runWrite]
  );

  const addAmendment = useCallback(
    async (text: string): Promise<boolean> => {
      if (!id || busy) return false;
      setBusy('amend');
      try {
        const result = await dispatch(addAmendmentAction({ id, text }));
        const payload = unwrap(addAmendmentAction.fulfilled.match(result) ? result.payload : null);
        if ('error' in payload) {
          fail(payload);
          return false;
        }
        await reload();
        haptics.success();
        toast(payload.data.message || 'Amendment added.');
        return true;
      } finally {
        setBusy(null);
      }
    },
    [busy, dispatch, fail, id, reload, toast]
  );

  const clock = useCallback(
    async (action: 'in' | 'out'): Promise<boolean> => {
      if (!id || busy) return false;
      setBusy(`clock-${action}`);
      try {
        const position = await currentLocation();
        if (!position.ok) {
          haptics.error();
          toast(LOCATION_MESSAGES[position.reason], 'warning');
          return false;
        }
        const result = await dispatch(
          evvClockAction({ id, body: { action, ...position.location } })
        );
        const payload = unwrap(evvClockAction.fulfilled.match(result) ? result.payload : null);
        if ('error' in payload) {
          if (payload.code === 'EVV_ALREADY_CLOCKED' || payload.code === 'NOTE_SIGNED') {
            void reload();
          }
          haptics.error();
          if (payload.code === 'NETWORK_ERROR') toast(OFFLINE_CLOCK, 'warning');
          else toast(payload.error, 'error');
          return false;
        }
        haptics.success();
        toast(payload.data.message || (action === 'in' ? 'Clocked in.' : 'Clocked out.'));
        return true;
      } finally {
        setBusy(null);
      }
    },
    [busy, dispatch, id, reload, toast]
  );

  return {
    note,
    loading: entry?.loading ?? !loaded,
    error: entry?.error ?? null,
    loaded,
    readOnly,
    answers,
    status,
    savedAt,
    busy,
    fieldErrors,
    setValue,
    followUnits,
    flush,
    reload,
    sign,
    addComponent,
    removeComponent,
    copyPrevious,
    changeTemplate,
    changeKind,
    addAmendment,
    clock,
  };
}

export type NoteEditor = ReturnType<typeof useNoteEditor>;
