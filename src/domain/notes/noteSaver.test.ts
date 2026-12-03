import { NoteSaver, type SaveResult } from '@/domain/notes/noteSaver';

const conflict = {
  error: 'Changed elsewhere',
  code: 'EDIT_CONFLICT',
  status: 409,
  details: {},
  fields: {},
};

describe('NoteSaver', () => {
  it('skips saving when nothing changed since the last save', async () => {
    const save = jest.fn();
    const saver = new NoteSaver(save);
    saver.reset({ c: { a: 'x' } }, 3);
    await expect(saver.flush(() => ({ c: { a: 'x' } }))).resolves.toEqual({ kind: 'unchanged' });
    expect(save).not.toHaveBeenCalled();
  });

  it('sends one save at a time, each with the version the previous one returned', async () => {
    const calls: { answers: unknown; version: number }[] = [];
    let resolveFirst: (value: SaveResult) => void = () => undefined;
    const save = jest.fn((answers: unknown, version: number) => {
      calls.push({ answers, version });
      return calls.length === 1
        ? new Promise<SaveResult>((resolve) => (resolveFirst = resolve))
        : Promise.resolve<SaveResult>({ ok: true, version: version + 1 });
    });
    const saver = new NoteSaver(save);
    saver.reset({}, 1);

    let current = { c: { a: 'one' } };
    const first = saver.flush(() => current);
    await Promise.resolve();
    expect(save).toHaveBeenCalledTimes(1);

    current = { c: { a: 'two' } };
    const second = saver.flush(() => current);
    await Promise.resolve();
    expect(save).toHaveBeenCalledTimes(1);
    resolveFirst({ ok: true, version: 2 });

    await expect(first).resolves.toEqual({ kind: 'saved', version: 2 });
    await expect(second).resolves.toEqual({ kind: 'saved', version: 3 });
    expect(calls.map((call) => call.version)).toEqual([1, 2]);
    expect(calls[1].answers).toEqual({ c: { a: 'two' } });
  });

  it('keeps the old version and answers as unsaved after a failure', async () => {
    const saver = new NoteSaver(() => Promise.resolve({ ok: false, error: conflict }));
    saver.reset({}, 4);
    await expect(saver.flush(() => ({ c: { a: 'x' } }))).resolves.toEqual({
      kind: 'failed',
      error: conflict,
    });
    expect(saver.version).toBe(4);
    expect(saver.isSaved({ c: { a: 'x' } })).toBe(false);
  });
});
