import type { Node as PMNode } from 'prosemirror-model';

export type ProvenanceOrigin =
  | 'human'
  | 'template'
  | 'clause_library'
  | 'ai'
  | 'external'
  | 'unknown';

export interface ProvenanceSummary {
  origin: ProvenanceOrigin;
  label?: string;
  refId?: string;
  timestamp?: string;
}

export interface ContractSdtAttrs {
  sdtBlock?: boolean;
  sdtType?: string;
  sdtAlias?: string | null;
  sdtTag?: string | null;
  sdtLock?: string | null;
}

export interface ArticleNodeAttrs extends ContractSdtAttrs {
  articleId?: string | null;
  articleNumber?: string | null;
  title?: string | null;
}

export interface ClauseNodeAttrs extends ContractSdtAttrs {
  clauseId?: string | null;
  clauseType?: string | null;
  locked?: boolean;
  inheritedFrom?: string | null;
  provenanceSummary?: ProvenanceSummary | null;
}

export interface ContractNodeLocation<TNode extends PMNode = PMNode> {
  pos: number;
  node: TNode;
}
