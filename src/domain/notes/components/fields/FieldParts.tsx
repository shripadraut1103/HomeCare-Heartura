import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/ThemedText';
import { Spacing } from '@/constants/Theme';
import type {
  ApiAnswerValue,
  ApiComponentField,
  ApiSectionAnswers,
} from '@/domain/notes/interfaces/AssessmentApi';

export type FieldProps = {
  field: ApiComponentField;
  section: ApiSectionAnswers;
  onChange: (key: string, value: ApiAnswerValue) => void;
  error?: string;
  serviceCode: string;
  billingUnits?: { units: number; locked: boolean };
};

const labelOf = (field: ApiComponentField) => field.label?.trim() || '';

export function FieldLabel({ field }: { field: ApiComponentField }) {
  const label = labelOf(field);
  if (!label) return null;
  return (
    <ThemedText themeColor="textSecondary" style={fieldStyles.label}>
      {label}
      {field.required ? <ThemedText themeColor="error">{'  *'}</ThemedText> : null}
    </ThemedText>
  );
}

export function Labeled({
  field,
  error,
  children,
}: {
  field: ApiComponentField;
  error?: string;
  children: ReactNode;
}) {
  return (
    <View style={fieldStyles.stack}>
      <FieldLabel field={field} />
      {children}
      {error ? (
        <ThemedText themeColor="error" style={fieldStyles.label}>
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

export function ReadOnlyValue({ label, value }: { label: string; value: string }) {
  return (
    <View style={fieldStyles.readOnly}>
      {label ? (
        <ThemedText themeColor="textSecondary" style={fieldStyles.label}>
          {label}
        </ThemedText>
      ) : null}
      <ThemedText style={fieldStyles.value}>{value}</ThemedText>
    </View>
  );
}

export const fieldStyles = StyleSheet.create({
  readOnly: {
    gap: Spacing.half,
  },
  value: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: 400,
  },
  label: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: 500,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  flex: {
    flex: 1,
  },
  stack: {
    gap: Spacing.two,
  },
});
