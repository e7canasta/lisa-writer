import { Plugin, PluginKey } from 'prosemirror-state';
import { createExtension } from '@eigenpal/docx-core/prosemirror/extensions/create';
import { normalizeContractNodeAttrs } from '../utils';

export const contractIdAssignmentPluginKey = 'contractIdAssignment';

export const ContractIdAssignmentExtension = createExtension({
  name: 'contractIdAssignment',
  onSchemaReady() {
    return {
      plugins: [
        new Plugin({
          key: new PluginKey(contractIdAssignmentPluginKey),
          appendTransaction(transactions, _oldState, newState) {
            if (!transactions.some((tr) => tr.docChanged)) return null;

            const tr = newState.tr;
            let changed = false;

            newState.doc.descendants((node, pos) => {
              if (node.type.name !== 'article' && node.type.name !== 'clause') return;

              const nextAttrs = normalizeContractNodeAttrs(
                node.type.name,
                node.attrs as Record<string, unknown>
              );

              const hasChanges = Object.entries(nextAttrs).some(
                ([key, value]) => (node.attrs as Record<string, unknown>)[key] !== value
              );

              if (!hasChanges) return;

              tr.setNodeMarkup(pos, undefined, nextAttrs, node.marks);
              changed = true;
            });

            return changed ? tr : null;
          },
        }),
      ],
    };
  },
});
