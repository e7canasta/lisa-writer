import type {
  ClauseLibraryEntry,
  ClauseQuery,
  ContractSnapshot,
  DraftingContext,
  PlaybookRule,
  TemplateDescriptor,
} from './types';

export interface IKnowledgeAdapter {
  searchClauses(query: ClauseQuery): Promise<ClauseLibraryEntry[]>;
  getClause(id: string, version?: string): Promise<ClauseLibraryEntry | null>;
  getPlaybookRules(context: DraftingContext): Promise<PlaybookRule[]>;
  getParentContract(id: string): Promise<ContractSnapshot | null>;
  resolveTemplate(contractType: DraftingContext['contractType']): Promise<TemplateDescriptor | null>;
}
