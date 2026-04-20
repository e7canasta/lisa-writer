import { Subscribable } from '@eigenpal/docx-core/managers/Subscribable';
import { createStableId } from '@lisa-writer/contract-extensions';
import { ProvenanceStore } from './ProvenanceStore';
import type { Actor, PendingJustification } from './types';

export class JustificationManager extends Subscribable<{ pendingJustifications: PendingJustification[] }> {
  constructor(private readonly store: ProvenanceStore) {
    super({ pendingJustifications: [] });
  }

  requestJustification(clauseId: string, actor: Actor, reason?: string): void {
    const next = [...this.getSnapshot().pendingJustifications, {
      clauseId,
      requestedAt: new Date().toISOString(),
      actor,
      reason,
    }];
    this.setSnapshot({ pendingJustifications: next });
  }

  attachJustification(clauseId: string, text: string, actor: Actor): void {
    this.store.append({
      id: createStableId(),
      kind: 'justification_added',
      clauseId,
      at: new Date().toISOString(),
      actor,
      text,
    });

    this.setSnapshot({
      pendingJustifications: this.getSnapshot().pendingJustifications.filter(
        (entry) => entry.clauseId !== clauseId
      ),
    });
  }
}
