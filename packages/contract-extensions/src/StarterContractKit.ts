import type { AnyExtension } from '@eigenpal/docx-core/prosemirror/extensions/types';
import { ArticleExtension } from './extensions/ArticleExtension';
import { BindingMark } from './extensions/BindingMark';
import { ClauseExtension } from './extensions/ClauseExtension';
import { ConstraintRefMark } from './extensions/ConstraintRefMark';
import { ContractDocExtension } from './extensions/ContractDocExtension';
import { ProvenanceMark } from './extensions/ProvenanceMark';
import { ContractIdAssignmentExtension } from './plugins/IdAssignmentPlugin';

export function createStarterContractKit(): AnyExtension[] {
  return [
    ArticleExtension(),
    ClauseExtension(),
    ProvenanceMark(),
    BindingMark(),
    ConstraintRefMark(),
    ContractIdAssignmentExtension(),
    ContractDocExtension(),
  ];
}
