# 5.1 Docxeditor Component
# DocxEditor Component

Relevant source files

- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/docs/PROPS.md?plain=1)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/docs/TOOLBAR.md?plain=1)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/examples/nextjs/app/components/Editor.tsx)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/examples/vite/src/App.tsx)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/commands/table.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/Toolbar.tsx)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/dialogs/PageSetupDialog.tsx)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/dialogs/index.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/ui/AdvancedColorPicker.tsx)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/ui/TableBorderColorPicker.tsx)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/ui/TableCellFillPicker.tsx)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/ui/TableOptionsDropdown.tsx)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/index.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/ui.ts)

## Purpose & Scope

This page documents the `DocxEditor` React component, which serves as the main entry point and orchestrator for the DOCX editor. It covers the component's props, ref methods, usage patterns, and internal architecture. For details on the toolbar system, see [Toolbar System](https://deepwiki.com/eigenpal/docx-editor/5.2-toolbar-system). For state management patterns across the editor, see [State Management](https://deepwiki.com/eigenpal/docx-editor/5.5-state-management).

**Sources:** [packages/react/src/components/DocxEditor.tsx1-10](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L1-L10)

---

## Component Overview

`DocxEditor` is the root React component that integrates all editor features into a single, fully-functional DOCX editor. It manages:

- Document loading, parsing, and serialization
- ProseMirror editor initialization and lifecycle
- Toolbar, rulers, sidebars, and dialogs
- Extension system and plugin coordination
- Editing modes (editing, suggesting, viewing)
- History management (undo/redo)
- Comments and tracked changes
- Header/footer editing
- Print preview and export

The component follows a controlled/uncontrolled hybrid pattern: it can accept either a `documentBuffer` (uncontrolled, parses internally) or a pre-parsed `document` object (controlled).

