import * as Location from 'expo-location';

export type DeviceLocation = { lat: number; lng: number; accuracy_m: number | null };

export type LocationResult =
  { ok: true; location: DeviceLocation } | { ok: false; reason: 'denied' | 'off' | 'unavailable' };

const MAX_ACCURACY_M = 100000;

export async function currentLocation(): Promise<LocationResult> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== 'granted') return { ok: false, reason: 'denied' };
    if (!(await Location.hasServicesEnabledAsync())) return { ok: false, reason: 'off' };
    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });
    const { latitude, longitude, accuracy } = position.coords;
    return {
      ok: true,
      location: {
        lat: latitude,
        lng: longitude,
        accuracy_m:
          accuracy === null ? null : Math.min(MAX_ACCURACY_M, Math.max(0, Math.round(accuracy))),
      },
    };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}

export const LOCATION_MESSAGES: Record<'denied' | 'off' | 'unavailable', string> = {
  denied: 'Allow location access for Heartura in Settings to clock in or out.',
  off: 'Turn on location services (GPS) to clock in or out.',
  unavailable: 'Couldn’t get your location. Move to an open area and try again.',
};
