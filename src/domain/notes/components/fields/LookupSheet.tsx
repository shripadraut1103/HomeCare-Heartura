import {
  BottomSheetFlatList,
  useBottomSheetModal,
  type BottomSheetModal,
} from '@gorhom/bottom-sheet';
import { useEffect, useState, type Ref } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type ListRenderItem,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBottomSheet } from '@/components/sheet/AppBottomSheet';
import { SheetHeader } from '@/components/sheet/SheetHeader';
import { ThemedText } from '@/components/ThemedText';
import { Icon } from '@/components/ui/Icon';
import { SearchField } from '@/components/ui/SearchField';
import { Spacing } from '@/constants/Theme';
import { useTheme } from '@/hooks/useTheme';

export type LookupItem = { id: string; label: string; detail?: string };

type LookupSheetProps = {
  ref: Ref<BottomSheetModal>;
  title: string;
  placeholder: string;
  search: (query: string) => Promise<LookupItem[] | null>;
  selectedIds: readonly string[];
  onPick: (item: LookupItem) => void;
};

const SEARCH_DELAY_MS = 300;
const MAX_HEIGHT_RATIO = 0.85;
const STICKY_HEADER = [0];

export function LookupSheet({ ref, ...props }: LookupSheetProps) {
  const { height } = useWindowDimensions();
  return (
    <AppBottomSheet
      ref={ref}
      maxDynamicContentSize={height * MAX_HEIGHT_RATIO}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize">
      {() => <LookupContent {...props} />}
    </AppBottomSheet>
  );
}

function LookupContent({
  title,
  placeholder,
  search,
  selectedIds,
  onPick,
}: Omit<LookupSheetProps, 'ref'>) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { dismiss } = useBottomSheetModal();
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<LookupItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      void search(query.trim()).then((result) => {
        if (!active) return;
        setLoading(false);
        setFailed(result === null);
        setItems(result ?? []);
      });
    }, SEARCH_DELAY_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, search]);

  const renderItem: ListRenderItem<LookupItem> = ({ item }) => {
    const selected = selectedIds.includes(item.id);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: selected }}
        disabled={selected}
        onPress={() => {
          onPick(item);
          dismiss();
        }}
        style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.surfaceMuted }]}>
        <View style={styles.flex}>
          <ThemedText style={[styles.label, selected && styles.muted]}>{item.label}</ThemedText>
          {item.detail ? (
            <ThemedText themeColor="textSecondary" style={styles.detail}>
              {item.detail}
            </ThemedText>
          ) : null}
        </View>
        {selected ? (
          <Icon name={{ ios: 'checkmark', android: 'check' }} size={18} color={theme.primary} />
        ) : null}
      </Pressable>
    );
  };

  return (
    <BottomSheetFlatList
      data={items}
      keyExtractor={(item: LookupItem) => item.id}
      renderItem={renderItem}
      stickyHeaderIndices={STICKY_HEADER}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.four }}
      ListHeaderComponent={
        <View style={{ backgroundColor: theme.background }}>
          <SheetHeader title={title} onClose={() => dismiss()} />
          <View style={styles.search}>
            <SearchField
              value={query}
              onChangeText={(text) => {
                setLoading(true);
                setQuery(text);
              }}
              placeholder={placeholder}
            />
          </View>
        </View>
      }
      ListEmptyComponent={
        loading ? (
          <ActivityIndicator style={styles.state} />
        ) : (
          <ThemedText themeColor="textSecondary" style={[styles.state, styles.center]}>
            {failed ? 'Couldn’t load the list. Try again.' : 'Nothing matches.'}
          </ThemedText>
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  search: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
  },
  flex: {
    flex: 1,
    gap: Spacing.half,
  },
  label: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: 500,
  },
  muted: {
    opacity: 0.5,
  },
  detail: {
    fontSize: 14,
    lineHeight: 19,
  },
  state: {
    paddingVertical: Spacing.five,
  },
  center: {
    textAlign: 'center',
  },
});
