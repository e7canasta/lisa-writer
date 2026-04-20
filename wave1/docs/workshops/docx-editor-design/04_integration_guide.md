# docx-editor — Guía de Integración, Extensión y Customización

> **Audiencia:** Desarrolladores que integran, extienden o customizan `@eigenpal/docx-editor`  
> **Nivel:** Intermedio-Avanzado

---

## 1. Mapa de Puntos de Extensión

El sistema expone **cuatro capas** de extensibilidad. Elegí la correcta según tu caso de uso:

```mermaid
graph TB
  subgraph LAYER1["① Props y Ref API<br/>(Integración básica)"]
    P1["documentBuffer / document"]
    P2["onChange / onError callbacks"]
    P3["mode / author / readOnly"]
    P4["ref.save() / ref.getDocument()"]
  end

  subgraph LAYER2["② React Plugins<br/>(UI Extensions)"]
    P5["ReactEditorPlugin interface"]
    P6["renderPanel() — sidebar"]
    P7["renderOverlay() — overlay canvas"]
    P8["PluginHost wrapper"]
  end

  subgraph LAYER3["③ ProseMirror Extensions<br/>(Editing Behavior)"]
    P9["NodeExtension — nuevos tipos de bloque"]
    P10["MarkExtension — nuevo formato inline"]
    P11["FeatureExtension — comandos y keymaps"]
    P12["ExtensionManager — StarterKit custom"]
  end

  subgraph LAYER4["④ DocumentAgent API<br/>(Automatización / AI)"]
    P13["createDocumentAgent()"]
    P14["addComment / suggestChange"]
    P15["getText / getParagraphs"]
    P16["headless save()"]
  end

  LAYER1 --> LAYER2 --> LAYER3 --> LAYER4

  style LAYER1 fill:#e3f2fd,stroke:#1976D2
  style LAYER2 fill:#e8f5e9,stroke:#388E3C
  style LAYER3 fill:#fff3e0,stroke:#F57C00
  style LAYER4 fill:#f3e5f5,stroke:#7B1FA2
```

---

## 2. Integración Básica — Props y Ref API

### 2.1 Instalación

```bash
npm install @eigenpal/docx-js-editor
# Peer deps:
npm install react react-dom
```

### 2.2 Integración Mínima

```tsx
import { DocxEditor } from '@eigenpal/docx-js-editor';
import '@eigenpal/docx-js-editor/styles.css';

function App() {
  return (
    <DocxEditor
      documentBuffer={myArrayBuffer}
      author="María García"
      mode="editing"
    />
  );
}
```

### 2.3 Integración Completa con Ref API

```tsx
import { useRef, useState, useCallback } from 'react';
import { DocxEditor, type DocxEditorRef, createEmptyDocument } from '@eigenpal/docx-js-editor';

export function FullEditor() {
  const editorRef = useRef<DocxEditorRef>(null);
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(null);
  const [mode, setMode] = useState<'editing' | 'suggesting' | 'viewing'>('editing');

  // Cargar desde File API
  const handleFileLoad = useCallback(async (file: File) => {
    setBuffer(await file.arrayBuffer());
  }, []);

  // Guardar y descargar
  const handleSave = useCallback(async () => {
    const output = await editorRef.current?.save();
    if (!output) return;
    const url = URL.createObjectURL(new Blob([output], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    }));
    Object.assign(document.createElement('a'), { href: url, download: 'doc.docx' }).click();
    URL.revokeObjectURL(url);
  }, []);

  // Callback en cambio — guardar en estado externo o backend
  const handleChange = useCallback(async (doc: Document) => {
    // Serializar a ArrayBuffer para auto-save
    const output = await editorRef.current?.save();
    if (output) myBackend.autoSave(output);
  }, []);

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div>
        <input type="file" accept=".docx" onChange={e => handleFileLoad(e.target.files![0])} />
        <button onClick={() => setMode('editing')}>Edit</button>
        <button onClick={() => setMode('suggesting')}>Suggest</button>
        <button onClick={() => setMode('viewing')}>View</button>
        <button onClick={handleSave}>Save</button>
      </div>
      <DocxEditor
        ref={editorRef}
        documentBuffer={buffer ?? undefined}
        document={buffer ? undefined : createEmptyDocument()}
        author="María García"
        mode={mode}
        showToolbar
        showRuler
        showZoomControl
        onChange={handleChange}
        onError={console.error}
        style={{ flex: 1 }}
      />
    </div>
  );
}
```

