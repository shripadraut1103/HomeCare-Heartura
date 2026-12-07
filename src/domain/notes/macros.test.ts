import {
  activeMention,
  applyMacro,
  autoExpand,
  filterMacros,
  type ApiMacro,
} from '@/domain/notes/macros';

const macros: ApiMacro[] = [
  {
    id: '1',
    name: 'HEP reviewed',
    trigger: 'hepReviewed',
    text: 'Home exercise program reviewed.',
  },
  { id: '2', name: 'Vitals stable', trigger: 'vitals', text: 'Vitals stable throughout.' },
  { id: '3', name: 'Gait with HEP', trigger: 'gait', text: 'Gait trained per HEP.' },
];

describe('macros', () => {
  it('finds the @word at the cursor', () => {
    expect(activeMention('Patient @he', 11)).toEqual({ start: 8, end: 11, query: 'he' });
    expect(activeMention('@', 1)).toEqual({ start: 0, end: 1, query: '' });
    expect(activeMention('mail@home', 9)).toBeNull();
    expect(activeMention('Patient @hep done', 17)).toBeNull();
  });

  it('filters by trigger or name, triggers that start with the text first', () => {
    expect(filterMacros(macros, 'hep').map((macro) => macro.id)).toEqual(['1', '3']);
    expect(filterMacros(macros, 'VIT').map((macro) => macro.id)).toEqual(['2']);
    expect(filterMacros(macros, 'zzz')).toEqual([]);
  });

  it('replaces the @word with the macro text', () => {
    expect(
      applyMacro('Today @hep', { start: 6, end: 10 }, 'Home exercise program reviewed.')
    ).toEqual({
      text: 'Today Home exercise program reviewed. ',
      cursor: 38,
    });
  });

  it('expands a whole trigger typed with a space or full stop', () => {
    expect(autoExpand('Today @vitals ', macros)).toBe('Today Vitals stable throughout. ');
    expect(autoExpand('@HEPREVIEWED.', macros)).toBe('Home exercise program reviewed.');
    expect(autoExpand('Today @vit ', macros)).toBeNull();
    expect(autoExpand('Today @vitals', macros)).toBeNull();
  });
});
