import type { IKnowledgeAdapter } from './IKnowledgeAdapter';
import type {
  ClauseLibraryEntry,
  ClauseQuery,
  ContractSnapshot,
  DraftingContext,
  PlaybookRule,
  TemplateDescriptor,
} from './types';

const encoder = new TextEncoder();

const CLAUSES: ClauseLibraryEntry[] = [
  {
    id: 'payment_terms_standard',
    version: '1.0.0',
    clauseType: 'payment_terms',
    displayName: 'Payment Terms Standard',
    shortDescription: 'Pago a 30 dias para procurement base.',
    content: 'Supplier shall submit invoices monthly and Buyer shall pay undisputed amounts within 30 days of receipt.',
    applicability: { contractTypes: ['msa', 'wo'] },
  },
  {
    id: 'liability_cap_standard',
    version: '1.0.0',
    clauseType: 'liability_cap',
    displayName: 'Liability Cap Standard',
    shortDescription: 'Tope de responsabilidad de 12 meses.',
    content: 'Supplier total aggregate liability shall not exceed fees paid or payable in the 12 months preceding the claim.',
    applicability: { contractTypes: ['msa'] },
  },
  {
    id: 'ip_ownership_standard',
    version: '1.0.0',
    clauseType: 'ip_ownership',
    displayName: 'IP Ownership Standard',
    shortDescription: 'Propiedad intelectual buyer-friendly.',
    content: 'All work product specifically created for Buyer under this Agreement shall be owned by Buyer upon creation.',
    applicability: { contractTypes: ['msa', 'sow', 'wo'] },
  },
];

const RULES: PlaybookRule[] = [
  {
    id: 'payment_terms_cap',
    version: '1.0.0',
    name: 'Payment terms must be within allowed cap',
    clauseType: 'payment_terms',
    defaultSeverity: 'fail',
    metadata: { maxDays: 45 },
  },
  {
    id: 'liability_cap_required',
    version: '1.0.0',
    name: 'Liability clauses require an explicit cap',
    clauseType: 'liability_cap',
    defaultSeverity: 'fail',
  },
  {
    id: 'governing_law_match',
    version: '1.0.0',
    name: 'Governing law must match parent contract',
    clauseType: 'governing_law',
    defaultSeverity: 'fail',
  },
  {
    id: 'ip_ownership_standard',
    version: '1.0.0',
    name: 'IP ownership should match the standard clause',
    clauseType: 'ip_ownership',
    defaultSeverity: 'warn',
  },
  {
    id: 'auto_renewal_warning',
    version: '1.0.0',
    name: 'Auto renewal longer than 12 months should warn',
    clauseType: 'term',
    defaultSeverity: 'warn',
  },
];

const PARENT_CONTRACTS = new Map<string, ContractSnapshot>([
  [
    'msa-parent-1',
    {
      id: 'msa-parent-1',
      contractType: 'msa',
      governingLaw: 'NY',
      clauses: [
        {
          clauseId: 'msa-law-1',
          clauseType: 'governing_law',
          text: 'This Agreement is governed by the laws of New York.',
        },
      ],
    },
  ],
]);

const TEMPLATES = new Map<TemplateDescriptor['contractType'], TemplateDescriptor>([
  [
    'msa',
    {
      id: 'msa-template',
      contractType: 'msa',
      label: 'MSA Procurement Template',
      buffer: encoder.encode('MSA TEMPLATE').buffer,
    },
  ],
]);

export class MockKnowledgeAdapter implements IKnowledgeAdapter {
  async searchClauses(query: ClauseQuery): Promise<ClauseLibraryEntry[]> {
    return CLAUSES.filter((entry) => {
      if (query.clauseType && entry.clauseType !== query.clauseType) return false;
      if (query.contractType && entry.applicability?.contractTypes?.length) {
        return entry.applicability.contractTypes.includes(query.contractType);
      }
      if (query.text) {
        const text = `${entry.displayName} ${entry.shortDescription ?? ''} ${entry.content}`.toLowerCase();
        return text.includes(query.text.toLowerCase());
      }
      return true;
    });
  }

  async getClause(id: string, version?: string): Promise<ClauseLibraryEntry | null> {
    const clause = CLAUSES.find((entry) => entry.id === id && (!version || entry.version === version));
    return clause ?? null;
  }

  async getPlaybookRules(_context: DraftingContext): Promise<PlaybookRule[]> {
    return RULES;
  }

  async getParentContract(id: string): Promise<ContractSnapshot | null> {
    return PARENT_CONTRACTS.get(id) ?? null;
  }

  async resolveTemplate(contractType: DraftingContext['contractType']): Promise<TemplateDescriptor | null> {
    return TEMPLATES.get(contractType) ?? null;
  }
}
