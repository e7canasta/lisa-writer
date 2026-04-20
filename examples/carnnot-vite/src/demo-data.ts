import type {
  ClauseLibraryEntry,
  ContractSnapshot,
  ContractType,
  DraftingContext,
  PlaybookRule,
} from '@lisa-writer/knowledge-adapter';
import type { ProvenanceOrigin } from '@lisa-writer/contract-extensions';

export type CarnnotCaseId = 'msa' | 'wo' | 'amendment';

export interface DemoClauseDefinition {
  clauseId: string;
  clauseType: string | null;
  displayTitle: string;
  text: string;
  origin: ProvenanceOrigin;
  justification: string;
  derivedFrom?: string;
}

export interface DemoArticleDefinition {
  articleId: string;
  articleNumber: string;
  title: string;
  clauses: DemoClauseDefinition[];
}

export interface DemoCaseDefinition {
  caseId: CarnnotCaseId;
  documentId: string;
  contractType: ContractType;
  label: string;
  fileName: string;
  description: string;
  samplePath: string;
  inspectedBasePath: string;
  parentCaseId?: CarnnotCaseId;
  draftingContext: DraftingContext;
  articles: DemoArticleDefinition[];
}

const counterparty = {
  id: 'supplier-zenchem',
  tier: 'tier_1' as const,
  jurisdiction: 'India',
};

