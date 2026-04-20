# 1.0 Overview
**docx-editor** is an open-source, browser-based WYSIWYG editor for Microsoft Word documents (.docx files). The project provides a complete client-side solution for loading, editing, and saving DOCX files without requiring any server-side processing. The editor achieves Word-fidelity rendering through a sophisticated dual-rendering architecture that separates editing logic from visual presentation.

This wiki documents the architecture, systems, and APIs that power the editor. For detailed information about specific subsystems:

- For package organization and dependencies, see [Package Structure](docx-editor/1.1-package-structure)
- For installation and basic usage examples, see [Quick Start](docx-editor/1.2-quick-start)
- For core architectural patterns, see [Core Architecture](docx-editor/2-core-architecture)
- For React component APIs, see [DocxEditor Component](docx-editor/5.1-docxeditor-component)
- For programmatic document manipulation, see [Headless API (DocumentAgent)](docx-editor/8.1-headless-api-\(documentagent\))

## Project Purpose and Scope

The docx-editor project enables web applications to provide rich document editing capabilities directly in the browser. Key capabilities include:

- **Full DOCX lifecycle**: Load existing DOCX files, edit them with Word-compatible fidelity, and save them back as valid DOCX files
- **WYSIWYG editing**: Real-time formatting with accurate pagination, multi-column layouts, floating images, and text wrapping
- **Collaboration features**: Track changes (suggestion mode), comments with replies, change acceptance/rejection
- **Extensibility**: Plugin system for adding custom UI panels, overlays, and editing behaviors
- **Framework support**: React integration (primary), Vue wrapper, and framework-agnostic core

The editor operates entirely client-side using the browser's File API, eliminating server dependencies and enabling privacy-conscious document workflows.

## Technology Stack

The project is built on a foundation of proven open-source libraries:

