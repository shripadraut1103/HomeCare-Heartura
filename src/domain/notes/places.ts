import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { callApi } from '@/config/ApiError';
import { get } from '@/config/AxiosConfig';
import type { ServiceResult } from '@/types/ServiceInterfaces';

const CONFIG_URL = '/api/integrations/google-maps/browser-config/';
const PLACES_URL = 'https://places.googleapis.com/v1';
const DETAIL_FIELDS = 'id,displayName,formattedAddress,location';
const EARTH_RADIUS_MILES = 3958.8;
const KM_PER_MILE = 1.609344;

export interface MapsConfig {
  configured: boolean;
  api_key: string;
  map_id: string;
  units: string;
  route: string;
  rounding: string;
  editable_miles: boolean;
}

export type PlaceSuggestion = { id: string; text: string; detail: string };
export type PlacePoint = { label: string; lat: number; lng: number; place_id: string };

export type PlacesResult<T> = { ok: true; data: T } | { ok: false; denied: boolean };

let cachedConfig: Promise<ServiceResult<MapsConfig>> | null = null;

export function getMapsConfig() {
  cachedConfig ??= callApi(() => get<MapsConfig>(CONFIG_URL)).then((result) => {
    if ('error' in result) cachedConfig = null;
    return result;
  });
  return cachedConfig;
}

export const newSessionToken = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    return (char === 'x' ? random : (random % 4) + 8).toString(16);
  });

function appHeaders(apiKey: string): Record<string, string> {
  const headers: Record<string, string> = { 'X-Goog-Api-Key': apiKey };
  const bundle = Constants.expoConfig?.ios?.bundleIdentifier;
  const androidPackage = Constants.expoConfig?.android?.package;
  if (Platform.OS === 'ios' && bundle) headers['X-Ios-Bundle-Identifier'] = bundle;
  if (Platform.OS === 'android' && androidPackage) headers['X-Android-Package'] = androidPackage;
  return headers;
}

async function placesRequest<T>(url: string, init: RequestInit): Promise<PlacesResult<T>> {
  try {
    const response = await fetch(url, init);
    if (!response.ok) return { ok: false, denied: response.status === 403 };
    return { ok: true, data: (await response.json()) as T };
  } catch {
    return { ok: false, denied: false };
  }
}

type AutocompleteResponse = {
  suggestions?: {
    placePrediction?: {
      placeId: string;
      text?: { text: string };
      structuredFormat?: { mainText?: { text: string }; secondaryText?: { text: string } };
    };
  }[];
};

export async function autocompletePlaces(
  input: string,
  sessionToken: string,
  apiKey: string
): Promise<PlacesResult<PlaceSuggestion[]>> {
  const result = await placesRequest<AutocompleteResponse>(`${PLACES_URL}/places:autocomplete`, {
    method: 'POST',
    headers: { ...appHeaders(apiKey), 'Content-Type': 'application/json' },
    body: JSON.stringify({ input, sessionToken }),
  });
  if (!result.ok) return result;
  return {
    ok: true,
    data: (result.data.suggestions ?? []).flatMap(({ placePrediction: place }) =>
      place
        ? [
            {
              id: place.placeId,
              text: place.structuredFormat?.mainText?.text ?? place.text?.text ?? '',
              detail: place.structuredFormat?.secondaryText?.text ?? '',
            },
          ]
        : []
    ),
  };
}

type PlaceDetails = {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  location?: { latitude: number; longitude: number };
};

export async function placePoint(
  placeId: string,
  sessionToken: string,
  apiKey: string
): Promise<PlacesResult<PlacePoint>> {
  const query = new URLSearchParams({ sessionToken }).toString();
  const result = await placesRequest<PlaceDetails>(
    `${PLACES_URL}/places/${encodeURIComponent(placeId)}?${query}`,
    { headers: { ...appHeaders(apiKey), 'X-Goog-FieldMask': DETAIL_FIELDS } }
  );
  if (!result.ok) return result;
  const { location, formattedAddress, displayName } = result.data;
  if (!location) return { ok: false, denied: false };
  const name = displayName?.text ?? '';
  const address = formattedAddress ?? '';
  return {
    ok: true,
    data: {
      label: name && !address.startsWith(name) ? `${name}, ${address}` : address || name,
      lat: location.latitude,
      lng: location.longitude,
      place_id: result.data.id,
    },
  };
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

export function straightLineMiles(points: readonly Pick<PlacePoint, 'lat' | 'lng'>[]) {
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1];
    const b = points[index];
    const dLat = toRadians(b.lat - a.lat);
    const dLng = toRadians(b.lng - a.lng);
    const h =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLng / 2) ** 2;
    total += 2 * EARTH_RADIUS_MILES * Math.asin(Math.sqrt(h));
  }
  return total;
}

export function formatDistance(miles: number, units = 'miles', rounding = '0.1') {
  const value = units === 'km' ? miles * KM_PER_MILE : miles;
  const rounded =
    rounding === '1'
      ? Math.round(value)
      : rounding === 'none'
        ? value
        : Math.round(value * 10) / 10;
  const text = rounding === '0.1' ? rounded.toFixed(1) : String(Number(rounded.toFixed(2)));
  return { value: text, unit: units === 'km' ? 'km' : 'mi' };
}
