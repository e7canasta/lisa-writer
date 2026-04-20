# docx-editor — Modelo 4+1 Vistas Arquitectónicas

> **Método:** Philippe Kruchten — 4+1 View Model | **Notación:** UML via Mermaid

Las cuatro vistas estructurales (Lógica, Proceso, Desarrollo, Física) más la vista de Escenarios (casos de uso) que actúa como hilo conductor.

---

## Vista de Escenarios (Use Cases) — El hilo conductor

Los escenarios guían y validan todas las demás vistas. Representan las interacciones más importantes del sistema.

```mermaid
%%{init: {"theme": "default"}}%%
graph LR
  subgraph Actores
    U["👤 Usuario Final"]
    D["🧑‍💻 Developer"]
    A["🤖 AI Agent"]
  end

  subgraph UseCases["Casos de Uso — docx-editor"]
    UC1["UC-01<br/>Cargar documento DOCX"]
    UC2["UC-02<br/>Editar contenido (texto, formato)"]
    UC3["UC-03<br/>Guardar / Exportar DOCX"]
    UC4["UC-04<br/>Colaborar (Track Changes, Comentarios)"]
    UC5["UC-05<br/>Navegar y paginar documento"]
    UC6["UC-06<br/>Extender con plugins custom"]
    UC7["UC-07<br/>Revisar documento (modo viewing)"]
    UC8["UC-08<br/>Procesar documento sin UI (headless)"]
    UC9["UC-09<br/>Aplicar template variables"]
  end

  U --> UC1
  U --> UC2
  U --> UC3
  U --> UC4
  U --> UC5
  U --> UC7
  D --> UC6
  D --> UC8
  A --> UC8
  A --> UC4
  D --> UC9
```

---

## Vista Lógica — Estructura del Dominio

Muestra las entidades del modelo de dominio y sus relaciones. Equivalente a un **Class Diagram UML**.

### Modelo de Documento (Domain Model)

```mermaid
classDiagram
  direction TB

  class Document {
    +sections: Section[]
    +styles: StyleMap
    +numbering: NumberingDef[]
    +metadata: DocumentMetadata
  }

  class Section {
    +properties: SectionProperties
    +paragraphs: (Paragraph | Table)[]
    +headers: HeaderFooter
    +footers: HeaderFooter
  }

  class SectionProperties {
    +pageSize: PageSize
    +pageMargins: PageMargins
    +columns: ColumnDef[]
    +type: SectionBreakType
  }

  class Paragraph {
    +runs: Run[]
    +properties: ParagraphProperties
    +listInfo?: ListInfo
    +style?: string
  }

  class ParagraphProperties {
    +alignment: Alignment
    +indentation: Indentation
    +spacing: Spacing
    +borders?: ParagraphBorders
    +shading?: Shading
  }

  class Run {
    +text: string
    +marks: RunMark[]
    +properties: RunProperties
  }

  class RunProperties {
    +bold: boolean
    +italic: boolean
    +underline: boolean
    +fontFamily?: string
    +fontSize?: number
    +color?: string
    +highlight?: string
  }

  class Table {
    +rows: TableRow[]
    +properties: TableProperties
  }

  class TableRow {
    +cells: TableCell[]
    +properties: RowProperties
  }

  class TableCell {
    +content: Paragraph[]
    +properties: CellProperties
  }

  class Image {
    +data: Uint8Array
    +mediaType: string
    +wrapping: ImageWrapping
    +size: Dimensions
    +position: ImagePosition
  }

  class Comment {
    +id: string
    +author: string
    +date: Date
    +content: Paragraph[]
    +replies: Comment[]
    +resolved: boolean
  }

  class TrackedChange {
    +type: insert | delete | format
    +author: string
    +date: Date
    +content?: Run[]
  }

  Document "1" *-- "1..*" Section
  Section *-- "0..*" Paragraph
  Section *-- "0..*" Table
  Section --> SectionProperties
  Paragraph "1" *-- "0..*" Run
  Paragraph --> ParagraphProperties
  Run --> RunProperties
  Run "0..*" --o "0..*" TrackedChange
  Table "1" *-- "1..*" TableRow
  TableRow "1" *-- "1..*" TableCell
  TableCell "1" *-- "1..*" Paragraph
  Paragraph "0..*" --o "0..*" Image
  Document "1" --o "0..*" Comment
```

