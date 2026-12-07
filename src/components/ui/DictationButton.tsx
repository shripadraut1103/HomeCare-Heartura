import { Pressable, StyleSheet } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { useDictation, type DictationProblem } from '@/hooks/useDictation';
import { useTheme } from '@/hooks/useTheme';
import { setToastMessage } from '@/store/common-reducer/ToastReducer';
import { useAppDispatch } from '@/store/hooks';
import { appendDictation } from '@/utils/dictationText';
import { haptics } from '@/utils/haptics';

export const DICTATION_BUTTON_SIZE = 40;

const PROBLEMS: Record<DictationProblem, string> = {
  permission: 'Allow the microphone for Heartura in your phone’s Settings to dictate.',
  failed: 'Dictation stopped. Tap the mic to try again.',
};

type DictationButtonProps = {
  label: string;
  value: string;
  onChange: (text: string) => void;
  maxLength?: number;
};

export function DictationButton({ label, value, onChange, maxLength }: DictationButtonProps) {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const dictation = useDictation(
    (text) => {
      const next = appendDictation(value, text);
      onChange(maxLength ? next.slice(0, maxLength) : next);
    },
    (problem) => dispatch(setToastMessage({ message: PROBLEMS[problem], type: 'warning' }))
  );

  if (!dictation.supported) return null;

  const { listening } = dictation;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={listening ? `Stop dictating ${label}` : `Dictate ${label}`}
      accessibilityState={{ busy: listening }}
      hitSlop={4}
      onPress={() => {
        haptics.tap();
        if (listening) dictation.stop();
        else void dictation.start();
      }}
      style={[styles.button, { backgroundColor: listening ? theme.error : theme.toneBlueBg }]}>
      <Icon
        name={listening ? { ios: 'stop.fill', android: 'stop' } : { ios: 'mic', android: 'mic' }}
        size={18}
        color={listening ? theme.onPrimary : theme.toneBlueFg}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: DICTATION_BUTTON_SIZE,
    height: DICTATION_BUTTON_SIZE,
    borderRadius: DICTATION_BUTTON_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
