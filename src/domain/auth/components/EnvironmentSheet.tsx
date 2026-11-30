import { BottomSheetView, useBottomSheetModal, type BottomSheetModal } from '@gorhom/bottom-sheet';
import type { Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBottomSheet } from '@/components/sheet/AppBottomSheet';
import { SheetHeader } from '@/components/sheet/SheetHeader';
import { ThemedText } from '@/components/ThemedText';
import { RadioList, type RadioOption } from '@/components/ui/RadioList';
import { Spacing } from '@/constants/Theme';
import { activeEnv, SWITCHABLE_ENVS, type SwitchableEnv } from '@/config/EnvConfig';
import { sessionExpired } from '@/domain/auth/store/AuthReducer';
import { setApiEnv } from '@/domain/profile/store/PreferencesReducer';
import { setToastMessage } from '@/store/common-reducer/ToastReducer';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

const OPTIONS: readonly RadioOption<SwitchableEnv>[] = (
  Object.keys(SWITCHABLE_ENVS) as SwitchableEnv[]
).map((env) => ({ value: env, label: SWITCHABLE_ENVS[env].label }));

export function EnvironmentSheet({ ref }: { ref: Ref<BottomSheetModal> }) {
  return (
    <AppBottomSheet ref={ref}>
      <EnvironmentContent />
    </AppBottomSheet>
  );
}

function EnvironmentContent() {
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const { dismiss } = useBottomSheetModal();
  const current = activeEnv(useAppSelector((state) => state.preferences.apiEnv));
  const selected = current === 'prod' ? null : current;

  const pick = (env: SwitchableEnv) => {
    dispatch(sessionExpired());
    dispatch(setApiEnv(env));
    dispatch(setToastMessage({ message: `Switched to ${SWITCHABLE_ENVS[env].label}` }));
    dismiss();
  };

  return (
    <BottomSheetView style={{ paddingBottom: insets.bottom + Spacing.four }}>
      <SheetHeader title="Environment" onClose={() => dismiss()} />
      <View style={styles.body}>
        <RadioList options={OPTIONS} value={selected} onChange={pick} />
        <ThemedText type="small" themeColor="textSecondary">
          {selected ? SWITCHABLE_ENVS[selected].apiUrl : null}
        </ThemedText>
      </View>
    </BottomSheetView>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
  },
});