### 2.4 Integración con Next.js

```tsx
// app/components/Editor.tsx
'use client';
// El editor es 100% client-side — siempre 'use client'

import dynamic from 'next/dynamic';

// Importar dinámicamente para evitar SSR
const DocxEditor = dynamic(
  () => import('@eigenpal/docx-js-editor').then(m => m.DocxEditor),
  { ssr: false, loading: () => <div>Cargando editor...</div> }
);

export default function EditorPage() {
  return <DocxEditor documentBuffer={...} />;
}
```

---

## 3. React Plugins — Extensiones de UI

Los React Plugins permiten agregar paneles laterales, overlays y controles custom sin modificar el core.

### 3.1 Arquitectura del Plugin System

```mermaid
sequenceDiagram
  participant APP as App Host
  participant PH as PluginHost
  participant PLM as PluginLifecycleManager
  participant PLUGIN as Custom Plugin
  participant EDITOR as DocxEditor

  APP->>PH: <PluginHost plugins={[myPlugin]}>
  PH->>PLM: initialize(plugins, editorView)
  PLM->>PLUGIN: plugin.initialize(editorView)
  PLUGIN-->>PLM: initialState

  loop En cada interacción (input, click, transaction)
    PH->>PLM: updateStates(editorView)
    PLM->>PLUGIN: plugin.onStateChange(editorView)
    PLUGIN-->>PLM: newState | undefined
    PLM-->>PH: snapshot actualizado
    PH->>PH: re-render panels + overlays
  end

  APP->>PH: unmount
  PH->>PLM: destroy()
  PLM->>PLUGIN: plugin.destroy()
```

### 3.2 Interface ReactEditorPlugin

```typescript
interface ReactEditorPlugin<TState = unknown> {
  id: string;                              // Identificador único
  name: string;                            // Nombre para UI

  // Lifecycle
  initialize?(editorView: EditorView): TState;
  onStateChange?(editorView: EditorView): TState | undefined;
  destroy?(): void;

  // ProseMirror integration (opcional)
  getProseMirrorPlugins?(): Plugin[];

  // UI
  renderPanel?(state: TState, context: PluginContext): ReactElement | null;
  renderOverlay?(state: TState, context: PluginContext): ReactElement | null;

  // Layout: 'left' | 'right' | 'bottom'
  panelPosition?: 'left' | 'right' | 'bottom';
  defaultPanelOpen?: boolean;
}

interface PluginContext {
  editorView: EditorView;
  dispatch: (tr: Transaction) => void;
  document: Document;
}
```

### 3.3 Ejemplo: Plugin de Word Count

```tsx
import type { ReactEditorPlugin } from '@eigenpal/docx-js-editor';

interface WordCountState {
  words: number;
  chars: number;
  paragraphs: number;
}

export const wordCountPlugin: ReactEditorPlugin<WordCountState> = {
  id: 'word-count',
  name: 'Word Count',
  panelPosition: 'bottom',

  initialize(editorView) {
    return computeStats(editorView.state.doc);
  },

  onStateChange(editorView) {
    return computeStats(editorView.state.doc);
  },

  renderPanel(state) {
    return (
      <div style={{ padding: '8px', fontSize: '12px', color: '#666' }}>
        <span>{state.words} palabras</span> ·{' '}
        <span>{state.chars} caracteres</span> ·{' '}
        <span>{state.paragraphs} párrafos</span>
      </div>
    );
  },
};

function computeStats(doc: PMNode): WordCountState {
  let words = 0, chars = 0, paragraphs = 0;
  doc.descendants(node => {
    if (node.isText) {
      chars += node.text?.length ?? 0;
      words += (node.text?.trim().split(/\s+/).length ?? 0);
    }
    if (node.type.name === 'paragraph') paragraphs++;
  });
  return { words, chars, paragraphs };
}
```

### 3.4 Ejemplo: Plugin de Find & Replace con Overlay

```tsx
import { useState } from 'react';
import type { ReactEditorPlugin } from '@eigenpal/docx-js-editor';

interface FindState {
  matches: number[];
  currentMatch: number;
}

export const findReplacePlugin: ReactEditorPlugin<FindState> = {
  id: 'find-replace',
  name: 'Find & Replace',
  panelPosition: 'right',

  initialize: () => ({ matches: [], currentMatch: 0 }),
  onStateChange: () => undefined, // solo actualiza en búsqueda

  renderPanel(state, context) {
    return <FindReplacePanel state={state} context={context} />;
  },

  renderOverlay(state, context) {
    // Resaltar matches sobre las páginas visibles
    return state.matches.length > 0
      ? <MatchHighlightOverlay matches={state.matches} current={state.currentMatch} />
      : null;
  },
};
```

