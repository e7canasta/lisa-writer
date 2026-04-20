import type {
  ClauseLibraryEntry,
  ClauseQuery,
  ContractSnapshot,
  DraftingContext,
  IKnowledgeAdapter,
  PlaybookRule,
  TemplateDescriptor,
} from '@lisa-writer/knowledge-adapter';
import {
  carnnotCases,
  carnnotClauseLibrary,
  carnnotPlaybookRules,
  createContractSnapshot,
  type CarnnotCaseId,
} from './demo-data';

const parentContracts = new Map<string, ContractSnapshot>(
  (['msa', 'wo', 'amendment'] as CarnnotCaseId[])
    .map((caseId) => createContractSnapshot(caseId))
    .map((snapshot) => [snapshot.id, snapshot])
);

function matchesQuery(entry: ClauseLibraryEntry, query: ClauseQuery): boolean {
  if (query.clauseType && entry.clauseType !== query.clauseType) return false;
  if (query.contractType && entry.applicability?.contractTypes?.length) {
    if (!entry.applicability.contractTypes.includes(query.contractType)) return false;
  }
  if (!query.text) return true;

  const haystack = `${entry.displayName} ${entry.shortDescription ?? ''} ${entry.content}`.toLowerCase();
  return haystack.includes(query.text.toLowerCase());
}

export class CarnnotDemoKnowledgeAdapter implements IKnowledgeAdapter {
  async searchClauses(query: ClauseQuery): Promise<ClauseLibraryEntry[]> {
    return carnnotClauseLibrary.filter((entry) => matchesQuery(entry, query));
  }

  async getClause(id: string, version?: string): Promise<ClauseLibraryEntry | null> {
    const match = carnnotClauseLibrary.find(
      (entry) => entry.id === id && (!version || entry.version === version)
    );
    return match ?? null;
  }

  async getPlaybookRules(_context: DraftingContext): Promise<PlaybookRule[]> {
    return carnnotPlaybookRules;
  }

  async getParentContract(id: string): Promise<ContractSnapshot | null> {
    return parentContracts.get(id) ?? null;
  }

  async resolveTemplate(contractType: DraftingContext['contractType']): Promise<TemplateDescriptor | null> {
    const caseDef = Object.values(carnnotCases).find((entry) => entry.contractType === contractType);
    if (!caseDef) return null;

    const response = await fetch(caseDef.samplePath);
    const buffer = await response.arrayBuffer();

    return {
      id: `${caseDef.caseId}-template`,
      contractType,
      label: caseDef.label,
      buffer,
    };
  }
}
