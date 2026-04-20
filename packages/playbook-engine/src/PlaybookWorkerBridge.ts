import { RuleEngine, DEFAULT_PILOT_RULES } from './RuleEngine';
import type { ClauseSnapshot, ContractContext, Evaluation } from './types';

export class PlaybookWorkerBridge {
  private worker: Worker | null = null;

  constructor(private readonly engine = new RuleEngine()) {}

  async evaluateDocument(clauses: ClauseSnapshot[], context: ContractContext): Promise<Evaluation[]> {
    if (typeof Worker === 'undefined') {
      return Promise.resolve(
        this.engine.evaluateDocument(clauses, { ...context, rules: context.rules ?? DEFAULT_PILOT_RULES })
      );
    }

    if (!this.worker) {
      this.worker = new Worker(new URL('./playbook.worker.ts', import.meta.url), { type: 'module' });
    }

    return new Promise((resolve, reject) => {
      if (!this.worker) {
        reject(new Error('Worker initialization failed.'));
        return;
      }

      const handleMessage = (event: MessageEvent<{ evaluations: Evaluation[] }>) => {
        this.worker?.removeEventListener('message', handleMessage);
        resolve(event.data.evaluations);
      };

      const handleError = (event: ErrorEvent) => {
        this.worker?.removeEventListener('error', handleError);
        reject(event.error ?? new Error(event.message));
      };

      this.worker.addEventListener('message', handleMessage);
      this.worker.addEventListener('error', handleError, { once: true });
      this.worker.postMessage({ clauses, context: { ...context, rules: context.rules ?? DEFAULT_PILOT_RULES } });
    });
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = null;
  }
}