|Technology|Purpose|Integration Point|
|---|---|---|
|**ProseMirror**|Rich text editing engine|Hidden instance manages editing state at [packages/core/src/editor/HiddenProseMirror.ts1-100](packages/core/src/editor/HiddenProseMirror.ts#L1-L100)|
|**docxtemplater**|Template variable processing|Document processing at [packages/core/src/docx/](packages/core/src/docx/)|
|**JSZip**|DOCX file packaging/unpackaging|File I/O at [packages/core/src/docx/](packages/core/src/docx/)|
|**React**|UI framework|Component layer at [packages/react/src/](packages/react/src/)|
|**TypeScript**|Type safety|Entire codebase|
|**Playwright**|E2E testing|Test suite at [e2e/](e2e/)|
high-level architecture

The monorepo is organized using workspace-based dependency management:

- **`@eigenpal/docx-core`**: Contains all framework-agnostic functionality including the ProseMirror integration, DOCX parsing/serialization, layout engine, and extension system
- **`@eigenpal/docx-js-editor`**: React components, hooks, UI controls, and state management wrapping the core
- **`@eigenpal/docx-editor-agents`**: Specialized API for AI agents to programmatically review and comment on documents

## Key Features

### Document Fidelity

The editor maintains round-trip fidelity with Microsoft Word through:

- **ECMA-376 compliance**: Document model maps directly to Office Open XML structure
- **Selective save optimization**: Only modified document parts are rewritten on save
- **Style preservation**: Font families, sizes, colors, alignment, spacing all preserved
- **Advanced layout**: Multi-column sections, floating images with text wrapping, headers/footers

### Editing Capabilities

1. Collaboration
	 * Track changes mode
	 * Comments & replies
	 * Accept/Reject changes
 2.  Document Elements
	 1. Tables with borders & styles
	 2. Images with wrapping
	 3. Hyperlinks
	 4. Pages & section breaks
3. Paragraph Formatting
	1. Alignment
	2. Indentation
	3. Line & paragraph spacing
	4. Numbered & bulleted lists
4. Text Formatting
	1. Bold/Italic/Underline
	2. Font family & size
	3. Tet & highlight colors


### User Interface Components

The React package provides a complete editing interface:

|Component|Purpose|Key Features|
|---|---|---|
|`DocxEditor`|Main orchestrator|Document loading, mode switching, change handling|
|`TitleBar`|Document metadata|File name display, menu dropdowns|
|`FormattingBar`|Formatting controls|Font picker, alignment buttons, color pickers|
|`PagedEditor`|Content display|Paginated rendering, scroll synchronization|
|`DocumentOutline`|Navigation|Heading-based outline, scroll-to-section|
|`CommentsSidebar`|Collaboration|Comment threads, resolve/reopen|


## Architectural Highlights

### Dual Rendering System

The editor employs a unique architecture that separates editing state from visual rendering:


```mermaid
flowchart TB

    %% === User Input ===
    UI[User Input]

    %% === Hidden Layer ===
    subgraph Hidden_Layer
        HPM["HiddenProseMirror<br/> ( position: absolute; <br/>left: -9999px ) "]
        ES["EditorState<br/>(Selection, Undo/Redo)"]
        SP[Schema & Plugins]
    end

    %% === Visible Layer ===
    subgraph Visible_Layer
        LE["Layout Engine<br/>(Pagination, Measurement)"]
        LP["Layout Painter<br/>(DOM Rendering)"]
        VP["Visible Pages<br/>(Canvas)"]
    end

    %% === Flows ===
    UI --> HPM
    HPM --> ES
    ES --> SP
    ES -. State changes .-> LE
    LE --> LP
    LP --> VP
```


This separation enables:

- **ProseMirror's powerful editing**: Commands, keymaps, collaborative editing, undo/redo
- **Word-accurate rendering**: Custom layout engine calculates exact pagination, wrapping, and positioning
- **Performance optimization**: Only visible pages are rendered; measurement caching reduces recalculations

For details on this architecture, see [Dual Rendering System](docx-editor/2.1-dual-rendering-system).

### Document Processing Pipeline

Documents flow through four distinct phases:



```
DOCFile (ArrayBuffer)
  -> Load
      -> JSZip.loadAsync
      -> parseDocumentXml
      -> Document Model
  -> Edit
      -> toProseDoc
      -> ProseMirror Doc
          -> Render
              -> toFlowBlocks
              -> measureBlocks
              -> Paginator
              -> Layout Output
      -> fromProseDoc
      -> Document Model
  -> Save
      -> serializeDocument
      -> JSZip.generateAsync
      -> DOCX file
```

```mermaid
flowchart LR

    A["DOCFile (ArrayBuffer)"]

    subgraph Load
        L1["JSZip.loadAsync"]
        L2["parseDocumentXml"]
        L3["Document Model"]
    end

    subgraph Edit
        E1["toProseDoc"]
        E2["ProseMirror Doc"]
        E3["fromProseDoc"]
        E4["Document Model"]
    end

    subgraph Save
        S1["serializeDocument"]
        S2["JSZip.generateAsync"]
        S3["DOCX file"]
    end

    subgraph Render
        R1[toFlowBlocks]
        R2[measureBlocks]
        R3[Paginator]
        R4[Layout Output]
    end

    A --> L1 --> L2 --> L3 --> E1 --> E2 --> E3 --> E4 --> S1 --> S2 --> S3
    E2 --> R1 --> R2 --> R3 --> R4
```


```
Tu pipeline en realidad **no es lineal**, es:

- **bidireccional** (Document Model ↔ ProseMirror)
- **reactivo** (render depende del estado)
- **con proyección (view model)** (FlowBlocks)

Si querés algo más robusto (para docs o arquitectura), te recomiendo migrarlo a:

- `flowchart` → para visual
- `stateDiagram` → para lifecycle
- o mejor: **modelo semántico (DSL)** como venías haciendo
```


**Sources:** Diagram 3 from high-level architecture, [packages/core/src/docx/](packages/core/src/docx/)

Each phase maintains clear responsibilities:

1. **Load**: Unzip DOCX, parse XML to structured Document model
2. **Edit**: Convert to ProseMirror for manipulation, convert back to Document model
3. **Render**: Transform to FlowBlocks, calculate measurements, paginate
4. **Save**: Serialize back to XML, repack as DOCX

For detailed information, see [Document Processing Pipeline](docx-editor/2.3-document-processing-pipeline).

## Extension and Plugin System

The editor provides two levels of extensibility:

### ProseMirror Extensions

Defined in `ExtensionManager`, these add editing behaviors:

|Extension Type|Examples|Purpose|
|---|---|---|
|Node Extensions|`ParagraphExtension`, `TableExtension`, `ImageExtension`|Define document structure|
|Mark Extensions|`BoldExtension`, `FontColorExtension`, `FontFamilyExtension`|Define inline formatting|
|Feature Extensions|`KeymapExtension`, `HistoryExtension`, `ListExtension`|Add editing behaviors|

Extensions use a two-phase initialization system to resolve dependencies.

**Sources:** Diagram 5 from high-level architecture, [packages/core/src/extensions/](packages/core/src/extensions/)

### React Plugins


```mermaid
flowchart TB

    %% === Host ===
    PH["PluginHost (Wraps DocxEditor)"]

    %% === Plugin Interface ===
    subgraph Plugin_Interface
        PI["ReactEditorPlugin"]
        RP["renderPanel()"]
        RO["renderOverlay()"]
        GE["getProseMirrorExtensions()"]
    end

    %% === Built-in Plugins ===
    subgraph Built_in_Plugins
        TP["templatePlugin"]
        ASP["Auto-save plugin"]
    end

    %% === Relationships ===
    PH --> PI

    TP -->|implements| PI
    ASP -->|implements| PI

    PI --> RP
    PI --> RO
    PI --> GE
```


**Sources:** Diagram 5 from high-level architecture, [packages/react/src/plugins/](packages/react/src/plugins/)

Plugins can contribute:

- **Panels**: Custom UI sidebars
- **Overlays**: Floating UI elements
- **ProseMirror extensions**: Additional editing behaviors
- **Manager classes**: Subscribable state management

For creating custom plugins, see [Creating Plugins](docx-editor/6.2-creating-plugins).


Este diagrama en realidad describe un patrón bastante claro:

- `PluginHost` = **orquestador**
- `ReactEditorPlugin` = **contrato (interface)**
- Plugins = **extensiones desacopladas**
- Métodos:
    - `renderPanel` → UI injection
    - `renderOverlay` → UI transversal
    - `getProseMirrorExtensions` → integración con engine

👉 Esto ya está muy cerca de:

- arquitectura tipo **VSCode extension API**
- o un **plugin system hexagonal**

```
Si querés, el siguiente paso interesante sería:
- modelarlo como **interfaces + lifecycle (init, mount, dispose)**
- o llevarlo a tu **DSL semántico de contracts/editor plugins** (mucho más potente para versionado y multi-tenant).
```

---

# 1.1 Package Structure
# Package Structure


This document describes the monorepo organization of the docx-editor project, including the workspace structure, package dependencies, export paths, and build system configuration. For information about using the editor in your application, see [Quick Start](docx-editor/1.2-quick-start).

## Monorepo Overview

The repository is organized as a monorepo using [workspaces](workspaces) with all packages located under the `packages/` directory. The workspace configuration enables local package linking and coordinated versioning across all published packages.


* packages/react
* packages/core
* packages/agent-use


## Package Dependency Graph

The core package (`@eigenpal/docx-core`) serves as the foundation for all other packages. Framework-specific packages depend on core using workspace protocol (`workspace:*`), ensuring they always reference the local version during development.


**Dependency Details:**

| Package                        | Type       | Dependency            | Purpose                         |
| ------------------------------ | ---------- | --------------------- | ------------------------------- |
| `@eigenpal/docx-core`          | production | `prosemirror-*`       | Document editing infrastructure |
| `@eigenpal/docx-core`          | production | `docxtemplater`       | Template variable processing    |
| `@eigenpal/docx-core`          | production | `jszip`               | DOCX file unpacking/repacking   |
| `@eigenpal/docx-js-editor`     | workspace  | `@eigenpal/docx-core` | Re-exports core functionality   |
| `@eigenpal/docx-js-editor`     | peer       | `react`, `react-dom`  | UI framework (optional)         |
| `@eigenpal/docx-editor-agents` | workspace  | `@eigenpal/docx-core` | Document manipulation API       |


## Package Details

### @eigenpal/docx-core

The framework-agnostic core package providing DOCX parsing, editing, and rendering functionality. It is marked as `private: true` and not published to npm independently.


|Export Path|Module|Purpose|
|---|---|---|
|`.`|`dist/core.js`|Main core exports (parser, serializer, extensions)|
|`./headless`|`dist/headless.js`|Headless DocumentAgent API|
|`./core-plugins`|`dist/core-plugins.js`|Core plugin implementations|
|`./mcp`|`dist/mcp.js`|Model Context Protocol integration|
|Binary|`dist/mcp-cli.js`|CLI tool: `docx-editor-mcp`|


### @eigenpal/docx-js-editor

The primary React package providing UI components and re-exporting core functionality. This is the main entry point for applications using the editor.


**Export Structure:**

**Export Paths:**

|Import Path|Module|Content|
|---|---|---|
|`@eigenpal/docx-js-editor`|`dist/index.js`|All React components, hooks, and types|
|`@eigenpal/docx-js-editor/react`|`dist/react.js`|React-specific exports only|
|`@eigenpal/docx-js-editor/ui`|`dist/ui.js`|UI control components|
|`@eigenpal/docx-js-editor/core`|`dist/core-reexport.js`|Re-exports from `@eigenpal/docx-core`|
|`@eigenpal/docx-js-editor/headless`|`dist/headless-reexport.js`|Re-exports headless API|
|`@eigenpal/docx-js-editor/core-plugins`|`dist/core-plugins-reexport.js`|Re-exports core plugins|
|`@eigenpal/docx-js-editor/mcp`|`dist/mcp-reexport.js`|Re-exports MCP integration|
|`@eigenpal/docx-js-editor/styles.css`|`dist/styles.css`|Editor styles (Tailwind-based)|

The package uses [peer dependencies](peer%20dependencies) for `react` and `react-dom`, marking them as optional to support headless usage without React installed.


### @eigenpal/docx-editor-agents

Agent-friendly API package for AI-powered document review and commenting. Provides high-level operations for reading, commenting, and accepting/rejecting tracked changes.

**Export Structure:**

|Export Path|Module|Purpose|
|---|---|---|
|`.`|`dist/index.js`|Main agent API classes and functions|
|`./bridge`|`dist/bridge.js`|Bridge utilities for agent integration|


## Common Configuration Patterns

### Entry Points Pattern

Packages use multiple entry points to separate concerns and enable tree-shaking:

```
// Example from packages/react/tsup.config.ts
entry: {
  index: 'src/index.ts',           // Main exports
  react: 'src/react.ts',            // React-only exports
  ui: 'src/ui.ts',                  // UI controls
  'core-reexport': 'src/core-reexport.ts',  // Re-export core
  // ...
}
```

**Sources:** [packages/react/tsup.config.ts4-12](packages/react/tsup.config.ts#L4-L12)

### TypeScript Type Versions

Packages use `typesVersions` in package.json to map import paths to type declarations:

```
{
  "typesVersions": {
    "*": {
      "react": ["./dist/react.d.ts"],
      "ui": ["./dist/ui.d.ts"],
      "core": ["./dist/core-reexport.d.ts"]
    }
  }
}
```

**Sources:** [packages/react/package.json47-67](packages/react/package.json#L47-L67) [packages/core/package.json37-48](packages/core/package.json#L37-L48)

### External Dependencies

Build configurations mark peer dependencies as external to prevent bundling:

```
external: [
  'react',
  'react-dom',
  'prosemirror-commands',
  'prosemirror-model',
  // ...
]
```

This ensures packages remain lightweight and don't duplicate dependencies already installed by consumers.

**Sources:** [packages/react/tsup.config.ts20-31](packages/react/tsup.config.ts#L20-L31) [packages/agent-use/tsup.config.ts14](packages/agent-use/tsup.config.ts#L14-L14)

## Versioning and Publishing

The monorepo uses [Changesets](Changesets) for version management and publishing.

**Configuration:**

- **Fixed packages**: `@eigenpal/docx-js-editor` and `@eigenpal/docx-editor-agents` are versioned together
- **Ignored packages**: `@eigenpal/docx-editor-vue` is marked private and excluded from publishing
- **Changelog**: Uses `@changesets/changelog-github` to generate changelogs from GitHub

**Scripts:**

|Script|Purpose|
|---|---|
|`changeset`|Create a new changeset|
|`version-packages`|Update package versions based on changesets|
|`release`|Build and publish packages to npm|


---

# 1.2 Quick Start
# Quick Start



This guide walks you through installing and integrating the DOCX editor into your React application. By the end, you'll have a working editor that can load, edit, and save `.docx` files entirely in the browser.

For detailed information about all available props and ref methods, see [DocxEditor Component](docx-editor/5.1-docxeditor-component). For package organization and dependencies, see [Package Structure](docx-editor/1.1-package-structure).


```
npm install @eigenpal/docx-js-editor
```

## Minimal Example

The simplest integration requires three imports and a single component:

```typescript

import { DocxEditor } from '@eigenpal/docx-js-editor';
import '@eigenpal/docx-js-editor/styles.css';
 
function App() {
  return <DocxEditor documentBuffer={fileBuffer} />;
}
```

**Required imports:**

- `DocxEditor` — The main editor component
- `@eigenpal/docx-js-editor/styles.css` — Base styles for the editor UI

## Loading Documents

### Component Flow

**Diagram: Document Loading Flow** — Documents can be loaded from file uploads, fetched from URLs as `ArrayBuffer`, or created programmatically using `createEmptyDocument()`. The editor accepts either `documentBuffer` (for binary data) or `document` (for pre-parsed objects).

### From ArrayBuffer (File Upload or Fetch)

Most applications load documents from user uploads or API endpoints:

```typescript

import { useState, useEffect } from 'react';
import { DocxEditor } from '@eigenpal/docx-js-editor';
 
function Editor() {
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(null);
 
  // Load from URL
  useEffect(() => {
    fetch('/sample.docx')
      .then((res) => res.arrayBuffer())
      .then(setBuffer);
  }, []);
 
  // Or handle file upload
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const arrayBuffer = await file.arrayBuffer();
      setBuffer(arrayBuffer);
    }
  };
 
  return buffer ? <DocxEditor documentBuffer={buffer} /> : null;
}
```

**Key points:**

- `documentBuffer` accepts `ArrayBuffer`, `Uint8Array`, `Blob`, or `File`
- The editor automatically parses the DOCX structure on mount
- Loading is asynchronous but managed internally


**Required imports:**

- `DocxEditor` — The main editor component
- `@eigenpal/docx-js-editor/styles.css` — Base styles for the editor UI


### From Empty Document

Create a blank document programmatically:

```
import { DocxEditor, createEmptyDocument } from '@eigenpal/docx-js-editor';
 
function Editor() {
  const emptyDoc = createEmptyDocument();
  return <DocxEditor document={emptyDoc} />;
}
```

**Key points:**

- `createEmptyDocument()` returns a `Document` object with default structure
- Use the `document` prop instead of `documentBuffer` for pre-parsed documents
- Useful for "New Document" functionality

**Sources:** [examples/vite/src/App.tsx87-92](src/App.tsx#L87-L92) [examples/nextjs/app/components/Editor.tsx87-92](examples/nextjs/app/components/Editor.tsx#L87-L92)

---

## Editor Modes

The editor supports three distinct modes controlled by the `mode` prop:

|Mode|Description|User Actions|
|---|---|---|
|`'editing'`|Full editing capabilities|Type, format, insert, delete|
|`'suggesting'`|Track changes mode|Edits are recorded as suggestions|
|`'viewing'`|Read-only with toolbar|Navigate, zoom, print (no edits)|

```
<DocxEditor 
  documentBuffer={buffer}
  mode="suggesting"
  onModeChange={(newMode) => console.log('Mode changed to:', newMode)}
/>
```

For a completely read-only preview without toolbar or UI controls, use the `readOnly` prop instead:

```
<DocxEditor documentBuffer={buffer} readOnly />
```

**Sources:** [docs/PROPS.md10-12](docs/PROPS.md?plain=1#L10-L12) [docs/PROPS.md57-63](docs/PROPS.md?plain=1#L57-L63)

---

## Saving Documents

### Basic Save Pattern

Use a ref to access the `save()` method:

```
import { useRef } from 'react';
import { DocxEditor, type DocxEditorRef } from '@eigenpal/docx-js-editor';
 
function Editor({ documentBuffer }: { documentBuffer: ArrayBuffer }) {
  const editorRef = useRef<DocxEditorRef>(null);
 
  const handleSave = async () => {
    if (!editorRef.current) return;
    
    const buffer = await editorRef.current.save();
    
    // Download to user's machine
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'document.docx';
    a.click();
    URL.revokeObjectURL(url);
  };
 
  return (
    <>
      <button onClick={handleSave}>Save</button>
      <DocxEditor ref={editorRef} documentBuffer={documentBuffer} />
    </>
  );
}
```

**Key methods on `DocxEditorRef`:**

|Method|Return Type|Description|
|---|---|---|
|`save()`|`Promise<ArrayBuffer>`|Serialize document to DOCX buffer|
|`getDocument()`|`Document`|Get current document object|
|`setZoom(level)`|`void`|Set zoom level (e.g., `1.5` for 150%)|
|`focus()`|`void`|Focus the editor|
|`scrollToPage(n)`|`void`|Scroll to specific page number|
|`print()`|`void`|Open print dialog|

**Sources:** [README.md40-47](README.md?plain=1#L40-L47) [docs/PROPS.md44-56](docs/PROPS.md?plain=1#L44-L56) [examples/vite/src/App.tsx134-158](src/App.tsx#L134-L158)

---

## Essential Props

### Code Entity Map


**Diagram: Core API Surface** — The editor exposes a React component (`DocxEditor`), a ref interface (`DocxEditorRef`), and helper functions like `createEmptyDocument()`. Props control document source and editing behavior.


```mermaid
flowchart TB

    %% === React Component API ===
    subgraph React_Component_API
        DC["DocxEditor (Main component)"]
        DR["DocxEditorRef (Ref interface)"]
        DP["DocxEditorProps (Props interface)"]
    end

    %% === Ref Methods ===
    subgraph Ref_Methods
        S["save() -> Promise<ArrayBuffer>"]
        GD["getDocument() -> Document"]
        Z["setZoom(level) -> void"]
    end

    %% === Document Loading ===
    subgraph Document_Loading
        CED["createEmptyDocument() (Function)"]
        DB["documentBuffer prop (ArrayBuffer | Blob | File)"]
        DOC["document prop (Document object)"]
    end

    %% === Editor State ===
    subgraph Editor_State
        MODE["mode prop ('editing' | 'suggesting' | 'viewing')"]
        AUTH["author prop (string)"]
        RO["readOnly prop (boolean)"]
    end

    %% === Relationships ===
    DC --> DP
    DC --> DR

    DR --> S
    DR --> GD
    DR --> Z

    DC --> CED
    CED --> DB
    CED --> DOC

    DP --> MODE
    DP --> AUTH
    DP --> RO
```

```
### 1. API dual
- **Declarativa (Props)** → `DocxEditorProps`
- **Imperativa (Ref)** → `DocxEditorRef`
👉 patrón clásico en React avanzado

### 2. Dos formas de entrada de documento
- `documentBuffer` → binario (DOCX real)
- `document` → modelo ya parseado
👉 esto es clave para:

### 3. Estado controlado parcialmente
- `mode`, `author`, `readOnly`  
    👉 mezcla de:
- controlled props
- internal editor state
  
i querés llevarlo a nivel arquitectura (te recomiendo)

Esto ya se puede reinterpretar como:

Application Service → DocxEditor
Ports
Input → Props
Control → Ref API
Adapters
Buffer loader
Document model

Y encaja perfecto con lo que venías armando de:
👉 MSA / DSL / contratos semánticos

👉 un solo modelo canónico (Editor Architecture Blueprint)
con:

capas (core, render, plugins, API)
contratos
flujos
```



### Commonly Used Props

|Prop|Type|Default|Description|
|---|---|---|---|
|`documentBuffer`|`ArrayBuffer \| Uint8Array \| Blob \| File`|—|Binary DOCX file to load|
|`document`|`Document`|—|Pre-parsed document (alternative to buffer)|
|`author`|`string`|`'User'`|Author name for comments and track changes|
|`mode`|`'editing' \| 'suggesting' \| 'viewing'`|`'editing'`|Editor mode|
|`readOnly`|`boolean`|`false`|Read-only preview (hides toolbar)|
|`showToolbar`|`boolean`|`true`|Show formatting toolbar|
|`showRuler`|`boolean`|`false`|Show horizontal & vertical rulers|
|`initialZoom`|`number`|`1.0`|Initial zoom level|
|`onChange`|`(doc: Document) => void`|—|Called on document change|
|`onError`|`(error: Error) => void`|—|Called on error|

For a complete list of props, see [DocxEditor Component](docx-editor/5.1-docxeditor-component).

## Complete Example

A full-featured editor with file loading, saving, and customization:

```typescript
import { useRef, useState, useCallback } from 'react';
import { DocxEditor, type DocxEditorRef, createEmptyDocument } from '@eigenpal/docx-js-editor';
import '@eigenpal/docx-js-editor/styles.css';
 
export function Editor() {
  const editorRef = useRef<DocxEditorRef>(null);
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(null);
  const [fileName, setFileName] = useState('Untitled.docx');
 
  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setBuffer(await file.arrayBuffer());
      setFileName(file.name);
    }
  }, []);
 
  const handleSave = useCallback(async () => {
    if (!editorRef.current) return;
    const buffer = await editorRef.current.save();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  }, [fileName]);
 
  const handleNewDocument = useCallback(() => {
    setBuffer(null);
    setFileName('Untitled.docx');
  }, []);
 
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: '8px', borderBottom: '1px solid #ccc' }}>
        <input type="file" accept=".docx" onChange={handleFileSelect} />
        <button onClick={handleNewDocument}>New</button>
        <button onClick={handleSave}>Save</button>
      </div>
      <div style={{ flex: 1 }}>
        <DocxEditor
          ref={editorRef}
          document={buffer ? undefined : createEmptyDocument()}
          documentBuffer={buffer}
          documentName={fileName}
          onDocumentNameChange={setFileName}
          showToolbar
          showRuler
          showZoomControl
        />
      </div>
    </div>
  );
}
```

**Sources:** [examples/vite/src/App.tsx85-225](src/App.tsx#L85-L225) [examples/nextjs/app/components/Editor.tsx67-193](examples/nextjs/app/components/Editor.tsx#L67-L193)


## Next Steps

- **Customization** — See [Toolbar System](docx-editor/5.2-toolbar-system) for customizing the title bar and formatting controls
- **Advanced Props** — See [DocxEditor Component](docx-editor/5.1-docxeditor-component) for all available props and callbacks
- **Plugins** — See [Plugin Architecture](docx-editor/6.1-plugin-architecture) for extending editor functionality
- **Programmatic Control** — See [Headless API (DocumentAgent)](docx-editor/8.1-headless-api-\(documentagent\)) for manipulating documents without UI



---

