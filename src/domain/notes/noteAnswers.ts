import type {
  ApiAnswers,
  ApiAnswerValue,
  ApiComponentField,
  ApiFieldType,
  ApiNoteComponent,
  ApiSectionAnswers,
} from '@/domain/notes/interfaces/AssessmentApi';
import { toIsoDate, toTimeOfDay } from '@/utils/dateFormat';

const DISPLAY_TYPES: ReadonlySet<ApiFieldType> = new Set([
  'heading',
  'text',
  'bullets',
  'callout',
  'divider',
  'link',
]);

const NOT_ANSWERED: ReadonlySet<ApiFieldType> = new Set([...DISPLAY_TYPES, 'hidden', 'record']);

export const OTHER_SUFFIX = '.other';
export const OTHER_OPTION = 'Other';
export const GRID_KEY_SEPARATOR = '|';

export const isDisplayField = (field: ApiComponentField) => DISPLAY_TYPES.has(field.type);

export const isAnswerable = (field: ApiComponentField) =>
  Boolean(field.key) && !NOT_ANSWERED.has(field.type);

export function isEmptyAnswer(value: ApiAnswerValue): boolean {
  if (value === undefined || value === null || value === false) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === 'object') return Object.values(value).every(isEmptyAnswer);
  return false;
}

export const cellKey = (row: string, column: string) => `${row}${GRID_KEY_SEPARATOR}${column}`;

export const answerText = (value: ApiAnswerValue): string =>
  typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '';

export const answerList = (value: ApiAnswerValue): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

export const answerObject = (value: ApiAnswerValue): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

export const answerRows = (value: ApiAnswerValue): Record<string, unknown>[] =>
  Array.isArray(value)
    ? value.filter(
        (item): item is Record<string, unknown> =>
          Boolean(item) && typeof item === 'object' && !Array.isArray(item)
      )
    : [];

function answerKeys(field: ApiComponentField) {
  if (!isAnswerable(field)) return [];
  const multi = field.type === 'checkboxes' || field.type === 'multiselect';
  return multi ? [field.key, `${field.key}${OTHER_SUFFIX}`] : [field.key];
}

function sanitize(field: ApiComponentField, value: ApiAnswerValue): ApiAnswerValue {
  if (field.type === 'cpt_codes') {
    return answerRows(value).filter((line) => answerText(line.code).trim() !== '');
  }
  return value;
}

export function cleanAnswers(
  components: readonly ApiNoteComponent[],
  answers: ApiAnswers
): ApiAnswers {
  const clean: ApiAnswers = {};
  for (const component of components) {
    const section = answers[component.id] ?? {};
    const kept: ApiSectionAnswers = {};
    for (const field of component.schema.fields) {
      for (const key of answerKeys(field)) {
        const value = key === field.key ? sanitize(field, section[key]) : section[key];
        if (!isEmptyAnswer(value)) kept[key] = value;
      }
    }
    if (Object.keys(kept).length > 0) clean[component.id] = kept;
  }
  return clean;
}

export function withDefaults(
  components: readonly ApiNoteComponent[],
  answers: ApiAnswers,
  now = new Date()
): ApiAnswers {
  const next: ApiAnswers = { ...answers };
  for (const component of components) {
    for (const field of component.schema.fields) {
      if (!field.default_now || !isAnswerable(field)) continue;
      const section = next[component.id] ?? {};
      if (!isEmptyAnswer(section[field.key])) continue;
      const value =
        field.type === 'date'
          ? toIsoDate(now)
          : field.type === 'time'
            ? toTimeOfDay(now)
            : field.type === 'datetime'
              ? { date: toIsoDate(now), time: toTimeOfDay(now) }
              : undefined;
      if (value !== undefined) next[component.id] = { ...section, [field.key]: value };
    }
  }
  return next;
}

export type MissingItem = { componentId: string; section: string; label: string };

