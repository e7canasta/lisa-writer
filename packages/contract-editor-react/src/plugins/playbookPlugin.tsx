import type { ReactEditorPlugin } from '@eigenpal/docx-js-editor/plugin-api';
import type { Conflict, PlaybookEvaluator } from '@lisa-writer/playbook-engine';
import { collectClauseNodes } from '@lisa-writer/contract-extensions';

interface EvaluationItem {
  clauseId: string;
  pos: number;
  states: Array<'pass' | 'warn' | 'fail'>;
  messages: string[];
}

function dominantState(states: Array<'pass' | 'warn' | 'fail'>): 'pass' | 'warn' | 'fail' {
  if (states.includes('fail')) return 'fail';
  if (states.includes('warn')) return 'warn';
  return 'pass';
}

const BADGE_COLORS = {
  pass: '#15803d',
  warn: '#ca8a04',
  fail: '#b91c1c',
};

export function createPlaybookPlugin(
  evaluator: PlaybookEvaluator,
  conflicts: Conflict[]
): ReactEditorPlugin<EvaluationItem[]> {
  return {
    id: 'contract-playbook',
    name: 'Contract Playbook',
    initialize: () => [],
    onStateChange(view) {
      return collectClauseNodes(view.state.doc).map(({ pos, node }) => {
        const clauseId = String(node.attrs.clauseId ?? '');
        const evaluations = evaluator.getClauseEvaluations(clauseId);
        const conflictMessages = conflicts
          .filter((conflict) => conflict.clauseId === clauseId)
          .map((conflict) => conflict.message);

        return {
          clauseId,
          pos,
          states: evaluations.map((evaluation) => evaluation.state).concat(
            conflictMessages.length > 0 ? ['fail'] : []
          ),
          messages: [
            ...evaluations.map((evaluation) => evaluation.message),
            ...conflictMessages,
          ],
        };
      });
    },
    renderOverlay(context, items) {
      return (
        <>
          {items.map((item) => {
            if (item.states.length === 0) return null;
            const coords = context.getCoordinatesForPosition(item.pos + 1);
            if (!coords) return null;
            const state = dominantState(item.states);

            return (
              <div
                key={`playbook-overlay-${item.clauseId}-${item.pos}`}
                style={{
                  position: 'absolute',
                  left: coords.x + 12,
                  top: coords.y - 4,
                  width: 18,
                  height: 18,
                  borderRadius: '50%',
                  display: 'grid',
                  placeItems: 'center',
                  color: '#fff',
                  background: BADGE_COLORS[state],
                  fontSize: 10,
                  fontWeight: 700,
                }}
              >
                {state === 'fail' ? '!' : state === 'warn' ? '·' : '✓'}
              </div>
            );
          })}
        </>
      );
    },
    getSidebarItems(items) {
      return items
        .filter((item) => item.messages.length > 0)
        .map((item) => {
          const state = dominantState(item.states);
          return {
            id: `playbook-${item.clauseId}`,
            anchorPos: item.pos,
            priority: 10,
            render: () => (
              <div style={{ border: '1px solid #d7dde5', background: '#fff', padding: 10, fontSize: 12 }}>
                <strong style={{ display: 'block', marginBottom: 4, color: BADGE_COLORS[state] }}>
                  Playbook {state.toUpperCase()}
                </strong>
                <ul style={{ margin: 0, paddingLeft: 16 }}>
                  {item.messages.map((message, index) => (
                    <li key={`${item.clauseId}-${index}`}>{message}</li>
                  ))}
                </ul>
              </div>
            ),
          };
        });
    },
  };
}
