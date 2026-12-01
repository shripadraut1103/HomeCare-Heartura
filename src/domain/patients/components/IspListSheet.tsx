import {
  BottomSheetScrollView,
  useBottomSheetModal,
  type BottomSheetModal,
} from '@gorhom/bottom-sheet';
import type { Ref } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBottomSheet } from '@/components/sheet/AppBottomSheet';
import { SheetHeader } from '@/components/sheet/SheetHeader';
import { RadioList, type RadioOption } from '@/components/ui/RadioList';
import { Spacing } from '@/constants/Theme';

const MAX_HEIGHT_RATIO = 0.8;

export type IspListSheetData = {
  options: readonly RadioOption<string>[];
  selectedId: string | null;
};

type IspListSheetProps = {
  ref: Ref<BottomSheetModal<IspListSheetData>>;
  onPick: (documentId: string) => void;
};

export function IspListSheet({ ref, onPick }: IspListSheetProps) {
  const { height } = useWindowDimensions();

  return (
    <AppBottomSheet<IspListSheetData> ref={ref} maxDynamicContentSize={height * MAX_HEIGHT_RATIO}>
      {({ data }) => (data ? <IspList {...data} onPick={onPick} /> : null)}
    </AppBottomSheet>
  );
}

function IspList({
  options,
  selectedId,
  onPick,
}: IspListSheetData & Pick<IspListSheetProps, 'onPick'>) {
  const insets = useSafeAreaInsets();
  const { dismiss } = useBottomSheetModal();

  return (
    <BottomSheetScrollView
      stickyHeaderIndices={[0]}
      contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.four }}>
      <SheetHeader title="ISP documents" onClose={() => dismiss()} />
      <View style={styles.body}>
        <RadioList
          options={options}
          value={selectedId}
          onChange={(documentId) => {
            dismiss();
            onPick(documentId);
          }}
        />
      </View>
    </BottomSheetScrollView>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
  },
});