### 3.5 Montaje del Plugin

```tsx
import { PluginHost } from '@eigenpal/docx-js-editor';

function App() {
  return (
    <PluginHost plugins={[wordCountPlugin, findReplacePlugin]}>
      <DocxEditor documentBuffer={buffer} />
    </PluginHost>
  );
}
```

---

## 4. ProseMirror Extensions — Extensiones de Edición

Permiten añadir nuevos tipos de nodo, formato inline o comportamientos de edición al nivel del motor ProseMirror.

### 4.1 Tipos de Extensión

```mermaid
classDiagram
  class Extension {
    <<interface>>
    +name: string
    +schema(): NodeSpec | MarkSpec
    +plugins(): Plugin[]
    +commands(): CommandMap
    +toProseAttrs(): object
    +fromProseAttrs(): object
  }

  class NodeExtension {
    +schema(): NodeSpec
    +toProseNode(docNode): PMNode
    +fromProseNode(pmNode): DocNode
    +renderDOM(node): DOMOutputSpec
  }

  class MarkExtension {
    +schema(): MarkSpec
    +toProseAttrs(run): MarkAttrs
    +fromProseAttrs(mark): RunMark
  }

  class FeatureExtension {
    +plugins(): Plugin[]
    +commands(): CommandMap
    +keymaps(): KeymapBindings
  }

  Extension <|-- NodeExtension
  Extension <|-- MarkExtension
  Extension <|-- FeatureExtension
```

### 4.2 Ejemplo: NodeExtension — Bloque Callout

```typescript
import { NodeExtension, type NodeExtensionContext } from '@eigenpal/docx-core';
import type { NodeSpec } from 'prosemirror-model';

export class CalloutExtension extends NodeExtension {
  name = 'callout';

  // ① Definir el nodo en el schema ProseMirror
  schema(): NodeSpec {
    return {
      group: 'block',
      content: 'block+',
      attrs: {
        type: { default: 'info' },    // 'info' | 'warning' | 'danger'
        title: { default: '' },
      },
      parseDOM: [{ tag: 'div[data-type="callout"]' }],
      toDOM(node) {
        return ['div', {
          'data-type': 'callout',
          'data-callout-type': node.attrs.type,
          class: `callout callout--${node.attrs.type}`,
        }, 0];
      },
    };
  }

  // ② Convertir desde Document Model a PMNode
  toProseNode(docNode: CalloutDocNode, context: NodeExtensionContext) {
    return context.schema.nodes.callout.create(
      { type: docNode.calloutType, title: docNode.title },
      docNode.content.map(c => context.convertNode(c))
    );
  }

  // ③ Convertir desde PMNode al Document Model
  fromProseNode(pmNode: PMNode) {
    return {
      type: 'callout',
      calloutType: pmNode.attrs.type,
      title: pmNode.attrs.title,
      content: pmNode.content.toArray().map(n => this.convertFromProse(n)),
    };
  }
}
```

### 4.3 Ejemplo: MarkExtension — Formato Custom (Código Inline)

```typescript
import { MarkExtension } from '@eigenpal/docx-core';
import type { MarkSpec } from 'prosemirror-model';

export class InlineCodeExtension extends MarkExtension {
  name = 'inlineCode';

  schema(): MarkSpec {
    return {
      parseDOM: [{ tag: 'code' }, { style: 'font-family=monospace' }],
      toDOM: () => ['code', { class: 'inline-code' }, 0],
    };
  }

  toProseAttrs(run: Run) {
    // Detectar runs con fuente monospace en el DOCX
    return run.properties.fontFamily?.includes('Courier') ? {} : null;
  }

  fromProseAttrs() {
    // Al serializar, aplica fuente monospace al run DOCX
    return { fontFamily: 'Courier New', fontSize: 11, shading: { fill: '#f5f5f5' } };
  }
}
```

### 4.4 Ejemplo: FeatureExtension — Comando Custom

