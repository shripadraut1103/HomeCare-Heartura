import type { ApiAnswers } from '@/domain/notes/interfaces/AssessmentApi';
import { sameAnswers } from '@/domain/notes/noteAnswers';
import type { ServiceError } from '@/types/ServiceInterfaces';

export type SaveResult = { ok: true; version: number } | { ok: false; error: ServiceError };

export type SaveOutcome =
  | { kind: 'unchanged' }
  | { kind: 'saved'; version: number }
  | { kind: 'failed'; error: ServiceError };

type SaveFn = (answers: ApiAnswers, version: number) => Promise<SaveResult>;

export class NoteSaver {
  private queue: Promise<unknown> = Promise.resolve();
  private baseline: ApiAnswers = {};
  version = 0;

  constructor(private readonly save: SaveFn) {}

  reset(saved: ApiAnswers, version: number) {
    this.baseline = saved;
    this.version = version;
  }

  isSaved(answers: ApiAnswers) {
    return sameAnswers(answers, this.baseline);
  }

  flush(answers: () => ApiAnswers): Promise<SaveOutcome> {
    const run = this.queue.then(async (): Promise<SaveOutcome> => {
      const current = answers();
      if (sameAnswers(current, this.baseline)) return { kind: 'unchanged' };
      const result = await this.save(current, this.version);
      if (!result.ok) return { kind: 'failed', error: result.error };
      this.version = result.version;
      this.baseline = current;
      return { kind: 'saved', version: result.version };
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  async idle() {
    await this.queue;
  }
}