### Modelo ProseMirror (Capa de Edición)

```mermaid
classDiagram
  direction LR

  class EditorState {
    +doc: PMNode
    +selection: Selection
    +tr: Transaction
    +schema: Schema
    +plugins: Plugin[]
  }

  class EditorView {
    +state: EditorState
    +dispatch(tr: Transaction)
    +focus()
    +blur()
    +dom: HTMLElement
  }

  class ExtensionManager {
    +extensions: Extension[]
    +buildSchema(): Schema
    +initializeRuntime(): Plugin[]
  }

  class Extension {
    <<interface>>
    +name: string
    +schema(): NodeSpec | MarkSpec
    +plugins(): Plugin[]
    +commands(): CommandMap
  }

  class NodeExtension {
    +toProseNode(docNode): PMNode
    +fromProseNode(pmNode): DocNode
  }

  class MarkExtension {
    +toProseAttrs(run): MarkAttrs
    +fromProseAttrs(mark): RunMark
  }

  class FeatureExtension {
    +plugins(): Plugin[]
  }

  Extension <|-- NodeExtension : implements
  Extension <|-- MarkExtension : implements
  Extension <|-- FeatureExtension : implements
  ExtensionManager "1" *-- "0..*" Extension
  ExtensionManager --> EditorState : builds schema for
  EditorState "1" --> "1" EditorView : rendered by
```

---

## Vista de Proceso — Comportamiento Dinámico

Muestra los flujos principales en tiempo de ejecución usando **Sequence Diagrams UML**.

### UC-01: Cargar Documento DOCX

```mermaid
sequenceDiagram
  actor U as Usuario
  participant DE as DocxEditor (React)
  participant PARSER as DOCX Parser (JSZip + XML)
  participant EM as ExtensionManager
  participant HPM as HiddenProseMirror
  participant LE as Layout Engine
  participant LP as Layout Painter

  U->>DE: drop file / props.documentBuffer=ArrayBuffer
  activate DE

  DE->>PARSER: loadAsync(arrayBuffer)
  PARSER->>PARSER: JSZip.loadAsync → unzip
  PARSER->>PARSER: parseDocumentXml → Document Model
  PARSER-->>DE: Document (inmutable)

  DE->>EM: buildSchema(extensions)
  EM-->>DE: ProseMirror Schema

  DE->>HPM: mount(schema, toProseDoc(Document))
  HPM->>HPM: create EditorState + EditorView
  HPM-->>DE: EditorState ready

  DE->>LE: toFlowBlocks(EditorState.doc)
  LE->>LE: measureBlocks() — canvas API
  LE->>LE: layoutDocument() — paginator
  LE-->>DE: Layout {pages[]}

  DE->>LP: renderPages(Layout, Measures, FlowBlocks)
  LP-->>U: Visible DOCX pages (DOM)
  deactivate DE
```

### UC-02: Editar y Aplicar Formato

```mermaid
sequenceDiagram
  actor U as Usuario
  participant FB as FormattingBar
  participant HPM as HiddenProseMirror
  participant ES as EditorState
  participant BRIDGE as toFlowBlocks
  participant LE as Layout Engine
  participant LP as Layout Painter

  U->>FB: Click "Bold"
  FB->>HPM: dispatch(toggleMark('bold'))
  HPM->>ES: apply Transaction → new EditorState
  Note over ES: Inmutable — nueva instancia

  ES-->>BRIDGE: state.onChange triggered
  BRIDGE->>BRIDGE: toFlowBlocks(newDoc)
  BRIDGE->>LE: measureBlocks(flowBlocks)
  LE->>LE: layoutDocument() → Layout
  LE-->>LP: Layout actualizado
  LP->>LP: renderPages() → DOM patch
  LP-->>U: Texto en negrita visible
```

### UC-03: Guardar DOCX

