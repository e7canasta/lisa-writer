import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { DocxEditor, type DocxEditorProps, type DocxEditorRef } from '@eigenpal/docx-js-editor';
import { PluginHost } from '@eigenpal/docx-js-editor/plugin-api';
import type {
  BlockContent,
  Document,
  Hyperlink,
  ParagraphContent,
  Run,
  RunContent,
} from '@eigenpal/docx-core/types/document';
import { createStarterContractKit, createStableId } from '@lisa-writer/contract-extensions';
import {
  type ClauseLibraryEntry,
  type IKnowledgeAdapter,
  MockKnowledgeAdapter,
} from '@lisa-writer/knowledge-adapter';
import {
  ConflictDetector,
  PlaybookEvaluator,
  type ClauseSnapshot,
  type Conflict,
  type ContractContext,
} from '@lisa-writer/playbook-engine';
import {
  CustomXmlPartBridge,
  DriftDetector,
  ProvenanceStore,
  type Actor,
  hashText,
} from '@lisa-writer/provenance-engine';
import { ClauseLibraryDrawer } from './components/ClauseLibraryDrawer';
import { HealthIndicator } from './components/HealthIndicator';
import { createPlaybookPlugin } from './plugins/playbookPlugin';
import { createProvenancePlugin } from './plugins/provenancePlugin';

const SYSTEM_ACTOR: Actor = {
  id: 'contract-editor-shell',
  kind: 'system',
  name: 'Contract Editor Shell',
};

const EXTERNAL_IMPORT_ACTOR: Actor = {
  id: 'contract-editor-shell.external-import',
  kind: 'system',
  name: 'External DOCX Reimport',
};

export interface ContractEditorShellProps
  extends Omit<DocxEditorProps, 'extensions' | 'beforeSave' | 'onChange' | 'renderTitleBarRight'> {
  draftingContext: ContractContext;
  knowledgeAdapter?: IKnowledgeAdapter;
  onContractChange?: (document: Document) => void;
}

export type ContractEditorShellRef = DocxEditorRef;

interface ClauseRecord extends ClauseSnapshot {
  origin: string;
}

function getRunContentText(runContent: RunContent): string {
  return 'text' in runContent ? runContent.text ?? '' : '';
}

function getRunText(run: Run): string {
  return run.content.map(getRunContentText).join('');
}

function getHyperlinkText(hyperlink: Hyperlink): string {
  return hyperlink.children.map((child) => (child.type === 'run' ? getRunText(child) : '')).join('');
}

