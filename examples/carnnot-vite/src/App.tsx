import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { parseDocx } from '@eigenpal/docx-js-editor';
import {
  ContractEditorShell,
  type ContractEditorShellRef,
} from '@lisa-writer/contract-editor-react';
import type { Document } from '@eigenpal/docx-core/types/document';
import { CarnnotDemoKnowledgeAdapter } from './CarnnotDemoKnowledgeAdapter';
import { carnnotCaseOrder, carnnotCases, type CarnnotCaseId } from './demo-data';

function useResponsiveZoom(): number {
  const calculate = () => {
    const pageWidth = 816 + 64;
    const viewportWidth = window.innerWidth - 80;
    if (viewportWidth < pageWidth) {
      return Math.max(0.45, Math.floor((viewportWidth / pageWidth) * 20) / 20);
    }
    return 1;
  };

  const [zoom, setZoom] = useState(() => calculate());

  useEffect(() => {
    const onResize = () => setZoom(calculate());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return zoom;
}

function downloadDocx(fileName: string, buffer: ArrayBuffer): void {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function App() {
  const shellRef = useRef<ContractEditorShellRef>(null);
  const reimportInputRef = useRef<HTMLInputElement>(null);
  const adapter = useMemo(() => new CarnnotDemoKnowledgeAdapter(), []);
  const initialZoom = useResponsiveZoom();

  const [selectedCaseId, setSelectedCaseId] = useState<CarnnotCaseId>('msa');
  const [document, setDocument] = useState<Document | null>(null);
  const [status, setStatus] = useState('Loading bundled sample...');
  const [isBusy, setIsBusy] = useState(false);

  const currentCase = carnnotCases[selectedCaseId];

  const loadBundledCase = useCallback(async (caseId: CarnnotCaseId, message?: string) => {
    setIsBusy(true);
    try {
      const caseDef = carnnotCases[caseId];
      const response = await fetch(caseDef.samplePath);
      if (!response.ok) {
        throw new Error(`Unable to fetch ${caseDef.fileName}`);
      }

      const buffer = await response.arrayBuffer();
      const parsed = await parseDocx(buffer, { preloadFonts: false });
      setSelectedCaseId(caseId);
      setDocument(parsed);
      setStatus(message ?? `Loaded ${caseDef.label}.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Failed to load bundled sample.');
    } finally {
      setIsBusy(false);
    }
  }, []);

  useEffect(() => {
    void loadBundledCase('msa');
  }, [loadBundledCase]);

  const handleSave = useCallback(async () => {
    if (!shellRef.current) return;

    setIsBusy(true);
    try {
      const buffer = await shellRef.current.save({ selective: false });
      if (!buffer) {
        setStatus('Save did not return a DOCX buffer.');
        return;
      }

      downloadDocx(currentCase.fileName, buffer);
      setStatus(`Saved ${currentCase.fileName}. Edit it in Word and reimport it to inspect drift handling.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Failed to save DOCX.');
    } finally {
      setIsBusy(false);
    }
  }, [currentCase.fileName]);

  const handleReimport = useCallback(async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsBusy(true);
    try {
      const parsed = await parseDocx(await file.arrayBuffer(), { preloadFonts: false });
      setDocument(parsed);
      setStatus(
        `Reimported ${file.name}. If Word changed clause text but preserved the embedded graph, the shell should mark drift as external.`
      );
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Failed to reimport DOCX.');
    } finally {
      event.target.value = '';
      setIsBusy(false);
    }
  }, []);

  const inspectorLinks = [
    {
      label: 'document.xml',
      href: `${currentCase.inspectedBasePath}/word/document.xml`,
    },
    {
      label: 'contractGraph.xml',
      href: `${currentCase.inspectedBasePath}/customXml/contractGraph.xml`,
    },
    {
      label: '[Content_Types].xml',
      href: `${currentCase.inspectedBasePath}/[Content_Types].xml`,
    },
    {
      label: 'document rels',
      href: `${currentCase.inspectedBasePath}/word/_rels/document.xml.rels`,
    },
  ];

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header__intro">
          <div className="eyebrow">Carnnot Pharma ICP</div>
          <h1>Carnnot Contract Round-Trip Demo</h1>
          <p>
            Open the bundled MSA, WO and Amendment, edit them clause-by-clause, save a DOCX,
            modify it in Word, and reimport it without losing what the editor knows.
          </p>
        </div>

        <div className="app-header__controls">
          <div className="case-tabs" role="tablist" aria-label="Carnnot demo cases">
            {carnnotCaseOrder.map((caseId) => {
              const caseDef = carnnotCases[caseId];
              return (
                <button
                  key={caseId}
                  type="button"
                  className={caseId === selectedCaseId ? 'case-tab case-tab--active' : 'case-tab'}
                  onClick={() => void loadBundledCase(caseId)}
                  disabled={isBusy}
                >
                  {caseDef.label}
                </button>
              );
            })}
          </div>

          <div className="action-row">
            <button type="button" className="primary-button" onClick={() => void loadBundledCase(selectedCaseId)}>
              Open Sample
            </button>
            <button type="button" className="secondary-button" onClick={handleSave} disabled={!document || isBusy}>
              Save .docx
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => reimportInputRef.current?.click()}
              disabled={isBusy}
            >
              Reimport Edited .docx
            </button>
            <button
              type="button"
              className="ghost-button"
              onClick={() => void loadBundledCase(selectedCaseId, `Reset ${currentCase.label} to the bundled sample.`)}
              disabled={isBusy}
            >
              Reset Case
            </button>
            <input
              ref={reimportInputRef}
              type="file"
              accept=".docx"
              onChange={handleReimport}
              hidden
            />
          </div>
        </div>
      </header>

      <div className="meta-strip">
        <div>
          <strong>{currentCase.label}</strong>
          <span>{currentCase.description}</span>
        </div>
        <div className="meta-strip__status">{status}</div>
      </div>

      <main className="workspace">
        <aside className="side-panel">
          <section className="side-card">
            <h2>Scenario</h2>
            <ul>
              <li>MSA establishes the commercial and GMP baseline with the API supplier.</li>
              <li>WO intentionally diverges on payment terms and auto-renewal to trigger playbook feedback.</li>
              <li>Amendment overrides the WO and carries an AI-origin quality clause for provenance contrast.</li>
            </ul>
          </section>

          <section className="side-card">
            <h2>Inspect XML</h2>
            <p>These snapshots come from the bundled sample currently selected.</p>
            <div className="link-list">
              {inspectorLinks.map((link) => (
                <a key={link.href} href={link.href} target="_blank" rel="noreferrer">
                  {link.label}
                </a>
              ))}
            </div>
          </section>

          <section className="side-card">
            <h2>Round-trip exercise</h2>
            <ol>
              <li>Open one of the bundled contracts.</li>
              <li>Edit or insert clauses inside the shell.</li>
              <li>Save the DOCX, change it in Word, then reimport it here.</li>
              <li>Verify provenance stays attached and external drift becomes visible instead of corrupting the graph.</li>
            </ol>
          </section>
        </aside>

        <section className="editor-stage">
          {document ? (
            <ContractEditorShell
              key={selectedCaseId}
              ref={shellRef}
              document={document}
              draftingContext={currentCase.draftingContext}
              knowledgeAdapter={adapter}
              author="Carnnot Legal Lab"
              documentName={currentCase.fileName}
              documentNameEditable={false}
              initialZoom={initialZoom}
              showRuler
              showZoomControl
              showPrintButton={false}
            />
          ) : (
            <div className="empty-stage">Loading Carnnot sample...</div>
          )}
        </section>
      </main>
    </div>
  );
}
