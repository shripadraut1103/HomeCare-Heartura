import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/ThemedText';
import { Icon } from '@/components/ui/Icon';
import { TextField } from '@/components/ui/TextField';
import { Radius, Spacing } from '@/constants/Theme';
import {
  autocompletePlaces,
  newSessionToken,
  placePoint,
  type PlacePoint,
  type PlaceSuggestion,
} from '@/domain/notes/places';
import { useTheme } from '@/hooks/useTheme';
import { haptics } from '@/utils/haptics';

const SEARCH_DELAY_MS = 250;
const MAX_SUGGESTIONS = 5;

type PlaceInputProps = {
  label: string;
  point: PlacePoint | null;
  apiKey: string;
  onPick: (point: PlacePoint) => void;
  onClear?: () => void;
  onDenied: () => void;
};

export function PlaceInput({ label, point, apiKey, onPick, onClear, onDenied }: PlaceInputProps) {
  const theme = useTheme();
  const [text, setText] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [busy, setBusy] = useState(false);
  const session = useRef(newSessionToken());
  const query = text?.trim() ?? '';

  useEffect(() => {
    if (!query) return;
    let active = true;
    const timer = setTimeout(() => {
      void autocompletePlaces(query, session.current, apiKey).then((result) => {
        if (!active) return;
        if (!result.ok) {
          if (result.denied) onDenied();
          setSuggestions([]);
          return;
        }
        setSuggestions(result.data.slice(0, MAX_SUGGESTIONS));
      });
    }, SEARCH_DELAY_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [apiKey, onDenied, query]);

  const pick = async (suggestion: PlaceSuggestion) => {
    haptics.selection();
    setBusy(true);
    const result = await placePoint(suggestion.id, session.current, apiKey);
    setBusy(false);
    session.current = newSessionToken();
    if (!result.ok) {
      if (result.denied) onDenied();
      haptics.error();
      return;
    }
    setText(null);
    setSuggestions([]);
    onPick(result.data);
  };

  const shown = query ? suggestions : [];

  return (
    <View style={styles.container}>
      <TextField
        label={label}
        value={text ?? point?.label ?? ''}
        placeholder="Search a place or address"
        maxLength={200}
        autoCorrect={false}
        onChangeText={setText}
        onBlur={() => {
          if (!query) setText(null);
        }}
        accessory={
          busy ? (
            <ActivityIndicator />
          ) : point && onClear ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Clear ${label}`}
              hitSlop={8}
              onPress={() => {
                setText(null);
                onClear();
              }}>
              <Icon
                name={{ ios: 'xmark', android: 'close' }}
                size={18}
                color={theme.textSecondary}
              />
            </Pressable>
          ) : undefined
        }
      />
      {shown.length > 0 ? (
        <View
          style={[styles.list, { borderColor: theme.border, backgroundColor: theme.background }]}>
          {shown.map((suggestion, index) => (
            <Pressable
              key={suggestion.id}
              accessibilityRole="button"
              accessibilityLabel={[suggestion.text, suggestion.detail].filter(Boolean).join(', ')}
              onPress={() => void pick(suggestion)}
              style={({ pressed }) => [
                styles.item,
                index > 0 && {
                  borderTopColor: theme.border,
                  borderTopWidth: StyleSheet.hairlineWidth,
                },
                pressed && { backgroundColor: theme.surfaceMuted },
              ]}>
              <Icon
                name={{ ios: 'mappin.and.ellipse', android: 'location_on' }}
                size={18}
                color={theme.primary}
              />
              <View style={styles.flex}>
                <ThemedText style={styles.itemTitle} numberOfLines={1}>
                  {suggestion.text}
                </ThemedText>
                {suggestion.detail ? (
                  <ThemedText
                    themeColor="textSecondary"
                    style={styles.itemDetail}
                    numberOfLines={1}>
                    {suggestion.detail}
                  </ThemedText>
                ) : null}
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one,
  },
  list: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.medium,
    overflow: 'hidden',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  itemTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: 600,
  },
  itemDetail: {
    fontSize: 13,
    lineHeight: 18,
  },
});
