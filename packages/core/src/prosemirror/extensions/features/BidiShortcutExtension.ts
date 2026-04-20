/**
 * Bidi Shortcut Extension — Ctrl/Cmd+Left Shift → LTR, Ctrl/Cmd+Right Shift → RTL
 *
 * Uses KeyboardEvent.code to distinguish ShiftLeft vs ShiftRight,
 * matching the standard Google Docs shortcut behavior.
 *
 * Priority: High (50) — should intercept before other keymaps
 */

import { Plugin } from 'prosemirror-state';
import { createExtension } from '../create';
import { Priority } from '../types';
import type { ExtensionRuntime, ExtensionContext } from '../types';

function setParagraphBidi(bidi: boolean | null) {
  return (state: import('prosemirror-state').EditorState, dispatch?: (tr: import('prosemirror-state').Transaction) => void) => {
    const { $from, $to } = state.selection;

    if (!dispatch) return true;

    let tr = state.tr;
    const seen = new Set<number>();

    state.doc.nodesBetween($from.pos, $to.pos, (node, pos) => {
      if (node.type.name === 'paragraph' && !seen.has(pos)) {
        seen.add(pos);
        tr = tr.setNodeMarkup(pos, undefined, {
          ...node.attrs,
          bidi,
        });
      }
    });

    dispatch(tr.scrollIntoView());
    return true;
  };
}

export const BidiShortcutExtension = createExtension({
  name: 'bidiShortcut',
  priority: Priority.High,
  onSchemaReady(_ctx: ExtensionContext): ExtensionRuntime {
    const setLtr = setParagraphBidi(null);
    const setRtl = setParagraphBidi(true);

    return {
      plugins: [
        new Plugin({
          props: {
            handleKeyDown(view, event) {
              // Only trigger on Shift key press while Ctrl (Win/Linux) or Cmd (Mac) is held
              if (event.key !== 'Shift') return false;
              const isMod = event.metaKey || event.ctrlKey;
              if (!isMod) return false;

              if (event.code === 'ShiftLeft') {
                event.preventDefault();
                setLtr(view.state, view.dispatch);
                return true;
              }
              if (event.code === 'ShiftRight') {
                event.preventDefault();
                setRtl(view.state, view.dispatch);
                return true;
              }
              return false;
            },
          },
        }),
      ],
    };
  },
});