```typescript
import { FeatureExtension } from '@eigenpal/docx-core';
import { toggleMark } from 'prosemirror-commands';

export class CustomKeymapExtension extends FeatureExtension {
  name = 'customKeymap';

  plugins() {
    return []; // sin plugins adicionales
  }

  commands(context: { schema: Schema }) {
    return {
      toggleInlineCode: toggleMark(context.schema.marks.inlineCode),
      insertCallout: (type: string) => (state: EditorState, dispatch?: Dispatch) => {
        const { callout } = state.schema.nodes;
        const node = callout.create({ type });
        dispatch?.(state.tr.replaceSelectionWith(node));
        return true;
      },
    };
  }

  keymaps(context: { commands: CommandMap }) {
    return {
      'Ctrl-`': context.commands.toggleInlineCode,
      'Alt-c': context.commands.insertCallout('info'),
    };
  }
}
```

### 4.5 Registrar Extensiones Custom

```tsx
import { DocxEditor, StarterKit } from '@eigenpal/docx-js-editor';

<DocxEditor
  documentBuffer={buffer}
  extensions={[
    ...StarterKit,                  // Extensiones built-in
    new CalloutExtension(),
    new InlineCodeExtension(),
    new CustomKeymapExtension(),
  ]}
/>
```

---

## 5. DocumentAgent — Integración AI / Automatización

### 5.1 Flujo de Integración AI

```mermaid
flowchart LR
  subgraph INPUT["Entrada"]
    DOCX["Archivo .docx<br/>(ArrayBuffer)"]
  end

  subgraph AGENT["DocumentAgent<br/>(@eigenpal/docx-editor-agents)"]
    CREATE["createDocumentAgent(buffer)"]
    READ["getText()<br/>getParagraphs()<br/>getComments()"]
    WRITE["addComment()<br/>suggestChange()<br/>insertText()"]
    SAVE["save() → ArrayBuffer"]
  end

  subgraph AI["AI / LLM"]
    LLM["GPT-4 / Claude<br/>(revisión, traducción,<br/>resumen, corrección)"]
  end

  subgraph OUTPUT["Salida"]
    RESULT["DOCX con<br/>track changes<br/>y comentarios AI"]
  end

  DOCX --> CREATE
  CREATE --> READ
  READ -->|"texto plano / modelo"| LLM
  LLM -->|"sugerencias"| WRITE
  WRITE --> SAVE --> RESULT
```

### 5.2 Caso de Uso: Revisión de Estilo con LLM

```typescript
import { createDocumentAgent } from '@eigenpal/docx-editor-agents';
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic();

async function reviewDocument(docxBuffer: ArrayBuffer): Promise<ArrayBuffer> {
  const agent = await createDocumentAgent(docxBuffer);

  // 1. Extraer texto por párrafo para análisis granular
  const paragraphs = agent.getParagraphs();

  for (const paragraph of paragraphs) {
    const text = paragraph.runs.map(r => r.text).join('');
    if (text.trim().length < 20) continue;

    // 2. Enviar al LLM para revisión
    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 500,
      messages: [{
        role: 'user',
        content: `Revisa este párrafo y sugiere una mejora concisa. 
          Si el párrafo está bien, responde "OK".
          Párrafo: "${text}"
          Respuesta (solo el texto mejorado o "OK"):`
      }]
    });

    const suggestion = response.content[0].type === 'text' ? response.content[0].text : 'OK';

    if (suggestion !== 'OK' && suggestion !== text) {
      // 3. Agregar como tracked change (suggestion mode)
      agent.suggestChange(
        { paragraphId: paragraph.id, start: 0, end: text.length },
        suggestion,
        'Sugerencia de estilo por AI'
      );
    }
  }

  // 4. Agregar comentario de resumen
  agent.addComment(
    { start: 0, end: 0 },
    `Revisión completada. ${paragraphs.length} párrafos analizados.`,
    'AI Reviewer'
  );

  return agent.save();
}
```

### 5.3 Caso de Uso: Extracción de Datos de Formulario DOCX

```typescript
import { createDocumentAgent } from '@eigenpal/docx-editor-agents';

async function extractFormData(docxBuffer: ArrayBuffer) {
  const agent = await createDocumentAgent(docxBuffer);
  const doc = agent.getDocument();

  // Buscar tablas que actúan como formularios
  const formData: Record<string, string> = {};

  for (const section of doc.sections) {
    for (const block of section.paragraphs) {
      if (block.type === 'table') {
        for (const row of block.rows) {
          if (row.cells.length >= 2) {
            const label = row.cells[0].content.map(p =>
              p.runs.map(r => r.text).join('')
            ).join('').trim();
            const value = row.cells[1].content.map(p =>
              p.runs.map(r => r.text).join('')
            ).join('').trim();
            if (label) formData[label] = value;
          }
        }
      }
    }
  }

  return formData;
}
```

---

## 6. Integración con Sistemas de Almacenamiento

### 6.1 Auto-Save a Backend REST

```tsx
import { useRef, useCallback, useEffect } from 'react';
import { DocxEditor, type DocxEditorRef } from '@eigenpal/docx-js-editor';
import { useDebouncedCallback } from 'use-debounce';

