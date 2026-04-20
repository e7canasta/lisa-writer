import type { ReactEditorPlugin } from '@eigenpal/docx-js-editor/plugin-api';
import type { ProvenanceStore } from '@lisa-writer/provenance-engine';
import { collectClauseNodes } from '@lisa-writer/contract-extensions';

const ORIGIN_COLORS: Record<string, string> = {
  human: '#2563eb',
  template: '#6b7280',
  clause_library: '#c47f00',
  ai: '#7c3aed',
  external: '#b91c1c',
  unknown: '#9ca3af',
};

interface ProvenanceItem {
  clauseId: string;
  pos: number;
  origin: string;
  label?: string;
}

export function createProvenancePlugin(store: ProvenanceStore): ReactEditorPlugin<ProvenanceItem[]> {
  return {
    id: 'contract-provenance',
    name: 'Contract Provenance',
    initialize: () => [],
    onStateChange(view) {
      return collectClauseNodes(view.state.doc).map(({ pos, node }) => {
        const clauseId = String(node.attrs.clauseId ?? '');
        const projection = clauseId ? store.project(clauseId) : null;
        return {
          clauseId,
          pos,
          origin: projection?.summary.origin ?? 'unknown',
          label: projection?.latestJustification ?? projection?.summary.label,
        };
      });
    },
    renderOverlay(context, items) {
      return (
        <>
          {items.map((item) => {
            const coords = context.getCoordinatesForPosition(item.pos + 1);
            if (!coords) return null;

            return (
              <div
                key={`prov-overlay-${item.clauseId}-${item.pos}`}
                style={{
                  position: 'absolute',
                  left: coords.x - 14,
                  top: coords.y,
                  width: 4,
                  height: Math.max(coords.height, 24),
                  background: ORIGIN_COLORS[item.origin] ?? ORIGIN_COLORS.unknown,
                  borderRadius: 999,
                  opacity: 0.8,
                }}
              />
            );
          })}
        </>
      );
    },
    getSidebarItems(items) {
      return items.map((item) => ({
        id: `provenance-${item.clauseId}`,
        anchorPos: item.pos,
        priority: -10,
        render: () => (
          <div style={{ border: '1px solid #d7dde5', background: '#fff', padding: 10, fontSize: 12 }}>
            <strong style={{ display: 'block', marginBottom: 4 }}>Origin</strong>
            <div style={{ color: ORIGIN_COLORS[item.origin] ?? ORIGIN_COLORS.unknown }}>{item.origin}</div>
            {item.label ? <div style={{ marginTop: 6, color: '#4b5563' }}>{item.label}</div> : null}
          </div>
        ),
      }));
    },
  };
}
