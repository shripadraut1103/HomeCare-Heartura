import { BottomSheetView, useBottomSheetModal, type BottomSheetModal } from '@gorhom/bottom-sheet';
import { Image } from 'expo-image';
import { useRef, useState, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBottomSheet } from '@/components/sheet/AppBottomSheet';
import { SheetHeader } from '@/components/sheet/SheetHeader';
import { ThemedText } from '@/components/ThemedText';
import { Button } from '@/components/ui/Button';
import { SignaturePad, type SignatureStrokes } from '@/components/ui/SignaturePad';
import { Radius, Spacing } from '@/constants/Theme';
import {
  Labeled,
  ReadOnlyValue,
  type FieldProps,
} from '@/domain/notes/components/fields/FieldParts';
import { EMPTY_ANSWER } from '@/domain/notes/formatAnswer';
import { answerText, dataUrlBytes, SIGNATURE_MAX_BYTES } from '@/domain/notes/noteAnswers';
import { useTheme } from '@/hooks/useTheme';
import { haptics } from '@/utils/haptics';
import { strokesToPngDataUrl } from '@/utils/signaturePng';

const SIGNATURE_HEIGHT = 120;

type SignatureFieldProps = FieldProps & { readOnly: boolean };

export function SignatureField({ field, section, onChange, error, readOnly }: SignatureFieldProps) {
  const theme = useTheme();
  const sheet = useRef<BottomSheetModal>(null);
  const image = answerText(section[field.key]);
  const label = field.label?.trim() || 'Signature';
  const hasImage = image.startsWith('data:image/') || image.startsWith('https://');

  if (readOnly && !hasImage) return <ReadOnlyValue label={label} value={EMPTY_ANSWER} />;

  return (
    <Labeled field={{ ...field, label }} error={error}>
      {hasImage ? (
        <View style={[styles.preview, { borderColor: theme.border, backgroundColor: '#fff' }]}>
          <Image
            source={{ uri: image }}
            contentFit="contain"
            style={styles.image}
            accessibilityLabel={`${label}, signed`}
          />
        </View>
      ) : null}
      {readOnly ? null : (
        <View style={styles.actions}>
          <Button
            title={hasImage ? 'Sign again' : 'Sign'}
            variant="secondary"
            size="small"
            onPress={() => sheet.current?.present()}
          />
          {hasImage ? (
            <Button
              title="Clear"
              variant="link"
              size="small"
              onPress={() => onChange(field.key, null)}
            />
          ) : null}
        </View>
      )}
      <SignatureSheet
        ref={sheet}
        title={label}
        onSave={(dataUrl) => onChange(field.key, dataUrl)}
      />
    </Labeled>
  );
}

function SignatureSheet({
  ref,
  title,
  onSave,
}: {
  ref: Ref<BottomSheetModal>;
  title: string;
  onSave: (dataUrl: string) => void;
}) {
  return (
    <AppBottomSheet ref={ref} enableContentPanningGesture={false}>
      {() => <SignatureContent title={title} onSave={onSave} />}
    </AppBottomSheet>
  );
}

function SignatureContent({ title, onSave }: { title: string; onSave: (dataUrl: string) => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { dismiss } = useBottomSheetModal();
  const [strokes, setStrokes] = useState<SignatureStrokes>([]);
  const [problem, setProblem] = useState<string | null>(null);

  const save = () => {
    const image = strokesToPngDataUrl(strokes);
    if (!image) {
      setProblem('Sign in the box above');
      haptics.error();
      return;
    }
    if (dataUrlBytes(image) > SIGNATURE_MAX_BYTES) {
      setProblem('This signature is too large. Clear it and sign a little smaller.');
      haptics.error();
      return;
    }
    haptics.success();
    onSave(image);
    dismiss();
  };

  return (
    <BottomSheetView style={{ paddingBottom: insets.bottom + Spacing.three }}>
      <SheetHeader title={title} onClose={() => dismiss()} />
      <View style={styles.body}>
        <SignaturePad
          value={strokes}
          onChange={(next) => {
            setProblem(null);
            setStrokes(next);
          }}
          error={problem !== null}
        />
        {problem ? (
          <ThemedText themeColor="error" style={styles.hint}>
            {problem}
          </ThemedText>
        ) : null}
      </View>
      <View style={[styles.footer, { borderTopColor: theme.border }]}>
        <Button
          title="Clear"
          variant="secondary"
          style={styles.flex}
          disabled={strokes.length === 0}
          onPress={() => setStrokes([])}
        />
        <Button title="Use signature" style={styles.flex} onPress={save} />
      </View>
    </BottomSheetView>
  );
}

const styles = StyleSheet.create({
  preview: {
    height: SIGNATURE_HEIGHT,
    borderRadius: Radius.medium,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  image: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  body: {
    gap: Spacing.three,
    padding: Spacing.four,
  },
  hint: {
    fontSize: 15,
    lineHeight: 20,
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
