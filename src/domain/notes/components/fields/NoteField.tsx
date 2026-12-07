import * as WebBrowser from 'expo-web-browser';
import { Pressable, StyleSheet, View, type KeyboardTypeOptions } from 'react-native';

import { ThemedText } from '@/components/ThemedText';
import { Checkbox } from '@/components/ui/Checkbox';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { DateTimeField } from '@/components/ui/DateTimeField';
import { Icon } from '@/components/ui/Icon';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { Radius, Spacing, type ThemeColor } from '@/constants/Theme';
import { CptCodesField, GoalsField } from '@/domain/notes/components/fields/LookupFields';
import { GridField, TableField } from '@/domain/notes/components/fields/MatrixFields';
import { NoteTextField } from '@/domain/notes/components/fields/NoteTextField';
import { SignatureField } from '@/domain/notes/components/fields/SignatureField';
import {
  FieldLabel,
  fieldStyles,
  Labeled,
  ReadOnlyValue,
  type FieldProps,
} from '@/domain/notes/components/fields/FieldParts';
import { TripField } from '@/domain/notes/components/fields/TripField';
import { EMPTY_ANSWER, formatAnswer } from '@/domain/notes/formatAnswer';
import type { ApiAnswerValue, ApiComponentField } from '@/domain/notes/interfaces/AssessmentApi';
import {
  answerList,
  answerObject,
  answerText,
  OTHER_OPTION,
  OTHER_SUFFIX,
} from '@/domain/notes/noteAnswers';
import { useTheme } from '@/hooks/useTheme';
import { parseIsoDate, parseTimeOfDay, toIsoDate, toTimeOfDay } from '@/utils/dateFormat';

type NoteFieldProps = FieldProps & {
  readOnly: boolean;
  record: Record<string, string>;
  goalNames: Record<string, string>;
};

const TEXT_MAX = 500;
const PARAGRAPH_MAX = 10000;
const YES_NO = ['Yes', 'No'];
const YES_NO_UNKNOWN = ['Yes', 'No', 'Unknown'];

const KEYBOARDS: Partial<Record<ApiComponentField['type'], KeyboardTypeOptions>> = {
  email: 'email-address',
  phone: 'phone-pad',
  ssn: 'number-pad',
  zip: 'number-pad',
  number: 'decimal-pad',
};

const TONES: Record<string, { color: ThemeColor; background: ThemeColor }> = {
  info: { color: 'toneBlueFg', background: 'toneBlueBg' },
  warning: { color: 'toneAmberFg', background: 'toneAmberBg' },
  neutral: { color: 'textSecondary', background: 'surfaceMuted' },
};

const labelOf = (field: ApiComponentField) => field.label?.trim() || '';

export function NoteField(props: NoteFieldProps) {
  const { field, section, readOnly, record, goalNames } = props;

  switch (field.type) {
    case 'hidden':
      return null;
    case 'heading':
      return <ThemedText style={styles.heading}>{labelOf(field) || field.text}</ThemedText>;
    case 'text':
      return <ThemedText style={styles.paragraph}>{field.text ?? labelOf(field)}</ThemedText>;
    case 'bullets':
      return (
        <View style={styles.stack}>
          {labelOf(field) ? <FieldLabel field={field} /> : null}
          {(field.items ?? []).map((item, index) => (
            <View key={index} style={styles.bullet}>
              <ThemedText style={styles.paragraph}>•</ThemedText>
              <ThemedText style={[styles.paragraph, styles.flex]}>{item}</ThemedText>
            </View>
          ))}
        </View>
      );
    case 'callout':
      return <Callout field={field} />;
    case 'divider':
      return <Divider />;
    case 'link':
      return <LinkField field={field} />;
    case 'record':
      return (
        <ReadOnlyValue label={labelOf(field)} value={record[field.source ?? ''] || EMPTY_ANSWER} />
      );
    case 'signature':
      return <SignatureField {...props} />;
    default:
      if (readOnly) {
        return (
          <ReadOnlyValue label={labelOf(field)} value={formatAnswer(field, section, goalNames)} />
        );
      }
      return <EditableField {...props} />;
  }
}

