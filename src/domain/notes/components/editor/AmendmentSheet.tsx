import {
  BottomSheetTextInput,
  BottomSheetView,
  useBottomSheetModal,
  type BottomSheetModal,
} from '@gorhom/bottom-sheet';
import { useState, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBottomSheet } from '@/components/sheet/AppBottomSheet';
import { SheetHeader } from '@/components/sheet/SheetHeader';
import { ThemedText } from '@/components/ThemedText';
import { Button } from '@/components/ui/Button';
import { TextField, type TextFieldProps } from '@/components/ui/TextField';
import { Spacing } from '@/constants/Theme';
import { useTheme } from '@/hooks/useTheme';

const SheetTextInput = BottomSheetTextInput as NonNullable<TextFieldProps['InputComponent']>;
export const AMENDMENT_MAX = 2000;

type AmendmentSheetProps = {
  ref: Ref<BottomSheetModal>;
  onSubmit: (text: string) => Promise<boolean>;
};

export function AmendmentSheet({ ref, onSubmit }: AmendmentSheetProps) {
  return (
    <AppBottomSheet
      ref={ref}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize">
      {() => <AmendmentContent onSubmit={onSubmit} />}
    </AppBottomSheet>
  );
}

function AmendmentContent({ onSubmit }: Pick<AmendmentSheetProps, 'onSubmit'>) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { dismiss } = useBottomSheetModal();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [showError, setShowError] = useState(false);

  const submit = async () => {
    if (!text.trim()) {
      setShowError(true);
      return;
    }
    setSaving(true);
    const done = await onSubmit(text.trim());
    setSaving(false);
    if (done) dismiss();
  };

  return (
    <BottomSheetView style={{ paddingBottom: insets.bottom + Spacing.three }}>
      <SheetHeader title="Add amendment" onClose={() => dismiss()} />
      <View style={styles.body}>
        <ThemedText themeColor="textSecondary" style={styles.hint}>
          The note stays signed. The amendment is added under it and can’t be edited later.
        </ThemedText>
        <TextField
          label="Amendment"
          InputComponent={SheetTextInput}
          value={text}
          onChangeText={(value) => {
            setShowError(false);
            setText(value);
          }}
          multiline
          maxLength={AMENDMENT_MAX}
          error={showError ? 'Write what you are adding' : undefined}
          style={styles.input}
        />
        <ThemedText themeColor="textSecondary" style={styles.count}>
          {text.length} / {AMENDMENT_MAX}
        </ThemedText>
      </View>
      <View style={[styles.footer, { borderTopColor: theme.border }]}>
        <Button
          title="Cancel"
          variant="secondary"
          style={styles.flex}
          disabled={saving}
          onPress={() => dismiss()}
        />
        <Button title="Add" style={styles.flex} loading={saving} onPress={() => void submit()} />
      </View>
    </BottomSheetView>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: Spacing.two,
    padding: Spacing.four,
  },
  hint: {
    fontSize: 15,
    lineHeight: 20,
  },
  input: {
    minHeight: 120,
    textAlignVertical: 'top',
  },
  count: {
    alignSelf: 'flex-end',
    fontSize: 13,
    lineHeight: 18,
  },
  footer: {
    flexDirection: 'row',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  flex: {
    flex: 1,
  },
});