const fieldLabel = (field: ApiComponentField) =>
  field.label?.trim() || field.text?.trim() || 'Untitled field';

export function missingRequired(
  components: readonly ApiNoteComponent[],
  answers: ApiAnswers
): MissingItem[] {
  const missing: MissingItem[] = [];
  for (const component of components) {
    const section = answers[component.id] ?? {};
    const fields = component.schema.fields;
    for (const field of fields) {
      if (field.required && isAnswerable(field) && isEmptyAnswer(section[field.key])) {
        missing.push({
          componentId: component.id,
          section: component.name,
          label: fieldLabel(field),
        });
      }
    }
    const needs = (type: ApiFieldType, label: string, wanted?: boolean) => {
      if (!wanted) return;
      const filled = fields.some(
        (field) => field.type === type && !isEmptyAnswer(section[field.key])
      );
      if (!filled) missing.push({ componentId: component.id, section: component.name, label });
    };
    needs('acknowledgment', 'Acknowledgment', component.settings.requires_acknowledgment);
    needs('signature', 'Signature', component.settings.requires_signature);
  }
  return missing;
}

export function removeEmptyKeys(section: ApiSectionAnswers): ApiSectionAnswers {
  return Object.fromEntries(Object.entries(section).filter(([, value]) => !isEmptyAnswer(value)));
}

export function sameAnswers(a: ApiAnswers, b: ApiAnswers) {
  return JSON.stringify(sortDeep(a)) === JSON.stringify(sortDeep(b));
}

function sortDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortDeep);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value as Record<string, unknown>)
        .sort()
        .map((key) => [key, sortDeep((value as Record<string, unknown>)[key])])
    );
  }
  return value;
}

export const SIGNATURE_MAX_BYTES = 300 * 1024;

export const dataUrlBytes = (dataUrl: string) => {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  return Math.floor((base64.length * 3) / 4);
};

const firstMessage = (value: unknown): string | null => {
  if (typeof value === 'string') return value;
  if (Array.isArray(value))
    return value.find((item): item is string => typeof item === 'string') ?? null;
  return null;
};

export function answerErrors(details: Record<string, unknown>): Record<string, string> {
  const raw = details.answers;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const errors: Record<string, string> = {};
  for (const [outer, value] of Object.entries(raw as Record<string, unknown>)) {
    const direct = firstMessage(value);
    if (direct) {
      errors[outer] = direct;
      continue;
    }
    if (value && typeof value === 'object') {
      for (const [inner, nested] of Object.entries(value as Record<string, unknown>)) {
        const message = firstMessage(nested);
        if (message) errors[`${outer}.${inner}`] = message;
      }
    }
  }
  return errors;
}

export const fieldErrorKey = (componentId: string, key: string) => `${componentId}.${key}`;

export const UNIT_MINUTES = 15;

export const unitsFor = (minutes: number) => Math.max(0, Math.round(minutes / UNIT_MINUTES));

export function firstBillingField(components: readonly ApiNoteComponent[]) {
  for (const component of [...components].sort((a, b) => a.position - b.position)) {
    const field = component.schema.fields.find((item) => item.type === 'cpt_codes');
    if (field) return { componentId: component.id, key: field.key };
  }
  return null;
}

export function followBillingUnits(
  components: readonly ApiNoteComponent[],
  answers: ApiAnswers,
  units: number,
  previous: number | null,
  locked: boolean
): ApiAnswers {
  const target = firstBillingField(components);
  if (!target) return answers;
  const section = answers[target.componentId] ?? {};
  const lines = answerRows(section[target.key]);
  if (lines.length === 0) return answers;
  const current = answerText(lines[0].units);
  const follows = locked || current === '' || (previous !== null && current === String(previous));
  if (!follows || current === String(units)) return answers;
  const nextLines = lines.map((line, index) =>
    index === 0 ? { ...line, units: String(units) } : line
  );
  return { ...answers, [target.componentId]: { ...section, [target.key]: nextLines } };
}
