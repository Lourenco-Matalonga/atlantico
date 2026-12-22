/** The engine's end of the line to its worker: ask, and await the answer. */
import type { CityJobs, JobName, Reply } from './cityProtocol';

export class CityWorker {
  private readonly worker = new Worker(new URL('./city.worker.ts', import.meta.url), { type: 'module' });
  private readonly waiting = new Map<number, { resolve: (answer: never) => void; reject: (error: Error) => void }>();
  private seq = 0;

  constructor() {
    this.worker.addEventListener('message', ({ data }: MessageEvent<Reply>) => {
      const job = this.waiting.get(data.seq);
      this.waiting.delete(data.seq);
      if ('error' in data) job?.reject(new Error(data.error));
      else job?.resolve(data.answer as never);
    });
    this.worker.addEventListener('error', (event) => {
      for (const { reject } of this.waiting.values()) reject(new Error(event.message || 'The city worker failed to start'));
      this.waiting.clear();
    });
  }

  run<K extends JobName>(job: K, ask: CityJobs[K]['ask'], transfer: Transferable[] = []): Promise<CityJobs[K]['answer']> {
    this.seq += 1;
    const { seq } = this;
    return new Promise((resolve, reject) => {
      this.waiting.set(seq, { resolve, reject });
      this.worker.postMessage({ seq, job, ask }, transfer);
    });
  }

  /** Unanswered questions are forgotten, not failed. */
  dispose(): void {
    this.worker.terminate();
    this.waiting.clear();
  }
}
