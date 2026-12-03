import { router } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/ThemedText';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Pill } from '@/components/ui/Pill';
import { Radius, Spacing } from '@/constants/Theme';
import { visitLine } from '@/domain/notes/components/editor/NoteParts';
import { formatIsoDate } from '@/domain/notes/formatAnswer';
import type {
  ApiAssessmentListItem,
  ApiProgressDue,
} from '@/domain/notes/interfaces/AssessmentApi';
import { useTheme } from '@/hooks/useTheme';
import { haptics } from '@/utils/haptics';

type PatientNotesListProps = {
  notes: readonly ApiAssessmentListItem[];
  loading: boolean;
  loaded: boolean;
  error: string | null;
  hasMore: boolean;
  empty: string;
  onRetry: () => void;
  onLoadMore: () => void;
};

const serviceLabel = (code: string) => (code ? code.toUpperCase() : '');

function details(note: ApiAssessmentListItem) {
  const lines: string[] = [];
  if (note.visit_details) {
    const { units, minutes, code } = note.visit_details;
    lines.push([code, `${minutes} min`, `${units} units`].filter(Boolean).join(' · '));
  }
  if (note.care_plan) {
    lines.push(
      `Care plan signed ${formatIsoDate(note.care_plan.visit_date)}${
        note.care_plan.plan_valid_to
          ? ` · valid till ${formatIsoDate(note.care_plan.plan_valid_to)}`
          : ''
      }`
    );
  } else if (note.plan_valid_to && note.note_type === 'care_plan') {
    lines.push(`Valid till ${formatIsoDate(note.plan_valid_to)}`);
  }
  if (note.summary?.period_from && note.summary.period_to) {
    lines.push(
      `Service period ${formatIsoDate(note.summary.period_from)} – ${formatIsoDate(
        note.summary.period_to
      )}`
    );
  }
  if (note.summary?.discharge_date) {
    lines.push(
      [`Discharged ${formatIsoDate(note.summary.discharge_date)}`, note.summary.discharge_reason]
        .filter(Boolean)
        .join(' · ')
    );
  }
  return lines;
}

export function PatientNotesList({
  notes,
  loading,
  loaded,
  error,
  hasMore,
  empty,
  onRetry,
  onLoadMore,
}: PatientNotesListProps) {
  const theme = useTheme();

  if (!loaded) {
    return (
      <View style={styles.state}>
        {error ? (
          <>
            <ThemedText themeColor="textSecondary" style={styles.center}>
              {error}
            </ThemedText>
            <Button title="Try again" variant="secondary" size="small" onPress={onRetry} />
          </>
        ) : (
          <ActivityIndicator accessibilityLabel="Loading notes" />
        )}
      </View>
    );
  }

  if (notes.length === 0) {
    return (
      <View style={[styles.card, { backgroundColor: theme.background, borderColor: theme.border }]}>
        <ThemedText themeColor="textSecondary" style={[styles.center, styles.empty]}>
          {empty}
        </ThemedText>
      </View>
    );
  }

  return (
    <View style={[styles.card, { backgroundColor: theme.background, borderColor: theme.border }]}>
      {notes.map((note, index) => {
        const signed = note.status === 'signed';
        return (
          <Pressable
            key={note.id}
            accessibilityRole="button"
            accessibilityLabel={`${note.note_type_label}, ${visitLine(note)}, ${note.status_label}`}
            onPress={() => {
              haptics.tap();
              router.push({ pathname: '/note/[id]', params: { id: note.id } });
            }}
            style={({ pressed }) => [
              styles.row,
              index > 0 && {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: theme.border,
              },
              pressed && { backgroundColor: theme.surfaceMuted },
            ]}>
            <View style={styles.body}>
              <View style={styles.titleRow}>
                <ThemedText style={styles.title} numberOfLines={1}>
                  {[serviceLabel(note.service_code), note.note_type_label]
                    .filter(Boolean)
                    .join(' ')}
                </ThemedText>
                <Pill
                  label={note.status_label}
                  dot
                  color={signed ? 'success' : 'toneAmberFg'}
                  backgroundColor={signed ? 'successMuted' : 'toneAmberBg'}
                />
              </View>
              <ThemedText themeColor="textSecondary" style={styles.line}>
                {[visitLine(note), note.author?.name].filter(Boolean).join(' · ')}
              </ThemedText>
              <ThemedText themeColor="textSecondary" style={styles.line} numberOfLines={1}>
                {note.template_name}
                {note.standing === 'inactive' ? ' · Replaced' : ''}
              </ThemedText>
              {details(note).map((line) => (
                <ThemedText key={line} style={styles.line}>
                  {line}
                </ThemedText>
              ))}
            </View>
            <Icon
              name={{ ios: 'chevron.right', android: 'chevron_right' }}
              size={18}
              color={theme.textSecondary}
            />
          </Pressable>
        );
      })}
      {hasMore ? (
        <View style={[styles.more, { borderTopColor: theme.border }]}>
          <Button
            title="Load more"
            variant="link"
            color="accent"
            loading={loading}
            disabled={loading}
            onPress={onLoadMore}
          />
        </View>
      ) : null}
    </View>
  );
}

export function ProgressScheduleCard({ items }: { items: readonly ApiProgressDue[] }) {
  const theme = useTheme();
  if (items.length === 0) return null;

  return (
    <View style={[styles.card, { backgroundColor: theme.background, borderColor: theme.border }]}>
      {items.map((item, index) => {
        const due = item.state === 'due';
        return (
          <View
            key={`${item.service}-${index}`}
            style={[
              styles.row,
              index > 0 && {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: theme.border,
              },
            ]}>
            <View style={styles.body}>
              <View style={styles.titleRow}>
                <ThemedText style={styles.title}>
                  {serviceLabel(item.service)} progress note
                </ThemedText>
                <Pill
                  label={due ? 'Due' : 'Upcoming'}
                  dot
                  color={due ? 'toneRedFg' : 'toneBlueFg'}
                  backgroundColor={due ? 'toneRedBg' : 'toneBlueBg'}
                />
              </View>
              <ThemedText themeColor="textSecondary" style={styles.line}>
                Visit {item.visit_number} of {item.visits_per_note} ·{' '}
                {formatIsoDate(item.period_from)} – {formatIsoDate(item.period_to)}
              </ThemedText>
              <ThemedText themeColor="textSecondary" style={styles.line}>
                {due
                  ? item.due_on
                    ? `Due ${formatIsoDate(item.due_on)}`
                    : 'Due now'
                  : item.next_visit_on
                    ? `Next visit ${formatIsoDate(item.next_visit_on)}`
                    : 'No visit booked yet'}
              </ThemedText>
              {due && item.appointment ? (
                <Button
                  title="Write progress note"
                  size="small"
                  style={styles.start}
                  onPress={() =>
                    router.push({
                      pathname: '/start-note',
                      params: { appointment: item.appointment ?? '', noteType: 'progress_note' },
                    })
                  }
                />
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.large,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three + Spacing.one,
  },
  body: {
    flex: 1,
    gap: Spacing.half,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  title: {
    flex: 1,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: 600,
  },
  line: {
    fontSize: 14,
    lineHeight: 20,
  },
  start: {
    alignSelf: 'flex-start',
    marginTop: Spacing.two,
  },
  more: {
    alignItems: 'center',
    paddingVertical: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  state: {
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.five,
  },
  center: {
    textAlign: 'center',
  },
  empty: {
    paddingVertical: Spacing.four,
  },
});
