# docx-editor — C4 Architecture Model

> **Biblioteca:** `@eigenpal/docx-editor` | **Versión:** monorepo | **Estilo:** C4 Model (Simon Brown)

---

## Nivel 1 — System Context

Vista de más alto nivel. Muestra cómo el sistema interactúa con usuarios y sistemas externos.

```mermaid
C4Context
  title System Context — docx-editor

  Person(user, "Usuario Final", "Edita documentos DOCX en el browser")
  Person(developer, "Developer / Integrador", "Embebe el editor en su aplicación web")
  Person(agent, "AI Agent / Automatización", "Procesa documentos programáticamente")

  System(docxEditor, "docx-editor", "Editor WYSIWYG browser-native para archivos .docx. Carga, edita y guarda sin servidor.")

  System_Ext(fileSystem, "File System / Browser API", "File API del browser para leer y descargar archivos")
  System_Ext(msWord, "Microsoft Word (ECMA-376)", "Estándar de formato .docx que el editor debe respetar")
  System_Ext(hostApp, "Aplicación Host", "SPA, Next.js, etc. que integra el componente")

  Rel(user, docxEditor, "Carga, edita y guarda documentos", "UI / Drag & Drop")
  Rel(developer, docxEditor, "Instala e integra", "npm / API React")
  Rel(agent, docxEditor, "Automatiza revisiones y comentarios", "DocumentAgent API")
  Rel(docxEditor, fileSystem, "Lee y escribe ArrayBuffer", "File API")
  Rel(docxEditor, msWord, "Cumple formato ECMA-376", "Office Open XML")
  Rel(hostApp, docxEditor, "Embebe componente", "Props / Ref API")
```

---

## Nivel 2 — Container

Muestra los tres paquetes del monorepo y sus responsabilidades.

```mermaid
C4Container
  title Containers — docx-editor Monorepo

  Person(user, "Usuario Final")
  Person(developer, "Developer")

  System_Boundary(monorepo, "docx-editor Monorepo") {

    Container(reactPkg, "@eigenpal/docx-js-editor", "TypeScript / React", "Componentes UI, toolbar, dialogs, plugin host, hooks de estado")

    Container(corePkg, "@eigenpal/docx-core", "TypeScript (framework-agnostic)", "Motor ProseMirror, layout engine, parsers DOCX, sistema de extensiones, managers")

    Container(agentsPkg, "@eigenpal/docx-editor-agents", "TypeScript", "API headless para AI agents: DocumentAgent, revisión y comentarios programáticos")

    Container(vuePkg, "@eigenpal/docx-editor-vue", "Vue 3", "Wrapper Vue del core para equipos que no usan React")
  }

  System_Ext(prosemirror, "ProseMirror", "Motor de edición rich text (editor state, transactions, schema)")
  System_Ext(jszip, "JSZip", "Compresión/descompresión de archivos .docx (ZIP)")
  System_Ext(docxtemplater, "docxtemplater", "Procesamiento de variables de template en DOCX")

  Rel(user, reactPkg, "Interactúa vía UI")
  Rel(developer, reactPkg, "Consume componentes React")
  Rel(developer, agentsPkg, "Usa API headless")
  Rel(reactPkg, corePkg, "Importa motor de edición y layout")
  Rel(agentsPkg, corePkg, "Peer dependency — accede al Document model")
  Rel(vuePkg, corePkg, "Importa motor de edición y layout")
  Rel(corePkg, prosemirror, "Usa como motor de edición")
  Rel(corePkg, jszip, "Empaqueta/desempaqueta .docx")
  Rel(corePkg, docxtemplater, "Procesa templates DOCX")
```

---

## Nivel 3 — Component (`@eigenpal/docx-core`)

Desglosa el paquete core en sus componentes internos.

