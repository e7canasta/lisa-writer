# 9.3 Example Applications
# Example Applications

Relevant source files

- [](PROPS.md?plain=1)
- [](TOOLBAR.md?plain=1)
- [](examples/nextjs/app/components/Editor.tsx)
- [](examples/vite/src/App.tsx)

This page documents the example applications included in the monorepo that demonstrate how to integrate the editor with different React frameworks. These examples serve as starting points for implementing the editor in your own applications.

For basic installation and usage instructions, see [Quick Start](docx-editor/1.2-quick-start). For detailed component API documentation, see [DocxEditor Component](docx-editor/5.1-docxeditor-component).

---

## Overview

The repository includes four framework-specific example applications that demonstrate real-world integration patterns:

|Example|Framework|Location|Key Features|
|---|---|---|---|
|**Vite**|Vite + React|`examples/vite/`|Client-side rendering, responsive layout, development server|
|**Next.js**|Next.js 14 (App Router)|`examples/nextjs/`|Server components, client components, production builds|
|**Remix**|Remix|`examples/remix/`|Full-stack React, file-based routing|
|**Astro**|Astro + React|`examples/astro/`|Static site generation, partial hydration|

All examples demonstrate the same core functionality: loading DOCX files, editing documents, and saving changes. They share common UI components but differ in framework-specific setup and build configuration.

