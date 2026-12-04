import { roundToStep } from '@/utils/dateFormat';

const at = (hours: number, minutes: number) => new Date(2026, 11, 4, hours, minutes);
const hm = (date: Date) => [date.getHours(), date.getMinutes()];

describe('roundToStep', () => {
  it('rounds to the nearest quarter hour', () => {
    expect(hm(roundToStep(at(10, 7)))).toEqual([10, 0]);
    expect(hm(roundToStep(at(10, 8)))).toEqual([10, 15]);
    expect(hm(roundToStep(at(10, 53)))).toEqual([11, 0]);
  });

  it('stays on the same day near midnight', () => {
    expect(hm(roundToStep(at(23, 58)))).toEqual([23, 45]);
  });
});
