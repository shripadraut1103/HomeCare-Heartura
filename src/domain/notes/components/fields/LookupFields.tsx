import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useCallback, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/ThemedText';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { TextField } from '@/components/ui/TextField';
import { Radius, Spacing } from '@/constants/Theme';
import { Labeled, type FieldProps } from '@/domain/notes/components/fields/FieldParts';
import { LookupSheet, type LookupItem } from '@/domain/notes/components/fields/LookupSheet';
import { answerList, answerRows, answerText } from '@/domain/notes/noteAnswers';
import {
  searchCptCodesAction,
  searchGoalsAction,
} from '@/domain/notes/store/async-actions/AssessmentAsyncActions';
import { useTheme } from '@/hooks/useTheme';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

export const MAX_ITEMS = 50;

export function GoalsField({ field, section, onChange, error, serviceCode }: FieldProps) {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const sheet = useRef<BottomSheetModal>(null);
  const names = useAppSelector((state) => state.assessments.goals);
  const selected = answerList(section[field.key]);

  useEffect(() => {
    void dispatch(searchGoalsAction({ search: '', service: serviceCode || undefined }));
  }, [dispatch, serviceCode]);

  const search = useCallback(
    async (query: string): Promise<LookupItem[] | null> => {
      const result = await dispatch(
        searchGoalsAction({ search: query, service: serviceCode || undefined })
      );
      const payload = searchGoalsAction.fulfilled.match(result) ? result.payload : null;
      if (!payload || 'error' in payload) return null;
      return payload.data.results.map((goal) => ({
        id: goal.id,
        label: goal.text,
        detail: [goal.area_of_concern, goal.tracking].filter(Boolean).join(' · '),
      }));
    },
    [dispatch, serviceCode]
  );

  return (
    <Labeled field={field} error={error}>
      {selected.map((id) => (
        <View key={id} style={[styles.item, { borderColor: theme.border }]}>
          <ThemedText style={styles.itemText}>{names[id] ?? 'Goal'}</ThemedText>
          <RemoveButton
            label={`Remove ${names[id] ?? 'goal'}`}
            onPress={() =>
              onChange(
                field.key,
                selected.filter((item) => item !== id)
              )
            }
          />
        </View>
      ))}
      {selected.length < MAX_ITEMS ? (
        <Button
          title="Add goal"
          variant="secondary"
          size="small"
          style={styles.add}
          onPress={() => sheet.current?.present()}
        />
      ) : null}
      <LookupSheet
        ref={sheet}
        title="Add goal"
        placeholder="Search goals"
        search={search}
        selectedIds={selected}
        onPick={(item) => onChange(field.key, [...selected, item.id])}
      />
    </Labeled>
  );
}

type CptLine = { code: string; units: string; notes?: string; minutes?: string };

export function CptCodesField({
  field,
  section,
  onChange,
  error,
  serviceCode,
  billingUnits,
}: FieldProps) {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const sheet = useRef<BottomSheetModal>(null);
  const pickingLine = useRef<number | null>(null);
  const billing = field.variant === 'billing';
  const extraKey = billing ? 'minutes' : 'notes';
  const extraLabel = billing ? 'Minutes' : field.variant === 'units' ? 'Description' : 'Notes';
  const lines: CptLine[] = answerRows(section[field.key]).map((line) => ({
    code: answerText(line.code),
    units: answerText(line.units),
    [extraKey]: answerText(line[extraKey]),
  }));

  const save = (next: CptLine[]) => onChange(field.key, next.length ? next : null);
  const update = (index: number, changes: Partial<CptLine>) =>
    save(lines.map((line, at) => (at === index ? { ...line, ...changes } : line)));

  const search = useCallback(
    async (query: string): Promise<LookupItem[] | null> => {
      const result = await dispatch(
        searchCptCodesAction({ search: query, service: serviceCode || undefined })
      );
      const payload = searchCptCodesAction.fulfilled.match(result) ? result.payload : null;
      if (!payload || 'error' in payload) return null;
      return payload.data.results.map((code) => ({
        id: code.code,
        label: code.code,
        detail: code.description,
      }));
    },
    [dispatch, serviceCode]
  );

  return (
    <Labeled field={field} error={error}>
      {lines.map((line, index) => (
        <View key={index} style={[styles.line, { borderColor: theme.border }]}>
          <View style={styles.lineHeader}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={line.code ? `CPT code ${line.code}, change` : 'Choose CPT code'}
              onPress={() => {
                pickingLine.current = index;
                sheet.current?.present();
              }}
              style={({ pressed }) => [
                styles.code,
                { borderColor: theme.border, backgroundColor: theme.surfaceMuted },
                pressed && styles.pressed,
              ]}>
              <ThemedText themeColor={line.code ? 'text' : 'textSecondary'} style={styles.codeText}>
                {line.code || 'Choose code'}
              </ThemedText>
              <Icon
                name={{ ios: 'chevron.down', android: 'keyboard_arrow_down' }}
                size={16}
                color={theme.textSecondary}
              />
            </Pressable>
            <RemoveButton
              label="Remove line"
              onPress={() => save(lines.filter((_, at) => at !== index))}
            />
          </View>
          <View style={styles.row}>
            <View style={styles.flex}>
              <TextField
                label="Units"
                value={line.units}
                editable={!(index === 0 && billingUnits?.locked)}
                labelHint={index === 0 && billingUnits ? 'From the visit time' : undefined}
                keyboardType="number-pad"
                maxLength={4}
                onChangeText={(units) => update(index, { units })}
              />
            </View>
            {billing ? (
              <View style={styles.flex}>
                <TextField
                  label={extraLabel}
                  value={line.minutes ?? ''}
                  keyboardType="number-pad"
                  maxLength={4}
                  onChangeText={(minutes) => update(index, { minutes })}
                />
              </View>
            ) : null}
          </View>
          {billing ? null : (
            <TextField
              label={extraLabel}
              value={line.notes ?? ''}
              maxLength={500}
              onChangeText={(notes) => update(index, { notes })}
            />
          )}
        </View>
      ))}
      {lines.length < MAX_ITEMS ? (
        <Button
          title="Add CPT code"
          variant="secondary"
          size="small"
          style={styles.add}
          onPress={() =>
            save([
              ...lines,
              {
                code: '',
                units: lines.length === 0 && billingUnits ? String(billingUnits.units) : '',
                [extraKey]: '',
              },
            ])
          }
        />
      ) : null}
      <LookupSheet
        ref={sheet}
        title="CPT code"
        placeholder="Search code or description"
        search={search}
        selectedIds={[]}
        onPick={(item) => {
          if (pickingLine.current !== null) update(pickingLine.current, { code: item.id });
          pickingLine.current = null;
        }}
      />
    </Labeled>
  );
}

function RemoveButton({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={8} onPress={onPress}>
      <Icon name={{ ios: 'xmark', android: 'close' }} size={18} color={theme.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: StyleSheet.hairlineWidth,
  },
  itemText: {
    flex: 1,
    fontSize: 16,
    lineHeight: 22,
  },
  add: {
    alignSelf: 'flex-start',
  },
  line: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: StyleSheet.hairlineWidth,
  },
  lineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  code: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.small,
    borderWidth: StyleSheet.hairlineWidth,
  },
  codeText: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: 600,
  },
  pressed: {
    opacity: 0.7,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  flex: {
    flex: 1,
  },
});