```mermaid
sequenceDiagram
  actor U as Usuario
  participant REF as DocxEditorRef
  participant HPM as HiddenProseMirror
  participant FPD as fromProseDoc()
  participant SER as serializeDocument()
  participant ZIP as JSZip

  U->>REF: editorRef.current.save()
  REF->>HPM: getState().doc
  HPM-->>REF: ProseMirror PMNode

  REF->>FPD: fromProseDoc(pmNode)
  FPD-->>REF: Document Model

  REF->>SER: serializeDocument(document)
  Note over SER: Solo re-escribe partes modificadas (selective save)
  SER-->>REF: XML parts Map

  REF->>ZIP: JSZip.generateAsync(xmlParts)
  ZIP-->>REF: ArrayBuffer (.docx)

  REF-->>U: Promise<ArrayBuffer> resolved
  U->>U: blob → URL.createObjectURL → download
```

### UC-04: Colaboración — Track Changes

```mermaid
sequenceDiagram
  actor U as Usuario
  participant DE as DocxEditor
  participant HPM as HiddenProseMirror
  participant TE as TrackChangesExtension
  participant CM as CommentsSidebar

  U->>DE: props.mode = 'suggesting'
  DE->>HPM: dispatch(setMode('suggesting'))

  U->>HPM: Tipea texto
  HPM->>TE: Intercept Transaction
  TE->>TE: Wrap run con TrackedChange{insert, author, date}
  TE-->>HPM: Modified Transaction → new EditorState

  U->>CM: Click "Add Comment"
  CM->>HPM: dispatch(addComment{text, selection})
  HPM-->>DE: onChange(Document con nuevo Comment)
  DE-->>U: Burbuja de comentario visible en margen
```

---

## Vista de Desarrollo — Estructura del Código

Organización del monorepo. Equivalente a un **Package Diagram UML**.

```mermaid
graph TB
  subgraph REPO["🗂 Monorepo Root"]
    direction TB

    subgraph CORE["📦 packages/core"]
      direction LR
      C_DOCX["docx/<br/> parser, serializer<br/> sectionParser"]
      C_EXT["prosemirror/extensions/<br/> ParagraphExtension<br/> TableExtension<br/> ImageExtension<br/> BoldExtension<br/> FontExtension<br/> HistoryExtension<br/> ListExtension"]
      C_LAYOUT["layout-engine/<br/> index.ts<br/> paginator.ts<br/> types.ts"]
      C_BRIDGE["layout-bridge/<br/> toFlowBlocks.ts"]
      C_RENDER["layout-painter/<br/> renderPages.ts<br/> renderParagraph.ts<br/> renderTable.ts"]
      C_MGRS["managers/<br/> AutoSaveManager<br/> LayoutCoordinator<br/> TableSelectionManager<br/> EditorCoordinator<br/> Subscribable"]
      C_TYPES["types/<br/> Document, Section<br/> Paragraph, Run<br/> Table, Image"]
    end

    subgraph REACT["📦 packages/react"]
      direction LR
      R_COMP["components/<br/> DocxEditor<br/> PagedEditor<br/> TitleBar<br/> FormattingBar<br/> CommentsSidebar<br/> DocumentOutline"]
      R_PLUG["plugin-api/<br/> PluginHost<br/> ReactEditorPlugin"]
      R_HOOKS["hooks/<br/> useSubscribable<br/> useEditorState<br/> useDocumentAgent"]
      R_DIAL["dialogs/ (lazy)<br/> TablePropertiesDialog<br/> ImagePropertiesDialog"]
      R_HIDDEN["paged-editor/<br/> HiddenProseMirror<br/> SelectionOverlay"]
    end

    subgraph AGENTS["📦 packages/agents"]
      AG_API["DocumentAgent<br/> reviewDocument()<br/> addComment()<br/> getComments()"]
    end

    subgraph VUE["📦 packages/vue"]
      V_COMP["DocxEditorVue<br/> (wrapper Vue 3)"]
    end

    subgraph E2E["🧪 e2e/"]
      TEST["Playwright Tests<br/> editing.spec.ts<br/> formatting.spec.ts<br/> collaboration.spec.ts"]
    end
  end

  REACT -->|"imports"| CORE
  AGENTS -->|"peer dep"| CORE
  VUE -->|"imports"| CORE
  TEST -->|"tests"| REACT
```

### Matriz de Dependencias