function EditableField(props: NoteFieldProps) {
  const { field, section, onChange, error } = props;
  const value = section[field.key];
  const label = labelOf(field);
  const set = (next: ApiAnswerValue) => onChange(field.key, next);

  switch (field.type) {
    case 'short_text':
      return (
        <NoteTextField
          label={field.unit ? `${label} (${field.unit})` : label}
          required={field.required}
          error={error}
          value={answerText(value)}
          onChange={set}
          multiline={false}
          maxLength={TEXT_MAX}
        />
      );
    case 'email':
    case 'phone':
    case 'ssn':
    case 'zip':
    case 'number':
      return (
        <TextField
          label={field.unit ? `${label} (${field.unit})` : label}
          required={field.required}
          error={error}
          value={answerText(value)}
          onChangeText={set}
          keyboardType={KEYBOARDS[field.type]}
          autoCapitalize={field.type === 'email' ? 'none' : 'sentences'}
          maxLength={TEXT_MAX}
        />
      );
    case 'paragraph':
      return (
        <NoteTextField
          label={label}
          required={field.required}
          error={error}
          value={answerText(value)}
          onChange={set}
          multiline
          maxLength={PARAGRAPH_MAX}
        />
      );
    case 'single':
    case 'yes_no':
    case 'yes_no_unknown': {
      const options =
        field.type === 'yes_no'
          ? YES_NO
          : field.type === 'yes_no_unknown'
            ? YES_NO_UNKNOWN
            : (field.options ?? []);
      const picked = answerText(value);
      return (
        <Labeled field={field} error={error}>
          <ChipGroup
            single
            options={options}
            selected={picked ? [picked] : []}
            onToggle={(option) => set(option === picked ? '' : option)}
          />
        </Labeled>
      );
    }
    case 'dropdown':
      return (
        <Select
          label={label}
          required={field.required}
          error={error}
          placeholder="Select"
          options={[
            { value: '', label: '—' },
            ...(field.options ?? []).map((option) => ({ value: option, label: option })),
          ]}
          value={answerText(value)}
          onChange={set}
        />
      );
    case 'checkboxes':
    case 'multiselect':
    case 'chips':
      return <MultiChoice {...props} />;
    case 'date':
    case 'time': {
      const text = answerText(value);
      const date = text
        ? field.type === 'date'
          ? parseIsoDate(text)
          : parseTimeOfDay(text)
        : null;
      return (
        <DateTimeField
          label={label}
          mode={field.type}
          required={field.required}
          error={error}
          value={date && !Number.isNaN(date.getTime()) ? date : null}
          onChange={(next) => set(field.type === 'date' ? toIsoDate(next) : toTimeOfDay(next))}
          onClear={() => set('')}
        />
      );
    }
    case 'datetime':
      return <DateTimeAnswer {...props} />;
    case 'address':
      return <AddressField {...props} />;
    case 'acknowledgment':
      return (
        <Labeled
          field={{ ...field, label: field.label && field.text ? field.label : '' }}
          error={error}>
          <Checkbox
            label={field.text || label || 'I acknowledge'}
            checked={value === true}
            onChange={(checked) => set(checked ? true : null)}
          />
        </Labeled>
      );
    case 'rating':
      return <RatingField {...props} />;
    case 'grid':
      return <GridField {...props} />;
    case 'table':
      return <TableField {...props} />;
    case 'goals':
      return <GoalsField {...props} />;
    case 'cpt_codes':
      return <CptCodesField {...props} />;
    case 'trip':
      return <TripField {...props} />;
    default:
      return <ReadOnlyValue label={label} value={answerText(value) || EMPTY_ANSWER} />;
  }
}

function MultiChoice({ field, section, onChange, error }: NoteFieldProps) {
  const selected = answerList(section[field.key]);
  const otherKey = `${field.key}${OTHER_SUFFIX}`;
  const toggle = (option: string) => {
    const next = selected.includes(option)
      ? selected.filter((item) => item !== option)
      : [...selected, option];
    onChange(field.key, next);
    if (option === OTHER_OPTION && !next.includes(OTHER_OPTION)) onChange(otherKey, '');
  };

  return (
    <Labeled field={field} error={error}>
      {field.type === 'checkboxes' ? (
        <View style={styles.checks}>
          {(field.options ?? []).map((option) => (
            <Checkbox
              key={option}
              label={option}
              checked={selected.includes(option)}
              onChange={() => toggle(option)}
            />
          ))}
        </View>
      ) : (
        <ChipGroup options={field.options ?? []} selected={selected} onToggle={toggle} />
      )}
      {selected.includes(OTHER_OPTION) ? (
        <TextField
          label="Other"
          hideLabel
          placeholder="Describe other"
          value={answerText(section[otherKey])}
          onChangeText={(text) => onChange(otherKey, text)}
          maxLength={TEXT_MAX}
        />
      ) : null}
    </Labeled>
  );
}

