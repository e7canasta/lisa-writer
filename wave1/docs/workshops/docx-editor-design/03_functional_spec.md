# docx-editor — Especificación Funcional

> **Paquete:** `@eigenpal/docx-editor` | **Clasificación:** Functional Specification v1.0  
> **Audiencia:** Product Manager, Tech Lead, QA, Desarrolladores de integración

---

## 1. Propósito y Alcance

`docx-editor` es una biblioteca open-source que provee un editor WYSIWYG de documentos Microsoft Word (`.docx`) que funciona 100% en el browser, sin necesidad de servidor. El sistema permite cargar, editar, colaborar y guardar documentos con fidelidad al formato ECMA-376 (Office Open XML).

### 1.1 Objetivos Funcionales

| ID | Objetivo |
|----|----------|
| OF-01 | Carga y parseo de archivos `.docx` existentes sin servidor |
| OF-02 | Edición WYSIWYG con paginación y layout Word-compatible |
| OF-03 | Guardado de vuelta a `.docx` válido (round-trip fidelity) |
| OF-04 | Colaboración: track changes, comentarios, accept/reject |
| OF-05 | Extensibilidad: plugins React y extensiones ProseMirror |
| OF-06 | API headless para automatización e integración con AI |

### 1.2 Fuera de Alcance

- Colaboración en tiempo real multi-usuario (CRDT/OT) — no incluida en v1
- Edición de macros VBA o contenido ActiveX
- Conversión a PDF (client-side renderizado)
- Procesamiento en servidor (SSR rendering del documento)

---

## 2. Ciclo de Vida del Documento

```mermaid
stateDiagram-v2
  direction LR

  [*] --> Unloaded : App monta

  Unloaded --> Loading : props.documentBuffer<br/>| props.document<br/>| createEmptyDocument()

  Loading --> Parsing : JSZip.loadAsync
  Parsing --> ModelBuilding : parseDocumentXml()
  ModelBuilding --> EditorReady : toProseDoc() + buildSchema()

  EditorReady --> Editing : mode = 'editing'
  EditorReady --> Suggesting : mode = 'suggesting'
  EditorReady --> Viewing : mode = 'viewing'

  Editing --> Suggesting : setMode('suggesting')
  Suggesting --> Editing : setMode('editing')
  Editing --> Viewing : props.readOnly = true
  Viewing --> Editing : props.readOnly = false

  Editing --> Saving : ref.save()
  Suggesting --> Saving : ref.save()
  Viewing --> Saving : ref.save()

  Saving --> Serializing : fromProseDoc() → DocumentModel
  Serializing --> Packaging : serializeDocument() → XML
  Packaging --> Saved : JSZip.generateAsync() → ArrayBuffer

  Saved --> EditorReady : continúa edición
  Saved --> [*] : descarga / upload externo
```

---

## 3. Módulo: Carga de Documentos

### 3.1 Formatos de Entrada Soportados

| Tipo | Interface prop | Descripción |
|------|---------------|-------------|
| `ArrayBuffer` | `documentBuffer` | Buffer binario de archivo DOCX |
| `Uint8Array` | `documentBuffer` | Byte array del DOCX |
| `Blob` | `documentBuffer` | Blob del File API |
| `File` | `documentBuffer` | Objeto File del input[type=file] |
| `Document` | `document` | Modelo ya parseado (evita re-parseo) |
| _(ninguno)_ | `createEmptyDocument()` | Documento en blanco nuevo |

### 3.2 Pipeline de Parseo

```mermaid
flowchart LR
  A["ArrayBuffer<br/>(.docx binario)"]

  subgraph UNZIP["Descompresión"]
    B["JSZip.loadAsync()<br/>→ ZipEntries"]
  end

  subgraph PARSE["Parseo XML → Model"]
    C["parseDocumentXml()<br/>word/document.xml"]
    D["parseStyles()<br/>word/styles.xml"]
    E["parseNumbering()<br/>word/numbering.xml"]
    F["parseRelationships()<br/>_rels/"]
    G["parseMedia()<br/>word/media/*"]
  end

  subgraph MODEL["Document Model"]
    H["Document {sections, styles,<br/>numbering, metadata}"]
  end

  A --> B
  B --> C & D & E & F & G
  C & D & E & F & G --> H
```

### 3.3 Requisitos Funcionales — Carga

| ID | Requisito |
|----|-----------|
| RF-C01 | El sistema debe soportar archivos DOCX con múltiples secciones y columnas |
| RF-C02 | El sistema debe preservar imágenes flotantes y su posición relativa |
| RF-C03 | El sistema debe parsear tablas con celdas fusionadas (colspan/rowspan) |
| RF-C04 | El sistema debe cargar headers y footers diferenciados por sección |
| RF-C05 | El parseo debe completarse en < 3s para documentos de hasta 100 páginas |
| RF-C06 | El sistema debe emitir `onError` con error tipado si el archivo no es DOCX válido |

