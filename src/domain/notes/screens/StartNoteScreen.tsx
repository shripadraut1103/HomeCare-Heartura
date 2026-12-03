import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { Button } from '@/components/ui/Button';
import { RadioList } from '@/components/ui/RadioList';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Radius, Spacing } from '@/constants/Theme';
import { formatIsoDate, formatTimeText } from '@/domain/notes/formatAnswer';
import type { ApiNoteType, ApiStartOptions } from '@/domain/notes/interfaces/AssessmentApi';
import {
  fetchStartOptionsAction,
  startAssessmentAction,
} from '@/domain/notes/store/async-actions/AssessmentAsyncActions';
import { useTheme } from '@/hooks/useTheme';
import { setToastMessage } from '@/store/common-reducer/ToastReducer';
import { useAppDispatch } from '@/store/hooks';
import { haptics } from '@/utils/haptics';

const NOTE_TYPES: readonly ApiNoteType[] = [
  'evaluation',
  'care_plan',
  'daily_note',
  'progress_note',
  'discharge_summary',
];

const NOTE_LABELS: Record<ApiNoteType, string> = {
  evaluation: 'Evaluation',
  care_plan: 'Care plan',
  daily_note: 'Daily note',
  progress_note: 'Progress note',
  discharge_summary: 'Discharge summary',
};

const NO_TEMPLATES =
  'No active template for this service. Ask an administrator to add one in Settings › Templates.';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'failed'; message: string }
  | { kind: 'ready'; options: ApiStartOptions };

export default function StartNoteScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const params = useLocalSearchParams<{ appointment: string; noteType?: string }>();
  const appointment = params.appointment;
  const noteType = NOTE_TYPES.find((type) => type === params.noteType);
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [template, setTemplate] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!appointment) return;
    let active = true;
    void dispatch(fetchStartOptionsAction({ appointment, noteType })).then((result) => {
      if (!active) return;
      const payload = fetchStartOptionsAction.fulfilled.match(result) ? result.payload : null;
      if (!payload || 'error' in payload) {
        setState({ kind: 'failed', message: payload?.error || 'Couldn’t load this visit.' });
        return;
      }
      if (payload.data.assessment) {
        router.replace({ pathname: '/note/[id]', params: { id: payload.data.assessment } });
        return;
      }
      setTemplate(payload.data.default_template ?? payload.data.templates[0]?.id ?? null);
      setState({ kind: 'ready', options: payload.data });
    });
    return () => {
      active = false;
    };
  }, [appointment, attempt, dispatch, noteType]);

  const start = async () => {
    if (!appointment || !template || starting) return;
    setStarting(true);
    const result = await dispatch(startAssessmentAction({ appointment, template }));
    setStarting(false);
    const payload = startAssessmentAction.fulfilled.match(result) ? result.payload : null;
    if (!payload || 'error' in payload) {
      haptics.error();
      dispatch(
        setToastMessage({
          message: payload?.error || 'Couldn’t start the note. Try again.',
          type: 'error',
        })
      );
      return;
    }
    haptics.success();
    router.replace({ pathname: '/note/[id]', params: { id: payload.data.id } });
  };

  const options = state.kind === 'ready' ? state.options : null;
  const title = options ? `New ${NOTE_LABELS[options.note_type].toLowerCase()}` : 'New note';

  return (
    <ThemedView type="backgroundScreen" style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.container}>
        <ScreenHeader title={title} subtitle={options?.patient_summary.name} />
        {!appointment ? (
          <Message text="This visit isn’t available." />
        ) : state.kind === 'loading' ? (
          <View style={styles.center}>
            <ActivityIndicator />
          </View>
        ) : state.kind === 'failed' ? (
          <View style={styles.center}>
            <Message text={state.message} />
            <Button
              title="Try again"
              variant="secondary"
              size="small"
              onPress={() => {
                setState({ kind: 'loading' });
                setAttempt((count) => count + 1);
              }}
            />
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.content}>
            <View
              style={[
                styles.card,
                { backgroundColor: theme.background, borderColor: theme.border },
              ]}>
              <ThemedText style={styles.cardTitle}>{state.options.patient_summary.name}</ThemedText>
              <ThemedText themeColor="textSecondary" style={styles.line}>
                {[
                  formatIsoDate(state.options.visit.date),
                  `${formatTimeText(state.options.visit.start_time)} – ${formatTimeText(
                    state.options.visit.end_time
                  )}`,
                  state.options.visit.place_label,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </ThemedText>
            </View>
            {state.options.templates.length === 0 ? (
              <Message text={NO_TEMPLATES} />
            ) : (
              <View style={styles.section}>
                <ThemedText themeColor="textSecondary" style={styles.label}>
                  Template
                </ThemedText>
                <View
                  style={[
                    styles.card,
                    styles.list,
                    { backgroundColor: theme.background, borderColor: theme.border },
                  ]}>
                  <RadioList
                    options={state.options.templates.map((item) => ({
                      value: item.id,
                      label: item.is_built_in ? `${item.name} (built in)` : item.name,
                    }))}
                    value={template}
                    onChange={setTemplate}
                  />
                </View>
              </View>
            )}
          </ScrollView>
        )}
      </SafeAreaView>
      {options && options.templates.length > 0 ? (
        <View
          style={[
            styles.footer,
            {
              backgroundColor: theme.background,
              borderTopColor: theme.border,
              paddingBottom: insets.bottom + Spacing.three,
            },
          ]}>
          <Button
            title="Start note"
            loading={starting}
            disabled={!template || starting}
            onPress={() => void start()}
          />
        </View>
      ) : null}
    </ThemedView>
  );
}

function Message({ text }: { text: string }) {
  return (
    <ThemedText themeColor="textSecondary" style={styles.message}>
      {text}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  content: {
    gap: Spacing.four,
    padding: Spacing.three,
  },
  card: {
    gap: Spacing.one,
    padding: Spacing.four,
    borderRadius: Radius.large,
    borderWidth: StyleSheet.hairlineWidth,
  },
  list: {
    paddingVertical: Spacing.one,
    paddingHorizontal: 0,
  },
  cardTitle: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: 700,
  },
  line: {
    fontSize: 15,
    lineHeight: 21,
  },
  section: {
    gap: Spacing.two,
  },
  label: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: 500,
  },
  message: {
    textAlign: 'center',
    fontSize: 16,
    lineHeight: 22,
    padding: Spacing.four,
  },
  footer: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
