const ENDS_SENTENCE = /[.?!]$/;

export function tidySentence(segment: string) {
  const text = segment.trim().replace(/\s+/g, ' ');
  if (!text) return '';
  const capitalised = text.charAt(0).toUpperCase() + text.slice(1);
  return ENDS_SENTENCE.test(capitalised) ? capitalised : `${capitalised}.`;
}

export function appendDictation(existing: string, segment: string) {
  const sentence = tidySentence(segment);
  if (!sentence) return existing;
  const before = existing.replace(/\s+$/, '');
  if (!before) return sentence;
  const closed = /[.?!,;:]$/.test(before) ? before : `${before}.`;
  return `${closed} ${sentence}`;
}