function EditorWithAutoSave({ documentId }: { documentId: string }) {
  const editorRef = useRef<DocxEditorRef>(null);

  const autoSave = useDebouncedCallback(async () => {
    const buffer = await editorRef.current?.save();
    if (!buffer) return;

    await fetch(`/api/documents/${documentId}`, {
      method: 'PUT',
      body: buffer,
      headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
    });
  }, 2000); // debounce 2 segundos

  return (
    <DocxEditor
      ref={editorRef}
      documentBuffer={...}
      onChange={autoSave}
    />
  );
}
```

### 6.2 Integración con S3 / Storage Cloud

```typescript
// server-side: endpoint de upload
app.post('/api/documents', async (req, res) => {
  const buffer = await req.body; // ArrayBuffer del save()

  await s3.putObject({
    Bucket: 'my-documents',
    Key: `${userId}/${documentId}.docx`,
    Body: Buffer.from(buffer),
    ContentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });

  res.json({ saved: true, version: Date.now() });
});

// client-side
const handleSave = async () => {
  const buffer = await editorRef.current.save();
  const formData = new FormData();
  formData.append('file', new Blob([buffer]), 'doc.docx');
  await fetch('/api/documents', { method: 'POST', body: formData });
};
```

### 6.3 Integración con IndexedDB (Offline-First)

```typescript
import { openDB } from 'idb';

const db = await openDB('docx-editor-db', 1, {
  upgrade(db) {
    db.createObjectStore('documents', { keyPath: 'id' });
  },
});

// Guardar localmente
const saveLocal = async (id: string, buffer: ArrayBuffer) => {
  await db.put('documents', { id, buffer, savedAt: Date.now() });
};

// Cargar desde local
const loadLocal = async (id: string): Promise<ArrayBuffer | null> => {
  const record = await db.get('documents', id);
  return record?.buffer ?? null;
};
```

---

## 7. Customización Visual

### 7.1 CSS Custom Properties

```css
/* Override variables del tema del editor */
:root {
  --docx-page-background: #ffffff;
  --docx-page-shadow: 0 2px 8px rgba(0,0,0,0.15);
  --docx-toolbar-bg: #f8f9fa;
  --docx-toolbar-border: #dee2e6;
  --docx-toolbar-button-hover: #e9ecef;
  --docx-selection-color: rgba(66, 133, 244, 0.3);
  --docx-comment-bubble-color: #fbbc04;
  --docx-track-insert-color: rgba(0, 128, 0, 0.15);
  --docx-track-delete-color: rgba(255, 0, 0, 0.15);
  --docx-font-ui: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
}
```

### 7.2 Toolbar Custom

```tsx
import { DocxEditor, FormattingBar } from '@eigenpal/docx-js-editor';

// Toolbar completamente custom
function CustomToolbar({ editorRef }) {
  return (
    <div className="my-toolbar">
      <button onClick={() => editorRef.current?.executeCommand('toggleBold')}>
        <strong>B</strong>
      </button>
      <button onClick={() => editorRef.current?.executeCommand('toggleItalic')}>
        <em>I</em>
      </button>
      <select onChange={e => editorRef.current?.executeCommand('setFontSize', e.target.value)}>
        {[10, 11, 12, 14, 16, 18, 24].map(s => (
          <option key={s} value={s}>{s}pt</option>
        ))}
      </select>
    </div>
  );
}

// Deshabilitar toolbar default y usar el custom
<DocxEditor
  ref={editorRef}
  showToolbar={false}       // Deshabilita toolbar built-in
  documentBuffer={buffer}
