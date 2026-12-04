import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';

import { ThemedText } from '@/components/ThemedText';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Radius, Spacing, type ThemeColor } from '@/constants/Theme';
import { NoteField } from '@/domain/notes/components/fields/NoteField';
import { formatIsoDate, formatTimeText } from '@/domain/notes/formatAnswer';
import type { NoteEditor } from '@/domain/notes/hooks/useNoteEditor';
import type { ApiAssessment, ApiNoteComponent } from '@/domain/notes/interfaces/AssessmentApi';
import { fieldErrorKey, isAnswerable } from '@/domain/notes/noteAnswers';
import { useTheme } from '@/hooks/useTheme';
import { useAppSelector } from '@/store/hooks';
import { formatClockTime } from '@/utils/dateFormat';
import { haptics } from '@/utils/haptics';

const LAYOUT = LinearTransition.duration(220);

export function visitLine(note: Pick<ApiAssessment, 'visit_date' | 'start_time' | 'end_time'>) {
  const times =
    note.start_time && note.end_time
      ? `${formatTimeText(note.start_time)} – ${formatTimeText(note.end_time)}`
      : '';
  return [formatIsoDate(note.visit_date), times].filter(Boolean).join(' · ');
}

export function EvvCard({ note, editor }: { note: ApiAssessment; editor: NoteEditor }) {
  const theme = useTheme();
  const evv = note.evv;
  if (!evv) return null;
  const signed = note.status === 'signed';
  const time = (at: string | undefined) => (at ? formatClockTime(new Date(at)) : null);
  const clockIn = time(evv.clock_in?.at);
  const clockOut = time(evv.clock_out?.at);

  return (
    <View style={[styles.card, { backgroundColor: theme.background, borderColor: theme.border }]}>
      <View style={styles.headerRow}>
        <Icon name={{ ios: 'clock', android: 'schedule' }} size={20} color={theme.primary} />
        <ThemedText style={[styles.title, styles.flex]}>EVV</ThemedText>
      </View>
      {note.visit?.evv.label ? (
        <ThemedText themeColor="textSecondary" style={styles.subtitle}>
          {note.visit.evv.label}
        </ThemedText>
      ) : null}
      <View style={styles.evvTimes}>
        <EvvTime label="Clock in" value={clockIn} />
        <EvvTime label="Clock out" value={clockOut} />
      </View>
      {signed ? null : !clockIn ? (
        <Button
          title="Clock in"
          loading={editor.busy === 'clock-in'}
          disabled={editor.busy !== null}
          onPress={() => void editor.clock('in')}
        />
      ) : !clockOut ? (
        <Button
          title="Clock out"
          loading={editor.busy === 'clock-out'}
          disabled={editor.busy !== null}
          onPress={() => void editor.clock('out')}
        />
      ) : null}
      {signed || clockOut ? null : (
        <ThemedText themeColor="textSecondary" style={styles.hint}>
          Uses your current location. Times come from the server and can’t be changed later.
        </ThemedText>
      )}
    </View>
  );
}

function EvvTime({ label, value }: { label: string; value: string | null }) {
  return (
    <View style={styles.flex}>
      <ThemedText themeColor="textSecondary" style={styles.detailLabel}>
        {label}
      </ThemedText>
      <ThemedText style={styles.evvValue}>{value ?? 'Not yet'}</ThemedText>
    </View>
  );
}

