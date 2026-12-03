import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/ThemedText';
import { Checkbox } from '@/components/ui/Checkbox';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { DateTimeField } from '@/components/ui/DateTimeField';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { Radius, Spacing } from '@/constants/Theme';
import { Labeled, type FieldProps } from '@/domain/notes/components/fields/FieldParts';
import type { ApiTableColumnType } from '@/domain/notes/interfaces/AssessmentApi';
import { answerList, answerObject, answerText, cellKey } from '@/domain/notes/noteAnswers';
import { useTheme } from '@/hooks/useTheme';
import { parseIsoDate, parseTimeOfDay, toIsoDate, toTimeOfDay } from '@/utils/dateFormat';

const CELL_MAX = 500;
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function useMatrix({ field, section, onChange }: FieldProps) {
  const values = answerObject(section[field.key]);
  const set = (key: string, value: unknown) => {
    const next: Record<string, unknown> = { ...values, [key]: value };
    if (
      value === '' ||
      value === null ||
      value === false ||
      (Array.isArray(value) && !value.length)
    ) {
      delete next[key];
    }
    onChange(field.key, Object.keys(next).length ? next : null);
  };
  return { values, set };
}

export function GridField(props: FieldProps) {
  const { field, error } = props;
  const theme = useTheme();
  const { values, set } = useMatrix(props);
  const rows = field.rows ?? [];
  const columns = field.columns ?? [];
  const cell = field.cell ?? 'single';

  return (
    <Labeled field={field} error={error}>
      {rows.map((row) => (
        <View key={row} style={[styles.block, { borderColor: theme.border }]}>
          <ThemedText style={styles.rowTitle}>{row}</ThemedText>
          {cell === 'single' ? (
            <ChipGroup
              single
              options={columns}
              selected={answerText(values[row]) ? [answerText(values[row])] : []}
              onToggle={(column) => set(row, column === answerText(values[row]) ? '' : column)}
            />
          ) : (
            columns.map((column) => {
              const key = cellKey(row, column);
              return cell === 'dropdown' ? (
                <Select
                  key={column}
                  label={column}
                  placeholder="Select"
                  options={[
                    { value: '', label: '—' },
                    ...(field.options ?? []).map((option) => ({ value: option, label: option })),
                  ]}
                  value={answerText(values[key])}
                  onChange={(value) => set(key, value)}
                />
              ) : (
                <TextField
                  key={column}
                  label={column}
                  value={answerText(values[key])}
                  onChangeText={(value) => set(key, value)}
                  keyboardType={cell === 'number' ? 'decimal-pad' : 'default'}
                  maxLength={CELL_MAX}
                />
              );
            })
          )}
        </View>
      ))}
    </Labeled>
  );
}

export function TableField(props: FieldProps) {
  const { field, error } = props;
  const theme = useTheme();
  const { values, set } = useMatrix(props);
  const rows = field.rows ?? [];
  const columns = field.columns ?? [];

  return (
    <Labeled field={field} error={error}>
      {rows.map((row) => (
        <View key={row} style={[styles.block, { borderColor: theme.border }]}>
          <ThemedText style={styles.rowTitle}>{row}</ThemedText>
          {columns.map((column, index) => (
            <TableCell
              key={column}
              column={column}
              type={field.column_types?.[index] ?? 'short_text'}
              value={values[cellKey(row, column)]}
              onChange={(value) => set(cellKey(row, column), value)}
            />
          ))}
        </View>
      ))}
    </Labeled>
  );
}

function TableCell({
  column,
  type,
  value,
  onChange,
}: {
  column: string;
  type: ApiTableColumnType;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  switch (type) {
    case 'checkbox':
      return <Checkbox label={column} checked={value === true} onChange={(on) => onChange(on)} />;
    case 'days': {
      const days = answerList(value);
      return (
        <View style={styles.cell}>
          <ThemedText themeColor="textSecondary" style={styles.cellLabel}>
            {column}
          </ThemedText>
          <ChipGroup
            options={DAYS}
            selected={days}
            onToggle={(day) =>
              onChange(days.includes(day) ? days.filter((item) => item !== day) : [...days, day])
            }
          />
        </View>
      );
    }
    case 'date':
    case 'time': {
      const text = answerText(value);
      return (
        <DateTimeField
          label={column}
          mode={type}
          value={text ? (type === 'date' ? parseIsoDate(text) : parseTimeOfDay(text)) : null}
          onChange={(next) => onChange(type === 'date' ? toIsoDate(next) : toTimeOfDay(next))}
          onClear={() => onChange('')}
        />
      );
    }
    default:
      return (
        <TextField
          label={column}
          value={answerText(value)}
          onChangeText={onChange}
          keyboardType={type === 'number' ? 'decimal-pad' : 'default'}
          maxLength={CELL_MAX}
        />
      );
  }
}

const styles = StyleSheet.create({
  block: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: StyleSheet.hairlineWidth,
  },
  rowTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: 600,
  },
  cell: {
    gap: Spacing.one,
  },
  cellLabel: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: 500,
  },
});