```mermaid
C4Component
  title Components — @eigenpal/docx-core

  Container_Boundary(core, "@eigenpal/docx-core") {

    Component(docxParser, "DOCX Parser", "TypeScript", "Desempaqueta ZIP, parsea XML OOXML → Document model interno")
    Component(docxSerializer, "DOCX Serializer", "TypeScript", "Serializa Document model → XML OOXML → ZIP .docx")
    Component(docModel, "Document Model", "TypeScript (tipos readonly)", "Tipos inmutables: Document, Section, Paragraph, Run, Table, Image, etc.")
    Component(extensionMgr, "ExtensionManager", "TypeScript", "Gestiona extensiones ProseMirror en dos fases: buildSchema() + initializeRuntime()")
    Component(hiddenPM, "HiddenProseMirror", "TypeScript + ProseMirror", "Instancia off-screen (left:-9999px) que es source-of-truth del estado de edición")
    Component(layoutBridge, "Layout Bridge (toFlowBlocks)", "TypeScript", "Transforma ProseMirror nodes → FlowBlock[] con atributos de layout")
    Component(layoutEngine, "Layout Engine", "TypeScript", "Pipeline: measureBlocks() → layoutDocument() → Paginator. Produce Layout con páginas posicionadas")
    Component(layoutPainter, "Layout Painter (renderPages)", "TypeScript + DOM", "Renderiza Layout → DOM visible. renderParagraph, renderTable, renderImage")
    Component(managers, "Manager Classes", "TypeScript (Subscribable)", "AutoSaveManager, TableSelectionManager, LayoutCoordinator, EditorCoordinator")
    Component(extensions, "Built-in Extensions", "TypeScript + ProseMirror", "ParagraphExt, TableExt, ImageExt, BoldExt, FontExt, HistoryExt, ListExt, etc.")
  }

  Rel(docxParser, docModel, "Produce")
  Rel(docModel, extensionMgr, "toProseDoc() → ProseMirror Doc")
  Rel(extensionMgr, hiddenPM, "Provee schema + plugins")
  Rel(hiddenPM, layoutBridge, "EditorState → FlowBlock[]")
  Rel(layoutBridge, layoutEngine, "FlowBlock[] + Measures")
  Rel(layoutEngine, layoutPainter, "Layout (páginas posicionadas)")
  Rel(hiddenPM, docxSerializer, "fromProseDoc() → Document Model → DOCX")
  Rel(managers, hiddenPM, "Coordinan estado y eventos")
  Rel(extensions, extensionMgr, "Registradas en buildSchema()")
```

---

## Nivel 3 — Component (`@eigenpal/docx-js-editor`)

```mermaid
C4Component
  title Components — @eigenpal/docx-js-editor (React)

  Container_Boundary(react, "@eigenpal/docx-js-editor") {

    Component(docxEditorComp, "DocxEditor", "React Component", "Orquestador principal. Acepta documentBuffer | document props, expone ref API (save, getDocument, focus, print)")
    Component(pluginHost, "PluginHost", "React Component", "Wrapper que gestiona lifecycle de plugins React: init, updateStates, destroy")
    Component(pagedEditor, "PagedEditor", "React Component", "Coordina Hidden ProseMirror y Layout Painter. Scroll sync y virtualización de páginas")
    Component(titleBar, "TitleBar", "React Component", "Nombre del documento, menús de archivo")
    Component(formattingBar, "FormattingBar", "React Component", "Font picker, alignment, colores, listas, track changes toggle")
    Component(commentsSidebar, "CommentsSidebar", "React Component", "Threads de comentarios, resolve/reopen, reply")
    Component(docOutline, "DocumentOutline", "React Component", "Outline basado en headings, scroll-to-section")
    Component(dialogs, "Dialogs (lazy)", "React Components", "TableProperties, ImageProperties, FontDialog — cargados con dynamic import")
    Component(hooks, "Custom Hooks", "React Hooks", "useSubscribable, useEditorState, useDocumentAgent — puentes al core")
  }

  Rel(docxEditorComp, pluginHost, "Embebe dentro de")
  Rel(docxEditorComp, pagedEditor, "Renderiza contenido")
  Rel(docxEditorComp, titleBar, "Muestra metadata")
  Rel(docxEditorComp, formattingBar, "Renderiza toolbar")
  Rel(docxEditorComp, commentsSidebar, "Sidebar colaboración")
  Rel(docxEditorComp, dialogs, "Abre bajo demanda")
  Rel(pagedEditor, hooks, "useSubscribable → managers")
  Rel(pluginHost, pagedEditor, "Inyecta plugins + overlays")
```