**Sources:** [packages/react/src/components/DocxEditor.tsx1-10](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L1-L10) [packages/react/src/index.ts30-40](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/index.ts#L30-L40)

---

## Component Architecture

```mermaid
flowchart

subgraph DocxEditorContainer
	DocxEditor["DocxEditor<br/>(main Orchestrator)"]
	
	subgraph UILayer["UI Layer"]
		EditorToolbar["EditorToolbar<br/>(TitleBar + FormattingBar)"]
		LazyLoadedDialogs["Lazy-Loaded Dialogs<br/>(Find, Hyperlink, Table Props, etc.)"]
		Sidebars["Sidebars<br/>(DocumentOutline, CommentsSidebar)"]
		ContextMenus["Context Menus<br/>(TextContextMenu, HyperlinkPopup)"]
	end
	DocxEditor --> EditorToolbar & LazyLoadedDialogs & Sidebars & ContextMenus

	
	subgraph EditorCore
		PagedEditor["PagedEditor<br/>(ProseMirror + Layout)"]
		InlineHeaderFooterEditor["InlineHeaderFooterEditor<br/>(H&F editing mode)"]
	end
	DocxEditor --> PagedEditor & InlineHeaderFooterEditor
	EditorToolbar --commands--> PagedEditor
	
	
	subgraph StateManagement
		useState["useState<br/>(zoom, formatting, tableContext, etc.)"]
		useDocumentHistory["useDocumentHistory<br/>(undo/redo stack)"]
		ExtensionManager["ExtensionManager<br/>(ProseMirror schema + plugins)"]
		DocumentAgent["DocumentAgent<br/>(Programmatic API)"]
	end
	DocxEditor-->useState & useDocumentHistory & ExtensionManager & DocumentAgent
	PagedEditor--selection_changes-->useState
	PagedEditor--doc_changes-->useDocumentHistory
end

```

**DocxEditor** is implemented as a `forwardRef` component that exposes imperative methods via `DocxEditorRef`. It orchestrates:

1. **Toolbar** — `EditorToolbar` renders the title bar and formatting bar (see [Toolbar System](https://deepwiki.com/eigenpal/docx-editor/5.2-toolbar-system))
2. **PagedEditor** — The main editing surface with ProseMirror + layout engine
3. **Dialogs** — Lazy-loaded modals for find/replace, hyperlinks, page setup, etc.
4. **Sidebars** — Document outline and comments/tracked changes
5. **Header/Footer Editor** — Inline editing mode for headers and footers
6. **Extension Manager** — Provides ProseMirror schema, plugins, and commands
7. **History Manager** — Handles undo/redo with grouping and keyboard shortcuts
8. **Document Agent** — Programmatic API for headless document manipulation

**Sources:** [packages/react/src/components/DocxEditor.tsx598-642](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L598-L642) [packages/react/src/components/DocxEditor.tsx1216-1370](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L1216-L1370)

---

## Props Interface

The `DocxEditorProps` interface defines all configuration options for the editor:

### Core Document Props

|Prop|Type|Default|Description|
|---|---|---|---|
|`documentBuffer`|`DocxInput \| null`|—|DOCX file to load (ArrayBuffer, Uint8Array, Blob, or File)|
|`document`|`Document \| null`|—|Pre-parsed document (alternative to `documentBuffer`)|
|`author`|`string`|`'User'`|Author name for comments and track changes|
|`theme`|`Theme \| null`|—|Theme for color resolution and styling|

**Note:** Either `documentBuffer` OR `document` should be provided, not both. If `documentBuffer` is provided, the component parses it internally. If `document` is provided, the component uses it directly.

**Sources:** [packages/react/src/components/DocxEditor.tsx219-241](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L219-L241)

### Editing Mode Props

|Prop|Type|Default|Description|
|---|---|---|---|
|`mode`|`'editing' \| 'suggesting' \| 'viewing'`|`'editing'`|Editor mode (controlled)|
|`onModeChange`|`(mode: EditorMode) => void`|—|Called when mode changes|
|`readOnly`|`boolean`|`false`|Read-only mode (hides toolbar and rulers)|

**Modes:**

- **editing**: Direct edits, no track changes
- **suggesting**: All edits become tracked changes (insertions/deletions)
- **viewing**: Read-only with toolbar visible (vs. `readOnly` which hides toolbar)

**Sources:** [packages/react/src/components/DocxEditor.tsx282-286](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L282-L286) [packages/react/src/components/DocxEditor.tsx373-394](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L373-L394)

### UI Customization Props

|Prop|Type|Default|Description|
|---|---|---|---|
|`showToolbar`|`boolean`|`true`|Show formatting toolbar|
|`showZoomControl`|`boolean`|`true`|Show zoom controls|
|`showRuler`|`boolean`|`false`|Show horizontal and vertical rulers|
|`rulerUnit`|`'inch' \| 'cm'`|`'inch'`|Unit for ruler display|
|`showMarginGuides`|`boolean`|`false`|Show page margin boundaries|
|`marginGuideColor`|`string`|`'#c0c0c0'`|Color for margin guides|
|`showOutline`|`boolean`|`false`|Show document outline sidebar|
|`showPrintButton`|`boolean`|`true`|Show print button in toolbar|
|`initialZoom`|`number`|`1.0`|Initial zoom level (1.0 = 100%)|
|`toolbarExtra`|`ReactNode`|—|Custom toolbar items appended to formatting bar|
|`placeholder`|`ReactNode`|—|Placeholder when no document loaded|
|`loadingIndicator`|`ReactNode`|—|Custom loading indicator|
|`className`|`string`|—|Additional CSS class|
|`style`|`CSSProperties`|—|Additional inline styles|

**Sources:** [packages/react/src/components/DocxEditor.tsx242-276](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L242-L276)

### Title Bar Customization Props

|Prop|Type|Default|Description|
|---|---|---|---|
|`renderLogo`|`() => ReactNode`|—|Custom logo/icon for title bar|
|`documentName`|`string`|—|Document name shown in title bar|
|`onDocumentNameChange`|`(name: string) => void`|—|Called when document name changes|
|`documentNameEditable`|`boolean`|`true`|Whether document name is editable|
|`renderTitleBarRight`|`() => ReactNode`|—|Custom actions for title bar right side|

**Sources:** [packages/react/src/components/DocxEditor.tsx296-306](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L296-L306)

### Callback Props

|Prop|Type|Description|
|---|---|---|
|`onChange`|`(document: Document) => void`|Called when document changes|
|`onSave`|`(buffer: ArrayBuffer) => void`|Called when document is saved|
|`onSelectionChange`|`(state: SelectionState \| null) => void`|Called when selection changes|
|`onError`|`(error: Error) => void`|Called on error|
|`onFontsLoaded`|`() => void`|Called when fonts finish loading|
|`onPrint`|`() => void`|Called when print is triggered|
|`onCopy`|`() => void`|Called when content is copied|
|`onCut`|`() => void`|Called when content is cut|
|`onPaste`|`() => void`|Called when content is pasted|

**Sources:** [packages/react/src/components/DocxEditor.tsx224-281](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L224-L281)

### Plugin Integration Props

|Prop|Type|Description|
|---|---|---|
|`externalPlugins`|`Plugin[]`|ProseMirror plugins from PluginHost|
|`onEditorViewReady`|`(view: EditorView) => void`|Called when ProseMirror view is ready|
|`onRenderedDomContextReady`|`(context: RenderedDomContext) => void`|Called when rendered DOM context is ready for plugin overlays|
|`pluginOverlays`|`ReactNode`|Plugin overlays to render inside viewport|

These props are used by `PluginHost` to integrate custom plugins. See [Plugin Architecture](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture) for details.

**Sources:** [packages/react/src/components/DocxEditor.tsx236-296](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L236-L296)

---

## Ref Methods

`DocxEditor` exposes imperative methods via `DocxEditorRef`:


### Method Details

|Method|Signature|Description|
|---|---|---|
|`getAgent`|`() => DocumentAgent \| null`|Returns the DocumentAgent for programmatic access (see [Headless API](https://deepwiki.com/eigenpal/docx-editor/8.1-headless-api-\(documentagent\)))|
|`getDocument`|`() => Document \| null`|Returns the current document model|
|`getEditorRef`|`() => PagedEditorRef \| null`|Returns the PagedEditor ref for low-level access|
|`save`|`(options?: { selective?: boolean }) => Promise<ArrayBuffer \| null>`|Saves document to ArrayBuffer. Pass `{ selective: false }` to force full repack|
|`setZoom`|`(zoom: number) => void`|Sets zoom level (1.0 = 100%)|
|`getZoom`|`() => number`|Gets current zoom level|
|`focus`|`() => void`|Focuses the editor|
|`getCurrentPage`|`() => number`|Gets current page number (1-indexed)|
|`getTotalPages`|`() => number`|Gets total page count|
|`scrollToPage`|`(pageNumber: number) => void`|Scrolls to specific page (1-indexed)|
|`openPrintPreview`|`() => void`|Opens print preview dialog|
|`print`|`() => void`|Prints document directly (bypasses preview)|

**Sources:** [packages/react/src/components/DocxEditor.tsx311-336](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L311-L336) [packages/react/src/components/DocxEditor.tsx1427-1477](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L1427-L1477)

---

## Basic Usage

### Minimal Example

```
import { DocxEditor } from '@eigenpal/docx-js-editor';
import '@eigenpal/docx-js-editor/styles/editor.css';
 
function App() {
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(null);
 
  return (
    <DocxEditor
      documentBuffer={buffer}
      onError={(error) => console.error(error)}
    />
  );
}

```

**Sources:** [examples/vite/src/App.tsx1-26](https://github.com/eigenpal/docx-editor/blob/74f74f87/examples/vite/src/App.tsx#L1-L26)

### With Ref and Callbacks

```
import { DocxEditor, type DocxEditorRef } from '@eigenpal/docx-js-editor';
 
function App() {
  const editorRef = useRef<DocxEditorRef>(null);
  const [fileName, setFileName] = useState('Untitled.docx');
 
  const handleSave = async () => {
    const buffer = await editorRef.current?.save();
    if (buffer) {
      // Download or upload buffer
      const blob = new Blob([buffer], { 
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' 
      });
      // ... download logic
    }
  };
 
  return (
    <DocxEditor
      ref={editorRef}
      documentBuffer={buffer}
      documentName={fileName}
      onDocumentNameChange={setFileName}
      onChange={(doc) => console.log('Document changed')}
      onError={(error) => console.error(error)}
      renderTitleBarRight={() => (
        <button onClick={handleSave}>Save</button>
      )}
    />
  );
}
```

**Sources:** [examples/vite/src/App.tsx85-225](https://github.com/eigenpal/docx-editor/blob/74f74f87/examples/vite/src/App.tsx#L85-L225) [examples/nextjs/app/components/Editor.tsx67-193](https://github.com/eigenpal/docx-editor/blob/74f74f87/examples/nextjs/app/components/Editor.tsx#L67-L193)

### With Custom Toolbar Items

```
<DocxEditor
  documentBuffer={buffer}
  toolbarExtra={
    <>
      <button onClick={handleSpellCheck}>Spell Check</button>
      <button onClick={handleWordCount}>Word Count</button>
    </>
  }
/>
```

**Sources:** [packages/react/src/components/DocxEditor.tsx259](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L259-L259) [docs/TOOLBAR.md199-211](https://github.com/eigenpal/docx-editor/blob/74f74f87/docs/TOOLBAR.md?plain=1#L199-L211)

---

## Document Loading Flow


```mermaid
sequenceDiagram
	participant User
	participant DocxEditor
	participant parseDocx
	participant History
	participant FontLoader
	participant ExtesionManager
	participant DocumentAgent
	
	
	User->>DocxEditor: Provide document Buffer
	DocxEditor->>DocxEditor: setState({isLoading:true})
	DocxEditor ->> parseDocx: parseDocx(documentBuffer)
	parseDocx -->> DocxEditor: Document
	
	DocxEditor->>History: reset(document)
	DocxEditor->>FontLoader: loadFonts(document)
	DocxEditor->>DocxEditor: setState({isLoading:false})
	
	DocxEditor->>ExtesionManager: already initialized (useMemo)
	DocxEditor->>DocumentAgent: new DocumentAgent(document)
	DocumentAgent-->>DocxEditor: agentRef.current
	
	Note over DocumentAgent,DocxEditor: PagedEditor rendres with document
```

### Parsing Effect

The document parsing logic is in [packages/react/src/components/DocxEditor.tsx935-974](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L935-L974) The effect runs when `documentBuffer` changes:

1. Sets `isLoading: true`
2. Calls `parseDocx(documentBuffer)` from `@eigenpal/docx-core/docx/parser`
3. Resets history with parsed document: `history.reset(doc)`
4. Loads document fonts asynchronously
5. Sets `isLoading: false` and clears `parseError`
6. On error, sets `parseError` and calls `onError` callback

**Sources:** [packages/react/src/components/DocxEditor.tsx935-974](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L935-L974)

### Agent Creation

After the document is loaded or updated, a `DocumentAgent` is created for programmatic access:

```
// Effect in DocxEditor.tsx:984-990
useEffect(() => {
  if (history.state) {
    agentRef.current = new DocumentAgent(history.state);
  } else {
    agentRef.current = null;
  }
}, [history.state]);
```

The agent is exposed via the `getAgent()` ref method.

**Sources:** [packages/react/src/components/DocxEditor.tsx984-990](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L984-L990) [packages/react/src/components/DocxEditor.tsx1427](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L1427-L1427)

---

## Extension System Initialization

The `ExtensionManager` is initialized once using `useMemo` and provides the ProseMirror schema and plugins:

```
// DocxEditor.tsx:798-803
const extensionManager = useMemo(() => {
  const mgr = new ExtensionManager(createStarterKit());
  mgr.buildSchema();
  mgr.initializeRuntime();
  return mgr;
}, []);
```

**StarterKit** bundles all core extensions (paragraph, table, image, bold, italic, etc.). The extension manager:

1. Builds the ProseMirror schema from node and mark extensions
2. Initializes runtime (creates plugins, commands, keymaps)
3. Is passed to `PagedEditor` via props

External plugins from `PluginHost` are merged with a suggestion mode plugin:

```
// DocxEditor.tsx:806-813
const suggestionPlugin = useMemo(
  () => createSuggestionModePlugin(false, author),
  []
);
const allExternalPlugins = useMemo(
  () => [suggestionPlugin, ...(externalPlugins ?? [])],
  [suggestionPlugin, externalPlugins]
);
```

**Sources:** [packages/react/src/components/DocxEditor.tsx798-813](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L798-L813)

---

## Editor Modes

`DocxEditor` supports three editing modes controlled by the `mode` prop (or internal state if uncontrolled):

```mermaid
stateDiagram

	[*] --> Editing

	state Editing {
		[*] --> DirectEdits
		DirectEdits --> NoTracking
	}
	Editing --> Suggesting: "User clicks Suggesting"
	
	state Suggesting {
		[*] --> TrackChanges
		TrachChanges --> InsertionMarks
		TrachChanges --> DelectionMarks
	}
	Suggesting --> Editing: "User clicks Editing"
	
	
	Suggesting --> Viewing: User clicks Viewing
	Editing --> Viewing: User clicks Viewing
	
	Viewing --> Suggesting: User clicks Suggesting
	Viewing --> Editing: User clicks Editing
	
	state Viewing {
		[*] --> ReadOnly
		ReadOnly --> ToolbarVisible
	}
	
```
### Mode Implementation

The mode dropdown is rendered in [packages/react/src/components/DocxEditor.tsx396-544](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L396-L544) as `EditingModeDropdown`. Mode changes are synced to ProseMirror via the suggestion mode plugin:

```
// DocxEditor.tsx:1021-1026
useEffect(() => {
  const view = pagedEditorRef.current?.getView();
  if (view) {
    setSuggestionMode(editingMode === 'suggesting', view.state, view.dispatch, author);
  }
}, [editingMode, author]);
```

**Sources:** [packages/react/src/components/DocxEditor.tsx373-394](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L373-L394) [packages/react/src/components/DocxEditor.tsx1021-1026](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L1021-L1026)

### Mode vs. ReadOnly

- `mode="viewing"`: Read-only with toolbar visible, user can switch modes
- `readOnly={true}`: Read-only with toolbar hidden, no mode switching

**Sources:** [packages/react/src/components/DocxEditor.tsx256-257](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L256-L257) [packages/react/src/components/DocxEditor.tsx692](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L692-L692)

---

## Internal State Management

`DocxEditor` maintains internal state via `useState<EditorState>`:

```
interface EditorState {
  isLoading: boolean;
  parseError: string | null;
  zoom: number;
  selectionFormatting: SelectionFormatting;
  paragraphIndentLeft: number;
  paragraphIndentRight: number;
  paragraphFirstLineIndent: number;
  paragraphHangingIndent: boolean;
  paragraphTabs: TabStop[] | null;
  pmTableContext: TableContextInfo | null;
  pmImageContext: { pos: number; wrapType: string; ... } | null;
}
```

**Sources:** [packages/react/src/components/DocxEditor.tsx341-367](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L341-L367)

### Selection State Updates

Selection changes from ProseMirror are handled in [packages/react/src/components/DocxEditor.tsx1059-1192](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L1059-L1192) The `handleSelectionChange` callback:

1. Extracts formatting state from ProseMirror selection
2. Updates `selectionFormatting` for toolbar
3. Extracts table context if cursor is in a table
4. Extracts image context if cursor is on an image
5. Updates ruler paragraph indent values
6. Calls `onSelectionChange` callback

**Sources:** [packages/react/src/components/DocxEditor.tsx1059-1192](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L1059-L1192)

### Document Change Handling

Document changes are handled via `handleDocumentChange` [packages/react/src/components/DocxEditor.tsx1038-1056](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L1038-L1056):

1. Pushes document to history stack
2. Calls `onChange` callback
3. Updates outline headings if sidebar is open
4. Re-extracts tracked changes (debounced to 300ms)

**Sources:** [packages/react/src/components/DocxEditor.tsx1038-1056](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L1038-L1056)

---

## Comments & Tracked Changes

`DocxEditor` manages comments and tracked changes in separate state:

```
const [comments, setComments] = useState<Comment[]>([]);
const [trackedChanges, setTrackedChanges] = useState<TrackedChangeEntry[]>([]);
const [showCommentsSidebar, setShowCommentsSidebar] = useState(false);
```

### Tracked Changes Extraction

Tracked changes are extracted from ProseMirror state via `extractTrackedChanges` [packages/react/src/components/DocxEditor.tsx711-754](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L711-L754):

1. Walks the document tree with `doc.descendants`
2. Finds text nodes with `insertion` or `deletion` marks
3. Merges adjacent entries with the same `revisionId`
4. Updates `trackedChanges` state

This is debounced to avoid full document walks on every keystroke in suggestion mode.

**Sources:** [packages/react/src/components/DocxEditor.tsx676-678](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L676-L678) [packages/react/src/components/DocxEditor.tsx711-754](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L711-L754)

### Comments Sidebar

The `CommentsSidebar` component displays comments and tracked changes. It's shown when:

- Comments exist in the document on load
- Tracked changes exist after extraction
- User clicks "Add comment" button

**Sources:** [packages/react/src/components/DocxEditor.tsx676-678](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L676-L678) [packages/react/src/components/DocxEditor.tsx1261-1268](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L1261-L1268)

---

## Header/Footer Editing

`DocxEditor` includes an inline header/footer editor that overlays the main editor:

```
const [hfEditPosition, setHfEditPosition] = useState<'header' | 'footer' | null>(null);
```

When `hfEditPosition` is set, the `InlineHeaderFooterEditor` component is rendered [packages/react/src/components/DocxEditor.tsx1371-1393](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L1371-L1393) and receives focus. Commands are routed to the H&F editor instead of the main editor:

```
const getActiveEditorView = useCallback(() => {
  if (hfEditPosition && hfEditorRef.current) {
    return hfEditorRef.current.getView();
  }
  return pagedEditorRef.current?.getView();
}, [hfEditPosition]);
```

**Sources:** [packages/react/src/components/DocxEditor.tsx667](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L667-L667) [packages/react/src/components/DocxEditor.tsx887-892](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L887-L892) [packages/react/src/components/DocxEditor.tsx1371-1393](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L1371-L1393)

---

## Lazy-Loaded Dialogs

Dialogs are lazy-loaded to reduce initial bundle size:

```
const FindReplaceDialog = lazy(() => import('./dialogs/FindReplaceDialog'));
const HyperlinkDialog = lazy(() => import('./dialogs/HyperlinkDialog'));
const TablePropertiesDialog = lazy(() =>
  import('./dialogs/TablePropertiesDialog').then((m) => ({ default: m.TablePropertiesDialog }))
);
// ... more dialogs
```

Each dialog is wrapped in `<Suspense>` when rendered:

```
<Suspense fallback={null}>
  {findReplace.isOpen && <FindReplaceDialog {...findReplace} />}
</Suspense>
```

**Sources:** [packages/react/src/components/DocxEditor.tsx67-85](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L67-L85) [packages/react/src/components/DocxEditor.tsx1277-1326](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L1277-L1326)

---

## Integration with PluginHost

`DocxEditor` integrates with `PluginHost` via several props:

```
externalPlugins?: Plugin[];               // ProseMirror plugins
onEditorViewReady?: (view: EditorView) => void;  // View ready callback
onRenderedDomContextReady?: (context: RenderedDomContext) => void;  // DOM context
pluginOverlays?: ReactNode;               // Overlays to render
```

The `PluginHost` wrapper (see [Plugin Architecture](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture)) uses these props to:

1. Inject custom ProseMirror plugins
2. Get access to the editor view for state inspection
3. Get access to the rendered DOM for positioning overlays
4. Render plugin UI overlays inside the editor viewport

**Sources:** [packages/react/src/components/DocxEditor.tsx236-295](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L236-L295)

---

## Responsive Zoom

`DocxEditor` supports responsive zoom via the `initialZoom` prop. The Vite example demonstrates auto-zoom based on viewport width:

```
// examples/vite/src/App.tsx:63-83
function useResponsiveLayout() {
  const calcZoom = () => {
    const pageWidth = 816 + 48; // 8.5in * 96dpi + padding
    const vw = window.innerWidth;
    return vw < pageWidth ? Math.max(0.35, Math.floor((vw / pageWidth) * 20) / 20) : 1.0;
  };
 
  const [zoom, setZoom] = useState(calcZoom);
  
  useEffect(() => {
    const onResize = () => setZoom(calcZoom());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
 
  return { zoom };
}
```

**Sources:** [examples/vite/src/App.tsx63-83](https://github.com/eigenpal/docx-editor/blob/74f74f87/examples/vite/src/App.tsx#L63-L83) [examples/vite/src/App.tsx216](https://github.com/eigenpal/docx-editor/blob/74f74f87/examples/vite/src/App.tsx#L216-L216)

---

## Error Handling

`DocxEditor` provides error handling at multiple levels:

1. **Parse Errors**: Caught during document parsing and displayed via `ParseError` component
2. **Error Boundary**: Wraps the entire editor with `ErrorBoundary` and `ErrorProvider`
3. **Error Callback**: `onError` prop is called for all errors

```
{state.parseError ? (
  <ParseError message={state.parseError} />
) : (
  <ErrorBoundary>
    <ErrorProvider>
      {/* Editor components */}
    </ErrorProvider>
  </ErrorBoundary>
)}

```

**Sources:** [packages/react/src/components/DocxEditor.tsx1216-1221](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L1216-L1221) [packages/react/src/components/DocxEditor.tsx962-969](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L962-L969)

---

## Complete Component Structure


```mermaid
flowchart TD

DocxEditor["DocxEditor<br/>(forwardRef)"]
-->ConditionalRendering

DocxEditor-->ErrorBoundary

subgraph MainUI

	subgraph ConditionalRendering
		LoadingIndicator["LoadingIndicator when isLoading"]
		ParseError["ParseError when parseError"]
		Placeholder["Placeholder when no document"]
	end
	
	ErrorBoundary-->ErrorProvider
	-->EditorContainer["div.docx-editor-container"]
	-->InlineHeaderfooterEditor & Toaster & Dialogs & Sidebars & EditorArea & ToolbarArea & ContextMenus 
	
	subgraph Dialogs
		FindReplaceDialog
		HyperlinkDialog
		TablePropertiesDialog
		ImagePropertiesDialog
		PageSetupDialog
		FootnotePropertiesDialog
	end
	
	subgraph Sidebars
		DocumentOutline
		CommentsSidebar
	end
	
	subgraph EditorArea
	   EditorContent["div.docx-editor-content"]
	   --> PageEditor & PluginOverlays
	end 
	
	subgraph ToolbarArea
		EditorToolbar["EditorToolbar<br/>(TitleBar + FormattingBar)"]
		HorizontalRuler
		VerticlarRuler
	end
	
	subgraph ContextMenus
		TextContextMenu
		HyperlinkPopup
	end
end
```
**Sources:** [packages/react/src/components/DocxEditor.tsx1216-1477](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/DocxEditor.tsx#L1216-L1477)

### On this page

- [DocxEditor Component](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#docxeditor-component)
- [Purpose & Scope](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#purpose-scope)
- [Component Overview](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#component-overview)
- [Component Architecture](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#component-architecture)
- [Props Interface](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#props-interface)
- [Core Document Props](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#core-document-props)
- [Editing Mode Props](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#editing-mode-props)
- [UI Customization Props](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#ui-customization-props)
- [Title Bar Customization Props](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#title-bar-customization-props)
- [Callback Props](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#callback-props)
- [Plugin Integration Props](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#plugin-integration-props)
- [Ref Methods](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#ref-methods)
- [Method Details](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#method-details)
- [Basic Usage](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#basic-usage)
- [Minimal Example](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#minimal-example)
- [With Ref and Callbacks](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#with-ref-and-callbacks)
- [With Custom Toolbar Items](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#with-custom-toolbar-items)
- [Document Loading Flow](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#document-loading-flow)
- [Parsing Effect](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#parsing-effect)
- [Agent Creation](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#agent-creation)
- [Extension System Initialization](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#extension-system-initialization)
- [Editor Modes](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#editor-modes)
- [Mode Implementation](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#mode-implementation)
- [Mode vs. ReadOnly](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#mode-vs-readonly)
- [Internal State Management](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#internal-state-management)
- [Selection State Updates](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#selection-state-updates)
- [Document Change Handling](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#document-change-handling)
- [Comments & Tracked Changes](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#comments-tracked-changes)
- [Tracked Changes Extraction](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#tracked-changes-extraction)
- [Comments Sidebar](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#comments-sidebar)
- [Header/Footer Editing](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#headerfooter-editing)
- [Lazy-Loaded Dialogs](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#lazy-loaded-dialogs)
- [Integration with PluginHost](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#integration-with-pluginhost)
- [Responsive Zoom](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#responsive-zoom)
- [Error Handling](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#error-handling)
- [Complete Component Structure](https://deepwiki.com/eigenpal/docx-editor/5.1-docxeditor-component#complete-component-structure)


---

# 5.2 Toolbar System
# Toolbar System

Relevant source files

- [](packages/core/src/prosemirror/commands/table.ts)
- [](packages/react/src/components/DocxEditor.tsx)
- [](packages/react/src/components/FormattingBar.tsx)
- [](packages/react/src/components/TitleBar.tsx)
- [](packages/react/src/components/Toolbar.tsx)
- [](packages/react/src/components/dialogs/PageSetupDialog.tsx)
- [](packages/react/src/components/dialogs/index.ts)
- [](packages/react/src/components/ui/AdvancedColorPicker.tsx)
- [](packages/react/src/components/ui/TableBorderColorPicker.tsx)
- [](packages/react/src/components/ui/TableCellFillPicker.tsx)
- [](packages/react/src/components/ui/TableOptionsDropdown.tsx)
- [](packages/react/src/index.ts)
- [](packages/react/src/ui.ts)

The toolbar system provides formatting controls and menu commands for the DOCX editor. It offers multiple layouts (single-row classic, two-row Google Docs-style) with extensive customization options for showing/hiding controls, handling formatting actions, and managing editor state synchronization.

For the main editor component that integrates the toolbar, see [DocxEditor Component](docx-editor/5.1-docxeditor-component). For individual UI controls like color pickers and font selectors, see [UI Controls](docx-editor/5.3-ui-controls). For modal dialogs triggered from toolbar actions, see [Dialogs & Modals](docx-editor/5.4-dialogs-and-modals).

---

## Toolbar Variants

The system provides three main toolbar configurations:

### Classic Toolbar (`Toolbar`)

Single-row layout combining dropdown menus (File, Format, Insert) with icon-based formatting controls. Internally uses `FormattingBar` in inline mode.

```
<Toolbar
  currentFormatting={selectionFormatting}
  onFormat={handleFormat}
  onUndo={handleUndo}
  onRedo={handleRedo}
  canUndo={canUndo}
  canRedo={canRedo}
/>
```

**Sources:** [packages/react/src/components/Toolbar.tsx330-516](packages/react/src/components/Toolbar.tsx#L330-L516)

### Two-Row Toolbar (`EditorToolbar`)

Google Docs-style layout with two rows:

- Row 1: Logo + editable document name + right-aligned actions
- Row 2: Formatting controls (uses `FormattingBar`)

Composed from `TitleBar` (row 1) and `FormattingBar` (row 2):

```
<EditorToolbar>
  {/* TitleBar content */}
  <Logo>...</Logo>
  <DocumentName value={name} onChange={setName} />
  <TitleBarRight>...</TitleBarRight>
  
  {/* FormattingBar renders in second row */}
</EditorToolbar>

```

**Sources:** [packages/react/src/components/TitleBar.tsx256-311](packages/react/src/components/TitleBar.tsx#L256-L311)

### Standalone Formatting Bar (`FormattingBar`)

Icon-based formatting controls without menus. Can render inline (with `display: contents`) or as a standalone toolbar.

```
<FormattingBar
  currentFormatting={formatting}
  onFormat={handleFormat}
  inline={false}  // Renders as standalone bar
/>
```

**Sources:** [packages/react/src/components/FormattingBar.tsx70-628](packages/react/src/components/FormattingBar.tsx#L70-L628)

---

## Component Hierarchy

```mermaid 
flowchart TD

subgraph ToolbarVariants
	Toolbar["Tooblar<br/>(Classic single-row)"]
	EditorToolbar["EditorTooblar<br/>(Two-row layout)"]
	FormattingBar["FormattingBar<br/>(Icon controls)"]
	
	EditorToolbar & Toolbar --> FormattingBar
end
Toolbar-->MenuSystem
FormattingBar --> UIControls & ToolbarPrimitives

subgraph UIControls["UI Controls"]
	FontPicker
	FontSizePicker
	AdvancedColorPicker
	AlignmentButtons
	ListButtons
	StylePicker
	TableBorderPicker
	ImageWrapDropdown
end

subgraph ToolbarPrimitives
	ToolbarButton
	ToolbarGroup
	ToolbarSeparator
end

subgraph MenuSystem
	MenuDropdown
	TableGridInline
end

subgraph TitleBarComponents
	TitleBar
	--> Logo & DocumentName & MenuBar & TitleBarRight
end
MenuBar --> MenuDropdown
```

**Sources:** [packages/react/src/components/Toolbar.tsx330-516](packages/react/src/components/Toolbar.tsx#L330-L516) [packages/react/src/components/TitleBar.tsx1-312](packages/react/src/components/TitleBar.tsx#L1-L312) [packages/react/src/components/FormattingBar.tsx1-629](packages/react/src/components/FormattingBar.tsx#L1-L629)

---

## Formatting Action System

The toolbar communicates with the editor through a discriminated union of formatting actions:

```mermaid
flowchart

subgraph ToolbarUI
	ToolbarButton["ToolbarButton<br/>onClick handler"]
	UIControl["UI Control<br/>(FontPicker, ColorPicker)"]
end
ToolbarButton-->SimpleAction
UIControl-->ComplexAction

subgraph ActionTypes
	SimpleAction["Simple action<br/>bold|italic|underline|clearFormating|..."]
	ComplexAction["Complex action<br/>{type:fontFamily,value}<br/>{type:textColor,value:ColorValue}<br/>{type:alignment,value:ParagraphAlighment}"]
end
SimpleAction & ComplexAction --> onFormat

subgraph Handler
	onFormat["onFormat(action:FormattingAction)"]
end
onFormat --> toggleBold & setFontFamily & setTextColor

subgraph ProseMirrorCommands
	toggleBold
	setFontFamily
	setTextColor
end
```
### FormattingAction Type

Defined as a discriminated union:

|Action Type|Value|Example|
|---|---|---|
|Simple string|`'bold' \| 'italic' \| 'underline' \| 'strikethrough'`|`'bold'`|
|Simple string|`'superscript' \| 'subscript' \| 'clearFormatting'`|`'clearFormatting'`|
|Simple string|`'bulletList' \| 'numberedList' \| 'indent' \| 'outdent'`|`'bulletList'`|
|Simple string|`'insertLink' \| 'setRtl' \| 'setLtr'`|`'insertLink'`|
|Font family|`{type: 'fontFamily', value: string}`|`{type: 'fontFamily', value: 'Arial'}`|
|Font size|`{type: 'fontSize', value: number}`|`{type: 'fontSize', value: 12}`|
|Text color|`{type: 'textColor', value: ColorValue \| string}`|`{type: 'textColor', value: {rgb: 'FF0000'}}`|
|Highlight|`{type: 'highlightColor', value: string}`|`{type: 'highlightColor', value: 'yellow'}`|
|Alignment|`{type: 'alignment', value: ParagraphAlignment}`|`{type: 'alignment', value: 'center'}`|
|Line spacing|`{type: 'lineSpacing', value: number}`|`{type: 'lineSpacing', value: 360}`|
|Style|`{type: 'applyStyle', value: string}`|`{type: 'applyStyle', value: 'Heading1'}`|

**Sources:** [packages/react/src/components/Toolbar.tsx78-99](packages/react/src/components/Toolbar.tsx#L78-L99)

### Selection Formatting State

The toolbar displays active formatting based on `SelectionFormatting`:

```
interface SelectionFormatting {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  superscript?: boolean;
  subscript?: boolean;
  fontFamily?: string;
  fontSize?: number;  // in half-points
  color?: string;
  highlight?: string;
  alignment?: ParagraphAlignment;
  listState?: ListState;
  lineSpacing?: number;  // in twips
  styleId?: string;
  indentLeft?: number;
  bidi?: boolean;
}
```

**Sources:** [packages/react/src/components/Toolbar.tsx40-73](packages/react/src/components/Toolbar.tsx#L40-L73)

---

## Integration with DocxEditor

```mermaid
flowchart TD 

subgraph DocxEditorComponent
	DocxEditor["DocxEditor Main orchestrator"]
	EditorState["EditorState {selectionFormatting, pmTableContext, pmImageContext}"]
	PagedEditor["PagedEditor ProseMirror view"]
end
DocxEditor--"showToolbar prop"-->TitleBar & MenuBar
DocxEditor--> tableContext & imageContext
PagedEditor--"selection change"-->handleSelectionChange
EditorState-->FormattingBar


subgraph Commands
	ProseMirrorCommands["ProseMirrorCommands toggleBold, setFontFamily, etc."]
end
ProseMirrorCommands --> PagedEditor


subgraph Callbacks
	handleFormat["handleFormat(action)"]
	handleSelectionChange["handleSelectionChange(state)"]
end
handleFormat --> ProseMirrorCommands
handleSelectionChange --> EditorState

subgraph Toolbar
	TitleBar
	MenuBar
	onFormat
	onInsertTable
	FormattingBar
end
onFormat & onInsertTable --> handleFormat

tableContext
imageContext
```

### Key Integration Points

**Toolbar Props from DocxEditor:**

The `DocxEditor` component passes these props to configure the toolbar:

|Prop|Type|Purpose|
|---|---|---|
|`showToolbar`|`boolean`|Whether to render the toolbar (default: true)|
|`showZoomControl`|`boolean`|Whether to show zoom control (default: true)|
|`showPrintButton`|`boolean`|Whether to show print button (default: true)|
|`toolbarExtra`|`ReactNode`|Custom toolbar items to append|
|`renderLogo`|`() => ReactNode`|Custom logo for TitleBar|
|`documentName`|`string`|Document name shown in TitleBar|
|`onDocumentNameChange`|`(name: string) => void`|Callback when document name changes|
|`documentNameEditable`|`boolean`|Whether document name is editable (default: true)|
|`renderTitleBarRight`|`() => ReactNode`|Custom right-side actions for TitleBar|

**Sources:** [packages/react/src/components/DocxEditor.tsx242-305](packages/react/src/components/DocxEditor.tsx#L242-L305)

**Selection State Synchronization:**

The toolbar receives `currentFormatting` derived from ProseMirror selection state:

1. `handleSelectionChange` callback fires on ProseMirror selection change [packages/react/src/components/DocxEditor.tsx1059-1129](packages/react/src/components/DocxEditor.tsx#L1059-L1129)
2. Updates `state.selectionFormatting` with current text/paragraph formatting
3. Extracts table context if cursor is in a table
4. Extracts image context if cursor is on an image node
5. Toolbar re-renders with updated state

**Action Handlers:**

Toolbar actions are dispatched through handler functions:

```
const handleFormattingAction = useCallback((action: FormattingAction) => {
  const view = getActiveEditorView();
  if (!view) return;
  
  if (action === 'bold') toggleBold(view.state, view.dispatch);
  else if (action === 'italic') toggleItalic(view.state, view.dispatch);
  else if (typeof action === 'object' && action.type === 'fontFamily') {
    setFontFamily(action.value)(view.state, view.dispatch);
  }
  // ... etc
}, []);
```

**Sources:** [packages/react/src/components/DocxEditor.tsx1131-1295](packages/react/src/components/DocxEditor.tsx#L1131-L1295)

---

## Toolbar Configuration

### Showing/Hiding Controls

Both `Toolbar` and `FormattingBar` support granular control over which controls are displayed:

```
<FormattingBar
  showFontPicker={true}
  showFontSizePicker={true}
  showTextColorPicker={true}
  showHighlightColorPicker={true}
  showAlignmentButtons={true}
  showListButtons={true}
  showLineSpacingPicker={true}
  showStylePicker={true}
  showZoomControl={true}
  showPrintButton={true}
  showTableInsert={true}
/>
```

**Sources:** [packages/react/src/components/Toolbar.tsx129-164](packages/react/src/components/Toolbar.tsx#L129-L164) [packages/react/src/components/FormattingBar.tsx36-106](packages/react/src/components/FormattingBar.tsx#L36-L106)

### Context-Sensitive Controls

The toolbar shows additional controls based on cursor context:

**Table Controls:** Displayed when `tableContext.isInTable === true`

- `TableBorderPicker` - Border style presets
- `TableBorderColorPicker` - Border color selector
- `TableBorderWidthPicker` - Border width selector
- `TableCellFillPicker` - Cell background color
- `TableMoreDropdown` - Additional table operations

**Sources:** [packages/react/src/components/FormattingBar.tsx586-612](packages/react/src/components/FormattingBar.tsx#L586-L612)

**Image Controls:** Displayed when `imageContext !== null`

- `ImageWrapDropdown` - Text wrapping options
- `ImageTransformDropdown` - Rotate/flip operations
- Image properties button (alt text, border)

**Sources:** [packages/react/src/components/FormattingBar.tsx562-583](packages/react/src/components/FormattingBar.tsx#L562-L583)

### Context System

`FormattingBar` can work in two modes:

1. **Standalone:** Receives all props explicitly
2. **Context-aware:** Reads props from `EditorToolbarContext`

The context system allows `EditorToolbar` to provide shared props to both `TitleBar.MenuBar` and `FormattingBar`:

```
// FormattingBar reads from context if available
function useFormattingBarProps(props: FormattingBarProps): FormattingBarProps {
  const ctx = useContext(EditorToolbarContext);
  if (ctx) {
    return { ...ctx, ...stripUndefined(props) };  // Explicit props override
  }
  return props;
}
```

**Sources:** [packages/react/src/components/FormattingBar.tsx46-54](packages/react/src/components/FormattingBar.tsx#L46-L54)

---

## Menus and Dropdowns

### File Menu

Available actions:

- Print (Ctrl+P) - when `showPrintButton && onPrint` provided
- Page setup - when `onPageSetup` provided

**Sources:** [packages/react/src/components/Toolbar.tsx414-434](packages/react/src/components/Toolbar.tsx#L414-L434)

### Format Menu

Available actions:

- Left-to-right text - triggers `'setLtr'` action
- Right-to-left text - triggers `'setRtl'` action

**Sources:** [packages/react/src/components/Toolbar.tsx437-452](packages/react/src/components/Toolbar.tsx#L437-L452)

### Insert Menu

Available actions:

- Image - when `onInsertImage` provided
- Table - when `showTableInsert && onInsertTable` provided (shows `TableGridInline` for size selection)
- Page break - when `onInsertPageBreak` provided
- Table of contents - when `onInsertTOC` provided

**Sources:** [packages/react/src/components/Toolbar.tsx455-494](packages/react/src/components/Toolbar.tsx#L455-L494)

### MenuDropdown Implementation

Menus use the `MenuDropdown` component with support for:

- Icons (Material Symbols)
- Keyboard shortcuts
- Separators
- Submenu content (for table grid picker)

```
<MenuDropdown
  label="Insert"
  items={[
    { icon: 'image', label: 'Image', onClick: onInsertImage },
    { 
      icon: 'grid_on', 
      label: 'Table',
      submenuContent: (closeMenu) => (
        <TableGridInline onInsert={(rows, cols) => {
          handleTableInsert(rows, cols);
          closeMenu();
        }} />
      )
    },
    { type: 'separator' },
    { icon: 'page_break', label: 'Page break', onClick: onInsertPageBreak }
  ]}
/>
```

**Sources:** [packages/react/src/components/TitleBar.tsx192-231](packages/react/src/components/TitleBar.tsx#L192-L231)

---

## Keyboard Shortcuts

The toolbar system implements keyboard shortcuts for common formatting actions:

|Shortcut|Action|Implementation|
|---|---|---|
|`Ctrl+B`|Bold|`handleFormat('bold')`|
|`Ctrl+I`|Italic|`handleFormat('italic')`|
|`Ctrl+U`|Underline|`handleFormat('underline')`|
|`Ctrl+Shift+=`|Superscript|`handleFormat('superscript')`|
|`Ctrl+=`|Subscript|`handleFormat('subscript')`|
|`Ctrl+L`|Align left|`handleAlignmentChange('left')`|
|`Ctrl+E`|Align center|`handleAlignmentChange('center')`|
|`Ctrl+R`|Align right|`handleAlignmentChange('right')`|
|`Ctrl+J`|Justify|`handleAlignmentChange('both')`|
|`Ctrl+K`|Insert link|`handleFormat('insertLink')`|

Shortcuts are implemented in `FormattingBar` via `useEffect` with a `keydown` listener:

**Sources:** [packages/react/src/components/FormattingBar.tsx239-305](packages/react/src/components/FormattingBar.tsx#L239-L305)

Shortcuts can be disabled by setting `enableShortcuts={false}` on the toolbar.

---

## Focus Management

The toolbar prevents focus loss during interactions to maintain editor selection:

### Mouse Event Handling

```
// Prevent default on mousedown (except for interactive elements)
const handleToolbarMouseDown = (e: React.MouseEvent) => {
  const target = e.target as HTMLElement;
  const isInteractive = 
    target.tagName === 'INPUT' || 
    target.tagName === 'TEXTAREA' || 
    target.tagName === 'SELECT';
  
  if (!isInteractive) {
    e.preventDefault();  // Prevents focus change
  }
};
 
// Refocus editor after mouseup
const handleToolbarMouseUp = (e: React.MouseEvent) => {
  requestAnimationFrame(() => {
    onRefocusEditor?.();
  });
};
```

**Sources:** [packages/react/src/components/Toolbar.tsx368-397](packages/react/src/components/Toolbar.tsx#L368-L397)

This ensures that:

1. Clicking toolbar buttons doesn't steal focus from the editor
2. Selection state is preserved during formatting operations
3. User can continue typing immediately after toolbar interaction

### Last Selection Tracking

`DocxEditor` maintains `lastSelectionRef` to restore selection after dialogs:

**Sources:** [packages/react/src/components/DocxEditor.tsx821](packages/react/src/components/DocxEditor.tsx#L821-L821)

---

## Table Actions

When the cursor is inside a table, the toolbar shows table-specific controls that dispatch `TableAction` objects:

```mermaid
flowchart

subgraph TableContextDeletion
	ProseMirrorState
	-->getTableContext["getTableContext(state)"]
	-->TableContextInfo["TableContextInfo<br/>{isInTable, rowCount, columnCount, canSplitCell, cellBorderColor, etc.}"]
end
TableContextInfo--enables-->TableBorderPicker & TableBorderColorPicker
TableContextInfo--current_color-->TableBorderColorPicker

subgraph TableControls
	TableBorderPicker
	TableBorderColorPicker
	TableBorderWidthPicker
	TableCellFillPicker
	TableMoreDropdown
end
TableBorderPicker --> TableActionBorder
TableBorderColorPicker --> TableActionBorderColor
TableBorderWidthPicker --> TableActionBorderWidth
TableCellFillPicker --> TableActionCellColor
TableMoreDropdown --> TableActionMore

subgraph TableActions
	TableActionBorder["TableAction"]
	TableActionBorderColor["TableAction"]
	TableActionBorderWidth["TableAction"]
	TableActionCellColor["TableAction"]
	TableActionMore["TableAction"]
end
TableActionBorder & TableActionBorderColor & TableActionBorderWidth & TableActionCellColor & TableActionMore --> onTableAction

subgraph Handler
	onTableAction["onTableAction(action)"]
end

```

### TableAction Type

```
type TableAction =
  // Border presets
  | { type: 'borderAll' | 'borderOutside' | 'borderInside' | 'borderNone' }
  // Individual borders
  | { type: 'borderTop' | 'borderBottom' | 'borderLeft' | 'borderRight' }
  // Border styling
  | { type: 'borderColor'; color: string }
  | { type: 'borderWidth'; size: number }
  // Cell styling
  | { type: 'cellFillColor'; color: string | null }
  | { type: 'cellVerticalAlign'; align: 'top' | 'center' | 'bottom' }
  // Insert/delete
  | { type: 'addRowAbove' | 'addRowBelow' | 'addColumnLeft' | 'addColumnRight' }
  | { type: 'deleteRow' | 'deleteColumn' | 'deleteTable' }
  | { type: 'selectRow' | 'selectColumn' | 'selectTable' }
  // Merge/split
  | { type: 'mergeCells' | 'splitCell' }
  // ... and more
```

**Sources:** [packages/react/src/components/ui/TableToolbar.tsx1-218](packages/react/src/components/ui/TableToolbar.tsx#L1-L218)

### Example: Border Color Picker

The `TableBorderColorPicker` wraps `AdvancedColorPicker` and translates color values to table actions:

```
function TableBorderColorPicker({ onAction, theme, value }) {
  const handleChange = useCallback((color: ColorValue | string) => {
    if (typeof color === 'string') {
      onAction({ type: 'borderColor', color: color.replace(/^#/, '') });
    } else if (color.rgb) {
      onAction({ type: 'borderColor', color: color.rgb });
    }
  }, [onAction]);
  
  return (
    <AdvancedColorPicker
      mode="border"
      value={value}
      onChange={handleChange}
      theme={theme}
    />
  );
}
```

**Sources:** [packages/react/src/components/ui/TableBorderColorPicker.tsx1-54](packages/react/src/components/ui/TableBorderColorPicker.tsx#L1-L54)

---

## Styling and Theming

### CSS Variables

The toolbar components use CSS variables for theming:

|Variable|Usage|
|---|---|
|`--doc-text`|Primary text color|
|`--doc-text-muted`|Secondary/muted text|
|`--doc-border`|Border color|
|`--doc-bg-hover`|Hover background|
|`--doc-primary`|Primary accent color|
|`--doc-primary-light`|Light primary background|
|`--doc-error`|Error/danger color|

**Sources:** [packages/react/src/components/FormattingBar.tsx343-356](packages/react/src/components/FormattingBar.tsx#L343-L356)

### Toolbar Button States

`ToolbarButton` uses shadcn-style variants:

- **Default:** Gray text, transparent background
- **Hover:** Dark text, light gray background
- **Active:** Dark background, white text
- **Disabled:** 30% opacity, not-allowed cursor

**Sources:** [packages/react/src/components/Toolbar.tsx248-295](packages/react/src/components/Toolbar.tsx#L248-L295)

### Responsive Behavior

The formatting bar uses a rounded pill design that scrolls horizontally on overflow:

```
className={cn(
  !inline && 'flex items-center px-2 py-1 bg-[#f1f5f9] rounded-full min-h-[36px] overflow-x-auto mx-2 mb-1',
  className
)}
```

**Sources:** [packages/react/src/components/FormattingBar.tsx343-356](packages/react/src/components/FormattingBar.tsx#L343-L356)

---

## Advanced Color Picker

The `AdvancedColorPicker` is used throughout the toolbar for text color, highlight, and border colors.

### Features

- **Theme colors:** 10×7 matrix of theme color tints/shades
- **Standard colors:** 10 predefined colors
- **Custom hex input:** Type any 6-digit hex color
- **Auto/No color:** Mode-specific default color
- **Light color detection:** Adds border to very light colors for visibility

### Modes

|Mode|Purpose|Auto Behavior|Icon|
|---|---|---|---|
|`'text'`|Font color|Black (`#000000`)|`format_color_text`|
|`'highlight'`|Text highlight|No color (transparent)|`ink_highlighter`|
|`'border'`|Table/image borders|Black (`#000000`)|`border_color`|

**Sources:** [packages/react/src/components/ui/AdvancedColorPicker.tsx17-32](packages/react/src/components/ui/AdvancedColorPicker.tsx#L17-L32)

### Theme Color Matrix

Generated from the document's theme color scheme:

```
const colorScheme: ThemeColorScheme = theme?.colorScheme;
const matrix = generateThemeTintShadeMatrix(colorScheme);
// Returns: ThemeMatrixCell[][] (7 rows × 10 columns)
// Each cell: { hex, themeSlot, tint?, shade?, label }

```

**Sources:** [packages/react/src/components/ui/AdvancedColorPicker.tsx344](packages/react/src/components/ui/AdvancedColorPicker.tsx#L344-L344)

### Output Format

The picker emits different formats based on mode:

- **Text/border mode:** `ColorValue` objects with theme reference: `{themeColor: 'accent1', themeTint: '40', rgb: 'A6D8FF'}`
- **Highlight mode:** Hex strings: `'FFFF00'` or `'none'`

**Sources:** [packages/react/src/components/ui/AdvancedColorPicker.tsx357-386](packages/react/src/components/ui/AdvancedColorPicker.tsx#L357-L386)

---

## TitleBar Composition

The `TitleBar` component uses a children-based composition pattern:

```
<TitleBar>
  <Logo>
    <img src="/logo.svg" alt="Logo" />
  </Logo>
  
  <DocumentName 
    value={documentName} 
    onChange={handleNameChange}
    editable={true}
  />
  
  <TitleBarRight>
    <button>Share</button>
    <button>Save</button>
  </TitleBarRight>
  
  <MenuBar />
</TitleBar>
```

The component separates children into slots using type checking:

```
Children.forEach(children, (child) => {
  if (child.type === Logo) logoItem = child;
  else if (child.type === TitleBarRight) rightItem = child;
  else if (child.type === MenuBar) menuBarItems.push(child);
  else middleTopItems.push(child);  // Goes next to DocumentName
});
```

**Sources:** [packages/react/src/components/TitleBar.tsx262-273](packages/react/src/components/TitleBar.tsx#L262-L273)

### Layout Structure

```
┌──────────────────────────────────────────────────────────┐
│ ┌────────┐  ┌─────────────────┐         ┌─────────────┐ │
│ │  Logo  │  │  Document Name  │         │    Right    │ │
│ │        │  │  Menu Bar       │         │   Actions   │ │
│ └────────┘  └─────────────────┘         └─────────────┘ │
└──────────────────────────────────────────────────────────┘
```

- Left column: Logo (default doc icon if not provided)
- Center column: Document name on top, menu bar below
- Right column: Right-aligned actions

**Sources:** [packages/react/src/components/TitleBar.tsx289-309](packages/react/src/components/TitleBar.tsx#L289-L309)

### On this page

- [Toolbar System](docx-editor/5.2-toolbar-system#toolbar-system)
- [Toolbar Variants](docx-editor/5.2-toolbar-system#toolbar-variants)
- [Classic Toolbar (`Toolbar`)](docx-editor/5.2-toolbar-system#classic-toolbar-toolbar)
- [Two-Row Toolbar (`EditorToolbar`)](docx-editor/5.2-toolbar-system#two-row-toolbar-editortoolbar)
- [Standalone Formatting Bar (`FormattingBar`)](docx-editor/5.2-toolbar-system#standalone-formatting-bar-formattingbar)
- [Component Hierarchy](docx-editor/5.2-toolbar-system#component-hierarchy)
- [Formatting Action System](docx-editor/5.2-toolbar-system#formatting-action-system)
- [FormattingAction Type](docx-editor/5.2-toolbar-system#formattingaction-type)
- [Selection Formatting State](docx-editor/5.2-toolbar-system#selection-formatting-state)
- [Integration with DocxEditor](docx-editor/5.2-toolbar-system#integration-with-docxeditor)
- [Key Integration Points](docx-editor/5.2-toolbar-system#key-integration-points)
- [Toolbar Configuration](docx-editor/5.2-toolbar-system#toolbar-configuration)
- [Showing/Hiding Controls](docx-editor/5.2-toolbar-system#showinghiding-controls)
- [Context-Sensitive Controls](docx-editor/5.2-toolbar-system#context-sensitive-controls)
- [Context System](docx-editor/5.2-toolbar-system#context-system)
- [Menus and Dropdowns](docx-editor/5.2-toolbar-system#menus-and-dropdowns)
- [File Menu](docx-editor/5.2-toolbar-system#file-menu)
- [Format Menu](docx-editor/5.2-toolbar-system#format-menu)
- [Insert Menu](docx-editor/5.2-toolbar-system#insert-menu)
- [MenuDropdown Implementation](docx-editor/5.2-toolbar-system#menudropdown-implementation)
- [Keyboard Shortcuts](docx-editor/5.2-toolbar-system#keyboard-shortcuts)
- [Focus Management](docx-editor/5.2-toolbar-system#focus-management)
- [Mouse Event Handling](docx-editor/5.2-toolbar-system#mouse-event-handling)
- [Last Selection Tracking](docx-editor/5.2-toolbar-system#last-selection-tracking)
- [Table Actions](docx-editor/5.2-toolbar-system#table-actions)
- [TableAction Type](docx-editor/5.2-toolbar-system#tableaction-type)
- [Example: Border Color Picker](docx-editor/5.2-toolbar-system#example-border-color-picker)
- [Styling and Theming](docx-editor/5.2-toolbar-system#styling-and-theming)
- [CSS Variables](docx-editor/5.2-toolbar-system#css-variables)
- [Toolbar Button States](docx-editor/5.2-toolbar-system#toolbar-button-states)
- [Responsive Behavior](docx-editor/5.2-toolbar-system#responsive-behavior)
- [Advanced Color Picker](docx-editor/5.2-toolbar-system#advanced-color-picker)
- [Features](docx-editor/5.2-toolbar-system#features)
- [Modes](docx-editor/5.2-toolbar-system#modes)
- [Theme Color Matrix](docx-editor/5.2-toolbar-system#theme-color-matrix)
- [Output Format](docx-editor/5.2-toolbar-system#output-format)
- [TitleBar Composition](docx-editor/5.2-toolbar-system#titlebar-composition)
- [Layout Structure](docx-editor/5.2-toolbar-system#layout-structure)



---

# 5.3 Ui Controls
# UI Controls

Relevant source files

- [](.husky/pre-commit)
- [](packages/core/src/prosemirror/commands/table.ts)
- [](packages/react/src/components/DocxEditor.tsx)
- [](packages/react/src/components/Toolbar.tsx)
- [](packages/react/src/components/dialogs/PageSetupDialog.tsx)
- [](packages/react/src/components/dialogs/index.ts)
- [](packages/react/src/components/ui/AdvancedColorPicker.tsx)
- [](packages/react/src/components/ui/TableBorderColorPicker.tsx)
- [](packages/react/src/components/ui/TableCellFillPicker.tsx)
- [](packages/react/src/components/ui/TableOptionsDropdown.tsx)
- [](packages/react/src/index.ts)
- [](packages/react/src/ui.ts)

This page documents the React UI control components that provide user interface elements for formatting, navigation, and document manipulation. These are the individual interactive widgets used throughout the editor, particularly in the toolbar and formatting bar.

For information about the overall toolbar structure and layout, see [Toolbar System](docx-editor/5.2-toolbar-system). For modal dialogs and popup interfaces, see [Dialogs & Modals](docx-editor/5.4-dialogs-and-modals). For the main editor component API, see [DocxEditor Component](docx-editor/5.1-docxeditor-component).

---

## Overview

UI controls are the atomic building blocks of the editor's interface. They are designed to be:

- **Reusable**: Each control can be used independently or composed into larger UI structures
- **Framework-aware**: React components with hooks for state management
- **Type-safe**: Full TypeScript definitions for props and state
- **Accessible**: ARIA attributes and keyboard navigation support
- **Themeable**: Respect CSS custom properties for consistent styling

The controls are organized into several functional categories based on their purpose.

---

## Control Categories

The following diagram shows the major categories of UI controls and their representative components:

```
Specialized:
- ResponsiveToolbar: Adaptive layout
- MenuDropdown: Menu system
- TableGridInline: Table size selector
  
  
Status Indicator:
- UnsavedIndicator: Save status
- LoadingIndicator: Loading state
  
  
Navigation & Display:
- ZoomControl: Zoom level
- HorizontalRuler: Maing/tab guides
- VerticalRuler: Page height guide
- PrintButton: Print preview
  
  
Table Controls:
- TableToolbar: Table operations
- TableBorderPicker: Border presets 
- TableBorderColorPicker: Border colors
- TableBorderWidthPicker: Border widths
- TableCellFillPicker: Cell Fill colors
- TableMergeButton: Merge/split cells
- TableInsertButtons: Row/column insert
- TableMoreDropdown: Addition options


Button Groups:
- AlignmentButtons: Text Alignemnt
- ListButtons: List formatting
- ToolbarButtons: Base button
- ToolbarGroup: Button container
  
  
Picker Controls:
- FontPicker: Font familiy selection
- FontSizePicker: Font size selection
- ColorPicker: Simpel color piker
- AdvancedColorPicker: Theme-aware colors
- StylePicker: Paragraph styles
- LineSpacingPicker: Line spacing options
  
```

**Sources:** [packages/react/src/index.ts108-297](packages/react/src/index.ts#L108-L297) [packages/react/src/ui.ts12-176](packages/react/src/ui.ts#L12-L176)

---

## Picker Components

Picker components provide dropdown interfaces for selecting values from predefined options or custom input.

### FontPicker

Allows users to select from available fonts. Displays font names in their actual typeface when the font is loaded.

**Component:** `FontPicker`  
**Props:** `FontPickerProps`  
**Key Features:**

- Dropdown with font family list
- Live font preview in menu items
- Custom font input option
- Recent fonts section
- Search/filter capability

**Export Location:** [packages/react/src/index.ts183](packages/react/src/index.ts#L183-L183) [packages/react/src/ui.ts62](packages/react/src/ui.ts#L62-L62)

**Type Definition:**

```
interface FontPickerProps {
  value?: string;              // Current font family
  onChange?: (font: string) => void;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  showRecent?: boolean;        // Show recently used fonts
  maxRecent?: number;          // Max recent fonts to display
}
 
interface FontOption {
  family: string;              // Font family name
  category?: string;           // Generic family (serif, sans-serif, etc.)
  loaded?: boolean;            // Whether font is loaded
}
```

**Sources:** [packages/react/src/index.ts183](packages/react/src/index.ts#L183-L183) [packages/react/src/ui.ts62](packages/react/src/ui.ts#L62-L62)

---

### FontSizePicker

Allows users to select or input font size values.

**Component:** `FontSizePicker`  
**Props:** `FontSizePickerProps`  
**Key Features:**

- Dropdown with common sizes (8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36, 48, 72)
- Direct numeric input
- Increment/decrement buttons
- Handles conversion between half-points and display values

**Helper Functions:**

- `pointsToHalfPoints(points: number): number` - Converts points to half-points (internal format)
- `halfPointsToPoints(halfPoints: number): number` - Converts half-points to points (display format)

**Export Location:** [packages/react/src/index.ts184](packages/react/src/index.ts#L184-L184) [packages/react/src/ui.ts63](packages/react/src/ui.ts#L63-L63)

**Sources:** [packages/react/src/components/DocxEditor.tsx38](packages/react/src/components/DocxEditor.tsx#L38-L38) [packages/react/src/index.ts184](packages/react/src/index.ts#L184-L184)

---

### ColorPicker & AdvancedColorPicker

Two-tier color selection system providing basic and theme-aware color picking.

#### ColorPicker

Simple color picker with predefined palette.

**Component:** `ColorPicker`  
**Props:** `ColorPickerProps`

```
interface ColorPickerProps {
  value?: ColorValue | string;
  onChange?: (color: ColorValue | string) => void;
  disabled?: boolean;
  className?: string;
}
 
interface ColorOption {
  value: string;               // Hex color value
  label: string;               // Display name
  group?: string;              // Color group (e.g., "reds", "blues")
}

```

**Export Location:** [packages/react/src/index.ts190](packages/react/src/index.ts#L190-L190) [packages/react/src/ui.ts69](packages/react/src/ui.ts#L69-L69)

#### AdvancedColorPicker

Full-featured color picker with theme colors, tints/shades, standard colors, and custom hex input.

**Component:** `AdvancedColorPicker`  
**File:** [packages/react/src/components/ui/AdvancedColorPicker.tsx1-586](packages/react/src/components/ui/AdvancedColorPicker.tsx#L1-L586)

**Props:**

```
interface AdvancedColorPickerProps {
  mode: 'text' | 'highlight' | 'border';  // Color application mode
  value?: ColorValue | string;
  onChange?: (color: ColorValue | string) => void;
  theme?: Theme | null;                    // Document theme for theme colors
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
  title?: string;
  icon?: string;                           // Override default icon
  autoLabel?: string;                      // Override "Automatic"/"No Color" label
}
```

**Internal Structure:**

- **Theme Color Matrix**: 10×6 grid of theme colors with tint/shade variations [packages/react/src/components/ui/AdvancedColorPicker.tsx227-269](packages/react/src/components/ui/AdvancedColorPicker.tsx#L227-L269)
- **Standard Colors**: 10 predefined colors (Dark Red, Red, Orange, etc.) [packages/react/src/components/ui/AdvancedColorPicker.tsx38-49](packages/react/src/components/ui/AdvancedColorPicker.tsx#L38-L49)
- **Custom Hex Input**: 6-character hex input with validation [packages/react/src/components/ui/AdvancedColorPicker.tsx545-577](packages/react/src/components/ui/AdvancedColorPicker.tsx#L545-L577)

**Helper Functions:**

```
// Resolve color to hex string
function resolveCurrentColor(
  value: ColorValue | string | undefined,
  mode: AdvancedColorPickerMode,
  theme: Theme | null | undefined
): string
 
// Check if color needs visible border
function isLightColor(hex: string): boolean
 
// Check if cell is selected
function isSelectedCell(
  value: ColorValue | string | undefined,
  cellHex: string,
  theme: Theme | null | undefined
): boolean
```

**Export Location:** [packages/react/src/index.ts191](packages/react/src/index.ts#L191-L191) [packages/react/src/ui.ts70](packages/react/src/ui.ts#L70-L70)

**Sources:** [packages/react/src/components/ui/AdvancedColorPicker.tsx1-586](packages/react/src/components/ui/AdvancedColorPicker.tsx#L1-L586) [packages/react/src/index.ts190-191](packages/react/src/index.ts#L190-L191)

---

### StylePicker

Dropdown for selecting paragraph styles (Normal, Heading 1-9, Title, Subtitle, etc.).

**Component:** `StylePicker`  
**Props:** `StylePickerProps`

```
interface StylePickerProps {
  value?: string;                    // Current style ID
  onChange?: (styleId: string) => void;
  documentStyles?: Style[];          // Document style definitions
  theme?: Theme | null;              // For style preview rendering
  disabled?: boolean;
  className?: string;
}
 
interface StyleOption {
  id: string;                        // Style ID (e.g., "Heading1")
  name: string;                      // Display name
  type: 'paragraph' | 'character';   // Style type
  preview?: ReactNode;               // Optional preview element
}
```

**Export Location:** [packages/react/src/index.ts192](packages/react/src/index.ts#L192-L192) [packages/react/src/ui.ts71](packages/react/src/ui.ts#L71-L71)

**Sources:** [packages/react/src/index.ts192](packages/react/src/index.ts#L192-L192) [packages/react/src/ui.ts71](packages/react/src/ui.ts#L71-L71)

---

### LineSpacingPicker

Dropdown for selecting line spacing values.

**Component:** `LineSpacingPicker`  
**Props:** `LineSpacingPickerProps`

```
interface LineSpacingPickerProps {
  value?: number;                    // Line spacing in twips (240 = single)
  onChange?: (spacing: number) => void;
  disabled?: boolean;
  className?: string;
}
 
interface LineSpacingOption {
  value: number;                     // Twips value
  label: string;                     // Display label (e.g., "Single", "1.5 lines")
  multiplier?: number;               // Line height multiplier
}
```

**Common Values:**

- Single spacing: 240 twips
- 1.15 lines: 276 twips
- 1.5 lines: 360 twips
- Double: 480 twips

**Export Location:** [packages/react/src/index.ts185-189](packages/react/src/index.ts#L185-L189) [packages/react/src/ui.ts64-68](packages/react/src/ui.ts#L64-L68)

**Sources:** [packages/react/src/index.ts185-189](packages/react/src/index.ts#L185-L189) [packages/react/src/ui.ts64-68](packages/react/src/ui.ts#L64-L68)

---

## Button Groups

Button groups organize related formatting actions into cohesive UI sections.

### ToolbarButton

Base button component used throughout the toolbar system.

**Component:** `ToolbarButton`  
**File:** [packages/react/src/components/Toolbar.tsx248-295](packages/react/src/components/Toolbar.tsx#L248-L295)

```
interface ToolbarButtonProps {
  active?: boolean;           // Whether button is in active/pressed state
  disabled?: boolean;
  title?: string;             // Tooltip text
  onClick?: () => void;
  children: ReactNode;        // Button content (icon, text, etc.)
  className?: string;
  ariaLabel?: string;
}
```

**Styling Features:**

- Ghost variant with hover effects
- Active state with dark background
- Disabled state with reduced opacity
- Automatic test ID generation from aria-label or title

**Export Location:** [packages/react/src/components/Toolbar.tsx248-295](packages/react/src/components/Toolbar.tsx#L248-L295) [packages/react/src/index.ts113-116](packages/react/src/index.ts#L113-L116)

---

### ToolbarGroup

Container for grouping related toolbar buttons with visual separation.

**Component:** `ToolbarGroup`  
**File:** [packages/react/src/components/Toolbar.tsx300-313](packages/react/src/components/Toolbar.tsx#L300-L313)

```
interface ToolbarGroupProps {
  label?: string;             // Accessibility label
  children: ReactNode;
  className?: string;
}
```

**Visual Features:**

- Right border separator (except last group)
- Consistent gap between items
- Left padding removed from first group

**Export Location:** [packages/react/src/components/Toolbar.tsx300-313](packages/react/src/components/Toolbar.tsx#L300-L313) [packages/react/src/index.ts113-116](packages/react/src/index.ts#L113-L116)

**Sources:** [packages/react/src/components/Toolbar.tsx248-313](packages/react/src/components/Toolbar.tsx#L248-L313) [packages/react/src/index.ts113-116](packages/react/src/index.ts#L113-L116)

---

### AlignmentButtons

Button group for text alignment (left, center, right, justify).

**Component:** `AlignmentButtons`  
**Props:** `AlignmentButtonsProps`

```
interface AlignmentButtonsProps {
  value?: ParagraphAlignment;        // Current alignment
  onChange?: (alignment: ParagraphAlignment) => void;
  disabled?: boolean;
  className?: string;
}
 
type ParagraphAlignment = 'left' | 'center' | 'right' | 'justify' | 'both';
```

**Button Configuration:**

- **Left**: `format_align_left` icon
- **Center**: `format_align_center` icon
- **Right**: `format_align_right` icon
- **Justify**: `format_align_justify` icon

**Export Location:** [packages/react/src/index.ts193](packages/react/src/index.ts#L193-L193) [packages/react/src/ui.ts72](packages/react/src/ui.ts#L72-L72)

**Sources:** [packages/react/src/index.ts193](packages/react/src/index.ts#L193-L193) [packages/react/src/ui.ts72](packages/react/src/ui.ts#L72-L72)

---

### ListButtons

Button group for list formatting (bullet lists, numbered lists, indent controls).

**Component:** `ListButtons`  
**Props:** `ListButtonsProps`

```
interface ListButtonsProps {
  listState?: ListState;
  onToggleBullet?: () => void;
  onToggleNumbered?: () => void;
  onIncreaseIndent?: () => void;
  onDecreaseIndent?: () => void;
  disabled?: boolean;
  className?: string;
}
 
interface ListState {
  isBulletList: boolean;
  isNumberedList: boolean;
  listLevel: number;           // 0-8, current nesting level
  canIndent: boolean;          // Can increase indent
  canOutdent: boolean;         // Can decrease indent
}
```

**Helper Function:**

```
function createDefaultListState(): ListState {
  return {
    isBulletList: false,
    isNumberedList: false,
    listLevel: 0,
    canIndent: true,
    canOutdent: false,
  };
}
```

**Export Location:** [packages/react/src/index.ts194-199](packages/react/src/index.ts#L194-L199) [packages/react/src/ui.ts73-78](packages/react/src/ui.ts#L73-L78)

**Sources:** [packages/react/src/index.ts194-199](packages/react/src/index.ts#L194-L199) [packages/react/src/ui.ts73-78](packages/react/src/ui.ts#L73-L78)

---

## Table Controls

Specialized controls for table editing operations. These controls are typically shown when the cursor is inside a table.

### Control Architecture

The following diagram shows how table controls connect to the table editing system:

```mermaid
flowchart

subgraph DataFlow
	TableContexInfo["TableContexInfo from ProseMirror"]
	TableAction["TableAction union Type"]
end
TableContexInfo-->TableToolbar
TableAction --> TableCommands

subgraph TableUIControls
	TableToolbar
	--> TableBorderColorPicker & TableCellFillPicker & TableBorderWidthPicker & TableBorderPicker & TableMergeButton &  TableInsertButtons & TableMoreDropdown
end
TableToolbar --> TableAction
TableBorderColorPicker & TableCellFillPicker --> AdvancedColorPicker
TableBorderPicker --> ToolbarButton
TableMoreDropdown --> MenuDropdown

subgraph ProseMirrorCommands
	TableCommands["table.ts commands<br/>mergeCells, splitCell, etc."]
end

subgraph BaseComponents
	AdvancedColorPicker["AdvacedColorPicker<br/>Shared color picker"]
	ToolbarButton["ToolbarButton<br/>Base Button"]
	MenuDropdown["MenuDropdown<br/>Dropdown system"]
end


```

**Sources:** [packages/react/src/index.ts200-255](packages/react/src/index.ts#L200-L255) [packages/react/src/ui.ts79-133](packages/react/src/ui.ts#L79-L133)

---

### TableToolbar

Main orchestrator for table operations, providing a unified interface for all table controls.

**Component:** `TableToolbar`  
**File:** Referenced in [packages/react/src/index.ts200-215](packages/react/src/index.ts#L200-L215)

```
interface TableToolbarProps {
  tableContext?: TableContext;       // Current table state
  onAction?: (action: TableAction) => void;
  disabled?: boolean;
  theme?: Theme | null;
  className?: string;
}
 
interface TableContext {
  isInTable: boolean;
  rowCount?: number;
  columnCount?: number;
  canSplitCell?: boolean;
  hasMultiCellSelection?: boolean;
  cellBorderColor?: ColorValue;
  cellBackgroundColor?: string;
}
 
type TableAction =
  | 'addRowAbove' | 'addRowBelow' | 'deleteRow'
  | 'addColumnLeft' | 'addColumnRight' | 'deleteColumn'
  | 'deleteTable' | 'selectTable' | 'selectRow' | 'selectColumn'
  | 'mergeCells' | 'splitCell'
  | { type: 'borderPreset'; preset: BorderPreset }
  | { type: 'borderColor'; color: string }
  | { type: 'borderWidth'; size: number }
  | { type: 'cellFillColor'; color: string | null }
  | { type: 'cellVerticalAlign'; align: 'top' | 'center' | 'bottom' }
  | { type: 'cellMargins'; margins: { top?: number; bottom?: number; left?: number; right?: number } }
  | { type: 'cellTextDirection'; direction: string | null }
  | { type: 'toggleNoWrap' }
  | { type: 'rowHeight'; height: number | null; rule?: 'auto' | 'atLeast' | 'exact' }
  | { type: 'toggleHeaderRow' }
  | { type: 'distributeColumns' }
  | { type: 'autoFitContents' }
  | { type: 'tableProperties'; props: object }
  | { type: 'openTableProperties' };
```

**Helper Functions:**

```
function createTableContext(info: TableContextInfo): TableContext
function getColumnCount(table: Node): number
function getCellAt(table: Node, row: number, col: number): Node | null

```

**Export Location:** [packages/react/src/index.ts200-215](packages/react/src/index.ts#L200-L215) [packages/react/src/ui.ts79-94](packages/react/src/ui.ts#L79-L94)

**Sources:** [packages/react/src/index.ts200-215](packages/react/src/index.ts#L200-L215) [packages/react/src/ui.ts79-94](packages/react/src/ui.ts#L79-L94)

---

### TableBorderPicker

Provides quick access to common border presets (all borders, outside borders, inside borders, no borders, individual sides).

**Component:** `TableBorderPicker`  
**Props:** `TableBorderPickerProps`

```
interface TableBorderPickerProps {
  onAction: (action: TableAction) => void;
  disabled?: boolean;
  className?: string;
}
 
type BorderPreset = 
  | 'all' | 'outside' | 'inside' | 'none'
  | 'top' | 'bottom' | 'left' | 'right';
```

**Visual Layout:** Grid of icon buttons representing each border preset

**Export Location:** [packages/react/src/index.ts236](packages/react/src/index.ts#L236-L236) [packages/react/src/ui.ts115](packages/react/src/ui.ts#L115-L115)

**Sources:** [packages/react/src/index.ts236](packages/react/src/index.ts#L236-L236) [packages/react/src/ui.ts115](packages/react/src/ui.ts#L115-L115)

---

### TableBorderColorPicker

Wrapper around `AdvancedColorPicker` specifically for table border colors.

**Component:** `TableBorderColorPicker`  
**File:** [packages/react/src/components/ui/TableBorderColorPicker.tsx1-54](packages/react/src/components/ui/TableBorderColorPicker.tsx#L1-L54)

```
interface TableBorderColorPickerProps {
  onAction: (action: TableAction) => void;
  disabled?: boolean;
  theme?: Theme | null;
  value?: string;              // Current border color (RGB hex without #)
}
```

**Implementation:** [packages/react/src/components/ui/TableBorderColorPicker.tsx22-51](packages/react/src/components/ui/TableBorderColorPicker.tsx#L22-L51)

**Color Conversion:**

- Receives `ColorValue` or hex string from `AdvancedColorPicker`
- Converts to `TableAction` with RGB hex format (no # prefix)
- Handles `auto` color by defaulting to black ('000000')

**Export Location:** [packages/react/src/index.ts237-240](packages/react/src/index.ts#L237-L240) [packages/react/src/ui.ts116-119](packages/react/src/ui.ts#L116-L119)

**Sources:** [packages/react/src/components/ui/TableBorderColorPicker.tsx1-54](packages/react/src/components/ui/TableBorderColorPicker.tsx#L1-L54) [packages/react/src/index.ts237-240](packages/react/src/index.ts#L237-L240)

---

### TableBorderWidthPicker

Dropdown for selecting border width in eighths of a point.

**Component:** `TableBorderWidthPicker`  
**Props:** `TableBorderWidthPickerProps`

```
interface TableBorderWidthPickerProps {
  onAction: (action: TableAction) => void;
  disabled?: boolean;
  value?: number;              // Border size in eighths of a point
}
```

**Common Values:**

- 2 (0.25 pt) - Very thin
- 4 (0.5 pt) - Thin
- 6 (0.75 pt) - Default
- 8 (1 pt) - Medium
- 12 (1.5 pt) - Thick
- 16 (2 pt) - Very thick
- 24 (3 pt) - Extra thick

**Export Location:** [packages/react/src/index.ts241-244](packages/react/src/index.ts#L241-L244) [packages/react/src/ui.ts120-123](packages/react/src/ui.ts#L120-L123)

**Sources:** [packages/react/src/index.ts241-244](packages/react/src/index.ts#L241-L244) [packages/react/src/ui.ts120-123](packages/react/src/ui.ts#L120-L123)

---

### TableCellFillPicker

Wrapper around `AdvancedColorPicker` for cell background/shading colors.

**Component:** `TableCellFillPicker`  
**File:** [packages/react/src/components/ui/TableCellFillPicker.tsx1-56](packages/react/src/components/ui/TableCellFillPicker.tsx#L1-L56)

```
interface TableCellFillPickerProps {
  onAction: (action: TableAction) => void;
  disabled?: boolean;
  theme?: Theme | null;
  value?: string;              // Current fill color (RGB hex without #)
}
```

**Implementation:** [packages/react/src/components/ui/TableCellFillPicker.tsx21-53](packages/react/src/components/ui/TableCellFillPicker.tsx#L21-L53)

**Configuration:**

- Uses `mode="highlight"` for no-fill option
- Icon: `format_color_fill`
- Auto label: "No fill"
- Handles 'none' string as null (remove fill)

**Export Location:** [packages/react/src/index.ts245-248](packages/react/src/index.ts#L245-L248) [packages/react/src/ui.ts124-127](packages/react/src/ui.ts#L124-L127)

**Sources:** [packages/react/src/components/ui/TableCellFillPicker.tsx1-56](packages/react/src/components/ui/TableCellFillPicker.tsx#L1-L56) [packages/react/src/index.ts245-248](packages/react/src/index.ts#L245-L248)

---

### TableMergeButton

Button with dropdown for merge/split cell operations.

**Component:** `TableMergeButton`  
**Props:** `TableMergeButtonProps`

```
interface TableMergeButtonProps {
  onAction: (action: TableAction) => void;
  disabled?: boolean;
  canMerge?: boolean;          // Multiple cells selected
  canSplit?: boolean;          // Cell has colspan/rowspan > 1
  className?: string;
}
```

**Export Location:** [packages/react/src/index.ts249](packages/react/src/index.ts#L249-L249) [packages/react/src/ui.ts128](packages/react/src/ui.ts#L128-L128)

**Sources:** [packages/react/src/index.ts249](packages/react/src/index.ts#L249-L249) [packages/react/src/ui.ts128](packages/react/src/ui.ts#L128-L128)

---

### TableInsertButtons

Quick-access buttons for inserting rows and columns.

**Component:** `TableInsertButtons`  
**Props:** `TableInsertButtonsProps`

```
interface TableInsertButtonsProps {
  onAction: (action: TableAction) => void;
  disabled?: boolean;
  className?: string;
}
```

**Buttons:**

- Add row above
- Add row below
- Add column left
- Add column right

**Export Location:** [packages/react/src/index.ts250-253](packages/react/src/index.ts#L250-L253) [packages/react/src/ui.ts129-132](packages/react/src/ui.ts#L129-L132)

**Sources:** [packages/react/src/index.ts250-253](packages/react/src/index.ts#L250-L253) [packages/react/src/ui.ts129-132](packages/react/src/ui.ts#L129-L132)

---

### TableMoreDropdown

Comprehensive dropdown with all table operations, including advanced features.

**Component:** `TableMoreDropdown`  
**Props:** `TableMoreDropdownProps`

```
interface TableMoreDropdownProps {
  onAction: (action: TableAction) => void;
  disabled?: boolean;
  tableContext?: TableContextInfo;
  className?: string;
}
```

**Menu Sections:**

1. **Insert**: Row above/below, column left/right
2. **Delete**: Row, column, table
3. **Borders**: All, outside, inside, none, individual sides
4. **Cell Operations**: Merge, split, vertical alignment, margins, text direction, no-wrap
5. **Row/Column**: Height, distribute, auto-fit, header row
6. **Table**: Properties dialog, alignment

**Export Location:** [packages/react/src/index.ts254](packages/react/src/index.ts#L254-L254) [packages/react/src/ui.ts133](packages/react/src/ui.ts#L133-L133)

**Sources:** [packages/react/src/index.ts254](packages/react/src/index.ts#L254-L254) [packages/react/src/ui.ts133](packages/react/src/ui.ts#L133-L133)

---

## Navigation & Display Controls

Controls that affect the view and navigation of the document.

### ZoomControl

Slider and buttons for adjusting zoom level.

**Component:** `ZoomControl`  
**Props:** `ZoomControlProps`

```
interface ZoomControlProps {
  zoom: number;                // Current zoom (1.0 = 100%)
  onChange: (zoom: number) => void;
  min?: number;                // Minimum zoom (default: 0.25)
  max?: number;                // Maximum zoom (default: 3.0)
  step?: number;               // Zoom increment (default: 0.1)
  disabled?: boolean;
  className?: string;
  showPercentage?: boolean;    // Show "100%" label (default: true)
  showButtons?: boolean;       // Show +/- buttons (default: true)
}
```

**Features:**

- Slider for continuous adjustment
- Zoom in/out buttons
- Percentage display
- Keyboard shortcuts (Ctrl+Plus/Minus)
- Common presets: 25%, 50%, 75%, 100%, 125%, 150%, 200%

**Export Location:** [packages/react/src/index.ts182](packages/react/src/index.ts#L182-L182) [packages/react/src/ui.ts61](packages/react/src/ui.ts#L61-L61)

**Sources:** [packages/react/src/index.ts182](packages/react/src/index.ts#L182-L182) [packages/react/src/ui.ts61](packages/react/src/ui.ts#L61-L61)

---

### HorizontalRuler

Ruler displaying page margins, indents, and tab stops.

**Component:** `HorizontalRuler`  
**File:** Referenced in [packages/react/src/components/DocxEditor.tsx46](packages/react/src/components/DocxEditor.tsx#L46-L46)

```
interface HorizontalRulerProps {
  pageWidth: number;           // Page width in twips
  marginLeft: number;          // Left margin in twips
  marginRight: number;         // Right margin in twips
  indentLeft: number;          // Paragraph left indent in twips
  indentRight: number;         // Paragraph right indent in twips
  indentFirstLine: number;     // First line indent in twips
  tabStops?: TabStop[];        // Tab stop positions
  unit?: 'inch' | 'cm';        // Display unit (default: 'inch')
  zoom?: number;               // Current zoom level
  onIndentChange?: (type: 'left' | 'right' | 'firstLine', value: number) => void;
  onTabStopChange?: (stops: TabStop[]) => void;
  disabled?: boolean;
  className?: string;
}
 
interface TabStop {
  position: number;            // Position in twips
  alignment: 'left' | 'center' | 'right' | 'decimal' | 'bar';
  leader?: 'none' | 'dot' | 'hyphen' | 'underscore' | 'middleDot';
}
```

**Interactive Features:**

- Drag indent markers to adjust paragraph indents
- Click to add tab stops
- Drag tab stops to reposition
- Right-click tab stop to change alignment/leader

**Helper Functions:**

```
function getRulerDimensions(pageWidth: number, zoom: number): { width: number; offset: number }
function getMarginInUnits(twips: number, unit: 'inch' | 'cm'): number
function parseMarginFromUnits(value: number, unit: 'inch' | 'cm'): number
function positionToMargin(clientX: number, rulerRect: DOMRect, pageWidth: number): number

```

**Export Location:** [packages/react/src/index.ts216-223](packages/react/src/index.ts#L216-L223) [packages/react/src/ui.ts95-102](packages/react/src/ui.ts#L95-L102)

**Sources:** [packages/react/src/components/DocxEditor.tsx46](packages/react/src/components/DocxEditor.tsx#L46-L46) [packages/react/src/index.ts216-223](packages/react/src/index.ts#L216-L223)

---

### VerticalRuler

Ruler showing page height and vertical position (optional, typically hidden).

**Component:** `VerticalRuler`  
**File:** [packages/react/src/components/DocxEditor.tsx47](packages/react/src/components/DocxEditor.tsx#L47-L47)

**Export Location:** Referenced alongside `HorizontalRuler`

**Sources:** [packages/react/src/components/DocxEditor.tsx47](packages/react/src/components/DocxEditor.tsx#L47-L47)

---

### PrintButton & PrintPreview

Button and dialog for print preview and printing.

**Component:** `PrintButton`  
**Props:** `PrintButtonProps`

```
interface PrintButtonProps {
  onPrint?: () => void;
  printOptions?: PrintOptions;
  disabled?: boolean;
  className?: string;
  variant?: 'icon' | 'text' | 'iconText';
}
 
interface PrintOptions {
  pageRange?: string;          // e.g., "1-3,5,7-9"
  copies?: number;
  color?: boolean;
  orientation?: 'portrait' | 'landscape';
  paperSize?: string;
  margins?: { top: number; bottom: number; left: number; right: number };
}

```

**Utility Functions:**

```
function triggerPrint(): void                                      // Native print dialog
function openPrintWindow(content: string, options?: PrintOptions): void
function getDefaultPrintOptions(): PrintOptions
function parsePageRange(range: string): number[]
function formatPageRange(pages: number[]): string
function isPrintSupported(): boolean

```

**Export Location:** [packages/react/src/index.ts224-235](packages/react/src/index.ts#L224-L235) [packages/react/src/ui.ts103-114](packages/react/src/ui.ts#L103-L114)

**Sources:** [packages/react/src/index.ts224-235](packages/react/src/index.ts#L224-L235) [packages/react/src/ui.ts103-114](packages/react/src/ui.ts#L103-L114)

---

## Status Indicators

Components that display editor state without direct user interaction.

### UnsavedIndicator

Visual indicator for document save status.

**Component:** `UnsavedIndicator`  
**Props:** `UnsavedIndicatorProps`

```
interface UnsavedIndicatorProps {
  hasUnsavedChanges: boolean;
  lastSaveTime?: Date;
  isSaving?: boolean;
  variant?: IndicatorVariant;
  position?: IndicatorPosition;
  showLabel?: boolean;
  className?: string;
}
 
type IndicatorVariant = 'dot' | 'badge' | 'text' | 'icon';
type IndicatorPosition = 'titlebar' | 'toolbar' | 'statusbar' | 'floating';

```

**Display States:**

- **Saved**: Green checkmark, "All changes saved"
- **Unsaved**: Orange dot, "Unsaved changes"
- **Saving**: Blue spinner, "Saving..."
- **Error**: Red X, "Save failed"

**Hook:**

```
interface UseUnsavedChangesOptions {
  autoSaveInterval?: number;   // Auto-save interval in ms
  onSave?: () => Promise<void>;
}
 
interface UseUnsavedChangesReturn {
  hasUnsavedChanges: boolean;
  lastSaveTime: Date | null;
  isSaving: boolean;
  error: Error | null;
  markAsChanged: () => void;
  markAsSaved: () => void;
  save: () => Promise<void>;
}
 
function useUnsavedChanges(options?: UseUnsavedChangesOptions): UseUnsavedChangesReturn
```

**Export Location:** [packages/react/src/index.ts256-267](packages/react/src/index.ts#L256-L267) [packages/react/src/ui.ts134-146](packages/react/src/ui.ts#L134-L146)

**Sources:** [packages/react/src/index.ts256-267](packages/react/src/index.ts#L256-L267) [packages/react/src/ui.ts134-146](packages/react/src/ui.ts#L134-L146)

---

### LoadingIndicator

Visual indicator for loading and processing states.

**Component:** `LoadingIndicator`  
**Props:** `LoadingIndicatorProps`

```
interface LoadingIndicatorProps {
  isLoading: boolean;
  message?: string;
  variant?: LoadingVariant;
  size?: LoadingSize;
  fullScreen?: boolean;
  backdrop?: boolean;
  className?: string;
}
 
type LoadingVariant = 'spinner' | 'dots' | 'bar' | 'pulse' | 'skeleton';
type LoadingSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
```

**Hook for Multiple Operations:**

```
interface LoadingOperation {
  id: string;
  message: string;
  progress?: number;           // 0-100
}
 
interface UseLoadingOperationsReturn {
  operations: LoadingOperation[];
  isLoading: boolean;
  startOperation: (id: string, message: string) => void;
  updateOperation: (id: string, progress?: number, message?: string) => void;
  completeOperation: (id: string) => void;
  clearAll: () => void;
}
 
function useLoadingOperations(): UseLoadingOperationsReturn
```

**Export Location:** [packages/react/src/index.ts268-282](packages/react/src/index.ts#L268-L282) [packages/react/src/ui.ts147-161](packages/react/src/ui.ts#L147-L161)

**Sources:** [packages/react/src/index.ts268-282](packages/react/src/index.ts#L268-L282) [packages/react/src/ui.ts147-161](packages/react/src/ui.ts#L147-L161)

---

## Specialized Controls

Advanced UI components for specific use cases.

### ResponsiveToolbar

Adaptive toolbar that adjusts layout based on available space.

**Component:** `ResponsiveToolbar`  
**Props:** `ResponsiveToolbarProps`

```
interface ResponsiveToolbarProps {
  items: ToolbarItem[];
  overflowLabel?: string;      // Label for overflow menu (default: "More")
  breakpoint?: number;         // Width threshold for responsive behavior
  className?: string;
}
 
interface ToolbarItem {
  id: string;
  content: ReactNode;
  priority: ToolbarItemPriority;
  tooltip?: string;
}
 
type ToolbarItemPriority = 'high' | 'medium' | 'low';

```

**Behavior:**

- High priority items always visible
- Medium/low priority items move to overflow menu when space is limited
- Automatic reflow on resize

**Hook:**

```
interface UseResponsiveToolbarOptions {
  containerRef: RefObject<HTMLElement>;
  items: ToolbarItem[];
  reservedSpace?: number;      // Space reserved for overflow button
}
 
interface UseResponsiveToolbarReturn {
  visibleItems: ToolbarItem[];
  overflowItems: ToolbarItem[];
  hasOverflow: boolean;
}
 
function useResponsiveToolbar(options: UseResponsiveToolbarOptions): UseResponsiveToolbarReturn
```

**Helper Functions:**

```
function createToolbarItem(id: string, content: ReactNode, priority?: ToolbarItemPriority): ToolbarItem
function createToolbarItems(items: Array<{ id: string; content: ReactNode; priority?: ToolbarItemPriority }>): ToolbarItem[]
function getRecommendedPriority(id: string): ToolbarItemPriority
```

**Export Location:** [packages/react/src/index.ts283-296](packages/react/src/index.ts#L283-L296) [packages/react/src/ui.ts162-175](packages/react/src/ui.ts#L162-L175)

**Sources:** [packages/react/src/index.ts283-296](packages/react/src/index.ts#L283-L296) [packages/react/src/ui.ts162-175](packages/react/src/ui.ts#L162-L175)

---

### MenuDropdown

Dropdown menu system with submenus and custom content support.

**Component:** `MenuDropdown`  
**File:** Referenced in [packages/react/src/components/Toolbar.tsx26](packages/react/src/components/Toolbar.tsx#L26-L26)

```
interface MenuDropdownProps {
  label: string;               // Button label
  items: MenuEntry[];
  disabled?: boolean;
  className?: string;
  icon?: string;               // Optional icon
}
 
type MenuEntry = 
  | { type: 'separator' }
  | { 
      icon?: string;
      label: string;
      shortcut?: string;
      onClick?: () => void;
      disabled?: boolean;
      submenu?: MenuEntry[];
      submenuContent?: (closeMenu: () => void) => ReactNode;
    };
```

**Features:**

- Nested submenus
- Keyboard navigation (arrow keys)
- Automatic positioning
- Custom submenu content (e.g., `TableGridInline`)

**Sources:** [packages/react/src/components/Toolbar.tsx26](packages/react/src/components/Toolbar.tsx#L26-L26)

---

### TableGridInline

Interactive grid for selecting table dimensions when inserting a table.

**Component:** `TableGridInline`  
**File:** Referenced in [packages/react/src/components/Toolbar.tsx467-473](packages/react/src/components/Toolbar.tsx#L467-L473)

```
interface TableGridInlineProps {
  onInsert: (rows: number, columns: number) => void;
  maxRows?: number;            // Maximum rows to show (default: 10)
  maxColumns?: number;         // Maximum columns to show (default: 10)
}
```

**Interaction:**

- Hover over grid cells to preview selection
- Click to insert table with selected dimensions
- Visual highlight of selected area
- Display label showing "X × Y Table"

**Sources:** [packages/react/src/components/Toolbar.tsx467-473](packages/react/src/components/Toolbar.tsx#L467-L473)

---

## Integration Patterns

The following diagram shows how UI controls integrate with the editor:


```mermaid
flowchart

subgraph DocxEditorComponent
  DocxEditorMainContainer["DocxEditor Main Container"]
  EditorToolbar["EditorToolbar Tooblar wrapper"]
  FormattingBar["FormattingBar icon toolbar"]
end

subgraph UIControls
	FrontPicker
	TableControls
	FontSizePicker
	AdvancedColorPicker
	AlignmentButtons
	ListButtons
end

subgraph ActionHandlers
	FormatingAction
	toogleBold
	setFontFamily
	setAlignment
end

subgraph ProseMirror
	Transaction
	EditorView
end

subgraph SelectionState
	extractSelectionSate["extractSelectionSate() from ProseMirror"]
	SelectionFormatting["SelectionFormatting Current format state"]
end

```
**Sources:** [packages/react/src/components/DocxEditor.tsx1-100](packages/react/src/components/DocxEditor.tsx#L1-L100) [packages/react/src/components/Toolbar.tsx1-530](packages/react/src/components/Toolbar.tsx#L1-L530)

---

## Data Flow

UI controls follow a consistent data flow pattern:

1. **State Extraction**: Selection state is extracted from ProseMirror's `EditorState` using `extractSelectionState()`
2. **State Mapping**: State is mapped to `SelectionFormatting` interface with boolean flags and values
3. **Control Rendering**: Controls receive current values via props (e.g., `value`, `active`)
4. **User Interaction**: User clicks/changes control
5. **Action Generation**: Control emits `FormattingAction` (string literal or object with `{ type, value }`)
6. **Command Execution**: Action is mapped to ProseMirror command function
7. **Transaction Dispatch**: Command creates transaction and dispatches to `EditorView`
8. **State Update**: New state triggers re-extraction and control re-render with updated values

### Action Types

```
type FormattingAction =
  // Simple toggles
  | 'bold' | 'italic' | 'underline' | 'strikethrough' 
  | 'superscript' | 'subscript' | 'clearFormatting'
  | 'bulletList' | 'numberedList' | 'indent' | 'outdent'
  | 'insertLink' | 'setRtl' | 'setLtr'
  // Value-based actions
  | { type: 'fontFamily'; value: string }
  | { type: 'fontSize'; value: number }
  | { type: 'textColor'; value: ColorValue | string }
  | { type: 'highlightColor'; value: string }
  | { type: 'alignment'; value: ParagraphAlignment }
  | { type: 'lineSpacing'; value: number }
  | { type: 'applyStyle'; value: string };
```

**Sources:** [packages/react/src/components/Toolbar.tsx78-100](packages/react/src/components/Toolbar.tsx#L78-L100)

---

## Accessibility

All UI controls implement accessibility features:

### ARIA Attributes

- `aria-label`: Descriptive label for screen readers
- `aria-pressed`: Button active state for toggles
- `aria-expanded`: Dropdown open/closed state
- `aria-haspopup`: Indicates dropdown/menu behavior
- `aria-disabled`: Disabled state
- `aria-selected`: Selected option in lists
- `role`: Semantic role (button, menu, menuitem, etc.)

### Keyboard Navigation

- **Tab/Shift+Tab**: Navigate between controls
- **Enter/Space**: Activate button or toggle
- **Arrow keys**: Navigate dropdown items
- **Escape**: Close dropdown
- **Alt+Down**: Open dropdown (some controls)

### Focus Management

Controls prevent focus theft during interactions by using `onMouseDown={(e) => e.preventDefault()}` on non-input elements, allowing the editor to maintain focus while toolbar interactions occur.

**Sources:** [packages/react/src/components/Toolbar.tsx248-295](packages/react/src/components/Toolbar.tsx#L248-L295) [packages/react/src/components/ui/AdvancedColorPicker.tsx442-467](packages/react/src/components/ui/AdvancedColorPicker.tsx#L442-L467)

---

## Styling & Theming

UI controls use CSS custom properties for consistent theming:

|CSS Variable|Purpose|Default Value|
|---|---|---|
|`--doc-text`|Primary text color|#374151|
|`--doc-text-muted`|Secondary text color|#9ca3af|
|`--doc-bg-hover`|Hover background|#f3f4f6|
|`--doc-border`|Border color|#d1d5db|
|`--doc-primary`|Primary brand color|#1a73e8|
|`--doc-primary-light`|Light primary|rgba(26, 115, 232, 0.1)|
|`--doc-error`|Error/danger color|#dc2626|

Controls also use Tailwind CSS utility classes via the `cn()` helper for responsive and conditional styling.

**Sources:** [packages/react/src/components/Toolbar.tsx270-288](packages/react/src/components/Toolbar.tsx#L270-L288) [packages/react/src/components/ui/AdvancedColorPicker.tsx56-174](packages/react/src/components/ui/AdvancedColorPicker.tsx#L56-L174)

---

## Testing

UI controls include test IDs for E2E testing:

```
// Automatic test ID generation in ToolbarButton
const testId = ariaLabel?.toLowerCase().replace(/\s+/g, '-') 
  || title?.toLowerCase().replace(/\s+/g, '-').replace(/\([^)]*\)/g, '').trim();
 
// Usage in tests
page.locator('[data-testid="toolbar-bold"]').click();
page.locator('[data-testid="toolbar-font-family"]').selectOption('Arial');
```

**Sources:** [packages/react/src/components/Toolbar.tsx257-264](packages/react/src/components/Toolbar.tsx#L257-L264)


### On this page

- [UI Controls](docx-editor/5.3-ui-controls#ui-controls)
- [Overview](docx-editor/5.3-ui-controls#overview)
- [Control Categories](docx-editor/5.3-ui-controls#control-categories)
- [Picker Components](docx-editor/5.3-ui-controls#picker-components)
- [FontPicker](docx-editor/5.3-ui-controls#fontpicker)
- [FontSizePicker](docx-editor/5.3-ui-controls#fontsizepicker)
- [ColorPicker & AdvancedColorPicker](docx-editor/5.3-ui-controls#colorpicker-advancedcolorpicker)
- [ColorPicker](docx-editor/5.3-ui-controls#colorpicker)
- [AdvancedColorPicker](docx-editor/5.3-ui-controls#advancedcolorpicker)
- [StylePicker](docx-editor/5.3-ui-controls#stylepicker)
- [LineSpacingPicker](docx-editor/5.3-ui-controls#linespacingpicker)
- [Button Groups](docx-editor/5.3-ui-controls#button-groups)
- [ToolbarButton](docx-editor/5.3-ui-controls#toolbarbutton)
- [ToolbarGroup](docx-editor/5.3-ui-controls#toolbargroup)
- [AlignmentButtons](docx-editor/5.3-ui-controls#alignmentbuttons)
- [ListButtons](docx-editor/5.3-ui-controls#listbuttons)
- [Table Controls](docx-editor/5.3-ui-controls#table-controls)
- [Control Architecture](docx-editor/5.3-ui-controls#control-architecture)
- [TableToolbar](docx-editor/5.3-ui-controls#tabletoolbar)
- [TableBorderPicker](docx-editor/5.3-ui-controls#tableborderpicker)
- [TableBorderColorPicker](docx-editor/5.3-ui-controls#tablebordercolorpicker)
- [TableBorderWidthPicker](docx-editor/5.3-ui-controls#tableborderwidthpicker)
- [TableCellFillPicker](docx-editor/5.3-ui-controls#tablecellfillpicker)
- [TableMergeButton](docx-editor/5.3-ui-controls#tablemergebutton)
- [TableInsertButtons](docx-editor/5.3-ui-controls#tableinsertbuttons)
- [TableMoreDropdown](docx-editor/5.3-ui-controls#tablemoredropdown)
- [Navigation & Display Controls](docx-editor/5.3-ui-controls#navigation-display-controls)
- [ZoomControl](docx-editor/5.3-ui-controls#zoomcontrol)
- [HorizontalRuler](docx-editor/5.3-ui-controls#horizontalruler)
- [VerticalRuler](docx-editor/5.3-ui-controls#verticalruler)
- [PrintButton & PrintPreview](docx-editor/5.3-ui-controls#printbutton-printpreview)
- [Status Indicators](docx-editor/5.3-ui-controls#status-indicators)
- [UnsavedIndicator](docx-editor/5.3-ui-controls#unsavedindicator)
- [LoadingIndicator](docx-editor/5.3-ui-controls#loadingindicator)
- [Specialized Controls](docx-editor/5.3-ui-controls#specialized-controls)
- [ResponsiveToolbar](docx-editor/5.3-ui-controls#responsivetoolbar)
- [MenuDropdown](docx-editor/5.3-ui-controls#menudropdown)
- [TableGridInline](docx-editor/5.3-ui-controls#tablegridinline)
- [Integration Patterns](docx-editor/5.3-ui-controls#integration-patterns)
- [Data Flow](docx-editor/5.3-ui-controls#data-flow)
- [Action Types](docx-editor/5.3-ui-controls#action-types)
- [Accessibility](docx-editor/5.3-ui-controls#accessibility)
- [ARIA Attributes](docx-editor/5.3-ui-controls#aria-attributes)
- [Keyboard Navigation](docx-editor/5.3-ui-controls#keyboard-navigation)
- [Focus Management](docx-editor/5.3-ui-controls#focus-management)
- [Styling & Theming](docx-editor/5.3-ui-controls#styling-theming)
- [Testing](docx-editor/5.3-ui-controls#testing)


---

# 5.4 Dialogs And Modals
# Dialogs & Modals

Relevant source files

- [](packages/core/src/prosemirror/commands/table.ts)
- [](packages/react/src/components/DocxEditor.tsx)
- [](packages/react/src/components/Toolbar.tsx)
- [](packages/react/src/components/dialogs/PageSetupDialog.tsx)
- [](packages/react/src/components/dialogs/index.ts)
- [](packages/react/src/components/ui/AdvancedColorPicker.tsx)
- [](packages/react/src/components/ui/TableBorderColorPicker.tsx)
- [](packages/react/src/components/ui/TableCellFillPicker.tsx)
- [](packages/react/src/components/ui/TableOptionsDropdown.tsx)
- [](packages/react/src/index.ts)
- [](packages/react/src/ui.ts)

This page documents the dialog and modal system in the React component layer, covering how dialogs are implemented, lazy-loaded, and integrated with the `DocxEditor` component. Dialogs provide focused UI for specific editing operations like finding/replacing text, inserting hyperlinks, configuring tables, adjusting page layout, and managing image properties.

For information about UI controls like pickers and dropdowns that appear in toolbars, see [UI Controls](docx-editor/5.3-ui-controls). For information about the overall component architecture, see [DocxEditor Component](docx-editor/5.1-docxeditor-component).

---

## Architecture Overview

The dialog system in `@eigenpal/docx-js-editor` uses a **lazy loading strategy** combined with **custom hooks** to provide a performant, maintainable dialog architecture.

### Lazy Loading Strategy

All dialog components are lazy-loaded using React's `lazy()` and `Suspense` to reduce the initial bundle size. Dialog components are only fetched from the network when first opened, not when the editor initially loads.


```mermaid
flowchart

subgraph InitialLoad
	DocxEditorComponent
	DialogHooks["DialogHooks (userFindReplace, useHyperlinkDialog)"]
end

subgraph UserOpensDialog
	lazyImport
	DialogComponent["DialogComponent (FindReplaceDialog, HyperlinkDialog)"]
end

subgraph DialogComponents
	FindReplaceDialog
	HyperlinkDialog
	TablePropertiesDialog
	ImagePositionDialog
	ImagePropertiesDialog
	FootnotePropertiesDialog
	PageSetupDialog
end

```
**Sources:** [packages/react/src/components/DocxEditor.tsx66-85](packages/react/src/components/DocxEditor.tsx#L66-L85)

### Hook-Based State Management

Each dialog provides a custom hook that manages its state and provides methods to open/close it. This separates dialog state management from the main `DocxEditor` component, improving maintainability.

```mermaid
flowchart LR

subgraph DocxEditorComponent
	EditorState
	EventHandlers["EventHandlers(onFormat, onAction)"]
end

subgraph DialogHookPattern
	useFindReplace["useFindReplace()"]
	useHyperlinkDialog["useHyperlinkDialog()"]
	HookInternalState["Hook Internal State {isOpen, ...}"]
	HookMethods["Hook Methods {open, close, ..}"]
end

subgraph DialogComponent
	DialogUI["Dialog UI (modal overlay)"]
	DialogLogic["Dialog Logic (validation, submission)"]
end
```

**Sources:** [packages/react/src/components/DocxEditor.tsx49-58](packages/react/src/components/DocxEditor.tsx#L49-L58) [packages/react/src/components/DocxEditor.tsx922-928](packages/react/src/components/DocxEditor.tsx#L922-L928)

---

## Dialog System Components

### Lazy Import Configuration

The `DocxEditor` component imports dialog components lazily at the top of the file. This import strategy ensures dialogs are not included in the main bundle.

|Dialog|Lazy Import Path|Purpose|
|---|---|---|
|`FindReplaceDialog`|`./dialogs/FindReplaceDialog`|Find and replace text in document|
|`HyperlinkDialog`|`./dialogs/HyperlinkDialog`|Insert/edit hyperlinks|
|`TablePropertiesDialog`|`./dialogs/TablePropertiesDialog`|Configure table layout properties|
|`ImagePositionDialog`|`./dialogs/ImagePositionDialog`|Set image position and wrapping|
|`ImagePropertiesDialog`|`./dialogs/ImagePropertiesDialog`|Edit alt text and border|
|`FootnotePropertiesDialog`|`./dialogs/FootnotePropertiesDialog`|Configure footnote formatting|
|`PageSetupDialog`|`./dialogs/PageSetupDialog`|Set page size, orientation, margins|

**Sources:** [packages/react/src/components/DocxEditor.tsx66-85](packages/react/src/components/DocxEditor.tsx#L66-L85)

### Dialog State in DocxEditor

Each dialog maintains its open/closed state within the `DocxEditor` component:

```mermaid
flowchart TD

subgraph DocxEditorState
	tablePropsOpen
	imagePositionOpen
	imagePropsOpen
	footnotePropsOpen
	showPageSetup
	findReplace["findReplace(hook){isOpen, ..}"]
	hyperlinkDialog["hyperlinkDialog(hook) {isOpen, ...}"]
end

subgraph StateManagedDialogs
	TablePropertiesDialog
	ImagePositionDialog
	ImageProperteisDialog
	FootnotePropertiesDialog
	PageSetupDialog
end

subgraph HookManagedDialogs
	FindReplaceDialog
	HyperlinkDialog
end


```

**Sources:** [packages/react/src/components/DocxEditor.tsx659-667](packages/react/src/components/DocxEditor.tsx#L659-L667) [packages/react/src/components/DocxEditor.tsx922-928](packages/react/src/components/DocxEditor.tsx#L922-L928)

---

## Dialog Integration Pattern

### Opening a Dialog

Dialogs are opened through event handlers that respond to user actions (toolbar clicks, keyboard shortcuts, context menu selections).

```mermaid
sequenceDiagram

	participant User
	participant Toolbar
	participant DocxEditor
	participant DialogHook
	participant DialogComponent
	
	User ->> Toolbar: Click "Find & Replace"
	Toolbar ->> DocxEditor: Tigger action
	DocxEditor ->> DialogHook: findReplace.open()
	DialogHook ->> DialogHook: Set isOpen = true
	DialogHook ->> DialogComponent: Render (lazy load if first time)
	DialogComponent ->> User: Display modal
	User ->> DialogComponent: Iteract with dialog
	DialogComponent ->> DialogHook: call onClose()
	DialogHook ->> DialogHook: Set isOpen = false
	DialogHook -->> DialogComponent: Unmount
```

**Sources:** [packages/react/src/components/DocxEditor.tsx1437-1450](packages/react/src/components/DocxEditor.tsx#L1437-L1450)

### Dialog Props Pattern

Most dialogs follow a common props interface:

```
interface DialogProps {
  isOpen: boolean;           // Controls visibility
  onClose: () => void;       // Called when dialog closes
  onApply: (data: T) => void; // Called when user confirms
  currentData?: T;           // Pre-populate with current values
}
```

**Example: PageSetupDialog**

The `PageSetupDialog` demonstrates this pattern clearly:

- **isOpen**: Boolean controlling modal visibility
- **onClose**: Callback to close dialog (typically calls `setShowPageSetup(false)`)
- **onApply**: Receives `Partial<SectionProperties>` with updated page settings
- **currentProps**: Optional `SectionProperties` to pre-populate fields

**Sources:** [packages/react/src/components/dialogs/PageSetupDialog.tsx30-35](packages/react/src/components/dialogs/PageSetupDialog.tsx#L30-L35)

---

## Available Dialogs

### Find & Replace Dialog

The find/replace dialog provides full-text search with options for case-sensitive, whole-word, and regex matching.

**Key Features:**

- Live search with match highlighting
- Replace single or replace all
- Match navigation (previous/next)
- Case-sensitive and whole-word toggles
- Regular expression support

**Hook: `useFindReplace()`**

Returns an object with:

- `isOpen`: Boolean state
- `open()`: Opens the dialog
- `close()`: Closes the dialog
- `currentMatch`: Current match index
- `totalMatches`: Total number of matches

**Utility Functions:**

- `findInDocument()`: Searches document content
- `scrollToMatch()`: Scrolls viewport to show a match
- `createDefaultFindOptions()`: Creates default search options


```mermaid
flowchart

subgraph FindReplaceDialogFlow["Find/Replace Dialog Flow"]
	UserEntersSearchTerm["User enters search term"]
	--> findInDocument["findInDocument() searches PM doc"]
	--> FindMatchs["FindMatch[] positions in document"]
	--> RenderhighlightedSpans["Render highlighted spans"] & replaceAllInContent & replaceFirstInContent
	
	replaceAllInContent & replaceFirstInContent --> UpdatePMDocument
	
end
```
**Sources:** [packages/react/src/components/DocxEditor.tsx49-56](packages/react/src/components/DocxEditor.tsx#L49-L56) [packages/react/src/components/DocxEditor.tsx922](packages/react/src/components/DocxEditor.tsx#L922-L922) [packages/react/src/components/dialogs/FindReplaceDialog.tsx](packages/react/src/components/dialogs/FindReplaceDialog.tsx)

---

### Hyperlink Dialog

The hyperlink dialog allows users to insert or edit hyperlinks, supporting both external URLs and internal document bookmarks.

**Key Features:**

- URL validation and normalization
- Display text editing
- Bookmark selection for internal links
- Email and phone number support (mailto: and tel:)

**Hook: `useHyperlinkDialog()`**

Returns:

- `isOpen`: Boolean state
- `open(data?: HyperlinkData)`: Opens dialog with optional pre-filled data
- `close()`: Closes dialog
- `data`: Current dialog data

**HyperlinkData Interface:**

```
interface HyperlinkData {
  url: string;            // The hyperlink URL
  displayText?: string;   // Display text (optional)
  bookmark?: string;      // Internal bookmark reference
}
```

**Integration Example:**

When user selects text and clicks "Insert Link" in toolbar:

1. `hyperlinkDialog.open()` is called with current selection as `displayText`
2. Dialog renders with text pre-filled
3. User enters URL
4. On submit, `setHyperlink()` or `insertHyperlink()` command is dispatched

**Sources:** [packages/react/src/components/DocxEditor.tsx58](packages/react/src/components/DocxEditor.tsx#L58-L58) [packages/react/src/components/DocxEditor.tsx925](packages/react/src/components/DocxEditor.tsx#L925-L925) [packages/react/src/components/dialogs/HyperlinkDialog.tsx](packages/react/src/components/dialogs/HyperlinkDialog.tsx)

---

### Table Properties Dialog

Modal for configuring table-level properties like width, justification, and borders.

**Props:**

- `isOpen`: Boolean
- `onClose`: Close callback
- `onApply`: Receives table properties object
- `tableContext`: Current `TableContextInfo` from ProseMirror

**Typical Properties Configured:**

- Table width (fixed or auto)
- Table justification (left, center, right)
- Table-wide border settings
- Cell spacing and padding defaults

**Sources:** [packages/react/src/components/DocxEditor.tsx69-71](packages/react/src/components/DocxEditor.tsx#L69-L71) [packages/react/src/components/DocxEditor.tsx659](packages/react/src/components/DocxEditor.tsx#L659-L659)

---

### Image Position Dialog

Controls image positioning and text wrapping behavior.

**Props:**

- `isOpen`: Boolean
- `onClose`: Close callback
- `onApply`: Receives `ImagePositionData`

**ImagePositionData Interface:**

```
interface ImagePositionData {
  wrapType: string;      // 'inline', 'square', 'tight', 'through', 'topAndBottom'
  displayMode: string;   // 'inline' or 'block'
  cssFloat?: string;     // 'left' or 'right' for floating images
}
```

**Sources:** [packages/react/src/components/DocxEditor.tsx59](packages/react/src/components/DocxEditor.tsx#L59-L59) [packages/react/src/components/DocxEditor.tsx661](packages/react/src/components/DocxEditor.tsx#L661-L661)

---

### Image Properties Dialog

Allows editing image metadata and styling.

**Props:**

- `isOpen`: Boolean
- `onClose`: Close callback
- `onApply`: Receives `ImagePropertiesData`

**ImagePropertiesData Interface:**

```
interface ImagePropertiesData {
  alt?: string;           // Alt text for accessibility
  borderWidth?: number;   // Border width in pixels
  borderColor?: string;   // Border color (hex)
  borderStyle?: string;   // Border style (e.g., 'solid', 'dashed')
}
```

**Sources:** [packages/react/src/components/DocxEditor.tsx60](packages/react/src/components/DocxEditor.tsx#L60-L60) [packages/react/src/components/DocxEditor.tsx663](packages/react/src/components/DocxEditor.tsx#L663-L663)

---

### Footnote Properties Dialog

Configures footnote numbering and formatting.

**Props:**

- `isOpen`: Boolean
- `onClose`: Close callback
- `onApply`: Receives footnote configuration

**Sources:** [packages/react/src/components/DocxEditor.tsx78-82](packages/react/src/components/DocxEditor.tsx#L78-L82) [packages/react/src/components/DocxEditor.tsx665](packages/react/src/components/DocxEditor.tsx#L665-L665)

---

### Page Setup Dialog

The page setup dialog allows users to configure page size, orientation, and margins.

**Dialog Structure:**

```mermaid
flowchart

subgraph PageSetupDialogSections
	PageSizeSection["PageSizeSection<br/>- Preset selector <br/>- Custom dimensions"]
	Orientation["Orientation: Portrait|Landscape"]
	MarginsSection["Top|Bottom|Left|Right, InputInInches"]
end


subgraph DialogActions
  CancelButton["onClose()"]
  ApplyButton["onApply(SectionProperties)"]
end

UpdatesDocument["SectionProperties"]
```

**Page Size Presets:**

The dialog includes common page sizes (defined in twips):

|Preset|Width|Height|Description|
|---|---|---|---|
|Letter|12240|15840|8.5" × 11" (US standard)|
|A4|11906|16838|8.27" × 11.69" (ISO standard)|
|Legal|12240|20160|8.5" × 14"|
|A3|16838|23811|11.69" × 16.54"|
|A5|8391|11906|5.83" × 8.27"|
|B5|9979|14175|6.93" × 9.84"|
|Executive|10440|15120|7.25" × 10.5"|

**State Management:**

The dialog maintains internal state for all fields and only applies changes when user clicks "Apply":

```
const [pageWidth, setPageWidth] = useState(DEFAULT_WIDTH);
const [pageHeight, setPageHeight] = useState(DEFAULT_HEIGHT);
const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
const [marginTop, setMarginTop] = useState(DEFAULT_MARGIN);
// ... other margins
```

When orientation changes, width and height are automatically swapped.

**Sources:** [packages/react/src/components/dialogs/PageSetupDialog.tsx16-24](packages/react/src/components/dialogs/PageSetupDialog.tsx#L16-L24) [packages/react/src/components/dialogs/PageSetupDialog.tsx161-236](packages/react/src/components/dialogs/PageSetupDialog.tsx#L161-L236)

---

## Dialog Styling and Overlay

### Modal Overlay Pattern

All dialogs use a consistent overlay pattern:

```mermaid
flowchart

subgraph ModalOverlayStructure
	Overlay["fixed, fullScreen, rgba"]
	--> DialogContainer["centered, fixed, white background"]
	--> Header["Title + close Button"] & Body["Form fields"] & Footer["Action buttons"]
end
```

**Common Styling Properties:**

- **Overlay**: `position: fixed`, full viewport, semi-transparent background, high z-index (10000)
- **Dialog**: Centered using flexbox, white background, rounded corners, box shadow
- **Close on Outside Click**: Click handler on overlay that closes dialog
- **Escape Key**: Keyboard handler that closes dialog on Escape

**Example from PageSetupDialog:**

```
const overlayStyle: CSSProperties = {
  position: 'fixed',
  top: 0, left: 0, right: 0, bottom: 0,
  backgroundColor: 'rgba(0, 0, 0, 0.5)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 10000,
};
```

**Sources:** [packages/react/src/components/dialogs/PageSetupDialog.tsx61-72](packages/react/src/components/dialogs/PageSetupDialog.tsx#L61-L72)

---

## Advanced Picker Components

Some dialogs incorporate advanced picker components that are used across multiple contexts.

### AdvancedColorPicker

The `AdvancedColorPicker` is a reusable color selection component used by multiple dialogs and toolbar controls. It provides:

**Three Color Modes:**

|Mode|Usage|Output|
|---|---|---|
|`text`|Font color|`ColorValue` with theme support|
|`highlight`|Text highlight color|Hex string or `'none'`|
|`border`|Border/outline color|`ColorValue` with theme support|

**Color Selection Options:**

1. **Theme Colors**: 10×6 matrix of theme colors with tint/shade variations
2. **Standard Colors**: 10 common colors (red, blue, green, etc.)
3. **Custom Color**: Hex input field for any color


```mermaid
flowchart

subgraph AdvacedColorPickerUI
	TriggerButton["Shows current color bar"]
	--> dropdownMenu
	--> AutoNoColorbutton & ThemeColroMatrix & StandardColors & CustomHexInput
end
```

**Theme Color Matrix:**

The theme color matrix is generated using `generateThemeTintShadeMatrix()`, which creates 6 tint/shade variations of each of the 10 theme colors (background1, background2, text1, text2, accent1-6).

**Integration Example:**

`TableBorderColorPicker` wraps `AdvancedColorPicker` with mode `'border'` and translates its output to a `TableAction`:

```
const handleChange = useCallback((color: ColorValue | string) => {
  if (typeof color === 'string') {
    onAction({ type: 'borderColor', color: color.replace(/^#/, '') });
  } else if (color.rgb) {
    onAction({ type: 'borderColor', color: color.rgb.replace(/^#/, '') });
  }
}, [onAction]);
```

**Sources:** [packages/react/src/components/ui/AdvancedColorPicker.tsx16-32](packages/react/src/components/ui/AdvancedColorPicker.tsx#L16-L32) [packages/react/src/components/ui/AdvancedColorPicker.tsx313-583](packages/react/src/components/ui/AdvancedColorPicker.tsx#L313-L583) [packages/react/src/components/ui/TableBorderColorPicker.tsx1-54](packages/react/src/components/ui/TableBorderColorPicker.tsx#L1-L54)

---

## Dialog Lifecycle and Suspense

### Lazy Loading Flow

```mermaid
sequenceDiagram
	participant User 
	participant DocxEditor 
	participant React 
	participant Network 
	participant Dialog
	
	User ->> DocxEditor: frist time opening dialog
	DocxEditor ->> React: render lazy component
	React ->> Network: fetch dialog chunk
	Network -->> React: download complete
	React ->> Dialog: Instantiate component
	Dialog ->> User: Display dialog
	note over User,Dialog: "Sbusequent opens are instant (cached)"
	
```

**Suspense Boundaries:**

Dialog components are wrapped in `Suspense` with a fallback. In `DocxEditor`, dialogs are conditionally rendered only when their state is `isOpen === true`, so the Suspense fallback is rarely seen (the dialog chunk is typically fetched before the user sees any loading indicator).

**Code Example:**

```
{findReplace.isOpen && (
  <Suspense fallback={null}>
    <FindReplaceDialog
      isOpen={findReplace.isOpen}
      onClose={findReplace.close}
      // ... other props
    />
  </Suspense>
)}
```

**Sources:** [packages/react/src/components/DocxEditor.tsx20-22](packages/react/src/components/DocxEditor.tsx#L20-L22) [packages/react/src/components/DocxEditor.tsx66-85](packages/react/src/components/DocxEditor.tsx#L66-L85)

---

## Keyboard Shortcuts

Many dialogs are accessible via keyboard shortcuts, managed by the `DocxEditor` component's keyboard handler:

|Shortcut|Action|Dialog|
|---|---|---|
|`Ctrl+F`|Open Find & Replace|`FindReplaceDialog`|
|`Ctrl+K`|Insert Hyperlink|`HyperlinkDialog`|
|`Escape`|Close active dialog|All dialogs|
|`Enter`|Submit dialog (if focused)|Most dialogs|

Dialogs also implement their own `onKeyDown` handlers to handle Enter (submit) and Escape (close) keys:

```
const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
  if (e.key === 'Escape') onClose();
  if (e.key === 'Enter') handleApply();
}, [onClose, handleApply]);
```

**Sources:** [packages/react/src/components/dialogs/PageSetupDialog.tsx238-244](packages/react/src/components/dialogs/PageSetupDialog.tsx#L238-L244)

---

## Summary

The dialog system in `@eigenpal/docx-js-editor` provides:

1. **Lazy Loading**: Dialogs are code-split and loaded on demand, reducing initial bundle size
2. **Hook-Based State**: Custom hooks (e.g., `useFindReplace()`) encapsulate dialog state and logic
3. **Consistent Patterns**: All dialogs follow similar prop interfaces (`isOpen`, `onClose`, `onApply`)
4. **Reusable Components**: `AdvancedColorPicker` and other pickers are shared across dialogs
5. **Accessibility**: Keyboard navigation, escape key handling, ARIA attributes
6. **Integration**: Seamless integration with ProseMirror commands and document model updates

**File Organization:**

- Dialog components: `packages/react/src/components/dialogs/`
- Dialog hooks: Inline with dialog files (e.g., `useFindReplace` in `FindReplaceDialog.tsx`)
- Main integration: `packages/react/src/components/DocxEditor.tsx`
- Re-exports: `packages/react/src/components/dialogs/index.ts`, `packages/react/src/index.ts`, `packages/react/src/ui.ts`

**Sources:** [packages/react/src/components/dialogs/index.ts1-84](packages/react/src/components/dialogs/index.ts#L1-L84) [packages/react/src/index.ts300-395](packages/react/src/index.ts#L300-L395) [packages/react/src/ui.ts178-274](packages/react/src/ui.ts#L178-L274)


### On this page

- [Dialogs & Modals](docx-editor/5.4-dialogs-and-modals#dialogs-modals)
- [Architecture Overview](docx-editor/5.4-dialogs-and-modals#architecture-overview)
- [Lazy Loading Strategy](docx-editor/5.4-dialogs-and-modals#lazy-loading-strategy)
- [Hook-Based State Management](docx-editor/5.4-dialogs-and-modals#hook-based-state-management)
- [Dialog System Components](docx-editor/5.4-dialogs-and-modals#dialog-system-components)
- [Lazy Import Configuration](docx-editor/5.4-dialogs-and-modals#lazy-import-configuration)
- [Dialog State in DocxEditor](docx-editor/5.4-dialogs-and-modals#dialog-state-in-docxeditor)
- [Dialog Integration Pattern](docx-editor/5.4-dialogs-and-modals#dialog-integration-pattern)
- [Opening a Dialog](docx-editor/5.4-dialogs-and-modals#opening-a-dialog)
- [Dialog Props Pattern](docx-editor/5.4-dialogs-and-modals#dialog-props-pattern)
- [Available Dialogs](docx-editor/5.4-dialogs-and-modals#available-dialogs)
- [Find & Replace Dialog](docx-editor/5.4-dialogs-and-modals#find-replace-dialog)
- [Hyperlink Dialog](docx-editor/5.4-dialogs-and-modals#hyperlink-dialog)
- [Table Properties Dialog](docx-editor/5.4-dialogs-and-modals#table-properties-dialog)
- [Image Position Dialog](docx-editor/5.4-dialogs-and-modals#image-position-dialog)
- [Image Properties Dialog](docx-editor/5.4-dialogs-and-modals#image-properties-dialog)
- [Footnote Properties Dialog](docx-editor/5.4-dialogs-and-modals#footnote-properties-dialog)
- [Page Setup Dialog](docx-editor/5.4-dialogs-and-modals#page-setup-dialog)
- [Dialog Styling and Overlay](docx-editor/5.4-dialogs-and-modals#dialog-styling-and-overlay)
- [Modal Overlay Pattern](docx-editor/5.4-dialogs-and-modals#modal-overlay-pattern)
- [Advanced Picker Components](docx-editor/5.4-dialogs-and-modals#advanced-picker-components)
- [AdvancedColorPicker](docx-editor/5.4-dialogs-and-modals#advancedcolorpicker)
- [Dialog Lifecycle and Suspense](docx-editor/5.4-dialogs-and-modals#dialog-lifecycle-and-suspense)
- [Lazy Loading Flow](docx-editor/5.4-dialogs-and-modals#lazy-loading-flow)
- [Keyboard Shortcuts](docx-editor/5.4-dialogs-and-modals#keyboard-shortcuts)
- [Summary](docx-editor/5.4-dialogs-and-modals#summary)



---

# 5.5 State Management
# State Management

Relevant source files

- [](packages/core/src/prosemirror/commands/table.ts)
- [](packages/react/src/components/DocxEditor.tsx)
- [](packages/react/src/components/Toolbar.tsx)
- [](packages/react/src/components/dialogs/PageSetupDialog.tsx)
- [](packages/react/src/components/dialogs/index.ts)
- [](packages/react/src/components/ui/AdvancedColorPicker.tsx)
- [](packages/react/src/components/ui/TableBorderColorPicker.tsx)
- [](packages/react/src/components/ui/TableCellFillPicker.tsx)
- [](packages/react/src/components/ui/TableOptionsDropdown.tsx)
- [](packages/react/src/index.ts)
- [](packages/react/src/ui.ts)

This page explains how state is managed across the React components in the docx-editor. It covers the different types of state (document, selection, UI), how state flows between components, synchronization with ProseMirror, and the custom hooks used for state management.

For information about the ProseMirror state itself (EditorState, transactions), see [4.1 ProseMirror Integration](/docx-editor/4.1-prosemirror-integration). For plugin state management, see [6.3 Manager Classes](/docx-editor/6.3-manager-classes).

---

## State Architecture Overview

The editor maintains several distinct categories of state that interact with each other:


```mermaid
flowchart

subgraph DocumentState
	DocumentHistory["useDocumentHistory"]
	<-->DocumentModel
end
DocumentModel<-->EditorState


subgraph Refs
	StateRefs["lastSelection, etc"]
	EditorRefs["pagedEditorRef, etc"]
end
StateRefs-->LocalComponentState
EditorRefs-->EditorState


subgraph ProseMirrorState
	EditorState["selection, doc"]
	PluginState["suggestionMode, etc"]
end
EditorState-->SelectionFormatting
EditorState-->LocalComponentState

subgraph UIState["React"]
	LocalComponentState["useState"]
	--> DialogState["open/close, data"] & SidebarState["outline, commments"]
	SelectionFormatting["toolbar state"]
end
```
**Sources:** [packages/react/src/components/DocxEditor.tsx341-367](packages/react/src/components/DocxEditor.tsx#L341-L367) [packages/react/src/components/Toolbar.tsx40-73](packages/react/src/components/Toolbar.tsx#L40-L73)

---

## Document State Management

Document state is managed through a history system that provides undo/redo capabilities independent of ProseMirror's built-in history.

### Document History Hook

The `useDocumentHistory` hook wraps the document state and provides time-travel capabilities:

```mermaid
flowchart LR

InitialDocument
-->useDocumentHistory
-->historyPush & historyUndo & historyRedo & historyState

historyPush
--> newHistoryEntry
historyUndo
--> PreviousEntry
historyRedo
--> NextEntry

newHistoryEntry & PreviousEntry & NextEntry --> historyState
```

The document history is initialized in `DocxEditor` and updated whenever the document changes:

|Hook Method|Purpose|Location|
|---|---|---|
|`history.state`|Current document|[packages/react/src/components/DocxEditor.tsx777-781](packages/react/src/components/DocxEditor.tsx#L777-L781)|
|`history.push(doc)`|Add new state|[packages/react/src/components/DocxEditor.tsx1028-1034](packages/react/src/components/DocxEditor.tsx#L1028-L1034)|
|`history.undo()`|Revert to previous|[packages/react/src/components/DocxEditor.tsx904-910](packages/react/src/components/DocxEditor.tsx#L904-L910)|
|`history.redo()`|Forward to next|[packages/react/src/components/DocxEditor.tsx912-919](packages/react/src/components/DocxEditor.tsx#L912-L919)|
|`history.reset(doc)`|Replace all history|[packages/react/src/components/DocxEditor.tsx935-974](packages/react/src/components/DocxEditor.tsx#L935-L974)|

The history hook uses grouping to batch rapid changes together (like typing) into single undo steps. Configuration options include `maxEntries` (default 100) and `groupingInterval` (default 500ms).

**Sources:** [packages/react/src/components/DocxEditor.tsx777-781](packages/react/src/components/DocxEditor.tsx#L777-L781) [packages/react/src/components/DocxEditor.tsx1028-1034](packages/react/src/components/DocxEditor.tsx#L1028-L1034)

---

## Selection and Formatting State

Selection state is extracted from ProseMirror and stored in React state to drive the toolbar UI.

### SelectionFormatting Interface

The `SelectionFormatting` type captures the current text and paragraph formatting:

```mermaid
flowchart

ProseMirrorSelection
-->extractSelectionState
-->SelectionState["from/to, marks, attrs"]
-->getSelectionFormatting
-->SelectionFormatting
--> bool & italic & fontFamiliy & fontSize & color & alignment & listState & styleId


```

The formatting state is updated on every selection change and stored in the component state:

```
// From DocxEditor.tsx
interface EditorState {
  selectionFormatting: SelectionFormatting;
  paragraphIndentLeft: number;
  paragraphIndentRight: number;
  paragraphFirstLineIndent: number;
  paragraphHangingIndent: boolean;
  paragraphTabs: TabStop[] | null;
  pmTableContext: TableContextInfo | null;
  pmImageContext: {...} | null;
}
```

**Sources:** [packages/react/src/components/DocxEditor.tsx341-367](packages/react/src/components/DocxEditor.tsx#L341-L367) [packages/react/src/components/Toolbar.tsx40-73](packages/react/src/components/Toolbar.tsx#L40-L73)

---

## UI State Management

UI state includes dialog visibility, sidebar state, zoom level, and other ephemeral interface concerns.

```mermaid
flowchart LR

DocxEditor --> useFindReplace & useHyperlinkDialog

useFindReplace
--> findReplaceOpen & findReplaceState & findReplaceClose

findReplaceOpen & findReplaceState --> FindReplaceDialog["isOpen=true"]
findReplaceClose --> FindReplaceDialog2["isOpen=false"]
```
### Dialog State Pattern

Dialogs use a controlled pattern with `useState` for open/closed state and hooks for their internal logic:

Example dialog state management:

|State|Type|Purpose|
|---|---|---|
|`isOpen`|`boolean`|Controls dialog visibility|
|`data`|Dialog-specific|Current dialog configuration|
|`onClose`|`() => void`|Callback to close dialog|
|`onApply`|`(data) => void`|Callback with user input|

Lazy-loaded dialogs use `React.lazy()` and `Suspense` to reduce initial bundle size:

```
// Lazy-loaded dialog components
const FindReplaceDialog = lazy(() => import('./dialogs/FindReplaceDialog'));
const HyperlinkDialog = lazy(() => import('./dialogs/HyperlinkDialog'));
const TablePropertiesDialog = lazy(() => import('./dialogs/TablePropertiesDialog'));

```

**Sources:** [packages/react/src/components/DocxEditor.tsx66-85](packages/react/src/components/DocxEditor.tsx#L66-L85) [packages/react/src/components/DocxEditor.tsx659-676](packages/react/src/components/DocxEditor.tsx#L659-L676)

### Sidebar State

Sidebars (outline, comments) use boolean flags and data arrays:

```mermaid
flowchart TD

ProseMirrorDoc
--> collectHeadings & extractTrackedChanges

collectHeadings
--> outlineHeadings["HeadingInfo[]"]

extractTrackedChanges
--> trackedChanges["TrackedChangeEntry[]"] 

outlineHeadings & showOutline --> DocumentOutline

showCommentsSidebar & comments & trackedChanges  --> CommentsSidebar


```
**Sources:** [packages/react/src/components/DocxEditor.tsx669-677](packages/react/src/components/DocxEditor.tsx#L669-L677) [packages/react/src/components/DocxEditor.tsx711-754](packages/react/src/components/DocxEditor.tsx#L711-L754)

---

## State Synchronization with ProseMirror

The editor uses a callback-based pattern to synchronize ProseMirror state changes with React state.

### Selection Change Flow

```mermaid
sequenceDiagram
	participant ProseMirrorView
	participant PagedEditor
	participant DocxEditor
	participant Toolbar
	
	ProseMirrorView ->> PagedEditor: selection changes
	PagedEditor ->> PagedEditor: extractSelectionState()
	PagedEditor ->> DocxEditor: onSelectionChange(selectionState)
	DocxEditor ->> DocxEditor: handleSelectionChange()
	DocxEditor ->> DocxEditor: getSelectionFormatting()
	DocxEditor ->> DocxEditor: setState(selectionFormatting)
	DocxEditor ->> Toolbar: currentFormating prop
	Toolbar ->> Toolbar: re-render with new state
	
```

The `handleSelectionChange` callback updates multiple pieces of state:

```
// From DocxEditor.tsx
const handleSelectionChange = useCallback((selectionState: SelectionState | null) => {
  // 1. Save selection for toolbar interactions
  const view = getActiveEditorView();
  if (view) {
    const { from, to } = view.state.selection;
    lastSelectionRef.current = { from, to };
  }
  
  // 2. Check table context
  let pmTableCtx = view ? getTableContext(view.state) : null;
  
  // 3. Extract formatting state
  const formatting = getSelectionFormatting(selectionState, ...);
  
  // 4. Update React state
  setState(prev => ({
    ...prev,
    selectionFormatting: formatting,
    pmTableContext: pmTableCtx,
    // ... other updates
  }));
  
  // 5. Notify parent
  onSelectionChange?.(selectionState);
}, [...]);
```

**Sources:** [packages/react/src/components/DocxEditor.tsx1059-1226](packages/react/src/components/DocxEditor.tsx#L1059-L1226)

### Document Change Flow

```mermaid
sequenceDiagram
	participant User
	participant ProseMirror
	participant PagedEditor
	participant DocxEditor
	participant useDocumentHistory

	User ->> ProseMirror: edit content
	ProseMirror ->> ProseMirror: transaction applied
	ProseMirror ->> PagedEditor: view update
	PagedEditor ->> PagedEditor: fromProseDoc()
	PagedEditor ->> DocxEditor: onChange(newDocument)
	DocxEditor ->> DocxEditor: handleDocumentChange
	DocxEditor ->> useDocumentHistory: history.push(newDocument)
	DocxEditor ->> DocxEditor: extractTrackedChanges(){debounced)}
	DocxEditor ->> User: UI reflects new state 
```

The document change handler updates history and triggers side effects:

**Sources:** [packages/react/src/components/DocxEditor.tsx1037-1056](packages/react/src/components/DocxEditor.tsx#L1037-L1056)

---

## Refs for Stable References

Refs are used extensively to avoid stale closures in callbacks and to provide imperative access to child components.

### Ref Usage Patterns

```mermaid
flowchart TD

subgraph TimeRefs
	extractTrackedChangesTimerRef
	scrollFadeTimerRef
end

subgraph EditorRefs
	pagedEditorRef["PagedEditorRef"]
	hfEditorRef["InlineHEaderFooterEditorRef"]
	agentRef["DocumentAgent"]
	containerRef["HTMLDivElement"]
end
pagedEditorRef-->ProseMirrorView

subgraph StateRefs
	historyStateRef["current document"]
	lastSelectionRef["from/to positions"]
	borderSpecRef["current border sytle"]
	styleResolverCacheRef("cached resolver")
end
historyStateRef --> StableCallbacks
lastSelectionRef --> FocusManagement
borderSpecRef --> TableBorderActions

```

### Common Ref Patterns

|Ref Type|Purpose|Example|
|---|---|---|
|Component refs|Imperative API access|`pagedEditorRef.current?.focus()`|
|State refs|Avoid stale closures|`historyStateRef.current` in callbacks|
|Element refs|DOM manipulation|`containerRef.current?.getBoundingClientRect()`|
|Timer refs|Cleanup on unmount|`clearTimeout(timerRef.current)`|
|Cache refs|Performance optimization|`styleResolverCacheRef.current`|

The state ref pattern is critical for callbacks that need the latest state without recreating on every state change:

```
// From DocxEditor.tsx
const historyStateRef = useRef(history.state);
historyStateRef.current = history.state;
 
// Later in a stable callback:
const currentDoc = historyStateRef.current;

```

**Sources:** [packages/react/src/components/DocxEditor.tsx816-849](packages/react/src/components/DocxEditor.tsx#L816-L849)

---

## Custom Hooks for State

Several custom hooks encapsulate specific state management concerns.

### State Management Hooks

```mermaid
flowchart

subgraph RenderingHooks
	useSelectionHightlight["visual selection"]
end

subgraph DocumentHooks
	useDocumentHistory["undo/redo"]
	useAutoSave["persistence"]
end
useDocumentHistory-->DocumentState

subgraph SelectionHooks
	useTableSelection["table cell selection"]
	useClipboard["copy/paste state"]
end
useTableSelection-->ProseMirrorView

subgraph UIHooks
	useFindReplace["search state"]
	useHyperlinkDialog["dialog state"]
	useWheelZoom["zoom control"]
end
useFindReplace
--> SearchMatches
useWheelZoom
--> ZoomLevelState
```

### useDocumentHistory

Manages document history with undo/redo and grouping:

```
const history = useDocumentHistory<Document | null>(initialDocument, {
  maxEntries: 100,
  groupingInterval: 500,
  enableKeyboardShortcuts: true,
});
 
// Usage:
history.state          // Current document
history.push(newDoc)   // Add to history
history.undo()         // Go back
history.redo()         // Go forward
history.canUndo        // Boolean flag
history.canRedo        // Boolean flag
```

**Sources:** [packages/react/src/hooks/useHistory.ts](packages/react/src/hooks/useHistory.ts)

### useTableSelection

Tracks table cell selection across ProseMirror state changes:

```
const tableSelection = useTableSelection({
  view: editorView,
  onSelectionChange: (cells) => {
    console.log('Selected cells:', cells);
  }
});
 
tableSelection.selectedCells  // Current selection
tableSelection.clearSelection() // Clear programmatically
```

**Sources:** [packages/react/src/hooks/useTableSelection.ts](packages/react/src/hooks/useTableSelection.ts) [packages/react/src/components/DocxEditor.tsx103](packages/react/src/components/DocxEditor.tsx#L103-L103)

### useFindReplace

Manages find/replace dialog state and search results:

```
const findReplace = useFindReplace();
 
findReplace.isOpen       // Dialog open/closed
findReplace.open()       // Show dialog
findReplace.close()      // Hide dialog
findReplace.state        // Current search state
findReplace.setState()   // Update search params
```

**Sources:** [packages/react/src/components/dialogs/FindReplaceDialog.tsx](packages/react/src/components/dialogs/FindReplaceDialog.tsx) [packages/react/src/components/DocxEditor.tsx922](packages/react/src/components/DocxEditor.tsx#L922-L922)

---

## State Flow Patterns

Understanding how state flows through the component hierarchy is key to working with the editor.

### Toolbar Interaction Flow

```mermaid
sequenceDiagram
	participant User
	participant Toolbar
	participant DocxEditor
	participant ProseMirror
	
	User ->> Toolbar: clicks Bold button
	Toolbar ->> Toolbar: onMouseDown(prevent blur)
	Toolbar ->> DocxEditor: onFormat(bold)
	DocxEditor ->> DocxEditor: restoreSelection()
	DocxEditor ->> ProseMirror: toggleBold(state, dispatch)
	ProseMirror ->> ProseMirror: transaction applied
	ProseMirror ->> DocxEditor: onChange callback
	DocxEditor ->> DocxEditor: handleDocumentChange()
	DocxEditor ->> Toolbar: re-render with new formatting
	DocxEditor ->> DocxEditor: refocus editor
```

Key aspects of toolbar interaction:

1. **Prevent default on mouseDown** to avoid losing selection
2. **Restore selection** before applying command
3. **Refocus editor** after interaction completes

**Sources:** [packages/react/src/components/DocxEditor.tsx1228-1394](packages/react/src/components/DocxEditor.tsx#L1228-L1394) [packages/react/src/components/Toolbar.tsx368-397](packages/react/src/components/Toolbar.tsx#L368-L397)

### Dialog Interaction Flow

**Sources:** [packages/react/src/components/DocxEditor.tsx924-926](packages/react/src/components/DocxEditor.tsx#L924-L926) [packages/react/src/components/dialogs/HyperlinkDialog.tsx](packages/react/src/components/dialogs/HyperlinkDialog.tsx)

```mermaid
sequenceDiagram
	participant User
	participant DocxEditor
	participant Dialog
	participant ProseMirror
	
	User ->> DocxEditor: trigger action (eg Ctrl+K)
	DocxEditor ->> Dialog: open dialog
	Dialog ->> Dialog: render with current data
	User ->> Dialog: inputs data
	User ->> Dialog: clicks Apply
	Dialog ->> DocxEditor: onApply(data)
	DocxEditor ->> ProseMirror: apply command
	DocxEditor ->> Dialog: close()
	DocxEditor ->> DocxEditor: refocus editor
```
### State Lifting Pattern

Complex state is lifted to `DocxEditor` and passed down through props:

```mermaid
flowchart

DocxEditor
--> Toolbar & PagedEditor & DocumentOutline["headings"] & CommentsSidebar["comments, changes"]

Toolbar["currentFormatting"]
--> FontPicker & ColorPicker & TableToolbar

PagedEditor["document"]
--> HiddenProseMirror & LayoutPainter


```

State flows down as props, events flow up as callbacks:

- **Down:** `currentFormatting`, `tableContext`, `showOutline`, `comments`
- **Up:** `onFormat`, `onSelectionChange`, `onDocumentChange`, `onHeadingClick`

**Sources:** [packages/react/src/components/DocxEditor.tsx598-642](packages/react/src/components/DocxEditor.tsx#L598-L642)

---

## State Performance Considerations

### Avoiding Unnecessary Re-renders

Several patterns are used to optimize re-renders:

|Pattern|Purpose|Example|
|---|---|---|
|`useCallback`|Memoize callbacks|`handleSelectionChange = useCallback(...)`|
|`useMemo`|Memoize expensive computations|`extensionManager = useMemo(...)`|
|Refs for stable values|Avoid recreating callbacks|`historyStateRef.current`|
|Debouncing|Batch rapid updates|`extractTrackedChanges()` debounced 300ms|
|Lazy loading|Split code bundles|Dialog components lazy-loaded|

### Debouncing State Updates

Expensive state extraction operations are debounced to avoid performance issues:

```
// From DocxEditor.tsx
const extractTrackedChangesTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
 
const handleDocumentChange = useCallback((newDocument: Document) => {
  // ... immediate updates ...
  
  // Debounce expensive tracked changes extraction
  if (extractTrackedChangesTimerRef.current) {
    clearTimeout(extractTrackedChangesTimerRef.current);
  }
  extractTrackedChangesTimerRef.current = setTimeout(extractTrackedChanges, 300);
}, [extractTrackedChanges]);
```

**Sources:** [packages/react/src/components/DocxEditor.tsx708-763](packages/react/src/components/DocxEditor.tsx#L708-L763) [packages/react/src/components/DocxEditor.tsx1037-1056](packages/react/src/components/DocxEditor.tsx#L1037-L1056)

### State Ref Pattern for Callbacks

To create stable callbacks that access the latest state without recreating on every state change:

```
const [state, setState] = useState(initialState);
const stateRef = useRef(state);
stateRef.current = state;
 
// Stable callback (doesn't change when state changes)
const stableCallback = useCallback(() => {
  const currentState = stateRef.current;
  // Use currentState...
}, []); // Empty deps - never recreates
```

This pattern is used for `historyStateRef`, `lastSelectionRef`, `borderSpecRef`, and others.

**Sources:** [packages/react/src/components/DocxEditor.tsx829-849](packages/react/src/components/DocxEditor.tsx#L829-L849)

---

## Summary

The editor's state management architecture balances several concerns:

1. **Separation of concerns** - Document state, ProseMirror state, and UI state are managed separately
2. **Unidirectional data flow** - State flows down, events flow up
3. **Synchronization** - Callbacks bridge ProseMirror and React worlds
4. **Performance** - Refs, memoization, and debouncing prevent unnecessary work
5. **Type safety** - TypeScript interfaces ensure state consistency

Key state management entities:

|Entity|Purpose|Location|
|---|---|---|
|`EditorState`|Local UI state type|[packages/react/src/components/DocxEditor.tsx341-367](packages/react/src/components/DocxEditor.tsx#L341-L367)|
|`SelectionFormatting`|Toolbar state type|[packages/react/src/components/Toolbar.tsx40-73](packages/react/src/components/Toolbar.tsx#L40-L73)|
|`useDocumentHistory`|Document history hook|[packages/react/src/hooks/useHistory.ts](packages/react/src/hooks/useHistory.ts)|
|`handleSelectionChange`|ProseMirror sync|[packages/react/src/components/DocxEditor.tsx1059-1226](packages/react/src/components/DocxEditor.tsx#L1059-L1226)|
|`handleDocumentChange`|Document sync|[packages/react/src/components/DocxEditor.tsx1037-1056](packages/react/src/components/DocxEditor.tsx#L1037-L1056)|

Understanding these patterns is essential for extending the editor with new features or debugging state-related issues.


### On this page

- [State Management](/docx-editor/5.5-state-management#state-management)
- [State Architecture Overview](/docx-editor/5.5-state-management#state-architecture-overview)
- [Document State Management](/docx-editor/5.5-state-management#document-state-management)
- [Document History Hook](/docx-editor/5.5-state-management#document-history-hook)
- [Selection and Formatting State](/docx-editor/5.5-state-management#selection-and-formatting-state)
- [SelectionFormatting Interface](/docx-editor/5.5-state-management#selectionformatting-interface)
- [UI State Management](/docx-editor/5.5-state-management#ui-state-management)
- [Dialog State Pattern](/docx-editor/5.5-state-management#dialog-state-pattern)
- [Sidebar State](/docx-editor/5.5-state-management#sidebar-state)
- [State Synchronization with ProseMirror](/docx-editor/5.5-state-management#state-synchronization-with-prosemirror)
- [Selection Change Flow](/docx-editor/5.5-state-management#selection-change-flow)
- [Document Change Flow](/docx-editor/5.5-state-management#document-change-flow)
- [Refs for Stable References](/docx-editor/5.5-state-management#refs-for-stable-references)
- [Ref Usage Patterns](/docx-editor/5.5-state-management#ref-usage-patterns)
- [Common Ref Patterns](/docx-editor/5.5-state-management#common-ref-patterns)
- [Custom Hooks for State](/docx-editor/5.5-state-management#custom-hooks-for-state)
- [State Management Hooks](/docx-editor/5.5-state-management#state-management-hooks)
- [useDocumentHistory](/docx-editor/5.5-state-management#usedocumenthistory)
- [useTableSelection](/docx-editor/5.5-state-management#usetableselection)
- [useFindReplace](/docx-editor/5.5-state-management#usefindreplace)
- [State Flow Patterns](/docx-editor/5.5-state-management#state-flow-patterns)
- [Toolbar Interaction Flow](/docx-editor/5.5-state-management#toolbar-interaction-flow)
- [Dialog Interaction Flow](/docx-editor/5.5-state-management#dialog-interaction-flow)
- [State Lifting Pattern](/docx-editor/5.5-state-management#state-lifting-pattern)
- [State Performance Considerations](/docx-editor/5.5-state-management#state-performance-considerations)
- [Avoiding Unnecessary Re-renders](/docx-editor/5.5-state-management#avoiding-unnecessary-re-renders)
- [Debouncing State Updates](/docx-editor/5.5-state-management#debouncing-state-updates)
- [State Ref Pattern for Callbacks](/docx-editor/5.5-state-management#state-ref-pattern-for-callbacks)
- [Summary](/docx-editor/5.5-state-management#summary)



---

# 5 React Components
# React Components

Relevant source files

- [](packages/core/src/prosemirror/commands/table.ts)
- [](packages/react/src/components/DocxEditor.tsx)
- [](packages/react/src/components/Toolbar.tsx)
- [](packages/react/src/components/dialogs/PageSetupDialog.tsx)
- [](packages/react/src/components/dialogs/index.ts)
- [](packages/react/src/components/ui/AdvancedColorPicker.tsx)
- [](packages/react/src/components/ui/TableBorderColorPicker.tsx)
- [](packages/react/src/components/ui/TableCellFillPicker.tsx)
- [](packages/react/src/components/ui/TableOptionsDropdown.tsx)
- [](packages/react/src/index.ts)
- [](packages/react/src/ui.ts)

This page documents the React component layer of the docx-editor, which provides the user interface for the WYSIWYG editor. It covers component architecture, props interfaces, state management patterns, and the relationship between UI components and the core editing system.

For information about the core editing system powered by ProseMirror, see [Editing System](docx-editor/4-editing-system). For plugin extensibility, see [Plugin System](docx-editor/6-plugin-system).

---

## Component Architecture Overview

The React package (`@eigenpal/docx-js-editor`) provides a complete component library built on top of the framework-agnostic core. The architecture separates concerns into distinct layers:

```mermaid
flowchart TD

subgraph EntryPoints["Entry Points"]
	renderAsync["renderAsync()<br/>(imperative api)"]
	-."creates".->DocxEditor["DocxEditor<br/>(Main Component)"]
end
DocxEditor
--> HiddenProseMirror & PagedEditor & EditorToolbar & UIControls & LazyLoadedDialogs & Sidebars

subgraph EditorLayer["Editor Layer"]
	HiddenProseMirror["HiddenProseMirror<br/>(Off-screen editor)"]
	PagedEditor["PagedEditor<br/>(Content display)"]
end
HiddenProseMirror --> ExtensionManager
PagedEditor --> LayoutEngine

subgraph CoreLayer["Core Layer"]
	ExtensionManager["ExtensionManager<br/>(ProseMirror schema)"]
	LayoutEngine["Layout Engine<br/>(Pagination)"]
	
	ExtensionManager & LayoutEngine --> DocumentModel["Document Model"]
end

subgraph UILayer["UI Layer"]
	EditorToolbar["EditorToolbar<br/>TitleBar + FormattingBar"]
	UIControls["UI Controls<br/>FontPicker, ColorPicker, ..."]
	LazyLoadedDialogs["Lazy-Loaded Dialogs<br/>FindReplace, Hyperlink, ..."]
	Sidebars["Sidebars<br/>DocumetnOutline, CommentsSidebar"]
end
```

**Sources:** [packages/react/src/components/DocxEditor.tsx1-100](packages/react/src/components/DocxEditor.tsx#L1-L100) [packages/react/src/index.ts1-50](packages/react/src/index.ts#L1-L50)

---

## Component Export Structure

The React package exports components through multiple entry points for different use cases:

| Entry Point                   | Purpose                          | Example Import                                                                |
| ----------------------------- | -------------------------------- | ----------------------------------------------------------------------------- |
| `@eigenpal/docx-js-editor`    | Main exports (DocxEditor, types) | `import { DocxEditor } from '@eigenpal/docx-js-editor'`                       |
| `@eigenpal/docx-js-editor/ui` | UI components only               | `import { Toolbar, ColorPicker } from '@eigenpal/docx-js-editor/ui'`          |
| Direct imports                | Specific components              | `import { DocxEditor } from '@eigenpal/docx-js-editor/components/DocxEditor'` |
|                               |                                  |                                                                               |
|                               |                                  |                                                                               |

```mermaid
flowchart

subgraph PackageEntryPoints["Entry Points"]
	main["index.ts"]
	UI["ui.ts"]
end
main & UI --> componentsUI & componentsDialogs
main --> components

subgraph components

  DocxEditor
  Toolbar
  FormattingBar

subgraph componentsUI
	FontPicker
	ColorPicker
	TableToolbar
end
subgraph componentsDialogs
	FindReplaceDialog
	HyperlinkDialog
end
end
```


**Sources:** [packages/react/src/index.ts1-726](packages/react/src/index.ts#L1-L726) [packages/react/src/ui.ts1-274](packages/react/src/ui.ts#L1-L274)

---

## Main Component: DocxEditor

`DocxEditor` is the primary component that orchestrates the entire editor interface. It integrates the toolbar, content editor, sidebars, and dialogs into a cohesive editing experience.

### Component Interface

```
interface DocxEditorProps {
  // Document input
  documentBuffer?: DocxInput | null;
  document?: Document | null;
  
  // Callbacks
  onSave?: (buffer: ArrayBuffer) => void;
  onChange?: (document: Document) => void;
  onSelectionChange?: (state: SelectionState | null) => void;
  onError?: (error: Error) => void;
  
  // Configuration
  author?: string;
  theme?: Theme | null;
  mode?: EditorMode;  // 'editing' | 'suggesting' | 'viewing'
  
  // UI customization
  showToolbar?: boolean;
  showZoomControl?: boolean;
  showRuler?: boolean;
  showOutline?: boolean;
  readOnly?: boolean;
  
  // Plugin system
  externalPlugins?: Plugin[];
  onEditorViewReady?: (view: EditorView) => void;
  
  // Custom rendering
  renderLogo?: () => ReactNode;
  documentName?: string;
  onDocumentNameChange?: (name: string) => void;
  renderTitleBarRight?: () => ReactNode;
}
```

**Sources:** [packages/react/src/components/DocxEditor.tsx217-306](packages/react/src/components/DocxEditor.tsx#L217-L306)

### Component Ref API

```
interface DocxEditorRef {
  getAgent: () => DocumentAgent | null;
  getDocument: () => Document | null;
  getEditorRef: () => PagedEditorRef | null;
  save: (options?: { selective?: boolean }) => Promise<ArrayBuffer | null>;
  setZoom: (zoom: number) => void;
  getZoom: () => number;
  focus: () => void;
  getCurrentPage: () => number;
  getTotalPages: () => number;
  scrollToPage: (pageNumber: number) => void;
  openPrintPreview: () => void;
  print: () => void;
}
```

**Sources:** [packages/react/src/components/DocxEditor.tsx311-336](packages/react/src/components/DocxEditor.tsx#L311-L336)

### Internal State Management


```mermaid
flowchart

subgraph DocxEditorState
	EditorState["zoom, selectionFormating, tableContext, imageContext"]
	DialogState["tablePropsOpen, imagePositionOpen, hfEditPosition"]
	SidebarState["showOutline, outlineHeading, showCommentsSidebar, comments, trackedChanges"]
end
EditorState-->historyState
EditorState-."manipulates".->ProseMirrorState

subgraph Refs
	agentRef["DocumentAgent"]	
	pagedEditorRef
	hfEditorRef
end
agentRef-->historyState
pagedEditorRef-->ProseMirrorState

subgraph ExternalState
	historyState["Document"]
	ProseMirrorState["PagedEditor"]
end
```

**Sources:** [packages/react/src/components/DocxEditor.tsx340-367](packages/react/src/components/DocxEditor.tsx#L340-L367) [packages/react/src/components/DocxEditor.tsx643-656](packages/react/src/components/DocxEditor.tsx#L643-L656)

### Lifecycle Flow


```mermaidx
sequenceDiagram
    participant App
    participant DocxEditor
    participant Parser
    participant History
    participant ExtensionManager
    participant PagedEditor

    App ->> DocxEditor: documentBuffer prop
    DocxEditor ->> Parser: parseDocx(buffer)
    Parser -->> DocxEditor: Document

    DocxEditor ->> History: reset(document)
    DocxEditor ->> ExtensionManager: buildSchema()
    ExtensionManager -->> DocxEditor: schema + plugins

    DocxEditor ->> PagedEditor: mount with schema
    PagedEditor -->> DocxEditor: onEditorViewReady(view)

    App -->> DocxEditor: onFontsLoaded()

    Note over App, PagedEditor: Editor ready for interaction

    App ->> DocxEditor: user edits
    PagedEditor -->> DocxEditor: onChange(newDoc)
    DocxEditor ->> History: push(newDoc)
    DocxEditor -->> App: onChange(newDoc)
```
**Sources:** [packages/react/src/components/DocxEditor.tsx935-974](packages/react/src/components/DocxEditor.tsx#L935-L974) [packages/react/src/components/DocxEditor.tsx983-990](packages/react/src/components/DocxEditor.tsx#L983-L990)

---

## Toolbar System

The toolbar system consists of multiple components that work together to provide formatting controls:

```mermaid
flowchart
EditorToolbar
--> SharedComponents & EditorToolbarComponent

subgraph ClassicToolbar
	Toolbar["Toolbar<br/>Menus + FormattingBar Inline"]
	-->MenuDropdown["MenuDropdown<br/>File, Format, Insert"]
end
Toolbar-->FormattingBar

subgraph SharedComponents
	FormattingBar["FormattingBar<br/>(shared implementation)"]
	UIControls["UI Controls<br/>FontPicker, ColorPicker, AlignmentButtons, etc."]
end

subgraph EditorToolbarComponent
	TitleBar["TitleBar<br/>Logo, DocumentName, Mode selector"]
	FormattingBar2["FormattingBar<br/>icons + pickers inline"]
end
```

**Sources:** [packages/react/src/components/EditorToolbar.tsx1-50](packages/react/src/components/EditorToolbar.tsx#L1-L50) [packages/react/src/components/Toolbar.tsx1-50](packages/react/src/components/Toolbar.tsx#L1-L50) [packages/react/src/components/FormattingBar.tsx1-50](packages/react/src/components/FormattingBar.tsx#L1-L50)

### Toolbar Props Pattern

All toolbar components follow a consistent props pattern:

```
interface ToolbarProps {
  // Current state (read-only)
  currentFormatting?: SelectionFormatting;
  zoom?: number;
  tableContext?: TableContextInfo | null;
  imageContext?: ImageContext | null;
  
  // Actions (callbacks)
  onFormat?: (action: FormattingAction) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onInsertTable?: (rows: number, cols: number) => void;
  onInsertImage?: () => void;
  
  // Configuration
  disabled?: boolean;
  showFontPicker?: boolean;
  showZoomControl?: boolean;
  
  // Extensibility
  children?: ReactNode;
  onRefocusEditor?: () => void;
}
```

**Sources:** [packages/react/src/components/Toolbar.tsx103-207](packages/react/src/components/Toolbar.tsx#L103-L207)

### Selection Formatting State

The `SelectionFormatting` interface captures the current formatting state at the cursor position:

|Property|Type|Description|
|---|---|---|
|`bold`|`boolean?`|Whether selection is bold|
|`italic`|`boolean?`|Whether selection is italic|
|`underline`|`boolean?`|Whether selection is underlined|
|`strike`|`boolean?`|Whether selection has strikethrough|
|`fontFamily`|`string?`|Font family name|
|`fontSize`|`number?`|Font size in half-points|
|`color`|`string?`|Text color (hex)|
|`highlight`|`string?`|Highlight color (hex or named)|
|`alignment`|`ParagraphAlignment?`|Paragraph alignment|
|`listState`|`ListState?`|List type and level|
|`lineSpacing`|`number?`|Line spacing in twips|
|`styleId`|`string?`|Applied paragraph style ID|

**Sources:** [packages/react/src/components/Toolbar.tsx38-73](packages/react/src/components/Toolbar.tsx#L38-L73)

---

## UI Controls

UI controls are reusable components that handle specific formatting actions. They are designed to be composable and work with or without the full DocxEditor.

```mermaid
flowchart

subgraph TableSpecific
	TableBorderPicker["TableBorderPicker<br/>Border presets"]
	TableBorderColorPicker
	TableBorderWidthPicker
	TableCellFillPicker
	TableOptionsDropdown
end
TableBorderColorPicker & TableCellFillPicker -."uses".-> AdvancedColorPicker

subgraph PickerControls
	AdvancedColorPicker["AdvancedColorPicker<br/>Theme + standard + custom"]
	-."wraps".->ColorPicker["ColorPicker<br/>Simple color palette"]
	FontPicker
	FontSizePicker
	StylePicker["StylePicker Paragraph Styles"]
	LineSpacingPickers["LineSpacingPickers Spacing presets"]
end

subgraph SpecializedControls
	ZoomControl["zoom slider + presets"]
	HorizontalRuler["margin + tab markers"]
	PrintButton["print preview"]
end

subgraph ButtonControls
	AlignmentButtons["left, center, right, justify"]
	ListButtons["Bullet, numbered + level"]
	TableToolbar["table operations"]
end

```

### Control Component Hierarchy

**Sources:** [packages/react/src/components/ui/](packages/react/src/components/ui/) [packages/react/src/index.ts180-296](packages/react/src/index.ts#L180-L296)

### Color Picker Architecture

The color picker system demonstrates a layered architecture with mode-specific behavior:

```mermaid
flowchart

subgraph ColorPickerModes
	FontColor["mode:text"]
	BackgroundHightlight["mode:highlight"]
	BorderOutlineColor["mode:border"]
end

subgraph OutputFormat 
	ColorValue["{theemColor, rgb, tint}"]
	HexOrNone
end

subgraph ColorSelectionUI
	ThemeColorMatrix["10 theme slots x 6 tints"]
	StandardColors["10 predefined colors"]
	CustomHexInput["#RRGGBB"]
    AutoColorButton
end
```
**Sources:** [packages/react/src/components/ui/AdvancedColorPicker.tsx1-100](packages/react/src/components/ui/AdvancedColorPicker.tsx#L1-L100) [packages/react/src/components/ui/AdvancedColorPicker.tsx313-409](packages/react/src/components/ui/AdvancedColorPicker.tsx#L313-L409)

### Table Controls

Table controls handle complex multi-cell operations:

```
// TableAction union type
type TableAction = 
  | 'addRowAbove' | 'addRowBelow' 
  | 'addColumnLeft' | 'addColumnRight'
  | 'deleteRow' | 'deleteColumn' | 'deleteTable'
  | 'mergeCells' | 'splitCell'
  | 'borderAll' | 'borderNone' | 'borderOutside' | 'borderInside'
  | { type: 'borderColor'; color: string }
  | { type: 'borderWidth'; size: number }
  | { type: 'cellFillColor'; color: string | null }
  | { type: 'cellVerticalAlign'; align: 'top' | 'center' | 'bottom' }
  | { type: 'cellMargins'; margins: { top?: number; bottom?: number; left?: number; right?: number } }
  | { type: 'tableProperties'; props: { width?: number; justification?: string } }
  // ... more actions
```

**Sources:** [packages/react/src/components/ui/TableToolbar.tsx1-100](packages/react/src/components/ui/TableToolbar.tsx#L1-L100)

---

## Dialogs and Modals

Dialogs are lazy-loaded to optimize initial bundle size. They are imported dynamically only when first opened:


```mermaid
flowchart

subgraph LazyImportPattern

	UserAction["eg Ctrl+F"]
	--"first_open"-->DynamicImport["lazy(()=>import('...'))"]
	-->Suspense["fallback=Loading..."]
	-->DialogComponentRendered
	
	UserAction-."subsequent_opens".->DialogComponentRendered
end


```
**Sources:** [packages/react/src/components/DocxEditor.tsx66-85](packages/react/src/components/DocxEditor.tsx#L66-L85)

### Available Dialogs

|Dialog|Purpose|Lazy Import|Hook|
|---|---|---|---|
|`FindReplaceDialog`|Search and replace text|Line 67|`useFindReplace`|
|`HyperlinkDialog`|Insert/edit hyperlinks|Line 68|`useHyperlinkDialog`|
|`TablePropertiesDialog`|Edit table layout|Line 69-71|N/A|
|`ImagePositionDialog`|Image wrapping/position|Line 72-74|N/A|
|`ImagePropertiesDialog`|Image alt text/border|Line 75-77|N/A|
|`FootnotePropertiesDialog`|Footnote settings|Line 78-82|N/A|
|`PageSetupDialog`|Page size/margins|Line 83-85|N/A|

**Sources:** [packages/react/src/components/DocxEditor.tsx67-85](packages/react/src/components/DocxEditor.tsx#L67-L85)

### Dialog State Pattern

Dialogs use local state in DocxEditor for open/close tracking:

```
// Dialog state (in DocxEditor component)
const [tablePropsOpen, setTablePropsOpen] = useState(false);
const [imagePositionOpen, setImagePositionOpen] = useState(false);
const [imagePropsOpen, setImagePropsOpen] = useState(false);
const [footnotePropsOpen, setFootnotePropsOpen] = useState(false);
const [showPageSetup, setShowPageSetup] = useState(false);
 
// Dialog hooks provide their own state
const findReplace = useFindReplace();
const hyperlinkDialog = useHyperlinkDialog();
```

**Sources:** [packages/react/src/components/DocxEditor.tsx659-668](packages/react/src/components/DocxEditor.tsx#L659-L668) [packages/react/src/components/DocxEditor.tsx922-925](packages/react/src/components/DocxEditor.tsx#L922-L925)

### Dialog Props Interface Example

```
interface PageSetupDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (props: Partial<SectionProperties>) => void;
  currentProps?: SectionProperties;
}
```

**Sources:** [packages/react/src/components/dialogs/PageSetupDialog.tsx30-35](packages/react/src/components/dialogs/PageSetupDialog.tsx#L30-L35)

---

## State Management Patterns

The React layer uses multiple state management strategies depending on data ownership:

```mermaid
flowchart

subgraph SharedState
	Refs["(pagedEditorRef, agentRef)"]
	Context["(ErrorProvider)"]
end
Refs--access-->HistoryHook & ProseMirrorState

subgraph DocumentState
  DocumentModel["(canonical)"]
  --source_of_truth-->HistoryHook["useDocumentHistory"]
end
HistoryHook-."read_by".->DerivedState

subgraph EditorState
  ProseMirrorState["(editing operations)"]
  SelectionState["(cursor position)"]
end
ProseMirrorState--"updates"-->DocumentModel
SelectionState--"updates"-->DerivedState


subgraph UIState
	ComponentUseState["Component useState<br/>(dialogs, dropdowns)"]
	DerivedState["Derived State (formatting, table context)"]
end
```

**Sources:** [packages/react/src/components/DocxEditor.tsx776-781](packages/react/src/components/DocxEditor.tsx#L776-L781) [packages/react/src/components/DocxEditor.tsx1059-1073](packages/react/src/components/DocxEditor.tsx#L1059-L1073)

### History Hook Pattern

The `useDocumentHistory` hook provides undo/redo functionality for the document model:

```
const history = useDocumentHistory<Document | null>(initialDocument || null, {
  maxEntries: 100,
  groupingInterval: 500,
  enableKeyboardShortcuts: true,
});
 
// Usage
history.push(newDocument);  // Add to history
history.undo();             // Undo last change
history.redo();             // Redo last undo
history.state;              // Current document
```

**Sources:** [packages/react/src/components/DocxEditor.tsx776-781](packages/react/src/components/DocxEditor.tsx#L776-L781)

### Selection State Flow

Selection changes flow from ProseMirror through multiple layers:

```mermaid
sequenceDiagram
	participant User
	participant ProseMirror
	participant PagedEditor
	participant DocxEditor
	participant Toolbar
	
	User ->> ProseMirror: Click/type
	ProseMirror ->> ProseMirror: Update selection
	ProseMirror ->> PagedEditor: state change
	PagedEditor ->> DocxEditor: onSelectionChange(state)
	DocxEditor ->> DocxEditor: extractSelectionState()
	DocxEditor ->> DocxEditor: setState(formatting)
	DocxEditor ->> Toobar: currentForamtting prop
	Toolbar ->> Toobar: Highlight active buttons
```

**Sources:** [packages/react/src/components/DocxEditor.tsx1059-1106](packages/react/src/components/DocxEditor.tsx#L1059-L1106)

### Derived State with useMemo

Expensive computations are memoized to avoid re-renders:

```
const extensionManager = useMemo(() => {
  const mgr = new ExtensionManager(createStarterKit());
  mgr.buildSchema();
  mgr.initializeRuntime();
  return mgr;
}, []);
 
const allExternalPlugins = useMemo(
  () => [suggestionPlugin, ...(externalPlugins ?? [])],
  [suggestionPlugin, externalPlugins]
);
```


**Sources:** [packages/react/src/components/DocxEditor.tsx798-813](packages/react/src/components/DocxEditor.tsx#L798-L813)

---

## Event Handling Patterns

### Toolbar Focus Management

Toolbar interactions must not steal focus from the editor:

```
// Prevent default on mousedown to avoid focus loss
const handleToolbarMouseDown = useCallback((e: React.MouseEvent) => {
  const target = e.target as HTMLElement;
  const isInteractive = target.tagName === 'INPUT' || 
                        target.tagName === 'TEXTAREA';
  if (!isInteractive) {
    e.preventDefault();
  }
}, []);
 
// Refocus editor after toolbar interactions
const handleToolbarMouseUp = useCallback((e: React.MouseEvent) => {
  requestAnimationFrame(() => {
    onRefocusEditor?.();
  });
}, [onRefocusEditor]);
```

**Sources:** [packages/react/src/components/Toolbar.tsx368-397](packages/react/src/components/Toolbar.tsx#L368-L397)

### Command Execution Pattern

Formatting actions are executed through the ProseMirror command system:

```
const handleFormat = useCallback((action: FormattingAction) => {
  const view = getActiveEditorView();
  if (!view) return;
  
  if (action === 'bold') {
    toggleBold(view.state, view.dispatch);
  } else if (typeof action === 'object' && action.type === 'fontFamily') {
    setFontFamily(action.value)(view.state, view.dispatch);
  }
  // ... more actions
  
  focusActiveEditor();
}, [getActiveEditorView, focusActiveEditor]);
```

**Sources:** [packages/react/src/components/DocxEditor.tsx1159-1206](packages/react/src/components/DocxEditor.tsx#L1159-L1206)

---

## Component Composition Patterns

### Slot-based Customization

DocxEditor allows custom content through render props:

```
<DocxEditor
  documentBuffer={buffer}
  renderLogo={() => <CustomLogo />}
  renderTitleBarRight={() => (
    <>
      <ShareButton />
      <UserAvatar />
    </>
  )}
  toolbarExtra={<CustomButton />}
/>
```

**Sources:** [packages/react/src/components/DocxEditor.tsx296-305](packages/react/src/components/DocxEditor.tsx#L296-L305)

### Controlled vs Uncontrolled Mode

The editor can be controlled externally or manage its own mode:

```
// Controlled mode
const [mode, setMode] = useState<EditorMode>('editing');
<DocxEditor mode={mode} onModeChange={setMode} />
 
// Uncontrolled mode (internal state)
<DocxEditor />  // Manages mode internally
```

**Sources:** [packages/react/src/components/DocxEditor.tsx685-690](packages/react/src/components/DocxEditor.tsx#L685-L690)

---

## Responsive Design Patterns

### Toolbar Responsiveness

The toolbar adapts to viewport width:

```
// Mode dropdown compacts to icon-only below 1400px
useEffect(() => {
  const mql = window.matchMedia('(max-width: 1400px)');
  setCompact(mql.matches);
  const handler = (e: MediaQueryListEvent) => setCompact(e.matches);
  mql.addEventListener('change', handler);
  return () => mql.removeEventListener('change', handler);
}, []);
```

**Sources:** [packages/react/src/components/DocxEditor.tsx412-418](packages/react/src/components/DocxEditor.tsx#L412-L418)

### Dropdown Positioning

Dropdowns use fixed positioning relative to viewport to avoid overflow:

```
const { containerRef, dropdownRef, dropdownStyle } = useFixedDropdown({
  isOpen,
  onClose,
});
 
// Positions dropdown below trigger element
useEffect(() => {
  if (!isOpen || !triggerRef.current) return;
  const rect = triggerRef.current.getBoundingClientRect();
  setPos({ top: rect.bottom + 2, left: rect.right - 220 });
}, [isOpen]);
```

**Sources:** [packages/react/src/components/DocxEditor.tsx420-425](packages/react/src/components/DocxEditor.tsx#L420-L425) [packages/react/src/components/ui/AdvancedColorPicker.tsx338-341](packages/react/src/components/ui/AdvancedColorPicker.tsx#L338-L341)

---

## Testing Utilities

Components are designed to be testable with data-testid attributes:

```
// Toolbar buttons include test IDs
<Button
  data-testid={`toolbar-${ariaLabel?.toLowerCase().replace(/\s+/g, '-')}`}
  // ...
>
```

**Sources:** [packages/react/src/components/Toolbar.tsx256-288](packages/react/src/components/Toolbar.tsx#L256-L288)

---

## Performance Optimizations

### Lazy Loading Strategy

Dialogs use React.lazy for code splitting:

```
const FindReplaceDialog = lazy(() => import('./dialogs/FindReplaceDialog'));
const HyperlinkDialog = lazy(() => import('./dialogs/HyperlinkDialog'));
 
// Rendered with Suspense boundary
<Suspense fallback={<LoadingIndicator />}>
  {findReplace.isOpen && <FindReplaceDialog {...findReplace} />}
</Suspense>
```

**Sources:** [packages/react/src/components/DocxEditor.tsx67-85](packages/react/src/components/DocxEditor.tsx#L67-L85)

### Memoization of Expensive Computations

Style resolver is cached to avoid recreation:

```
const styleResolverCacheRef = useRef<{
  styles: unknown;
  resolver: ReturnType<typeof createStyleResolver>;
} | null>(null);
 
const getCachedStyleResolver = useCallback((styles: Parameters<typeof createStyleResolver>[0]) => {
  const cached = styleResolverCacheRef.current;
  if (cached && cached.styles === styles) {
    return cached.resolver;
  }
  const resolver = createStyleResolver(styles);
  styleResolverCacheRef.current = { styles, resolver };
  return resolver;
}, []);
```

**Sources:** [packages/react/src/components/DocxEditor.tsx834-849](packages/react/src/components/DocxEditor.tsx#L834-L849)

### Debounced State Updates

Tracked changes extraction is debounced to avoid full document traversal on every keystroke:

```
// Re-extract tracked changes after document change (debounced)
if (extractTrackedChangesTimerRef.current) {
  clearTimeout(extractTrackedChangesTimerRef.current);
}
extractTrackedChangesTimerRef.current = setTimeout(extractTrackedChanges, 300);

```

**Sources:** [packages/react/src/components/DocxEditor.tsx1048-1053](packages/react/src/components/DocxEditor.tsx#L1048-L1053)

---

## Key Takeaways

1. **DocxEditor is the orchestrator** — It coordinates toolbar, content, sidebars, and dialogs through a single component API defined in [DocxEditorProps](DocxEditorProps)().
    
2. **Toolbar system is modular** — `EditorToolbar` combines `TitleBar` and `FormattingBar`, while `Toolbar` provides a classic menu-based alternative. Both use the same underlying `FormattingBar` component.
    
3. **UI controls are composable** — Controls like `FontPicker`, `ColorPicker`, and `TableToolbar` can be used independently or within the full editor.
    
4. **Dialogs are lazy-loaded** — Modal dialogs use `React.lazy` for code splitting, loading only when first opened.
    
5. **State flows downward** — Document state comes from `useDocumentHistory`, editor state from ProseMirror, and UI state from local `useState`.
    
6. **Focus management is critical** — Toolbar interactions use `preventDefault` on mousedown and `requestAnimationFrame` for refocusing to avoid stealing focus.
    
7. **TypeScript interfaces define contracts** — Props interfaces like `DocxEditorProps`, `ToolbarProps`, and `SelectionFormatting` provide clear component APIs.
    
8. **Performance through memoization** — Expensive computations (extension manager, style resolver) are cached with `useMemo` and refs.
    


### On this page

- [React Components](docx-editor/5-react-components#react-components)
- [Component Architecture Overview](docx-editor/5-react-components#component-architecture-overview)
- [Component Export Structure](docx-editor/5-react-components#component-export-structure)
- [Main Component: DocxEditor](docx-editor/5-react-components#main-component-docxeditor)
- [Component Interface](docx-editor/5-react-components#component-interface)
- [Component Ref API](docx-editor/5-react-components#component-ref-api)
- [Internal State Management](docx-editor/5-react-components#internal-state-management)
- [Lifecycle Flow](docx-editor/5-react-components#lifecycle-flow)
- [Toolbar System](docx-editor/5-react-components#toolbar-system)
- [Toolbar Props Pattern](docx-editor/5-react-components#toolbar-props-pattern)
- [Selection Formatting State](docx-editor/5-react-components#selection-formatting-state)
- [UI Controls](docx-editor/5-react-components#ui-controls)
- [Control Component Hierarchy](docx-editor/5-react-components#control-component-hierarchy)
- [Color Picker Architecture](docx-editor/5-react-components#color-picker-architecture)
- [Table Controls](docx-editor/5-react-components#table-controls)
- [Dialogs and Modals](docx-editor/5-react-components#dialogs-and-modals)
- [Available Dialogs](docx-editor/5-react-components#available-dialogs)
- [Dialog State Pattern](docx-editor/5-react-components#dialog-state-pattern)
- [Dialog Props Interface Example](docx-editor/5-react-components#dialog-props-interface-example)
- [State Management Patterns](docx-editor/5-react-components#state-management-patterns)
- [History Hook Pattern](docx-editor/5-react-components#history-hook-pattern)
- [Selection State Flow](docx-editor/5-react-components#selection-state-flow)
- [Derived State with useMemo](docx-editor/5-react-components#derived-state-with-usememo)
- [Event Handling Patterns](docx-editor/5-react-components#event-handling-patterns)
- [Toolbar Focus Management](docx-editor/5-react-components#toolbar-focus-management)
- [Command Execution Pattern](docx-editor/5-react-components#command-execution-pattern)
- [Component Composition Patterns](docx-editor/5-react-components#component-composition-patterns)
- [Slot-based Customization](docx-editor/5-react-components#slot-based-customization)
- [Controlled vs Uncontrolled Mode](docx-editor/5-react-components#controlled-vs-uncontrolled-mode)
- [Responsive Design Patterns](docx-editor/5-react-components#responsive-design-patterns)
- [Toolbar Responsiveness](docx-editor/5-react-components#toolbar-responsiveness)
- [Dropdown Positioning](docx-editor/5-react-components#dropdown-positioning)
- [Testing Utilities](docx-editor/5-react-components#testing-utilities)
- [Performance Optimizations](docx-editor/5-react-components#performance-optimizations)
- [Lazy Loading Strategy](docx-editor/5-react-components#lazy-loading-strategy)
- [Memoization of Expensive Computations](docx-editor/5-react-components#memoization-of-expensive-computations)
- [Debounced State Updates](docx-editor/5-react-components#debounced-state-updates)
- [Key Takeaways](docx-editor/5-react-components#key-takeaways)


---