export const carnnotCases: Record<CarnnotCaseId, DemoCaseDefinition> = {
  msa: {
    caseId: 'msa',
    documentId: 'carnnot-msa-2026-001',
    contractType: 'msa',
    label: 'Carnnot MSA',
    fileName: 'carnnot-msa.docx',
    description:
      'Master supply agreement with a tier-1 API supplier covering commercial, GMP and governance baselines.',
    samplePath: '/cases/carnnot-msa.docx',
    inspectedBasePath: '/inspected/msa',
    draftingContext: {
      contractType: 'msa',
      counterparty,
      productLine: {
        id: 'respiratory-api',
        category: 'api_supply',
      },
      governingLaw: 'NY',
      estimatedValue: {
        amount: 4200000,
        currency: 'USD',
        unit: 'tcv',
      },
    },
    articles: [
      {
        articleId: 'msa-commercial',
        articleNumber: '1',
        title: 'Commercial Terms',
        clauses: [
          {
            clauseId: 'msa-payment-001',
            clauseType: 'payment_terms',
            displayTitle: 'Net 30 Payment Terms',
            text: 'Supplier shall submit invoices monthly and Carnnot shall pay undisputed amounts within 30 days of receipt.',
            origin: 'template',
            justification: 'Loaded from the Carnnot API MSA template for tier-1 suppliers.',
            derivedFrom: 'template-msa-commercial-v1',
          },
          {
            clauseId: 'msa-liability-001',
            clauseType: 'liability_cap',
            displayTitle: 'Liability Cap',
            text: 'Supplier total aggregate liability shall not exceed fees paid or payable in the 12 months preceding the claim.',
            origin: 'clause_library',
            justification: 'Inserted from the approved Carnnot cross-border liability library.',
            derivedFrom: 'clause-library-liability-cap-12m',
          },
        ],
      },
      {
        articleId: 'msa-quality',
        articleNumber: '2',
        title: 'Quality and GMP',
        clauses: [
          {
            clauseId: 'msa-change-control-001',
            clauseType: 'change_control',
            displayTitle: 'Change Control',
            text: 'Supplier shall not change site, process, raw material source, validated analytical method or specification without prior written approval from Carnnot and advance notice sufficient for GMP assessment.',
            origin: 'template',
            justification: 'Baseline GMP change-control language from the Carnnot pharma supply template.',
            derivedFrom: 'template-change-control-gmp',
          },
          {
            clauseId: 'msa-audit-001',
            clauseType: 'audit_rights',
            displayTitle: 'Audit Rights',
            text: 'Carnnot may conduct quality and GMP audits on reasonable notice, including review of batch records, deviations and CAPA evidence related to supplied API.',
            origin: 'clause_library',
            justification: 'Selected from the preapproved quality audit clause set for export-facing suppliers.',
            derivedFrom: 'clause-library-gmp-audit',
          },
        ],
      },
      {
        articleId: 'msa-general',
        articleNumber: '3',
        title: 'Term and Governing Law',
        clauses: [
          {
            clauseId: 'msa-term-001',
            clauseType: 'term',
            displayTitle: 'Term',
            text: 'This Agreement will remain in effect for three years and automatically renew for successive 12 month terms unless either party gives 90 days prior written notice.',
            origin: 'template',
            justification: 'Standard renewal mechanism from the Carnnot API relationship template.',
            derivedFrom: 'template-term-12m-renewal',
          },
          {
            clauseId: 'msa-law-001',
            clauseType: 'governing_law',
            displayTitle: 'Governing Law',
            text: 'This Agreement is governed by the laws of New York, excluding conflict of laws rules.',
            origin: 'clause_library',
            justification: 'Approved governing law clause for US-facing API supply chains.',
            derivedFrom: 'clause-library-ny-governing-law',
          },
        ],
      },
    ],
  },
  wo: {
    caseId: 'wo',
    documentId: 'carnnot-wo-2026-014',
    contractType: 'wo',
    label: 'Carnnot WO',
    fileName: 'carnnot-wo.docx',
    description:
      'Work order for micronized budesonide API batches under the MSA, with a deliberate commercial divergence.',
    samplePath: '/cases/carnnot-wo.docx',
    inspectedBasePath: '/inspected/wo',
    parentCaseId: 'msa',
    draftingContext: {
      contractType: 'wo',
      parentContractId: 'carnnot-msa-2026-001',
      counterparty,
      productLine: {
        id: 'budesonide-batch',
        category: 'respiratory_api_batch',
      },
      governingLaw: 'NY',
      estimatedValue: {
        amount: 650000,
        currency: 'USD',
        unit: 'annual',
      },
    },
    articles: [
      {
        articleId: 'wo-scope',
        articleNumber: '1',
        title: 'Scope of Supply',
        clauses: [
          {
            clauseId: 'wo-scope-001',
            clauseType: 'scope',
            displayTitle: 'Batch Scope',
            text: 'Supplier will manufacture and release four validation batches of micronized budesonide API for Carnnot respiratory products during Q3 2026.',
            origin: 'template',
            justification: 'Loaded from the Carnnot work-order scaffold for batch manufacturing programs.',
            derivedFrom: 'template-wo-batch-scope',
          },
        ],
      },
      {
        articleId: 'wo-commercial',
        articleNumber: '2',
        title: 'Commercial Terms',
        clauses: [
          {
            clauseId: 'wo-payment-001',
            clauseType: 'payment_terms',
            displayTitle: 'Temporary 60 Day Payment Terms',
            text: 'Carnnot shall pay undisputed amounts within 60 days of receipt of invoice while the supplier completes line qualification.',
            origin: 'human',
            justification: 'Drafted by Carnnot legal to capture a temporary commercial concession during qualification.',
          },
          {
            clauseId: 'wo-term-001',
            clauseType: 'term',
            displayTitle: '24 Month Auto Renewal',
            text: 'This Work Order will automatically renew for 24 months unless terminated by either party on 60 days written notice.',
            origin: 'template',
            justification: 'Derived from an older long-form work-order template retained for comparison.',
            derivedFrom: 'template-wo-legacy-renewal',
          },
        ],
      },
      {
        articleId: 'wo-governance',
        articleNumber: '3',
        title: 'Governance Alignment',
        clauses: [
          {
            clauseId: 'wo-audit-001',
            clauseType: 'audit_rights',
            displayTitle: 'Audit Rights',
            text: 'Carnnot may conduct quality and GMP audits on reasonable notice, including review of batch records, deviations and CAPA evidence related to supplied API.',
            origin: 'clause_library',
            justification: 'Inherited from the approved GMP audit baseline used across active supplier work orders.',
            derivedFrom: 'clause-library-gmp-audit',
          },
          {
            clauseId: 'wo-law-001',
            clauseType: 'governing_law',
            displayTitle: 'Governing Law',
            text: 'This Agreement is governed by the laws of New York, excluding conflict of laws rules.',
            origin: 'template',
            justification: 'Kept aligned with the master agreement to avoid jurisdiction drift.',
            derivedFrom: 'template-msa-governing-law-reuse',
          },
        ],
      },
    ],
  },
  amendment: {
    caseId: 'amendment',
    documentId: 'carnnot-wo-amendment-2026-003',
    contractType: 'amendment',
    label: 'Carnnot Amendment',
    fileName: 'carnnot-wo-amendment.docx',
    description:
      'Amendment to the work order showing an override path plus an AI-origin quality clause.',
    samplePath: '/cases/carnnot-wo-amendment.docx',
    inspectedBasePath: '/inspected/amendment',
    parentCaseId: 'wo',
    draftingContext: {
      contractType: 'amendment',
      parentContractId: 'carnnot-wo-2026-014',
      counterparty,
      productLine: {
        id: 'budesonide-batch',
        category: 'respiratory_api_batch',
      },
      governingLaw: 'NY',
      estimatedValue: {
        amount: 900000,
        currency: 'USD',
        unit: 'annual',
      },
    },
    articles: [
      {
        articleId: 'amendment-commercial',
        articleNumber: '1',
        title: 'Commercial Override',
        clauses: [
          {
            clauseId: 'amendment-payment-001',
            clauseType: 'payment_terms',
            displayTitle: '75 Day Override',
            text: 'Notwithstanding the Work Order, Carnnot shall pay undisputed amounts within 75 days of receipt while the supplier validates the new spray-drying line.',
            origin: 'human',
            justification: 'Manual amendment draft to record the temporary payment concession during site transfer.',
          },
        ],
      },
      {
        articleId: 'amendment-quality',
        articleNumber: '2',
        title: 'Quality Continuity',
        clauses: [
          {
            clauseId: 'amendment-change-control-001',
            clauseType: 'change_control',
            displayTitle: 'AI Drafted Change Control Reinforcement',
            text: 'Any change to process, site, specification, analytical method or validated equipment involved in the transferred line requires prior written notice, documented impact assessment and Carnnot quality approval before release of commercial batches.',
            origin: 'ai',
            justification: 'AI-assisted draft grounded in Carnnot line-transfer and GMP change-control precedent.',
            derivedFrom: 'precedent-line-transfer-change-control',
          },
          {
            clauseId: 'amendment-law-001',
            clauseType: 'governing_law',
            displayTitle: 'Governing Law',
            text: 'This Agreement is governed by the laws of New York, excluding conflict of laws rules.',
            origin: 'template',
            justification: 'Preserved unchanged from the work order and master agreement baseline.',
            derivedFrom: 'template-msa-governing-law-reuse',
          },
        ],
      },
    ],
  },
};

