import type {
  ApiAnswers,
  ApiAssessment,
  ApiNoteComponent,
} from '@/domain/notes/interfaces/AssessmentApi';

const FREE_TEXT = new Set(['paragraph', 'short_text']);
export const MIN_COPIED_LENGTH = 30;
const UNIT_MINUTES = 15;
const MINUTE_MS = 60_000;

export const COPY_ALLOWED_TYPES: ReadonlySet<string> = new Set(['evaluation', 'care_plan']);

const normalize = (text: string) => text.toLowerCase().replace(/\s+/g, ' ').trim();

function freeTexts(components: readonly ApiNoteComponent[], answers: ApiAnswers | null) {
  const texts: { section: string; label: string; text: string }[] = [];
  for (const component of components) {
    for (const field of component.schema.fields) {
      if (!FREE_TEXT.has(field.type)) continue;
      const value = answers?.[component.id]?.[field.key];
      if (typeof value !== 'string') continue;
      const text = normalize(value);
      if (text.length >= MIN_COPIED_LENGTH) {
        texts.push({ section: component.name, label: field.label || field.key, text });
      }
    }
  }
  return texts;
}

export function copiedFields(
  components: readonly ApiNoteComponent[],
  answers: ApiAnswers,
  previous: Pick<ApiAssessment, 'components' | 'answers'>
) {
  const earlier = freeTexts(previous.components, previous.answers).map((item) => item.text);
  if (earlier.length === 0) return [];
  return freeTexts(components, answers)
    .filter(({ text }) => earlier.some((old) => text === old || text.includes(old)))
    .map(({ section, label }) => `${section}: ${label}`);
}

export function timeMismatch(note: Pick<ApiAssessment, 'evv' | 'visit'>) {
  const clockIn = note.evv?.clock_in?.at;
  const clockOut = note.evv?.clock_out?.at;
  if (!note.visit || note.visit.provider.role !== 'dsp' || !clockIn || !clockOut) return null;
  const documented = Math.round((Date.parse(clockOut) - Date.parse(clockIn)) / MINUTE_MS);
  const billed = note.visit.duration_min;
  if (Math.round(documented / UNIT_MINUTES) === Math.round(billed / UNIT_MINUTES)) return null;
  return { documented, billed };
}