---

## Nivel 4 — Code: Dual Rendering Data Flow

Flujo de código central del sistema de doble renderizado.

```mermaid
flowchart TD
  subgraph INPUT["① Input — Usuario / API"]
    KB["Teclado / Mouse / Ref.save()"]
  end

  subgraph HIDDEN["② Hidden ProseMirror (off-screen)"]
    HPM["HiddenProseMirror<br/>position:absolute; left:-9999px"]
    ES["EditorState<br/>(inmutable)"]
    TR["Transaction"]
    PM_PLUGINS["ProseMirror Plugins<br/>(KeymapExtension, HistoryExtension…)"]
  end

  subgraph BRIDGE["③ Layout Bridge"]
    TFB["toFlowBlocks()<br/>PMNode → FlowBlock[]"]
    EFZ["extractFloatingZones()<br/>Imagen flotante → FloatingImageZone[]"]
  end

  subgraph MEASURE["④ Measurement (canvas API)"]
    MB["measureBlocks()"]
    MP["measureParagraph()"]
    MT["measureTableBlock()"]
    MEASURES["Measure[]"]
  end

  subgraph LAYOUT["⑤ Layout Engine"]
    LD["layoutDocument()"]
    PG["createPaginator()"]
    LAYOUT_OUT["Layout<br/>{pages[], pageSize, columns}"]
  end

  subgraph PAINT["⑥ Layout Painter (DOM)"]
    RP["renderPages()"]
    RPG["renderParagraph()"]
    RTB["renderTable()"]
    RIM["renderImage()"]
    DOM["Visible DOM Pages"]
  end

  subgraph SELECTION["⑦ Selection Sync"]
    SO["SelectionOverlay"]
    FHT["FragmentHitTest"]
    CTP["clickToPosition()"]
  end

  subgraph SAVE["⑧ Save Pipeline"]
    FPD["fromProseDoc()<br/>PMDoc → DocumentModel"]
    SER["serializeDocument()<br/>DocumentModel → XML"]
    ZIP["JSZip.generateAsync()<br/>→ ArrayBuffer"]
  end

  KB --> HPM
  HPM --> ES
  ES --> TR --> PM_PLUGINS --> ES
  ES -->|"state change"| TFB
  TFB --> EFZ
  TFB --> BRIDGE
  EFZ --> MB
  TFB --> MB
  MB --> MP --> MEASURES
  MB --> MT --> MEASURES
  MEASURES --> LD
  LD --> PG --> LAYOUT_OUT
  LAYOUT_OUT --> RP
  MEASURES --> RP
  RP --> RPG --> DOM
  RP --> RTB --> DOM
  RP --> RIM --> DOM
  DOM -->|"mouse click"| FHT
  FHT --> CTP --> ES
  ES -->|"selection"| SO -->|"rendered over"| DOM
  ES -->|"save()"| FPD --> SER --> ZIP
```

---

## Resumen de Responsabilidades por Capa C4

| Nivel C4 | Elemento | Responsabilidad principal |
|----------|----------|--------------------------|
| Container | `@eigenpal/docx-core` | Motor sin framework: parsing, editing engine, layout, serialización |
| Container | `@eigenpal/docx-js-editor` | UI React: componentes, toolbar, plugin system |
| Container | `@eigenpal/docx-editor-agents` | API headless para automatización y AI agents |
| Component | `HiddenProseMirror` | Source-of-truth del estado de edición |
| Component | `Layout Engine` | WYSIWYG fidelity — pagina como Word |
| Component | `Layout Painter` | Renderiza DOM visible desde el Layout |
| Component | `ExtensionManager` | Registra y orquesta extensiones ProseMirror |
| Component | `PluginHost` | Gestiona plugins React (UI extensions) |
| Code | `toFlowBlocks()` | Puente ProseMirror → Layout |
| Code | `measureBlocks()` | Dimensiona con canvas API (sin browser reflow) |
| Code | `createPaginator()` | Algoritmo de paginación Word-fidelity |