/>
<CustomToolbar editorRef={editorRef} />
```

---

## 8. Guía de Integración por Sector / Caso de Uso

```mermaid
graph TD
  Q{"¿Qué necesitás?"}

  Q --> A["Mostrar un DOCX<br/>sin edición"]
  Q --> B["Editor completo<br/>en mi app"]
  Q --> C["Revisar docs<br/>con AI"]
  Q --> D["Extender con<br/>nuevo formato"]
  Q --> E["Agregar panel<br/>de mi negocio"]
  Q --> F["Procesar docs<br/>en batch"]

  A --> A1["mode='viewing'<br/>readOnly=true<br/>showToolbar=false"]
  B --> B1["DocxEditor<br/>con ref API<br/>+ onChange"]
  C --> C1["DocumentAgent +<br/>LLM integration"]
  D --> D1["MarkExtension o<br/>NodeExtension"]
  E --> E1["ReactEditorPlugin<br/>con renderPanel()"]
  F --> F1["createDocumentAgent()<br/>sin UI"]

  style A1 fill:#e3f2fd
  style B1 fill:#e8f5e9
  style C1 fill:#f3e5f5
  style D1 fill:#fff3e0
  style E1 fill:#fce4ec
  style F1 fill:#e0f2f1
```

| Sector | Caso de Uso | Capa Recomendada | Componentes Clave |
|--------|------------|-----------------|-------------------|
| **LegalTech** | Redacción de contratos con track changes | Props API + Suggestion Mode | `mode="suggesting"`, `author`, `onChange` |
| **EdTech** | Corrección de trabajos con comentarios AI | DocumentAgent + LLM | `createDocumentAgent`, `addComment`, `suggestChange` |
| **SaaS B2B** | Editor embebido en plataforma con branding propio | CSS Custom Props + Custom Toolbar | `showToolbar=false`, CSS vars, custom UI |
| **CMS / Publicación** | Editor con panel de metadata custom | React Plugin | `ReactEditorPlugin`, `renderPanel('right')` |
| **RRHH / HR Tech** | Generación de contratos desde template | DocumentAgent + docxtemplater | `createDocumentAgent`, template vars |
| **Healthcare** | Reportes médicos con campos estructurados | NodeExtension custom | `NodeExtension` para campos FHIR |
| **Gobierno / Compliance** | Firma digital y anotaciones | React Plugin + Overlay | `renderOverlay()`, selección de zonas |

---

## 9. Testing de Integraciones

### 9.1 Unit Tests con DocumentAgent

```typescript
import { createDocumentAgent } from '@eigenpal/docx-editor-agents';
import { readFileSync } from 'fs';

describe('Document Processing', () => {
  let buffer: ArrayBuffer;

  beforeAll(() => {
    const file = readFileSync('./fixtures/sample.docx');
    buffer = file.buffer;
  });

  it('extrae texto correctamente', async () => {
    const agent = await createDocumentAgent(buffer);
    const text = agent.getText();
    expect(text).toContain('Texto esperado en el documento');
  });

  it('agrega comentario y lo preserva al guardar', async () => {
    const agent = await createDocumentAgent(buffer);
    agent.addComment({ start: 0, end: 0 }, 'Comentario de test', 'TestBot');

    const saved = await agent.save();
    const agent2 = await createDocumentAgent(saved);
    const comments = agent2.getComments();
    expect(comments.some(c => c.content[0].runs[0].text === 'Comentario de test')).toBe(true);
  });
});
```

### 9.2 E2E Tests con Playwright

```typescript
import { test, expect } from '@playwright/test';

test('carga un DOCX y guarda sin pérdida', async ({ page }) => {
  await page.goto('/editor');

  // Subir archivo
  const fileInput = page.locator('input[type="file"]');
  await fileInput.setInputFiles('./fixtures/sample.docx');

  // Verificar que el contenido cargó
  await expect(page.locator('.docx-page')).toBeVisible();

  // Editar texto
  await page.locator('.docx-page').click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type(' Texto agregado en test');

  // Guardar
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.click('button:has-text("Save")')
  ]);

  expect(download.suggestedFilename()).toMatch(/\.docx$/);
});
```

---

## 10. Consideraciones de Performance en Integraciones

| Patrón | ❌ Problema | ✅ Solución |
|--------|------------|------------|
| `onChange` sin debounce | Re-renders excesivos en keystroke | Debounce 500-2000ms |
| `document` prop recalculado en render | Re-parseo en cada render del padre | `useMemo` para el Document Model |
| Plugins con `onStateChange` pesado | Bloquea el hilo principal | Memoizar resultados, retornar `undefined` si no hay cambio |
| Múltiples instancias simultáneas | Alto consumo de memoria | Virtualizar / montar solo la instancia activa |
| Bundle sin tree-shaking | Bundle oversize | Importar solo lo necesario; dialogs se cargan lazy |