function DateTimeAnswer({ field, section, onChange, error }: NoteFieldProps) {
  const current = answerObject(section[field.key]);
  const date = typeof current.date === 'string' ? current.date : '';
  const time = typeof current.time === 'string' ? current.time : '';
  const set = (next: { date: string; time: string }) =>
    onChange(field.key, next.date || next.time ? next : null);

  return (
    <Labeled field={field} error={error}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <DateTimeField
            label="Date"
            mode="date"
            value={date ? parseIsoDate(date) : null}
            onChange={(next) => set({ date: toIsoDate(next), time })}
            onClear={() => set({ date: '', time })}
          />
        </View>
        <View style={styles.flex}>
          <DateTimeField
            label="Time"
            mode="time"
            value={time ? parseTimeOfDay(time) : null}
            onChange={(next) => set({ date, time: toTimeOfDay(next) })}
            onClear={() => set({ date, time: '' })}
          />
        </View>
      </View>
    </Labeled>
  );
}

const ADDRESS_PARTS = [
  { key: 'line1', label: 'Address line 1' },
  { key: 'line2', label: 'Address line 2' },
  { key: 'city', label: 'City' },
] as const;

function AddressField({ field, section, onChange, error }: NoteFieldProps) {
  const address = answerObject(section[field.key]);
  const text = (key: string) => (typeof address[key] === 'string' ? (address[key] as string) : '');
  const set = (key: string, value: string) =>
    onChange(field.key, {
      line1: text('line1'),
      line2: text('line2'),
      city: text('city'),
      state: text('state'),
      zip: text('zip'),
      [key]: value,
    });

  return (
    <Labeled field={field} error={error}>
      {ADDRESS_PARTS.map((part) => (
        <TextField
          key={part.key}
          label={part.label}
          value={text(part.key)}
          onChangeText={(value) => set(part.key, value)}
          maxLength={TEXT_MAX}
        />
      ))}
      <View style={styles.row}>
        <View style={styles.flex}>
          <TextField
            label="State"
            value={text('state')}
            onChangeText={(value) => set('state', value.toUpperCase())}
            autoCapitalize="characters"
            maxLength={2}
          />
        </View>
        <View style={styles.flex}>
          <TextField
            label="ZIP"
            value={text('zip')}
            onChangeText={(value) => set('zip', value)}
            keyboardType="number-pad"
            maxLength={10}
          />
        </View>
      </View>
    </Labeled>
  );
}

function RatingField({ field, section, onChange, error }: NoteFieldProps) {
  const theme = useTheme();
  const max = Math.min(10, Math.max(3, field.max ?? 5));
  const current = Number(answerText(section[field.key])) || 0;

  return (
    <Labeled field={field} error={error}>
      <View style={styles.stars}>
        {Array.from({ length: max }, (_, index) => {
          const score = index + 1;
          const filled = score <= current;
          return (
            <Pressable
              key={score}
              accessibilityRole="button"
              accessibilityLabel={`${score} of ${max}`}
              accessibilityState={{ selected: score === current }}
              hitSlop={6}
              onPress={() => onChange(field.key, score === current ? '' : String(score))}>
              <Icon
                name={
                  filled
                    ? { ios: 'star.fill', android: 'star' }
                    : { ios: 'star', android: 'star_outline' }
                }
                size={28}
                color={filled ? theme.toneAmberFg : theme.textSecondary}
              />
            </Pressable>
          );
        })}
      </View>
    </Labeled>
  );
}

function Callout({ field }: { field: ApiComponentField }) {
  const theme = useTheme();
  const tone = TONES[field.tone ?? 'info'] ?? TONES.info;
  return (
    <View style={[styles.callout, { backgroundColor: theme[tone.background] }]}>
      {labelOf(field) ? (
        <ThemedText themeColor={tone.color} style={styles.calloutTitle}>
          {labelOf(field)}
        </ThemedText>
      ) : null}
      {field.text ? <ThemedText style={styles.paragraph}>{field.text}</ThemedText> : null}
    </View>
  );
}

function LinkField({ field }: { field: ApiComponentField }) {
  const theme = useTheme();
  const url = field.url?.trim() ?? '';
  if (!url.startsWith('https://')) return null;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => void WebBrowser.openBrowserAsync(url)}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
      <Icon name={{ ios: 'link', android: 'link' }} size={18} color={theme.primary} />
      <ThemedText themeColor="primary" style={styles.linkText}>
        {labelOf(field) || field.text || url}
      </ThemedText>
    </Pressable>
  );
}

function Divider() {
  const theme = useTheme();
  return <View style={[styles.divider, { backgroundColor: theme.border }]} />;
}

const styles = StyleSheet.create({
  ...fieldStyles,
  heading: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: 700,
  },
  paragraph: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: 400,
  },
  bullet: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  checks: {
    gap: Spacing.one,
  },
  stars: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  callout: {
    gap: Spacing.one,
    padding: Spacing.three,
    borderRadius: Radius.medium,
  },
  calloutTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: 600,
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    alignSelf: 'flex-start',
  },
  linkText: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: 600,
  },
  pressed: {
    opacity: 0.6,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  readOnly: {
    gap: Spacing.half,
  },
  value: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: 400,
  },
});