---

## 4. Módulo: Edición

### 4.1 Modos de Edición

```mermaid
graph LR
  subgraph MODES["Modos de Editor"]
    E["✏️ editing<br/>(default)<br/>Edición libre"]
    S["💬 suggesting<br/>Track Changes<br/>activo"]
    V["👁 viewing<br/>Solo lectura<br/>sin toolbar"]
  end

  E -->|"mode='suggesting'"| S
  S -->|"mode='editing'"| E
  E -->|"readOnly=true"| V
  V -->|"readOnly=false"| E
```

### 4.2 Capacidades de Edición por Categoría

#### Texto y Formato Inline

| Funcionalidad | Shortcut | Extensión ProseMirror |
|--------------|----------|----------------------|
| Negrita | `Ctrl/Cmd+B` | `BoldExtension` |
| Cursiva | `Ctrl/Cmd+I` | `ItalicExtension` |
| Subrayado | `Ctrl/Cmd+U` | `UnderlineExtension` |
| Tachado | — | `StrikethroughExtension` |
| Fuente | FormattingBar | `FontFamilyExtension` |
| Tamaño de fuente | FormattingBar | `FontSizeExtension` |
| Color de texto | FormattingBar | `FontColorExtension` |
| Color de resaltado | FormattingBar | `HighlightExtension` |
| Hipervínculo | `Ctrl/Cmd+K` | `HyperlinkExtension` |
| Superíndice / Subíndice | — | `SuperSubExtension` |

#### Formato de Párrafo

| Funcionalidad | Shortcut | Extensión |
|--------------|----------|-----------|
| Alineación (L/C/R/J) | `Ctrl+L/E/R/J` | `ParagraphExtension` |
| Sangría (aumentar/reducir) | `Tab / Shift+Tab` | `IndentExtension` |
| Interlineado | FormattingBar | `ParagraphExtension` |
| Espaciado antes/después | FormattingBar | `ParagraphExtension` |
| Lista numerada | `Ctrl+Shift+7` | `ListExtension` |
| Lista con viñetas | `Ctrl+Shift+8` | `ListExtension` |
| Estilo de párrafo (Heading 1–6, Normal) | FormattingBar | `ParagraphExtension` |

#### Elementos de Documento

| Funcionalidad | Descripción | Extensión |
|--------------|-------------|-----------|
| Tabla | Insertar, redimensionar, bordear celdas | `TableExtension` |
| Imagen | Insertar, wrapping (inline/flotante), resize | `ImageExtension` |
| Salto de página | Ctrl+Enter | `ParagraphExtension` |
| Salto de sección | FormattingBar → Insertar | `SectionBreakExtension` |
| Encabezado / Pie | Doble-click en zona | `HeaderFooterExtension` |

### 4.3 Undo / Redo

- Implementado por `HistoryExtension` sobre el mecanismo nativo de ProseMirror
- Stack ilimitado durante la sesión
- `Ctrl/Cmd+Z` / `Ctrl/Cmd+Shift+Z`
- El undo opera sobre **transacciones** (unidades atómicas de cambio)

---

## 5. Módulo: Renderizado (Layout Engine)

### 5.1 Pipeline de Renderizado

```mermaid
flowchart TD
  STATE["ProseMirror EditorState<br/>(fuente de verdad)"]

  subgraph CONVERSION["① Conversión"]
    TFB["toFlowBlocks()<br/>PMNode → FlowBlock[]"]
    EFZ["extractFloatingZones()<br/>→ FloatingImageZone[]"]
  end

  subgraph MEASUREMENT["② Medición (Canvas API)"]
    MB["measureBlocks()"]
    subgraph TIPOS["Tipos medidos"]
      MP["measureParagraph()<br/>→ líneas, alturas"]
      MT["measureTableBlock()<br/>→ filas, celdas"]
    end
  end

  subgraph PAGINATION["③ Paginación"]
    LD["layoutDocument()"]
    PG["createPaginator()"]
    NOTE["Resuelve: multi-columna,<br/>floating images, table split,<br/>repeating headers, widows/orphans"]
  end

  subgraph DOM_RENDER["④ Render DOM"]
    RP["renderPages()"]
    FRAGS["renderParagraph()<br/>renderTable()<br/>renderImage()<br/>renderTextBox()"]
    PAGES["Visible DOM Pages<br/>(divs posicionados en px)"]
  end

  STATE --> TFB
  TFB --> EFZ
  TFB --> MB
  EFZ --> MB
  MB --> MP & MT
  MP & MT --> LD
  LD --> PG --> RP
  RP --> FRAGS --> PAGES
```