function getParagraphText(content: ParagraphContent[]): string {
  return content
    .map((item) => {
      switch (item.type) {
        case 'run':
          return getRunText(item);
        case 'hyperlink':
          return getHyperlinkText(item);
        default:
          return '';
      }
    })
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getBlockText(blocks: BlockContent[]): string {
  return blocks
    .map((block) => {
      if (block.type === 'paragraph') return getParagraphText(block.content);
      if (block.type === 'table') {
        return block.rows
          .flatMap((row) => row.cells.map((cell) => getBlockText(cell.content)))
          .join(' ');
      }
      if (block.type === 'blockSdt') return getBlockText(block.content);
      return '';
    })
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function collectClausesFromBlocks(blocks: BlockContent[]): ClauseRecord[] {
  const clauses: ClauseRecord[] = [];

  for (const block of blocks) {
    if (block.type === 'blockSdt') {
      if (block.properties.tag?.startsWith('clause:')) {
        const clauseId = block.properties.tag.split(':', 2)[1] ?? createStableId();
        const metadata = (block.metadata ?? {}) as Record<string, unknown>;
        const provenanceSummary =
          metadata.provenanceSummary && typeof metadata.provenanceSummary === 'object'
            ? (metadata.provenanceSummary as { origin?: string })
            : null;

        clauses.push({
          clauseId,
          clauseType:
            typeof metadata.clauseType === 'string'
              ? metadata.clauseType
              : block.properties.alias ?? null,
          text: getBlockText(block.content),
          hasJustification: false,
          origin: provenanceSummary?.origin ?? 'unknown',
        });
      }

      clauses.push(...collectClausesFromBlocks(block.content));
    }
  }

  return clauses;
}

function syncProvenanceFromDocument(document: Document, store: ProvenanceStore): void {
  for (const clause of collectClausesFromBlocks(document.package.document.content)) {
    const projection = store.project(clause.clauseId);
    const currentHash = hashText(clause.text);

    if (projection.history.length === 0) {
      store.append({
        id: createStableId(),
        kind: 'clause_inserted',
        clauseId: clause.clauseId,
        at: new Date().toISOString(),
        actor: SYSTEM_ACTOR,
        origin:
          (projection.origin !== 'unknown' ? projection.origin : clause.origin) as
            | 'human'
            | 'template'
            | 'clause_library'
            | 'ai'
            | 'external'
            | 'unknown',
        contentHash: currentHash,
      });
      continue;
    }

    if (projection.latestHash !== currentHash) {
      store.append({
        id: createStableId(),
        kind: 'clause_edited',
        clauseId: clause.clauseId,
        at: new Date().toISOString(),
        actor: SYSTEM_ACTOR,
        beforeHash: projection.latestHash,
        afterHash: currentHash,
      });
    }
  }
}

export const ContractEditorShell = forwardRef<ContractEditorShellRef, ContractEditorShellProps>(
function ContractEditorShell(
  {
    draftingContext,
    knowledgeAdapter: providedAdapter,
    document: initialDocument,
    onContractChange,
    ...editorProps
  }: ContractEditorShellProps,
  ref
) {
  const editorRef = useRef<DocxEditorRef>(null);
  const bridge = useMemo(() => new CustomXmlPartBridge(), []);
  const driftDetector = useMemo(() => new DriftDetector(), []);
  const extensions = useMemo(() => createStarterContractKit(), []);
  const provenanceStore = useMemo(() => new ProvenanceStore(), []);
  const knowledgeAdapter = useMemo(() => providedAdapter ?? new MockKnowledgeAdapter(), [providedAdapter]);
  const playbookEvaluator = useMemo(() => new PlaybookEvaluator(), []);
  const conflictDetector = useMemo(() => new ConflictDetector(), []);

  const provenanceSnapshot = useSyncExternalStore(
    provenanceStore.subscribe,
    provenanceStore.getSnapshot
  );
  const evaluatorSnapshot = useSyncExternalStore(
    playbookEvaluator.subscribe,
    playbookEvaluator.getSnapshot
  );

  const [currentDocument, setCurrentDocument] = useState<Document | null>(initialDocument ?? null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [librarySearch, setLibrarySearch] = useState('');
  const [libraryResults, setLibraryResults] = useState<ClauseLibraryEntry[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [parentContract, setParentContract] = useState<ContractContext['parentContract']>(null);
  const [conflicts, setConflicts] = useState<Conflict[]>([]);

  useImperativeHandle(
    ref,
    () => ({
      getAgent: () => editorRef.current?.getAgent() ?? null,
      getDocument: () => editorRef.current?.getDocument() ?? currentDocument,
      getEditorRef: () => editorRef.current?.getEditorRef() ?? null,
      save: async (options) => editorRef.current?.save(options) ?? null,
      setZoom: (zoom) => editorRef.current?.setZoom(zoom),
      getZoom: () => editorRef.current?.getZoom() ?? 1,
      focus: () => editorRef.current?.focus(),
      getCurrentPage: () => editorRef.current?.getCurrentPage() ?? 1,
      getTotalPages: () => editorRef.current?.getTotalPages() ?? 0,
      scrollToPage: (pageNumber) => editorRef.current?.scrollToPage(pageNumber),
      openPrintPreview: () => editorRef.current?.openPrintPreview(),
      print: () => editorRef.current?.print(),
      loadDocument: (document) => {
        setCurrentDocument(document);
        editorRef.current?.loadDocument(document);
      },
      loadDocumentBuffer: async (buffer) => {
        await editorRef.current?.loadDocumentBuffer(buffer);
        setCurrentDocument(editorRef.current?.getDocument() ?? null);
      },
    }),
    [currentDocument]
  );

  useEffect(() => {
    setCurrentDocument(initialDocument ?? null);

    if (!initialDocument) {
      provenanceStore.replaceLog([]);
      return;
    }

    const importedLog = bridge.readLogFromDocument(initialDocument);
    provenanceStore.replaceLog(importedLog);

    if (importedLog.length > 0) {
      driftDetector.scanClauses(
        collectClausesFromBlocks(initialDocument.package.document.content),
        provenanceStore,
        EXTERNAL_IMPORT_ACTOR
      );
    }
  }, [bridge, driftDetector, initialDocument, provenanceStore]);

  useEffect(() => {
    let cancelled = false;

    async function loadContext(): Promise<void> {
      const [rules, parent] = await Promise.all([
        knowledgeAdapter.getPlaybookRules(draftingContext),
        draftingContext.parentContractId
          ? knowledgeAdapter.getParentContract(draftingContext.parentContractId)
          : Promise.resolve(null),
      ]);

      if (cancelled) return;
      playbookEvaluator.setRules(rules);
      setParentContract(parent);
    }

    void loadContext();

    return () => {
      cancelled = true;
    };
  }, [draftingContext, knowledgeAdapter, playbookEvaluator]);

  useEffect(() => {
    let cancelled = false;

    async function loadClauseLibrary(): Promise<void> {
      setLibraryLoading(true);
      try {
        const clauses = await knowledgeAdapter.searchClauses({ text: librarySearch, contractType: draftingContext.contractType });
        if (!cancelled) {
          setLibraryResults(clauses);
        }
      } finally {
        if (!cancelled) setLibraryLoading(false);
      }
    }

    void loadClauseLibrary();

    return () => {
      cancelled = true;
    };
  }, [draftingContext.contractType, knowledgeAdapter, librarySearch]);

  useEffect(() => {
    if (!currentDocument) return;

    syncProvenanceFromDocument(currentDocument, provenanceStore);
    const clauses = collectClausesFromBlocks(currentDocument.package.document.content);
    playbookEvaluator.evaluateDocument(clauses, {
      ...draftingContext,
      parentContract,
    });
    setConflicts(conflictDetector.detectConflicts(clauses, parentContract ?? null));
  }, [conflictDetector, currentDocument, draftingContext, parentContract, playbookEvaluator, provenanceStore]);

  const healthCounts = useMemo(() => {
    const evaluations = Object.values(evaluatorSnapshot.evaluationsByClause).flat();
    return {
      pass: evaluations.filter((evaluation) => evaluation.state === 'pass').length,
      warn: evaluations.filter((evaluation) => evaluation.state === 'warn').length,
      fail:
        evaluations.filter((evaluation) => evaluation.state === 'fail').length + conflicts.length,
    };
  }, [conflicts.length, evaluatorSnapshot.evaluationsByClause]);

  const plugins = useMemo(
    () => [
      createProvenancePlugin(provenanceStore),
      createPlaybookPlugin(playbookEvaluator, conflicts),
    ],
    [conflicts, playbookEvaluator, provenanceSnapshot.version, provenanceStore]
  );

  const handleInsertClause = useCallback(
    (entry: ClauseLibraryEntry) => {
      const view = editorRef.current?.getEditorRef()?.getView();
      if (!view) return;

      const clauseType = view.state.schema.nodes.clause;
      const paragraphType = view.state.schema.nodes.paragraph;
      if (!clauseType || !paragraphType) return;

      const attrs = {
        clauseId: createStableId(),
        clauseType: entry.clauseType,
        provenanceSummary: {
          origin: 'clause_library',
          label: entry.displayName,
        },
        sdtAlias: entry.clauseType,
      };

      const textNode = view.state.schema.text(entry.content);
      const paragraphNode = paragraphType.create(null, textNode);
      const clauseNode = clauseType.create(attrs, [paragraphNode]);
      const insertPos = view.state.doc.content.size;

      view.dispatch(view.state.tr.insert(insertPos, clauseNode).scrollIntoView());

      provenanceStore.append({
        id: createStableId(),
        kind: 'clause_inserted',
        clauseId: attrs.clauseId,
        at: new Date().toISOString(),
        actor: SYSTEM_ACTOR,
        origin: 'clause_library',
        derivedFrom: entry.id,
        contentHash: hashText(entry.content),
      });

      setLibraryOpen(false);
    },
    [provenanceStore]
  );

  const handleDocumentChange = useCallback(
    (document: Document) => {
      setCurrentDocument(document);
      onContractChange?.(document);
    },
    [onContractChange]
  );

  const beforeSave = useCallback(
    (document: Document) => bridge.writeLogToDocument(document, provenanceStore.exportLog()),
    [bridge, provenanceStore]
  );

  return (
    <div style={{ display: 'flex', minHeight: '100%', height: '100%', background: '#f4f1e8' }}>
      <ClauseLibraryDrawer
        open={libraryOpen}
        search={librarySearch}
        loading={libraryLoading}
        clauses={libraryResults}
        onSearchChange={setLibrarySearch}
        onInsert={handleInsertClause}
        onClose={() => setLibraryOpen(false)}
      />
      <div style={{ flex: 1, minWidth: 0 }}>
        <PluginHost plugins={plugins}>
          <DocxEditor
            {...editorProps}
            ref={editorRef}
            document={currentDocument ?? initialDocument}
            onChange={handleDocumentChange}
            beforeSave={beforeSave}
            extensions={extensions}
            renderTitleBarRight={() => (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <HealthIndicator
                  passCount={healthCounts.pass}
                  warnCount={healthCounts.warn}
                  failCount={healthCounts.fail}
                />
                <button type="button" onClick={() => setLibraryOpen((current) => !current)}>
                  {libraryOpen ? 'Hide Library' : 'Open Library'}
                </button>
              </div>
            )}
          />
        </PluginHost>
      </div>
    </div>
  );
});
