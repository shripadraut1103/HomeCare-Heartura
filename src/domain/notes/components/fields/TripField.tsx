import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/ThemedText';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { TextField } from '@/components/ui/TextField';
import { Radius, Spacing } from '@/constants/Theme';
import { Labeled, type FieldProps } from '@/domain/notes/components/fields/FieldParts';
import { currentLocation, LOCATION_MESSAGES } from '@/domain/notes/evvLocation';
import { answerObject, answerText } from '@/domain/notes/noteAnswers';
import { useTheme } from '@/hooks/useTheme';
import { setToastMessage } from '@/store/common-reducer/ToastReducer';
import { useAppDispatch } from '@/store/hooks';
import { haptics } from '@/utils/haptics';

type TripPoint = { label: string; lat: number; lng: number; place_id: string };

const MAX_POINTS = 20;

const toPoints = (value: unknown): TripPoint[] =>
  Array.isArray(value)
    ? value
        .map((point) => answerObject(point))
        .filter((point) => typeof point.lat === 'number' && typeof point.lng === 'number')
        .map((point) => ({
          label: answerText(point.label),
          lat: point.lat as number,
          lng: point.lng as number,
          place_id: answerText(point.place_id),
        }))
    : [];

export function TripField({ field, section, onChange, error }: FieldProps) {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const [locating, setLocating] = useState(false);
  const trip = answerObject(section[field.key]);
  const points = toPoints(trip.points);
  const miles = answerText(trip.miles);
  const calculated = answerText(trip.calculated);

  const save = (next: { points?: TripPoint[]; miles?: string }) => {
    const nextPoints = next.points ?? points;
    const nextMiles = next.miles ?? miles;
    onChange(
      field.key,
      nextPoints.length || nextMiles ? { points: nextPoints, miles: nextMiles } : null
    );
  };

  const addStop = async () => {
    setLocating(true);
    const result = await currentLocation();
    setLocating(false);
    if (!result.ok) {
      haptics.error();
      dispatch(setToastMessage({ message: LOCATION_MESSAGES[result.reason], type: 'warning' }));
      return;
    }
    const { lat, lng } = result.location;
    save({ points: [...points, { label: `Stop ${points.length + 1}`, lat, lng, place_id: '' }] });
  };

  return (
    <Labeled field={field} error={error}>
      {points.map((point, index) => (
        <View key={index} style={[styles.point, { borderColor: theme.border }]}>
          <Icon
            name={{ ios: 'mappin.and.ellipse', android: 'location_on' }}
            size={18}
            color={theme.primary}
          />
          <View style={styles.flex}>
            <TextField
              label={`Stop ${index + 1}`}
              hideLabel
              value={point.label}
              maxLength={200}
              onChangeText={(label) =>
                save({
                  points: points.map((item, at) => (at === index ? { ...item, label } : item)),
                })
              }
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove stop ${index + 1}`}
            hitSlop={8}
            onPress={() => save({ points: points.filter((_, at) => at !== index) })}>
            <Icon name={{ ios: 'xmark', android: 'close' }} size={18} color={theme.textSecondary} />
          </Pressable>
        </View>
      ))}
      {points.length < MAX_POINTS ? (
        <Button
          title="Add stop at my location"
          variant="secondary"
          size="small"
          style={styles.add}
          loading={locating}
          disabled={locating}
          onPress={() => void addStop()}
        />
      ) : null}
      {calculated ? (
        <ThemedText themeColor="textSecondary" style={styles.hint}>
          Calculated: {calculated} mi
        </ThemedText>
      ) : null}
      <TextField
        label="Miles (if different)"
        value={miles}
        keyboardType="decimal-pad"
        maxLength={8}
        onChangeText={(text) => save({ miles: text })}
      />
    </Labeled>
  );
}

const styles = StyleSheet.create({
  point: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radius.medium,
    borderWidth: StyleSheet.hairlineWidth,
  },
  flex: {
    flex: 1,
  },
  add: {
    alignSelf: 'flex-start',
  },
  hint: {
    fontSize: 14,
    lineHeight: 19,
  },
});
