/// <reference lib="webworker" />

import { RuleEngine, DEFAULT_PILOT_RULES } from './RuleEngine';
import type { ClauseSnapshot, ContractContext } from './types';

const engine = new RuleEngine();

declare const self: DedicatedWorkerGlobalScope;

self.onmessage = (event: MessageEvent<{ clauses: ClauseSnapshot[]; context: ContractContext }>) => {
  const { clauses, context } = event.data;
  const evaluations = engine.evaluateDocument(clauses, { ...context, rules: context.rules ?? DEFAULT_PILOT_RULES });
  self.postMessage({ evaluations });
};

export {};
