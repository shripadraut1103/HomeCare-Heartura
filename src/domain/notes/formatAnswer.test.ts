import { EMPTY_ANSWER, formatAnswer } from '@/domain/notes/formatAnswer';
import type { ApiComponentField } from '@/domain/notes/interfaces/AssessmentApi';

const show = (field: Omit<ApiComponentField, 'key'>, value: unknown, extra = {}) =>
  formatAnswer({ key: 'f', ...field } as ApiComponentField, { f: value, ...extra });

describe('formatAnswer', () => {
  it('shows a dash for empty answers', () => {
    expect(show({ type: 'short_text' }, '')).toBe(EMPTY_ANSWER);
    expect(show({ type: 'checkboxes' }, [])).toBe(EMPTY_ANSWER);
  });

  it('formats lists with "Other" text, numbers with units, yes / no', () => {
    expect(show({ type: 'checkboxes' }, ['Left', 'Other'], { 'f.other': 'Hip' })).toBe(
      'Left, Other: Hip'
    );
    expect(show({ type: 'number', unit: 'lbs' }, '12.5')).toBe('12.5 lbs');
    expect(show({ type: 'yes_no' }, 'Yes')).toBe('Yes');
  });

  it('formats dates, times, date-times and addresses', () => {
    expect(show({ type: 'date' }, '2026-12-01')).toBe('12/01/2026');
    expect(show({ type: 'time' }, '14:30')).toBe('02:30 pm');
    expect(show({ type: 'datetime' }, { date: '2026-12-01', time: '09:00' })).toBe(
      '12/01/2026, 09:00 am'
    );
    expect(
      show(
        { type: 'address' },
        { line1: '1 Main St', line2: '', city: 'Newark', state: 'NJ', zip: '07102' }
      )
    ).toBe('1 Main St, Newark, NJ 07102');
  });

  it('formats grids, tables, CPT lines, goals and trips', () => {
    expect(
      show(
        { type: 'grid', rows: ['Gait', 'Balance'], columns: ['Min', 'Max'], cell: 'single' },
        { Gait: 'Min' }
      )
    ).toBe('Gait: Min');
    expect(
      show(
        { type: 'grid', rows: ['Reps'], columns: ['Left', 'Right'], cell: 'number' },
        { 'Reps|Left': '10' }
      )
    ).toBe('Reps: Left 10');
    expect(
      show(
        {
          type: 'table',
          rows: ['Week 1'],
          columns: ['Done', 'Days', 'Date'],
          column_types: ['checkbox', 'days', 'date'],
        },
        { 'Week 1|Done': true, 'Week 1|Days': ['Mon', 'Wed'], 'Week 1|Date': '2026-12-01' }
      )
    ).toBe('Week 1: Done, Days Mon Wed, Date 12/01/2026');
    expect(
      show({ type: 'cpt_codes', variant: 'billing' }, [
        { code: '97535', units: '2', minutes: '30' },
      ])
    ).toBe('97535 · 2 units · 30 min');
    expect(
      formatAnswer({ key: 'f', type: 'goals' }, { f: ['g1', 'g2'] }, { g1: 'Walk 50 ft' })
    ).toBe('Walk 50 ft, Goal');
    expect(
      show({ type: 'trip' }, { points: [{ label: 'Home' }, { label: 'Clinic' }], miles: '4.2' })
    ).toBe('Home → Clinic · 4.2 mi');
  });
});
