import { Subscribable } from '@eigenpal/docx-core/managers/Subscribable';
import type {
  ClauseProvenance,
  ProvenanceEvent,
  ProvenanceSnapshot,
} from './types';

export class ProvenanceStore extends Subscribable<ProvenanceSnapshot> {
  private events: ProvenanceEvent[];

  constructor(initialEvents: ProvenanceEvent[] = []) {
    super({
      version: 1,
      logLength: initialEvents.length,
      events: [...initialEvents],
    });
    this.events = [...initialEvents];
  }

  append(event: ProvenanceEvent): void {
    this.events = [...this.events, event];
    this.publish();
  }

  appendMany(events: ProvenanceEvent[]): void {
    if (events.length === 0) return;
    this.events = [...this.events, ...events];
    this.publish();
  }

  replaceLog(events: ProvenanceEvent[]): void {
    this.events = [...events];
    this.publish();
  }

  exportLog(): ProvenanceEvent[] {
    return [...this.events];
  }

  getHistory(clauseId: string): ProvenanceEvent[] {
    return this.events.filter((event) => event.clauseId === clauseId);
  }

  project(clauseId: string): ClauseProvenance {
    const history = this.getHistory(clauseId);
    let origin: ClauseProvenance['origin'] = 'unknown';
    let latestHash: string | undefined;
    let latestJustification: string | undefined;
    let latestEvaluationState: ClauseProvenance['latestEvaluationState'];
    let lastEventAt: string | undefined;

    for (const event of history) {
      lastEventAt = event.at;

      switch (event.kind) {
        case 'clause_inserted':
          origin = event.origin;
          latestHash = event.contentHash;
          break;
        case 'clause_edited':
          latestHash = event.afterHash;
          break;
        case 'clause_replaced':
          origin = 'clause_library';
          latestHash = event.contentHash;
          break;
        case 'evaluation_attached':
          latestEvaluationState = event.state;
          break;
        case 'justification_added':
          latestJustification = event.text;
          break;
        case 'external_edit_detected':
          origin = 'external';
          latestHash = event.currentHash;
          break;
      }
    }

    return {
      clauseId,
      origin,
      latestHash,
      latestJustification,
      latestEvaluationState,
      lastEventAt,
      history,
      summary: {
        origin,
        label: latestJustification,
        refId: history.length > 0 ? history[history.length - 1]?.id : undefined,
        timestamp: lastEventAt,
      },
    };
  }

  replay(until: Date): ProvenanceEvent[] {
    return this.events.filter((event) => new Date(event.at).getTime() <= until.getTime());
  }

  private publish(): void {
    const current = this.getSnapshot();
    this.setSnapshot({
      version: current.version + 1,
      logLength: this.events.length,
      events: [...this.events],
    });
  }
}
