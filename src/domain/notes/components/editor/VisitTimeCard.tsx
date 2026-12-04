import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/ThemedText';
import { Button } from '@/components/ui/Button';
import { DateTimeField } from '@/components/ui/DateTimeField';
import { Icon } from '@/components/ui/Icon';
import { TextField } from '@/components/ui/TextField';
import { Radius, Spacing } from '@/constants/Theme';
import { formatTimeText } from '@/domain/notes/formatAnswer';
import type { ApiAssessment } from '@/domain/notes/interfaces/AssessmentApi';
import { unitsFor } from '@/domain/notes/noteAnswers';
import { isValidDuration } from '@/domain/schedule/schemas/appointmentSchema';
import {
  fetchVisitAction,
  updateAppointmentAction,
} from '@/domain/visits/store/async-actions/VisitAsyncActions';
import { useTheme } from '@/hooks/useTheme';
import { setToastMessage } from '@/store/common-reducer/ToastReducer';
import { useAppDispatch } from '@/store/hooks';
import { confirm } from '@/utils/confirm';
import { parseTimeOfDay, roundToStep, toTimeOfDay } from '@/utils/dateFormat';
import { haptics } from '@/utils/haptics';

const MINUTE_MS = 60_000;
const DAY_MINUTES = 24 * 60;

type VisitTimeCardProps = {
  note: ApiAssessment;
  editable: boolean;
  onUnits: (units: number) => void;
  onSaved: () => void;
};

const minutesOf = (date: Date) => date.getHours() * 60 + date.getMinutes();

export function VisitTimeCard({ note, editable, onUnits, onSaved }: VisitTimeCardProps) {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const visit = note.visit;
  const [start, setStart] = useState(() => parseTimeOfDay(visit?.start_time ?? '09:00'));
  const [duration, setDuration] = useState(String(visit?.duration_min ?? ''));
  const [saving, setSaving] = useState(false);

  const minutes = Number(duration) || 0;
  const units = unitsFor(minutes);
  const end = new Date(start.getTime() + minutes * MINUTE_MS);
  const changed =
    visit !== null &&
    (toTimeOfDay(start) !== visit.start_time.slice(0, 5) || minutes !== visit.duration_min);
  const durationError = duration && !isValidDuration(minutes) ? 'Use 15-minute steps' : undefined;

  useEffect(() => {
    onUnits(units);
  }, [onUnits, units]);

  if (!visit) return null;

  const changeEnd = (value: Date) => {
    const next = minutesOf(roundToStep(value)) - minutesOf(start);
    setDuration(String(next > 0 ? next : next + DAY_MINUTES));
  };

  const reset = () => {
    setStart(parseTimeOfDay(visit.start_time));
    setDuration(String(visit.duration_min));
  };

  const save = async () => {
    if (!note.appointment || durationError || minutes <= 0) return;
    setSaving(true);
    const loaded = await dispatch(fetchVisitAction({ visitId: note.appointment }));
    const current = fetchVisitAction.fulfilled.match(loaded) ? loaded.payload : null;
    if (!current || 'error' in current) {
      setSaving(false);
      dispatch(setToastMessage({ message: 'Couldn’t load the visit. Try again.', type: 'error' }));
      return;
    }
    const body = {
      version: current.data.version,
      start_time: toTimeOfDay(start),
      duration_min: minutes,
    };
    let result = await dispatch(updateAppointmentAction({ visitId: note.appointment, body }));
    let payload = updateAppointmentAction.fulfilled.match(result) ? result.payload : null;
    if (
      payload &&
      'error' in payload &&
      payload.code === 'SCHEDULE_CONFLICT' &&
      (await confirm({
        title: 'This time overlaps another visit',
        message: 'Save the visit time anyway?',
        confirmLabel: 'Save anyway',
      }))
    ) {
      result = await dispatch(
        updateAppointmentAction({
          visitId: note.appointment,
          body: {
            ...body,
            override_conflicts: true,
            conflict_reason: 'Visit time corrected on the note',
          },
        })
      );
      payload = updateAppointmentAction.fulfilled.match(result) ? result.payload : null;
    }
    setSaving(false);
    if (!payload || 'error' in payload) {
      haptics.error();
      dispatch(
        setToastMessage({
          message: payload?.error || 'Couldn’t save the visit time. Try again.',
          type: 'error',
        })
      );
      return;
    }
    haptics.success();
    dispatch(setToastMessage({ message: `Visit time saved · ${units} units` }));
    onSaved();
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.background, borderColor: theme.border }]}>
      <View style={styles.headerRow}>
        <Icon name={{ ios: 'clock', android: 'schedule' }} size={20} color={theme.primary} />
        <ThemedText style={styles.title}>Visit</ThemedText>
      </View>
      <View style={styles.pair}>
        <View style={styles.flex}>
          {editable ? (
            <DateTimeField
              label="Start time"
              mode="time"
              value={start}
              onChange={(value) => setStart(roundToStep(value))}
            />
          ) : (
            <ReadOnly label="Start time" value={visit.start_time} />
          )}
        </View>
        <View style={styles.flex}>
          {editable ? (
            <DateTimeField label="End time" mode="time" value={end} onChange={changeEnd} />
          ) : (
            <ReadOnly label="End time" value={visit.end_time} />
          )}
        </View>
      </View>
      <View style={styles.pair}>
        <View style={styles.flex}>
          <TextField
            label="Duration (min)"
            value={duration}
            editable={editable}
            keyboardType="number-pad"
            maxLength={3}
            onChangeText={setDuration}
            error={durationError}
          />
        </View>
        <View style={styles.flex}>
          <TextField label="Units" value={String(units)} editable={false} />
        </View>
      </View>
      <ThemedText themeColor="textSecondary" style={styles.hint}>
        15 min = 1 unit. Units are worked out from the duration.
      </ThemedText>
      {editable && changed ? (
        <View style={styles.pair}>
          <Button
            title="Undo"
            variant="secondary"
            style={styles.flex}
            disabled={saving}
            onPress={reset}
          />
          <Button
            title="Save visit time"
            style={styles.flex}
            loading={saving}
            disabled={Boolean(durationError) || minutes <= 0}
            onPress={() => void save()}
          />
        </View>
      ) : null}
    </View>
  );
}

function ReadOnly({ label, value }: { label: string; value: string }) {
  return (
    <TextField
      label={label}
      value={value ? formatTimeText(value.slice(0, 5)) : ''}
      editable={false}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
    padding: Spacing.four,
    borderRadius: Radius.large,
    borderWidth: StyleSheet.hairlineWidth,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  title: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: 700,
  },
  pair: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  flex: {
    flex: 1,
  },
  hint: {
    fontSize: 14,
    lineHeight: 19,
  },
});