### 5.2 Capacidades del Layout Engine

| Capacidad | Descripción |
|-----------|-------------|
| Paginación exacta | Reproduce el mismo salto de página que MS Word |
| Multi-columna | Secciones con 2, 3+ columnas balanceadas |
| Imágenes flotantes | `wrapThrough`, `wrapSquare`, `wrapTopBottom`, `inline` |
| Text wrapping | Calcula exclusion zones para texto alrededor de imágenes |
| Table split | Tablas que cruzan páginas con header repetido |
| Medición con canvas | Sin browser reflow — medición precisa con `CanvasRenderingContext2D.measureText()` |
| Caché de medidas | Evita re-medir bloques sin cambios |
| Virtualización | Solo renderiza páginas visibles en el viewport |

---

## 6. Módulo: Guardado

### 6.1 Estrategia de Serialización Selectiva

El sistema usa **selective save optimization**: solo re-serializa las partes del documento que fueron modificadas durante la sesión, preservando el XML original para las partes sin cambios.

```mermaid
flowchart LR
  PM["ProseMirror State<br/>(EditorState.doc)"]
  FPD["fromProseDoc()<br/>→ Document Model"]
  DIFF["Differential<br/>Serializer"]

  subgraph PARTES["Partes del ZIP"]
    MOD["Partes modificadas<br/>→ re-serializa XML"]
    ORIG["Partes originales<br/>→ copia literal"]
  end

  ZIP["JSZip.generateAsync()<br/>→ ArrayBuffer"]

  PM --> FPD --> DIFF
  DIFF --> MOD & ORIG
  MOD & ORIG --> ZIP
```

### 6.2 Ref API de Guardado

```typescript
interface DocxEditorRef {
  save(): Promise<ArrayBuffer>;        // Serializa a DOCX
  getDocument(): Document;             // Model actual (snapshot)
  setZoom(level: number): void;        // Zoom UI (no afecta guardado)
  focus(): void;
  blur(): void;
  scrollToPage(n: number): void;
  print(): void;                       // window.print() con estilos
}
```

---

## 7. Módulo: Colaboración

### 7.1 Track Changes (Suggestion Mode)

```mermaid
sequenceDiagram
  actor A as Autor
  actor R as Revisor
  participant DE as DocxEditor

  A->>DE: mode='editing' → escribe contenido
  R->>DE: mode='suggesting' → escribe sugerencia
  Note over DE: Cada cambio → TrackedChange{insert|delete, author, date}

  R->>DE: Agrega comentario en selección
  DE-->>A: Burbuja comentario visible

  A->>DE: Accept change → elimina marca, aplica texto
  A->>DE: Reject change → descarta sugerencia
  A->>DE: Resolve comment → comment.resolved=true
```

### 7.2 API de Colaboración

| Acción | Prop / Método | Tipo |
|--------|--------------|------|
| Activar modo sugerencia | `mode="suggesting"` | Prop |
| Definir autor | `author="Juan Pérez"` | Prop |
| Aceptar todos los cambios | `ref.acceptAllChanges()` | Ref method |
| Rechazar todos los cambios | `ref.rejectAllChanges()` | Ref method |
| Obtener comentarios | `ref.getComments()` | Ref method → `Comment[]` |
| Callback en cambio | `onChange(doc: Document)` | Prop callback |

---

## 8. Módulo: UI Components

### 8.1 Árbol de Componentes React

```mermaid
graph TB
  APP["Aplicación Host"]
  APP --> PH["PluginHost<br/>(wrapper opcional)"]
  PH --> DE["DocxEditor<br/>(orquestador principal)"]

  DE --> TB["TitleBar<br/>Nombre del doc, menú archivo"]
  DE --> FB["FormattingBar<br/>Toolbar de formato"]
  DE --> PE["PagedEditor<br/>Contenido paginado"]
  DE --> CS["CommentsSidebar<br/>Hilos de comentarios"]
  DE --> DO["DocumentOutline<br/>Navegación headings"]

  PE --> HPM["HiddenProseMirror<br/>(off-screen, -9999px)"]
  PE --> LP["Layout Painter<br/>(visible DOM pages)"]
  PE --> SO["SelectionOverlay<br/>(cursor + selección)"]

  DE -->|"lazy load"| DLG["Dialogs:<br/>TableProperties<br/>ImageProperties<br/>FontDialog<br/>HyperlinkDialog"]
```

### 8.2 Props del Componente Principal

