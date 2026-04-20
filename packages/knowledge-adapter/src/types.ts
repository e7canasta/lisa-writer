export type ContractType = 'msa' | 'sow' | 'wo' | 'po' | 'amendment';

export interface ClauseSnapshot {
  clauseId: string;
  clauseType?: string | null;
  text: string;
}

export interface ContractSnapshot {
  id: string;
  contractType: ContractType;
  governingLaw?: string;
  variables?: Record<string, string | number | boolean>;
  clauses: ClauseSnapshot[];
}

export interface DraftingContext {
  contractType: ContractType;
  parentContractId?: string;
  counterparty?: {
    id: string;
    tier?: 'tier_1' | 'tier_2' | 'tier_3';
    jurisdiction?: string;
  };
  productLine?: {
    id: string;
    category: string;
  };
  governingLaw?: string;
  estimatedValue?: {
    amount: number;
    currency: string;
    unit?: 'one_time' | 'annual' | 'tcv';
  };
}

export interface ClauseLibraryEntry {
  id: string;
  version: string;
  clauseType: string;
  displayName: string;
  shortDescription?: string;
  content: string;
  variant?: 'aggressive_buyer' | 'balanced' | 'aggressive_supplier' | 'fallback';
  applicability?: {
    contractTypes?: ContractType[];
    jurisdictions?: string[];
    supplierTiers?: string[];
    minValue?: number;
    maxValue?: number;
  };
}

export interface TemplateDescriptor {
  id: string;
  contractType: ContractType;
  label: string;
  buffer: ArrayBuffer;
}

export interface PlaybookRule {
  id: string;
  version: string;
  name: string;
  clauseType?: string;
  defaultSeverity: 'warn' | 'fail';
  metadata?: Record<string, string | number | boolean>;
}

export interface ClauseQuery {
  text?: string;
  clauseType?: string;
  contractType?: ContractType;
}
