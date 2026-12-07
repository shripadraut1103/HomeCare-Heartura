import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/ThemedText';
import { DICTATION_BUTTON_SIZE, DictationButton } from '@/components/ui/DictationButton';
import { TextField } from '@/components/ui/TextField';
import { Radius, Spacing } from '@/constants/Theme';
import {
  activeMention,
  applyMacro,
  autoExpand,
  filterMacros,
  useMacros,
} from '@/domain/notes/macros';
import { useTheme } from '@/hooks/useTheme';
import { haptics } from '@/utils/haptics';

type NoteTextFieldProps = {
  label: string;
  required?: boolean;
  error?: string;
  value: string;
  onChange: (text: string) => void;
  multiline: boolean;
  maxLength: number;
};

type Selection = { start: number; end: number };

export function NoteTextField({
  label,
  required,
  error,
  value,
  onChange,
  multiline,
  maxLength,
}: NoteTextFieldProps) {
  const theme = useTheme();
  const macros = useMacros();
  const [selection, setSelection] = useState<Selection | null>(null);
  const [forced, setForced] = useState<Selection | null>(null);
  const [focused, setFocused] = useState(false);

  const cursor = selection?.end ?? value.length;
  const mention = focused ? activeMention(value, cursor) : null;
  const matches = mention ? filterMacros(macros, mention.query) : [];

  const change = (text: string) => {
    const expanded = autoExpand(text, macros);
    const next = (expanded ?? text).slice(0, maxLength);
    if (expanded !== null) {
      haptics.selection();
      setForced({ start: next.length, end: next.length });
    }
    onChange(next);
  };

  const pick = (macroText: string) => {
    if (!mention) return;
    haptics.selection();
    const result = applyMacro(value, mention, macroText);
    const next = result.text.slice(0, maxLength);
    const position = Math.min(result.cursor, next.length);
    setForced({ start: position, end: position });
    setSelection({ start: position, end: position });
    onChange(next);
  };

  return (
    <View style={styles.container}>
      <TextField
        label={label}
        required={required}
        error={error}
        value={value}
        onChangeText={change}
        onSelectionChange={(event) => {
          setSelection(event.nativeEvent.selection);
          setForced(null);
        }}
        selection={forced ?? undefined}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        multiline={multiline}
        maxLength={maxLength}
        autoCapitalize="sentences"
        style={[multiline ? styles.paragraph : undefined, styles.withMic]}
        accessory={
          <DictationButton
            label={label || 'note'}
            value={value}
            onChange={onChange}
            maxLength={maxLength}
          />
        }
      />
      {mention ? (
        <View
          style={[styles.list, { borderColor: theme.border, backgroundColor: theme.background }]}>
          {matches.length === 0 ? (
            <ThemedText themeColor="textSecondary" style={styles.empty}>
              {`No macro matches ‘@${mention.query}’.`}
            </ThemedText>
          ) : (
            matches.map((macro, index) => (
              <Pressable
                key={macro.id}
                accessibilityRole="button"
                accessibilityLabel={`Insert macro ${macro.name}`}
                onPress={() => pick(macro.text)}
                style={({ pressed }) => [
                  styles.item,
                  index > 0 && {
                    borderTopColor: theme.border,
                    borderTopWidth: StyleSheet.hairlineWidth,
                  },
                  pressed && { backgroundColor: theme.surfaceMuted },
                ]}>
                <View style={styles.itemHeader}>
                  <ThemedText style={styles.itemName} numberOfLines={1}>
                    {macro.name}
                  </ThemedText>
                  <ThemedText themeColor="primary" style={styles.trigger}>
                    @{macro.trigger}
                  </ThemedText>
                </View>
                <ThemedText themeColor="textSecondary" style={styles.itemText} numberOfLines={2}>
                  {macro.text}
                </ThemedText>
              </Pressable>
            ))
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one,
  },
  paragraph: {
    minHeight: 110,
    textAlignVertical: 'top',
  },
  withMic: {
    paddingRight: DICTATION_BUTTON_SIZE + Spacing.three,
  },
  list: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.medium,
    overflow: 'hidden',
  },
  empty: {
    padding: Spacing.three,
    fontSize: 14,
    lineHeight: 19,
  },
  item: {
    gap: Spacing.half,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  itemName: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: 600,
  },
  trigger: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: 600,
  },
  itemText: {
    fontSize: 14,
    lineHeight: 19,
  },
});
