import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/ThemedText';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { TextField } from '@/components/ui/TextField';
import { Radius, Spacing } from '@/constants/Theme';
import { Labeled, type FieldProps } from '@/domain/notes/components/fields/FieldParts';
import { currentLocation, LOCATION_MESSAGES } from '@/domain/notes/evvLocation';
import { PlaceInput } from '@/domain/notes/components/fields/PlaceInput';
import { answerObject, answerText } from '@/domain/notes/noteAnswers';
import {
  formatDistance,
  getMapsConfig,
  straightLineMiles,
  type MapsConfig,
} from '@/domain/notes/places';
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

type Slot = TripPoint | null;

const MIN_SLOTS = 2;
const slotLabel = (index: number) => (index === 0 ? 'From' : index === 1 ? 'To' : `Stop ${index}`);

function useMapsConfig() {
  const [config, setConfig] = useState<MapsConfig | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void getMapsConfig().then((result) => {
      if (!active) return;
      if ('error' in result) setFailed(true);
      else setConfig(result.data);
    });
    return () => {
      active = false;
    };
  }, []);

  return { config, failed };
}

export function TripField({ field, section, onChange, error }: FieldProps) {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const [locating, setLocating] = useState(false);
  const [denied, setDenied] = useState(false);
  const [extraSlots, setExtraSlots] = useState(0);
  const { config, failed } = useMapsConfig();
  const trip = answerObject(section[field.key]);
  const points = toPoints(trip.points);
  const miles = answerText(trip.miles);
  const slots: Slot[] = [...points];
  while (slots.length < Math.max(MIN_SLOTS, points.length + extraSlots)) slots.push(null);

  const search = config?.configured && config.api_key && !denied ? config.api_key : null;
  const distance =
    points.length >= MIN_SLOTS && !slots.includes(null)
      ? formatDistance(straightLineMiles(points), config?.units, config?.rounding)
      : null;
  const unit = distance?.unit ?? (config?.units === 'km' ? 'km' : 'mi');

  const save = (next: { points?: TripPoint[]; miles?: string }) => {
    const nextPoints = next.points ?? points;
    const nextMiles = next.miles ?? miles;
    onChange(
      field.key,
      nextPoints.length || nextMiles ? { points: nextPoints, miles: nextMiles } : null
    );
  };

  const setSlot = (index: number, point: TripPoint | null) => {
    const next = [...slots];
    next[index] = point;
    const filled = next.filter((item): item is TripPoint => item !== null);
    setExtraSlots(Math.max(0, next.length - Math.max(MIN_SLOTS, filled.length)));
    save({ points: filled });
  };

  const removeSlot = (index: number) => {
    const next = slots.filter((_, at) => at !== index);
    const filled = next.filter((item): item is TripPoint => item !== null);
    setExtraSlots(Math.max(0, next.length - Math.max(MIN_SLOTS, filled.length)));
    save({ points: filled });
  };

  const addMyLocation = async () => {
    setLocating(true);
    const result = await currentLocation();
    setLocating(false);
    if (!result.ok) {
      haptics.error();
      dispatch(setToastMessage({ message: LOCATION_MESSAGES[result.reason], type: 'warning' }));
      return;
    }
    const { lat, lng } = result.location;
    const index = slots.indexOf(null);
    const point = { label: 'My location', lat, lng, place_id: '' };
    if (index >= 0) setSlot(index, point);
    else save({ points: [...points, point] });
  };

  const onDenied = useCallback(() => setDenied(true), []);

  return (
    <Labeled field={field} error={error}>
      {search
        ? slots.map((slot, index) => (
            <View key={index} style={styles.slot}>
              <View style={styles.flex}>
                <PlaceInput
                  label={slotLabel(index)}
                  point={slot}
                  apiKey={search}
                  onPick={(point) => setSlot(index, point)}
                  onClear={() => setSlot(index, null)}
                  onDenied={onDenied}
                />
              </View>
              {index >= MIN_SLOTS ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${slotLabel(index)}`}
                  hitSlop={8}
                  style={styles.remove}
                  onPress={() => removeSlot(index)}>
                  <Icon
                    name={{ ios: 'trash', android: 'delete' }}
                    size={18}
                    color={theme.textSecondary}
                  />
                </Pressable>
              ) : null}
            </View>
          ))
        : points.map((point, index) => (
            <View key={index} style={[styles.point, { borderColor: theme.border }]}>
              <Icon
                name={{ ios: 'mappin.and.ellipse', android: 'location_on' }}
                size={18}
                color={theme.primary}
              />
              <ThemedText style={styles.flex} numberOfLines={2}>
                {point.label}
              </ThemedText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${point.label}`}
                hitSlop={8}
                onPress={() => save({ points: points.filter((_, at) => at !== index) })}>
                <Icon
                  name={{ ios: 'xmark', android: 'close' }}
                  size={18}
                  color={theme.textSecondary}
                />
              </Pressable>
            </View>
          ))}
      {config && !search ? (
        <ThemedText themeColor="textSecondary" style={styles.hint}>
          {denied
            ? 'Address search isn’t set up for the app yet. Enter the miles below.'
            : 'Address search is off for your organization. Enter the miles below.'}
        </ThemedText>
      ) : null}
      {failed ? (
        <ThemedText themeColor="textSecondary" style={styles.hint}>
          Couldn’t load address search. Enter the miles below.
        </ThemedText>
      ) : null}
      {slots.length < MAX_POINTS ? (
        <View style={styles.actions}>
          {search ? (
            <Button
              title="Add stop"
              variant="secondary"
              size="small"
              onPress={() => setExtraSlots((count) => count + 1)}
            />
          ) : null}
          <Button
            title="Use my location"
            variant="secondary"
            size="small"
            loading={locating}
            disabled={locating}
            onPress={() => void addMyLocation()}
          />
        </View>
      ) : null}
      <View style={styles.totals}>
        <View style={styles.flex}>
          <ThemedText themeColor="textSecondary" style={styles.hint}>
            Distance covered (straight line)
          </ThemedText>
          <ThemedText style={styles.distance}>
            {distance
              ? `${distance.value} ${distance.unit}`
              : 'Pick every place to see the distance'}
          </ThemedText>
        </View>
        <View style={styles.flex}>
          <TextField
            label={unit === 'km' ? 'Kilometres' : 'Miles'}
            value={miles}
            placeholder={distance?.value ?? '0.0'}
            editable={config?.editable_miles !== false || !distance}
            keyboardType="decimal-pad"
            maxLength={8}
            onChangeText={(text) => save({ miles: text })}
          />
          <ThemedText themeColor="textSecondary" style={styles.hint}>
            Leave blank to use the distance
          </ThemedText>
        </View>
      </View>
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
  slot: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
  },
  remove: {
    paddingBottom: Spacing.three,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  totals: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
  },
  distance: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: 700,
  },
  hint: {
    fontSize: 14,
    lineHeight: 19,
  },
});