```mermaid
graph LR
  subgraph EXTERNAL["Dependencias Externas"]
    PM["prosemirror-state<br/>prosemirror-view<br/>prosemirror-model<br/>prosemirror-commands"]
    JSZIP["jszip"]
    DXT["docxtemplater"]
    REACT_LIB["react + react-dom"]
    VUE_LIB["vue"]
  end

  CORE -->|usa| PM
  CORE -->|usa| JSZIP
  CORE -->|usa| DXT
  REACT_PKG["@eigenpal/docx-js-editor"] -->|usa| CORE
  REACT_PKG -->|usa| REACT_LIB
  AGENTS_PKG["@eigenpal/docx-editor-agents"] -->|peer| CORE
  VUE_PKG["@eigenpal/docx-editor-vue"] -->|usa| CORE
  VUE_PKG -->|usa| VUE_LIB
```

---

## Vista Física — Despliegue

Muestra dónde y cómo se ejecuta el sistema. **Deployment Diagram UML**.

```mermaid
graph TB
  subgraph BROWSER["🌐 Browser (Client-Only)"]
    direction TB

    subgraph JS_BUNDLE["JavaScript Bundle (vite / webpack)"]
      direction LR
      PKG_REACT["@eigenpal/docx-js-editor<br/> React Components + Hooks"]
      PKG_CORE["@eigenpal/docx-core<br/> Layout Engine + ProseMirror"]
      PKG_AGENTS["@eigenpal/docx-editor-agents<br/> (opcional)"]
    end

    subgraph BROWSER_APIs["Browser Native APIs"]
      FILE_API["File API<br/>(ArrayBuffer, Blob)"]
      CANVAS["Canvas API<br/>(text measurement)"]
      DOM_API["DOM API<br/>(renderPages → divs)"]
      STORAGE["Optional:<br/>IndexedDB / localStorage<br/>(auto-save)"]
    end

    subgraph MEMORY["In-Memory (Runtime)"]
      PM_STATE["ProseMirror<br/>EditorState (inmutable)"]
      DOC_MODEL["Document Model<br/>(typed objects)"]
      LAYOUT_CACHE["Layout Cache<br/>(Measure[] cached)"]
    end
  end

  subgraph HOST_SERVER["🖥 Host Application Server (opcional)"]
    NEXT["Next.js / Vite SSR"]
    STATIC["Static File Server<br/>(CDN para el bundle)"]
  end

  subgraph COLLAB_SERVER["☁ Collaboration Server (futuro / opcional)"]
    WS["WebSocket Server<br/>(y-websocket / collab)"]
    DB["Document Store<br/>(S3, DB)"]
  end

  BROWSER_APIs --> JS_BUNDLE
  PKG_CORE --> CANVAS
  PKG_CORE --> FILE_API
  PKG_REACT --> DOM_API
  JS_BUNDLE --> MEMORY
  HOST_SERVER -->|"sirve bundle"| BROWSER
  BROWSER -.->|"opcional"| COLLAB_SERVER

  style BROWSER fill:#e8f4f8,stroke:#2196F3
  style HOST_SERVER fill:#f0f8e8,stroke:#4CAF50
  style COLLAB_SERVER fill:#fff3e0,stroke:#FF9800,stroke-dasharray: 5 5
```

> **Nota de despliegue:** El sistema opera **100% client-side**. No requiere servidor para cargar, editar o guardar documentos. El servidor host solo sirve los assets estáticos del bundle.

---

## Vista 4+1 — Matriz de Correspondencia

| Vista | Pregunta que responde | Stakeholder principal | Artefactos UML |
|-------|-----------------------|----------------------|----------------|
| **Escenarios** | ¿Qué debe hacer el sistema? | Todos | Use Case Diagram |
| **Lógica** | ¿Cómo está estructurado el dominio? | Arquitecto / Dev | Class Diagram |
| **Proceso** | ¿Cómo fluye la información en runtime? | Arquitecto / QA | Sequence Diagram |
| **Desarrollo** | ¿Cómo está organizado el código? | Dev / DevOps | Package Diagram |
| **Física** | ¿Dónde se ejecuta y cómo se despliega? | DevOps / Ops | Deployment Diagram |
