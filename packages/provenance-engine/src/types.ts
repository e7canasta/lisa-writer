import type { ProvenanceOrigin, ProvenanceSummary } from '@lisa-writer/contract-extensions';

export interface Actor {
  id: string;
  name?: string;
  kind: 'human' | 'agent' | 'system';
}

export interface ProvenanceEventBase {
  id: string;
  kind:
    | 'clause_inserted'
    | 'clause_edited'
    | 'clause_replaced'
    | 'evaluation_attached'
    | 'justification_added'
    | 'external_edit_detected';
  clauseId: string;
  at: string;
  actor: Actor;
}

export interface ClauseInsertedEvent extends ProvenanceEventBase {
  kind: 'clause_inserted';
  origin: ProvenanceOrigin;
  contentHash: string;
  derivedFrom?: string;
}

export interface ClauseEditedEvent extends ProvenanceEventBase {
  kind: 'clause_edited';
  beforeHash?: string;
  afterHash: string;
}

export interface ClauseReplacedEvent extends ProvenanceEventBase {
  kind: 'clause_replaced';
  previousClauseId?: string;
  sourceClauseLibraryId?: string;
  contentHash: string;
}

export interface EvaluationAttachedEvent extends ProvenanceEventBase {
  kind: 'evaluation_attached';
  evaluationId: string;
  ruleId: string;
  state: 'pass' | 'warn' | 'fail';
  message: string;
}

export interface JustificationAddedEvent extends ProvenanceEventBase {
  kind: 'justification_added';
  text: string;
}

export interface ExternalEditDetectedEvent extends ProvenanceEventBase {
  kind: 'external_edit_detected';
  previousHash?: string;
  currentHash: string;
}

export type ProvenanceEvent =
  | ClauseInsertedEvent
  | ClauseEditedEvent
  | ClauseReplacedEvent
  | EvaluationAttachedEvent
  | JustificationAddedEvent
  | ExternalEditDetectedEvent;

export interface ClauseProvenance {
  clauseId: string;
  origin: ProvenanceOrigin;
  latestHash?: string;
  latestJustification?: string;
  latestEvaluationState?: 'pass' | 'warn' | 'fail';
  lastEventAt?: string;
  history: ProvenanceEvent[];
  summary: ProvenanceSummary;
}

export interface ProvenanceSnapshot {
  version: number;
  logLength: number;
  events: ProvenanceEvent[];
}

export interface PendingJustification {
  clauseId: string;
  requestedAt: string;
  actor: Actor;
  reason?: string;
}
