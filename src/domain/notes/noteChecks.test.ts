import type { ApiAssessment, ApiNoteComponent } from '@/domain/notes/interfaces/AssessmentApi';
import { copiedFields, timeMismatch } from '@/domain/notes/noteChecks';

const component = (id: string): ApiNoteComponent =>
  ({
    id,
    name: 'Session',
    category: '',
    source: 'template',
    position: 1,
    schema: {
      fields: [
        { key: 'summary', type: 'paragraph', label: 'Summary' },
        { key: 'mood', type: 'short_text', label: 'Mood' },
        { key: 'pain', type: 'number', label: 'Pain' },
      ],
    },
    settings: {},
  }) as unknown as ApiNoteComponent;

const LONG = 'Patient walked 200 feet with the rolling walker and stand-by assist.';

describe('copiedFields', () => {
  it('flags long text that repeats the previous note, ignoring case and spacing', () => {
    const previous = { components: [component('old')], answers: { old: { summary: LONG } } };
    const answers = {
      now: { summary: `  ${LONG.toUpperCase()}  `, mood: 'Cheerful and talkative today' },
    };
    expect(copiedFields([component('now')], answers, previous)).toEqual(['Session: Summary']);
  });

  it('flags old text pasted inside new text, and ignores short or non-text answers', () => {
    const previous = {
      components: [component('old')],
      answers: { old: { summary: LONG, mood: 'Good', pain: 3 } },
    };
    const answers = { now: { summary: `Today: ${LONG} Then rested.`, mood: 'Good', pain: 3 } };
    expect(copiedFields([component('now')], answers, previous)).toEqual(['Session: Summary']);
    expect(copiedFields([component('now')], { now: { summary: 'New text' } }, previous)).toEqual(
      []
    );
  });
});

describe('timeMismatch', () => {
  const note = (role: string, minutes: number) =>
    ({
      visit: { provider: { role }, duration_min: 60 },
      evv: {
        clock_in: { at: '2026-12-04T09:00:00Z' },
        clock_out: {
          at: new Date(Date.parse('2026-12-04T09:00:00Z') + minutes * 60_000).toISOString(),
        },
      },
    }) as unknown as ApiAssessment;

  it('blocks a DSP note whose clocked time is a different number of units', () => {
    expect(timeMismatch(note('dsp', 30))).toEqual({ documented: 30, billed: 60 });
    expect(timeMismatch(note('dsp', 62))).toBeNull();
  });

  it('skips therapists and notes without both clock times', () => {
    expect(timeMismatch(note('therapist', 30))).toBeNull();
    expect(timeMismatch({ ...note('dsp', 30), evv: null })).toBeNull();
  });
});
