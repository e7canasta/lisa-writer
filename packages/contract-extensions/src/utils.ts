import type { Node as PMNode } from 'prosemirror-model';
import type { ArticleNodeAttrs, ClauseNodeAttrs } from './types';

export function createStableId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return `lw-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
}

export function buildSdtTag(kind: 'article' | 'clause', id: string): string {
  return `${kind}:${id}`;
}

export function normalizeArticleAttrs(
  attrs: ArticleNodeAttrs | Record<string, unknown>
): ArticleNodeAttrs {
  const articleId = typeof attrs.articleId === 'string' && attrs.articleId ? attrs.articleId : createStableId();
  return {
    ...(attrs as ArticleNodeAttrs),
    articleId,
    sdtBlock: true,
    sdtType: typeof attrs.sdtType === 'string' ? attrs.sdtType : 'group',
    sdtTag: typeof attrs.sdtTag === 'string' && attrs.sdtTag ? attrs.sdtTag : buildSdtTag('article', articleId),
  };
}

export function normalizeClauseAttrs(
  attrs: ClauseNodeAttrs | Record<string, unknown>
): ClauseNodeAttrs {
  const clauseId = typeof attrs.clauseId === 'string' && attrs.clauseId ? attrs.clauseId : createStableId();
  return {
    ...(attrs as ClauseNodeAttrs),
    clauseId,
    sdtBlock: true,
    sdtType: typeof attrs.sdtType === 'string' ? attrs.sdtType : 'group',
    sdtTag: typeof attrs.sdtTag === 'string' && attrs.sdtTag ? attrs.sdtTag : buildSdtTag('clause', clauseId),
    sdtLock:
      typeof attrs.sdtLock === 'string'
        ? attrs.sdtLock
        : (attrs as ClauseNodeAttrs).locked
          ? 'contentLocked'
          : null,
  };
}

export function normalizeContractNodeAttrs(
  nodeType: 'article' | 'clause',
  attrs: Record<string, unknown>
): ArticleNodeAttrs | ClauseNodeAttrs {
  return nodeType === 'article' ? normalizeArticleAttrs(attrs) : normalizeClauseAttrs(attrs);
}

export function collectClauseNodes(doc: PMNode): Array<{ pos: number; node: PMNode }> {
  const clauses: Array<{ pos: number; node: PMNode }> = [];

  doc.descendants((node, pos) => {
    if (node.type.name === 'clause') {
      clauses.push({ pos, node });
    }
  });

  return clauses;
}

export function findClauseNodeById(doc: PMNode, clauseId: string): { pos: number; node: PMNode } | null {
  for (const clause of collectClauseNodes(doc)) {
    if ((clause.node.attrs as ClauseNodeAttrs).clauseId === clauseId) {
      return clause;
    }
  }

  return null;
}

export function getClauseText(node: PMNode): string {
  return node.textBetween(0, node.content.size, ' ', ' ').replace(/\s+/g, ' ').trim();
}
