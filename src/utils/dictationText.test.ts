import { appendDictation, tidySentence } from '@/utils/dictationText';

describe('dictationText', () => {
  it('capitalises a spoken sentence and ends it with a full stop', () => {
    expect(tidySentence('  patient   tolerated the session well ')).toBe(
      'Patient tolerated the session well.'
    );
    expect(tidySentence('any pain today?')).toBe('Any pain today?');
    expect(tidySentence('   ')).toBe('');
  });

  it('adds each pause as a new sentence at the end of the text', () => {
    const first = appendDictation('', 'walked 200 feet');
    expect(first).toBe('Walked 200 feet.');
    expect(appendDictation(first, 'no loss of balance')).toBe(
      'Walked 200 feet. No loss of balance.'
    );
  });

  it('closes typed text that has no full stop before adding dictation', () => {
    expect(appendDictation('Reviewed HEP', 'patient demonstrated it')).toBe(
      'Reviewed HEP. Patient demonstrated it.'
    );
    expect(appendDictation('Goals:', 'stand for ten minutes')).toBe(
      'Goals: Stand for ten minutes.'
    );
    expect(appendDictation('Same', '  ')).toBe('Same');
  });
});