export function NoteSectionView({
  component,
  editor,
  record,
  serviceCode,
  canRemove,
  onRemove,
  accent,
  billing,
}: {
  component: ApiNoteComponent;
  accent: ThemeColor;
  billing?: { key: string; units: number; locked: boolean } | null;
  editor: NoteEditor;
  record: Record<string, string>;
  serviceCode: string;
  canRemove: boolean;
  onRemove: (component: ApiNoteComponent) => void;
}) {
  const theme = useTheme();
  const [expanded, setExpanded] = useState(false);
  const goalNames = useAppSelector((state) => state.assessments.goals);
  const section = editor.answers[component.id] ?? {};
  const numbered = component.settings.number_questions === true;
  const questionNumbers = component.schema.fields.reduce<number[]>((numbers, field) => {
    const previous = numbers.length ? numbers[numbers.length - 1] : 0;
    numbers.push(isAnswerable(field) ? previous + 1 : previous);
    return numbers;
  }, []);

  return (
    <Animated.View
      layout={LAYOUT}
      style={[styles.section, { backgroundColor: theme.background, borderColor: theme.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => {
          haptics.selection();
          setExpanded((current) => !current);
        }}
        style={({ pressed }) => [
          styles.sectionHeader,
          { backgroundColor: theme.surfaceMuted, borderLeftColor: theme[accent] },
          expanded && {
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: theme.border,
          },
          pressed && styles.pressed,
        ]}>
        <ThemedText style={[styles.sectionTitle, styles.flex]}>{component.name}</ThemedText>
        {canRemove ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove section ${component.name}`}
            hitSlop={8}
            onPress={() => onRemove(component)}>
            <Icon
              name={{ ios: 'trash', android: 'delete' }}
              size={18}
              color={theme.textSecondary}
            />
          </Pressable>
        ) : null}
        <Icon
          name={
            expanded
              ? { ios: 'chevron.down', android: 'keyboard_arrow_down' }
              : { ios: 'chevron.right', android: 'chevron_right' }
          }
          size={18}
          color={theme.textSecondary}
        />
      </Pressable>
      {expanded ? (
        <Animated.View entering={FadeIn.duration(160)} style={styles.sectionBody}>
          {component.schema.fields.length === 0 ? (
            <ThemedText themeColor="textSecondary">This section has no fields.</ThemedText>
          ) : null}
          {component.schema.fields.map((field, index) => {
            const shown =
              numbered && isAnswerable(field) && field.label
                ? { ...field, label: `${questionNumbers[index]}. ${field.label}` }
                : field;
            return (
              <NoteField
                key={field.key || index}
                field={shown}
                section={section}
                readOnly={editor.readOnly}
                record={record}
                goalNames={goalNames}
                serviceCode={serviceCode}
                billingUnits={billing && billing.key === field.key ? billing : undefined}
                error={editor.fieldErrors[fieldErrorKey(component.id, field.key)]}
                onChange={(key, value) => editor.setValue(component.id, key, value)}
              />
            );
          })}
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

export function AmendmentsCard({
  note,
  onAdd,
}: {
  note: ApiAssessment;
  onAdd: (() => void) | null;
}) {
  const theme = useTheme();
  if (note.amendments.length === 0 && !onAdd) return null;
  return (
    <View style={[styles.card, { backgroundColor: theme.background, borderColor: theme.border }]}>
      <ThemedText style={styles.title}>Amendments</ThemedText>
      {note.amendments.length === 0 ? (
        <ThemedText themeColor="textSecondary" style={styles.subtitle}>
          No amendments yet.
        </ThemedText>
      ) : null}
      {note.amendments.map((amendment) => (
        <View key={amendment.id} style={[styles.amendment, { borderColor: theme.border }]}>
          <ThemedText style={styles.detailValue}>{amendment.text}</ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.hint}>
            {amendment.author.name} · {new Date(amendment.created_at).toLocaleString()}
          </ThemedText>
        </View>
      ))}
      {onAdd ? (
        <Button
          title="Add amendment"
          variant="secondary"
          size="small"
          style={styles.start}
          onPress={onAdd}
        />
      ) : null}
    </View>
  );
}

export function NoteBanner({ children, tone }: { children: ReactNode; tone: 'info' | 'warning' }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.banner,
        { backgroundColor: tone === 'warning' ? theme.toneAmberBg : theme.toneBlueBg },
      ]}>
      <ThemedText
        themeColor={tone === 'warning' ? 'toneAmberFg' : 'toneBlueFg'}
        style={styles.hint}>
        {children}
      </ThemedText>
    </View>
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
  flex: {
    flex: 1,
  },
  title: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: 700,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 20,
  },
  detailRow: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  detailLabel: {
    width: 110,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: 500,
  },
  detailValue: {
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
  },
  evvTimes: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  evvValue: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: 600,
    fontVariant: ['tabular-nums'],
  },
  hint: {
    fontSize: 14,
    lineHeight: 19,
  },
  section: {
    borderRadius: Radius.medium,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 64,
    paddingVertical: Spacing.three,
    paddingLeft: Spacing.three + Spacing.half,
    paddingRight: Spacing.four,
    borderLeftWidth: 3,
  },
  sectionTitle: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: 600,
  },
  sectionBody: {
    gap: Spacing.four,
    paddingHorizontal: Spacing.three + Spacing.one,
    paddingVertical: Spacing.three,
  },
  pressed: {
    opacity: 0.85,
  },
  amendment: {
    gap: Spacing.one,
    paddingTop: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  start: {
    alignSelf: 'flex-start',
  },
  banner: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
});
