import type { ApiComponentField, ApiNoteComponent } from '@/domain/notes/interfaces/AssessmentApi';
import {
  answerErrors,
  cleanAnswers,
  followBillingUnits,
  unitsFor,
  isAnswerable,
  isEmptyAnswer,
  missingRequired,
  sameAnswers,
  withDefaults,
} from '@/domain/notes/noteAnswers';

const component = (
  id: string,
  fields: ApiComponentField[],
  settings: ApiNoteComponent['settings'] = {}
): ApiNoteComponent => ({
  id,
  name: `Section ${id}`,
  category: 'General',
  source: 'template',
  position: 0,
  schema: { fields },
  settings,
});

describe('noteAnswers', () => {
  it('treats display, hidden and record fields as not answered', () => {
    expect(isAnswerable({ key: 'f_1', type: 'heading', label: 'H' })).toBe(false);
    expect(isAnswerable({ key: 'f_2', type: 'hidden', value: 'x' })).toBe(false);
    expect(isAnswerable({ key: 'f_3', type: 'record', source: 'patient_name' })).toBe(false);
    expect(isAnswerable({ key: 'f_4', type: 'short_text' })).toBe(true);
  });

  it('counts "", [], {}, null, false and all-empty objects as empty', () => {
    for (const value of ['', '  ', [], {}, null, undefined, false, { line1: '', city: '' }]) {
      expect(isEmptyAnswer(value)).toBe(true);
    }
    for (const value of ['x', ['Left'], { line1: '1 Main St' }, 0, true, '0']) {
      expect(isEmptyAnswer(value)).toBe(false);
    }
  });

  it('sends only answerable, filled keys of sections on the note, keeping "Other" text', () => {
    const components = [
      component('c1', [
        { key: 'f_1', type: 'heading', label: 'Title' },
        { key: 'f_2', type: 'short_text' },
        { key: 'f_3', type: 'checkboxes', options: ['Left', 'Other'] },
        { key: 'f_4', type: 'paragraph' },
      ]),
    ];
    expect(
      cleanAnswers(components, {
        c1: { f_1: 'nope', f_2: 'Hi', f_3: ['Other'], 'f_3.other': 'Knee', f_4: '' },
        removed: { f_9: 'gone' },
      })
    ).toEqual({ c1: { f_2: 'Hi', f_3: ['Other'], 'f_3.other': 'Knee' } });
  });

  it('fills default-now dates and times only when empty', () => {
    const now = new Date(2026, 11, 2, 9, 5);
    const components = [
      component('c1', [
        { key: 'd', type: 'date', default_now: true },
        { key: 't', type: 'time', default_now: true },
        { key: 'dt', type: 'datetime', default_now: true },
        { key: 'kept', type: 'date', default_now: true },
        { key: 'plain', type: 'date' },
      ]),
    ];
    expect(withDefaults(components, { c1: { kept: '2026-01-01' } }, now)).toEqual({
      c1: {
        d: '2026-12-02',
        t: '09:05',
        dt: { date: '2026-12-02', time: '09:05' },
        kept: '2026-01-01',
      },
    });
  });

  it('lists empty required fields and missing acknowledgment or signature', () => {
    const components = [
      component(
        'c1',
        [
          { key: 'a', type: 'short_text', label: 'Name', required: true },
          { key: 'b', type: 'acknowledgment', text: 'I agree' },
          { key: 'c', type: 'signature', label: 'Sign' },
          { key: 'd', type: 'heading', label: 'Shown', required: true },
        ],
        { requires_acknowledgment: true, requires_signature: true }
      ),
    ];
    expect(missingRequired(components, { c1: { b: true } }).map((item) => item.label)).toEqual([
      'Name',
      'Signature',
    ]);
  });

  it('compares answers regardless of key order', () => {
    expect(sameAnswers({ c: { a: 1, b: [1, 2] } }, { c: { b: [1, 2], a: 1 } })).toBe(true);
    expect(sameAnswers({ c: { a: 1 } }, { c: { a: 2 } })).toBe(false);
  });
});

describe('cleanAnswers per type', () => {
  it('drops CPT lines that have no code yet', () => {
    const components = [component('c1', [{ key: 'cpt', type: 'cpt_codes', variant: 'notes' }])];
    expect(
      cleanAnswers(components, {
        c1: {
          cpt: [
            { code: '', units: '1' },
            { code: '97535', units: '2', notes: '' },
          ],
        },
      })
    ).toEqual({ c1: { cpt: [{ code: '97535', units: '2', notes: '' }] } });
    expect(cleanAnswers(components, { c1: { cpt: [{ code: '', units: '' }] } })).toEqual({});
  });
});

describe('answerErrors', () => {
  it('reads nested and dotted server messages per field', () => {
    expect(
      answerErrors({ answers: { c1: { f_2: ['Too long.'] }, 'c2.f_4': 'Signature too large.' } })
    ).toEqual({ 'c1.f_2': 'Too long.', 'c2.f_4': 'Signature too large.' });
    expect(answerErrors({})).toEqual({});
  });
});

describe('billing units', () => {
  const cpt = (key: string) =>
    ({ key, type: 'cpt_codes', variant: 'billing' }) as ApiComponentField;
  const components = [component('c1', [cpt('codes')])];
  const lines = (...units: string[]) => ({
    c1: { codes: units.map((value, index) => ({ code: `9711${index}`, units: value })) },
  });
  const firstUnits = (answers: ReturnType<typeof lines>) => answers.c1.codes[0].units;

  it('turns minutes into 15-minute units', () => {
    expect(unitsFor(180)).toBe(12);
    expect(unitsFor(45)).toBe(3);
    expect(unitsFor(52)).toBe(3);
  });

  it('fills an empty first line and follows the old default, but keeps an edit', () => {
    expect(firstUnits(followBillingUnits(components, lines(''), 12, null, false) as never)).toBe(
      '12'
    );
    expect(firstUnits(followBillingUnits(components, lines('8'), 12, 8, false) as never)).toBe(
      '12'
    );
    expect(firstUnits(followBillingUnits(components, lines('5'), 12, 8, false) as never)).toBe('5');
  });

  it('always uses the visit units when locked (DSP), and only on the first line', () => {
    const next = followBillingUnits(components, lines('5', '2'), 12, 8, true) as never;
    expect(firstUnits(next)).toBe('12');
    expect((next as ReturnType<typeof lines>).c1.codes[1].units).toBe('2');
  });
});