**Sources:** [examples/vite/src/App.tsx1-226](examples/vite/src/App.tsx#L1-L226) [examples/nextjs/app/components/Editor.tsx1-194](examples/nextjs/app/components/Editor.tsx#L1-L194)

---

## Running Examples

### Prerequisites

The monorepo uses Bun as the package manager. Install dependencies from the repository root:

```
bun install
```

### Starting an Example

Each example can be run from the repository root using workspace scripts:

```
# Vite example (http://localhost:5173)
bun run example:vite
 
# Next.js example (http://localhost:3000)
bun run example:nextjs
 
# Remix example (http://localhost:3000)
bun run example:remix
 
# Astro example (http://localhost:4321)
bun run example:astro
```

Alternatively, navigate to the example directory and run the dev command:

```
cd examples/vite
bun run dev
```

### Building for Production

Each example includes build scripts:

```
cd examples/vite
bun run build
bun run preview  # Preview production build
```

**Sources:** Repository structure from Diagram 1

---

## Architecture

### Package Dependencies

**Diagram: Example Application Package Dependencies**

All examples import `DocxEditor` and `DocxEditorRef` from `@eigenpal/docx-js-editor` and share common UI components from `examples/shared/`.

**Sources:** [examples/vite/src/App.tsx2-4](examples/vite/src/App.tsx#L2-L4) [examples/nextjs/app/components/Editor.tsx3-11](examples/nextjs/app/components/Editor.tsx#L3-L11)

---

## Common Patterns

### Application Structure

Each example follows a similar structure with three main responsibilities:

**Diagram: Example Application Component Flow**

**Sources:** [examples/vite/src/App.tsx85-225](examples/vite/src/App.tsx#L85-L225) [examples/nextjs/app/components/Editor.tsx67-193](examples/nextjs/app/components/Editor.tsx#L67-L193)

### Document State Management

Examples maintain document state in two formats:

```
const [currentDocument, setCurrentDocument] = useState<Document | null>(null);
const [documentBuffer, setDocumentBuffer] = useState<ArrayBuffer | null>(null);
```

**Sources:** [examples/vite/src/App.tsx91-93](examples/vite/src/App.tsx#L91-L93) [examples/nextjs/app/components/Editor.tsx69-71](examples/nextjs/app/components/Editor.tsx#L69-L71)

The `DocxEditor` component accepts either:

- `documentBuffer` — ArrayBuffer of a `.docx` file (preferred for loading existing documents)
- `document` — Pre-parsed `Document` object (used for empty documents)

Only one should be set at a time. The examples demonstrate switching between them when creating new documents or loading files:

```
// Create empty document
setCurrentDocument(createEmptyDocument());
setDocumentBuffer(null);
 
// Load DOCX file
setCurrentDocument(null);
setDocumentBuffer(buffer);
```

**Sources:** [examples/vite/src/App.tsx111-115](examples/vite/src/App.tsx#L111-L115) [examples/vite/src/App.tsx125-127](examples/vite/src/App.tsx#L125-L127)

### File Operations Flow

**Diagram: File Operations in Example Applications**

**Sources:** [examples/vite/src/App.tsx111-158](examples/vite/src/App.tsx#L111-L158)

### Save Implementation

All examples implement document saving using the `save()` ref method:

```
const handleSave = useCallback(async () => {
  if (!editorRef.current) return;
 
  try {
    setStatus('Saving...');
    const buffer = await editorRef.current.save();
    if (buffer) {
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName || 'document.docx';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setStatus('Saved!');
      setTimeout(() => setStatus(''), 2000);
    }
  } catch {
    setStatus('Save failed');
  }
}, [fileName]);
```

**Sources:** [examples/vite/src/App.tsx134-158](examples/vite/src/App.tsx#L134-L158) [examples/nextjs/app/components/Editor.tsx110-134](examples/nextjs/app/components/Editor.tsx#L110-L134)

This pattern creates a downloadable blob and triggers a browser download using a temporary anchor element.

### Custom Toolbar

Examples demonstrate toolbar customization using render props:

```
const renderLogo = useCallback(
  () => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <GitHubBadge />
      <ExampleSwitcher current="Vite" />
    </div>
  ),
  []
);
 
const renderTitleBarRight = useCallback(
  () => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <label style={styles.fileInputLabel}>
        <input type="file" accept=".docx" onChange={handleFileSelect} />
        Open DOCX
      </label>
      <button onClick={handleNewDocument}>New</button>
      <button onClick={handleSave}>Save</button>
      {status && <span>{status}</span>}
    </div>
  ),
  [handleFileSelect, handleNewDocument, handleSave, status]
);
 
return (
  <DocxEditor
    renderLogo={renderLogo}
    renderTitleBarRight={renderTitleBarRight}
    documentName={fileName}
    onDocumentNameChange={setFileName}
  />
);
```

**Sources:** [examples/vite/src/App.tsx169-220](examples/vite/src/App.tsx#L169-L220) [examples/nextjs/app/components/Editor.tsx136-188](examples/nextjs/app/components/Editor.tsx#L136-L188)

For detailed toolbar customization options, see [Toolbar System](docx-editor/5.2-toolbar-system).

### Responsive Layout (Vite Example)

The Vite example includes responsive zoom calculation:

```
function useResponsiveLayout() {
  const calcZoom = () => {
    const pageWidth = 816 + 48; // 8.5in * 96dpi + padding
    const vw = window.innerWidth;
    return vw < pageWidth ? Math.max(0.35, Math.floor((vw / pageWidth) * 20) / 20) : 1.0;
  };
 
  const [zoom, setZoom] = useState(calcZoom);
  const [isMobile, setIsMobile] = useState(() => window.innerWidth <= 768);
 
  useEffect(() => {
    const onResize = () => {
      setZoom(calcZoom());
      setIsMobile(window.innerWidth <= 768);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
 
  return { zoom, isMobile };
}

```

**Sources:** [examples/vite/src/App.tsx63-83](examples/vite/src/App.tsx#L63-L83)

This hook automatically adjusts zoom level for mobile viewports and hides the ruler on mobile devices:

```
const { zoom: autoZoom, isMobile } = useResponsiveLayout();
 
<DocxEditor
  initialZoom={autoZoom}
  showRuler={!isMobile}
/>
```

**Sources:** [examples/vite/src/App.tsx96](examples/vite/src/App.tsx#L96-L96) [examples/vite/src/App.tsx214-216](examples/vite/src/App.tsx#L214-L216)

### Initial Document Loading

Examples load a sample document on mount:

```
useEffect(() => {
  fetch('/docx-editor-demo.docx')
    .then((res) => res.arrayBuffer())
    .then((buffer) => {
      setDocumentBuffer(buffer);
      setFileName('docx-editor-demo.docx');
    })
    .catch(() => {
      setCurrentDocument(createEmptyDocument());
      setFileName('Untitled.docx');
    });
}, []);
```

**Sources:** [examples/vite/src/App.tsx98-109](examples/vite/src/App.tsx#L98-L109) [examples/nextjs/app/components/Editor.tsx74-85](examples/nextjs/app/components/Editor.tsx#L74-L85)

Sample DOCX files are placed in each example's `public/` directory and served as static assets.

---

## Framework-Specific Considerations

### Vite Example

**Location:** `examples/vite/`

**Configuration:**

- Standard Vite + React setup
- TypeScript with strict mode
- Fast refresh for development

**Key Files:**

- [examples/vite/src/App.tsx1-226](examples/vite/src/App.tsx#L1-L226) — Main application component
- `examples/vite/vite.config.ts` — Vite configuration
- `examples/vite/public/docx-editor-demo.docx` — Sample document

### Next.js Example

**Location:** `examples/nextjs/`

**Configuration:**

- Next.js 14 with App Router
- Client-side rendering using `'use client'` directive
- Turbopack for faster builds

**Key Files:**

- [examples/nextjs/app/components/Editor.tsx1-194](examples/nextjs/app/components/Editor.tsx#L1-L194) — Client component
- `examples/nextjs/app/page.tsx` — Server component wrapper
- `examples/nextjs/next.config.mjs` — Next.js configuration

**Important:** The `DocxEditor` component must be used in a client component:

```
'use client';
 
import { DocxEditor } from '@eigenpal/docx-js-editor';

```

**Sources:** [examples/nextjs/app/components/Editor.tsx1-11](examples/nextjs/app/components/Editor.tsx#L1-L11)

### Remix Example

**Location:** `examples/remix/`

**Configuration:**

- Remix with client-side hydration
- File-based routing
- Progressive enhancement

### Astro Example

**Location:** `examples/astro/`

**Configuration:**

- Astro with React integration
- Partial hydration using `client:load` directive
- Static site generation

---

## Shared Components

### Component Location

Shared UI components are located in `examples/shared/`:

|Component|Purpose|
|---|---|
|`ExampleSwitcher`|Dropdown to navigate between example applications|
|`GitHubBadge`|Link to the GitHub repository|

These components are imported by all examples to provide consistent navigation and branding.

**Sources:** [examples/vite/src/App.tsx3-4](examples/vite/src/App.tsx#L3-L4) [examples/nextjs/app/components/Editor.tsx10-11](examples/nextjs/app/components/Editor.tsx#L10-L11)

### ExampleSwitcher Usage

```
import { ExampleSwitcher } from '../../shared/ExampleSwitcher';
 
<ExampleSwitcher current="Vite" />

```

The component displays a dropdown menu with links to all example applications, with the current example highlighted.

### GitHubBadge Usage

```
import { GitHubBadge } from '../../shared/GitHubBadge';
 
<GitHubBadge />
```

Renders a badge with the repository star count and a link to the GitHub repository.

---

## Editor Configuration

All examples use similar `DocxEditor` configuration:

```
<DocxEditor
  ref={editorRef}
  document={documentBuffer ? undefined : currentDocument}
  documentBuffer={documentBuffer}
  author={randomAuthor}
  onError={handleError}
  showToolbar={true}
  showRuler={true}
  showZoomControl={true}
  initialZoom={1.0}
  renderLogo={renderLogo}
  documentName={fileName}
  onDocumentNameChange={setFileName}
  renderTitleBarRight={renderTitleBarRight}
/>
```

**Sources:** [examples/vite/src/App.tsx206-221](examples/vite/src/App.tsx#L206-L221) [examples/nextjs/app/components/Editor.tsx173-189](examples/nextjs/app/components/Editor.tsx#L173-L189)

### Common Props Used

|Prop|Purpose in Examples|
|---|---|
|`document` / `documentBuffer`|Loads the document (mutually exclusive)|
|`author`|Sets the author name for comments and track changes|
|`onError`|Handles loading and editing errors|
|`showToolbar`|Enables the formatting toolbar|
|`showRuler`|Displays horizontal and vertical rulers|
|`showZoomControl`|Shows zoom controls in toolbar|
|`initialZoom`|Sets initial zoom level (responsive in Vite)|
|`renderLogo`|Custom logo with navigation components|
|`documentName`|Editable document name in title bar|
|`onDocumentNameChange`|Updates file name state|
|`renderTitleBarRight`|Custom toolbar actions (Open, New, Save)|

For the complete list of available props, see [DocxEditor Component](docx-editor/5.1-docxeditor-component) or [docs/PROPS.md1-64](PROPS.md?plain=1#L1-L64)

---

## Extending the Examples

### Adding Features

The examples provide a minimal foundation. Common extensions include:

**Auto-save:**

```
useEffect(() => {
  const interval = setInterval(async () => {
    if (editorRef.current) {
      const buffer = await editorRef.current.save();
      // Upload to server or save to localStorage
    }
  }, 30000); // Every 30 seconds
  return () => clearInterval(interval);
}, []);
```

**Collaborative Editing:** Integrate with the Agent API for multi-user scenarios. See [Agent API](docx-editor/8.2-agent-api-\(@eigenpaldocx-editor-agents\)).

**Custom Plugins:** Add application-specific functionality using the plugin system. See [Creating Plugins](docx-editor/6.2-creating-plugins).

**Template Processing:** Pre-fill documents with data using template variables. See [Template Processing](docx-editor/8.3-template-processing).

### Server Integration

For server-side document processing, use the headless API:

```
import { DocumentAgent } from '@eigenpal/docx-editor-agents';
 
// Server route example
export async function POST(request: Request) {
  const buffer = await request.arrayBuffer();
  const agent = new DocumentAgent(buffer);
  
  // Programmatically edit the document
  await agent.appendParagraph('Generated content');
  
  // Return modified document
  const outputBuffer = await agent.save();
  return new Response(outputBuffer, {
    headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }
  });
}
```

See [Headless API](docx-editor/8.1-headless-api-\(documentagent\)) for complete documentation.

---

## Summary

The example applications demonstrate:

1. **Loading documents** — From files or creating empty documents
2. **State management** — Handling document and buffer state
3. **File operations** — New, open, and save functionality
4. **Toolbar customization** — Using render props for branding and actions
5. **Error handling** — Graceful error recovery and user feedback
6. **Responsive design** — Adapting zoom and UI for mobile viewports
7. **Framework integration** — Working with Vite, Next.js, Remix, and Astro

Use these examples as templates for integrating the editor into your own applications. The patterns shown here scale to production applications with additional features like auto-save, collaboration, and server-side processing.

**Sources:** [examples/vite/src/App.tsx1-226](examples/vite/src/App.tsx#L1-L226) [examples/nextjs/app/components/Editor.tsx1-194](examples/nextjs/app/components/Editor.tsx#L1-L194)


### On this page

- [Example Applications](docx-editor/9.3-example-applications#example-applications)
- [Overview](docx-editor/9.3-example-applications#overview)
- [Running Examples](docx-editor/9.3-example-applications#running-examples)
- [Prerequisites](docx-editor/9.3-example-applications#prerequisites)
- [Starting an Example](docx-editor/9.3-example-applications#starting-an-example)
- [Building for Production](docx-editor/9.3-example-applications#building-for-production)
- [Architecture](docx-editor/9.3-example-applications#architecture)
- [Package Dependencies](docx-editor/9.3-example-applications#package-dependencies)
- [Common Patterns](docx-editor/9.3-example-applications#common-patterns)
- [Application Structure](docx-editor/9.3-example-applications#application-structure)
- [Document State Management](docx-editor/9.3-example-applications#document-state-management)
- [File Operations Flow](docx-editor/9.3-example-applications#file-operations-flow)
- [Save Implementation](docx-editor/9.3-example-applications#save-implementation)
- [Custom Toolbar](docx-editor/9.3-example-applications#custom-toolbar)
- [Responsive Layout (Vite Example)](docx-editor/9.3-example-applications#responsive-layout-vite-example)
- [Initial Document Loading](docx-editor/9.3-example-applications#initial-document-loading)
- [Framework-Specific Considerations](docx-editor/9.3-example-applications#framework-specific-considerations)
- [Vite Example](docx-editor/9.3-example-applications#vite-example)
- [Next.js Example](docx-editor/9.3-example-applications#nextjs-example)
- [Remix Example](docx-editor/9.3-example-applications#remix-example)
- [Astro Example](docx-editor/9.3-example-applications#astro-example)
- [Shared Components](docx-editor/9.3-example-applications#shared-components)
- [Component Location](docx-editor/9.3-example-applications#component-location)
- [ExampleSwitcher Usage](docx-editor/9.3-example-applications#exampleswitcher-usage)
- [GitHubBadge Usage](docx-editor/9.3-example-applications#githubbadge-usage)
- [Editor Configuration](docx-editor/9.3-example-applications#editor-configuration)
- [Common Props Used](docx-editor/9.3-example-applications#common-props-used)
- [Extending the Examples](docx-editor/9.3-example-applications#extending-the-examples)
- [Adding Features](docx-editor/9.3-example-applications#adding-features)
- [Server Integration](docx-editor/9.3-example-applications#server-integration)
- [Summary](docx-editor/9.3-example-applications#summary)


---

