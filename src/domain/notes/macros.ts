import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { callApi } from '@/config/ApiError';
import { get } from '@/config/AxiosConfig';
import type { ApiPage } from '@/domain/patients/interfaces/PatientApi';

export interface ApiMacro {
  id: string;
  name: string;
  trigger: string;
  text: string;
}

const MACROS_URL = '/api/macros/';
const PAGE_SIZE = 200;
const MAX_SHOWN = 6;

let cache: ApiMacro[] = [];

export async function fetchMacros() {
  const result = await callApi(() =>
    get<ApiPage<ApiMacro>>(MACROS_URL, { params: { page: 1, page_size: PAGE_SIZE } })
  );
  if (!('error' in result)) cache = result.data.results;
  return cache;
}

export function useMacros() {
  const [macros, setMacros] = useState<ApiMacro[]>(cache);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void fetchMacros().then((list) => {
        if (active) setMacros(list);
      });
      return () => {
        active = false;
      };
    }, [])
  );

  return macros;
}

export type Mention = { start: number; end: number; query: string };

const MENTION = /(^|\s)@([A-Za-z0-9]*)$/;

export function activeMention(text: string, cursor: number): Mention | null {
  const match = MENTION.exec(text.slice(0, cursor));
  if (!match) return null;
  const start = cursor - match[2].length - 1;
  return { start, end: cursor, query: match[2] };
}

export function filterMacros(macros: readonly ApiMacro[], query: string) {
  const needle = query.toLowerCase();
  return macros
    .filter(
      (macro) =>
        macro.trigger.toLowerCase().includes(needle) || macro.name.toLowerCase().includes(needle)
    )
    .sort(
      (a, b) =>
        Number(!a.trigger.toLowerCase().startsWith(needle)) -
        Number(!b.trigger.toLowerCase().startsWith(needle))
    )
    .slice(0, MAX_SHOWN);
}

export function applyMacro(
  text: string,
  mention: Pick<Mention, 'start' | 'end'>,
  macroText: string
) {
  const after = text.slice(mention.end);
  const spacer = after.startsWith(' ') || after.startsWith('.') ? '' : ' ';
  const inserted = `${macroText}${spacer}`;
  return {
    text: `${text.slice(0, mention.start)}${inserted}${after}`,
    cursor: mention.start + inserted.length,
  };
}

const TYPED_TRIGGER = /(^|\s)@([A-Za-z0-9]+)([ .])$/;

export function autoExpand(text: string, macros: readonly ApiMacro[]) {
  const match = TYPED_TRIGGER.exec(text);
  if (!match) return null;
  const macro = macros.find((item) => item.trigger.toLowerCase() === match[2].toLowerCase());
  if (!macro) return null;
  const start = text.length - match[2].length - 2;
  const ending = match[3] === '.' && /[.?!]$/.test(macro.text) ? '' : match[3];
  return `${text.slice(0, start)}${macro.text}${ending}`;
}