| Prop | Tipo | Default | Descripción |
|------|------|---------|-------------|
| `documentBuffer` | `ArrayBuffer \| Uint8Array \| Blob \| File` | — | Archivo DOCX binario |
| `document` | `Document` | — | Modelo pre-parseado |
| `author` | `string` | `'User'` | Nombre para comments y track changes |
| `mode` | `'editing' \| 'suggesting' \| 'viewing'` | `'editing'` | Modo de edición |
| `readOnly` | `boolean` | `false` | Solo lectura, oculta toolbar |
| `showToolbar` | `boolean` | `true` | Muestra FormattingBar |
| `showRuler` | `boolean` | `false` | Muestra reglas H y V |
| `showZoomControl` | `boolean` | `false` | Control de zoom en UI |
| `initialZoom` | `number` | `1.0` | Zoom inicial (1.0 = 100%) |
| `documentName` | `string` | `'Untitled.docx'` | Nombre mostrado en TitleBar |
| `onChange` | `(doc: Document) => void` | — | Callback en cada cambio |
| `onDocumentNameChange` | `(name: string) => void` | — | Callback en rename |
| `onError` | `(error: Error) => void` | — | Manejo de errores |
| `plugins` | `ReactEditorPlugin[]` | `[]` | Plugins custom |
| `extensions` | `Extension[]` | StarterKit | Extensiones ProseMirror custom |

---

## 9. Módulo: DocumentAgent (API Headless)

API para operaciones programáticas sin UI, orientada a AI agents y automatización.

### 9.1 Interface DocumentAgent

```typescript
interface DocumentAgent {
  // Revisión
  getDocument(): Document;
  getParagraphs(): Paragraph[];
  getText(): string;
  getComments(): Comment[];

  // Edición programática
  addComment(selection: TextRange, text: string, author?: string): Comment;
  resolveComment(commentId: string): void;
  insertText(position: TextPosition, text: string): void;
  replaceText(range: TextRange, text: string): void;

  // Track changes (como revisor AI)
  suggestChange(range: TextRange, newText: string, reason?: string): TrackedChange;
  acceptChange(changeId: string): void;
  rejectChange(changeId: string): void;

  // Serialización
  save(): Promise<ArrayBuffer>;
}
```

### 9.2 Ejemplo de Uso — Revisión AI

```typescript
import { createDocumentAgent } from '@eigenpal/docx-editor-agents';

const buffer = await fetch('/doc.docx').then(r => r.arrayBuffer());
const agent = await createDocumentAgent(buffer);

// Revisar el texto completo
const text = agent.getText();
const aiSuggestions = await myAI.review(text);

// Aplicar sugerencias como tracked changes
for (const suggestion of aiSuggestions) {
  agent.suggestChange(
    suggestion.range,
    suggestion.newText,
    suggestion.reason
  );
}

// Agregar comentario general
agent.addComment({ start: 0, end: 0 }, 'Revisión completada por AI.', 'AI Reviewer');

// Guardar con cambios sugeridos
const result = await agent.save();
```

---

## 10. Requisitos No Funcionales

| ID | Categoría | Requisito |
|----|-----------|-----------|
| RNF-01 | Performance | Layout engine < 200ms para documentos de 50 páginas en hardware típico |
| RNF-02 | Performance | Primera renderización visible < 1s para documentos < 20 páginas |
| RNF-03 | Memoria | Heap < 150MB para documentos de 200 páginas (virtualización activa) |
| RNF-04 | Fidelidad | Round-trip DOCX: archivo re-guardado debe abrir en MS Word sin errores |
| RNF-05 | Compatibilidad | Chrome 100+, Firefox 100+, Safari 16+, Edge 100+ |
| RNF-06 | Accesibilidad | Editor principal WCAG 2.1 AA (teclado, roles ARIA) |
| RNF-07 | Bundles | `@eigenpal/docx-core` < 300KB gzip, `@eigenpal/docx-js-editor` < 500KB gzip |
| RNF-08 | Privacidad | Cero datos enviados a servidor — 100% client-side |
| RNF-09 | Seguridad | Sanitización de XML al cargar para prevenir XXE injection |
| RNF-10 | Extensibilidad | Nuevas extensiones no requieren modificar código core |

---

## 11. Casos de Error y Manejo

| Escenario de Error | Comportamiento Esperado | Prop/Callback |
|-------------------|------------------------|---------------|
| Archivo no es DOCX válido | Emite `onError(new InvalidDocxError(...))` | `onError` |
| Archivo DOCX corrupto | Emite `onError(new CorruptedDocxError(...))` | `onError` |
| Imagen no encontrada en media/ | Renderiza placeholder, continúa carga | `onError` (warning) |
| OutOfMemory en canvas measurement | Emite `onError`, detiene layout | `onError` |
| Error en plugin custom | Plugin deshabilitado, editor continúa | `onError` |
| Guardado con documento inválido | Rechaza Promise con error descriptivo | `save()` rejects |