export const carnnotClauseLibrary: ClauseLibraryEntry[] = [
  {
    id: 'payment_terms_tier1_net30',
    version: '1.0.0',
    clauseType: 'payment_terms',
    displayName: 'Tier-1 API Payment Terms',
    shortDescription: 'Net 30 baseline for regulated API suppliers.',
    content:
      'Supplier shall submit invoices monthly and Carnnot shall pay undisputed amounts within 30 days of receipt.',
    applicability: {
      contractTypes: ['msa', 'wo', 'amendment'],
      supplierTiers: ['tier_1'],
    },
  },
  {
    id: 'gmp_audit_rights',
    version: '1.0.0',
    clauseType: 'audit_rights',
    displayName: 'GMP Audit Rights',
    shortDescription: 'Audit rights for COFEPRIS/FDA export scenarios.',
    content:
      'Carnnot may conduct quality and GMP audits on reasonable notice, including review of batch records, deviations and CAPA evidence related to supplied API.',
    applicability: {
      contractTypes: ['msa', 'wo'],
    },
  },
  {
    id: 'ny_governing_law',
    version: '1.0.0',
    clauseType: 'governing_law',
    displayName: 'New York Governing Law',
    shortDescription: 'US-facing governing law fallback.',
    content: 'This Agreement is governed by the laws of New York, excluding conflict of laws rules.',
    applicability: {
      contractTypes: ['msa', 'wo', 'amendment'],
    },
  },
];

export const carnnotPlaybookRules: PlaybookRule[] = [
  {
    id: 'payment_terms_cap',
    version: '1.0.0',
    name: 'Carnnot API suppliers must stay within the payment cap',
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
    name: 'Governing law must stay aligned with the parent contract',
    clauseType: 'governing_law',
    defaultSeverity: 'fail',
  },
  {
    id: 'auto_renewal_warning',
    version: '1.0.0',
    name: 'Auto-renewals longer than 12 months must warn',
    clauseType: 'term',
    defaultSeverity: 'warn',
  },
];

export const carnnotCaseOrder: CarnnotCaseId[] = ['msa', 'wo', 'amendment'];

export function createContractSnapshot(caseId: CarnnotCaseId): ContractSnapshot {
  const def = carnnotCases[caseId];
  return {
    id: def.documentId,
    contractType: def.contractType,
    governingLaw: def.draftingContext.governingLaw,
    variables: {
      counterparty_id: def.draftingContext.counterparty?.id ?? '',
      product_line: def.draftingContext.productLine?.id ?? '',
    },
    clauses: def.articles.flatMap((article) =>
      article.clauses.map((clause) => ({
        clauseId: clause.clauseId,
        clauseType: clause.clauseType,
        text: clause.text,
      }))
    ),
  };
}
