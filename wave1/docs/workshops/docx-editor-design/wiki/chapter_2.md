# 2.1 Dual Rendering System
# Dual Rendering System

This document explains the editor's dual rendering architecture: a hidden ProseMirror instance for editing state and a visible layout painter for WYSIWYG display. This separation enables Word-fidelity rendering while maintaining ProseMirror's powerful editing capabilities.

For information about the ProseMirror integration and extension system, see [ProseMirror Integration](docx-editor/4.1-prosemirror-integration). For details on the layout engine's pagination and measurement, see [Layout Engine](docx-editor/3.1-layout-engine).

---

## Purpose and Architecture

The editor uses **two independent rendering systems** that work together:

1. **Hidden ProseMirror** — An off-screen ProseMirror instance positioned at `left: -9999px` that maintains the canonical editing state, handles keyboard input, and manages undo/redo history
2. **Layout Painter** — A visible DOM renderer that computes page layout from ProseMirror state and paints Word-fidelity pages with precise measurement and pagination

This architecture solves a fundamental problem: ProseMirror's default rendering (`toDOM`) cannot produce pixel-perfect WYSIWYG output that matches Microsoft Word's layout engine. By separating editing state from visual presentation, the system achieves both rich editing capabilities and precise document fidelity.


## Component Structure

```mermaid

graph TD

  subgraph pagedEditor["Paged Editor"]
    pageEditor["Page Editor"]
  end

  subgraph hiddenLayer["Hidden Editing Layer"]
    hiddenProseMirror["Hidden ProseMirror"]
    editorState["ProseMirror<br/>Editor State"]
    editorView["ProseMirror<br/>Editor View"]
    extensionManager["Extension Manager"]
  end

  pageEditor --> hiddenProseMirror
  hiddenProseMirror --> editorState
  hiddenProseMirror --> editorView
  hiddenProseMirror --> extensionManager
  
  
  editorState -- "state changes" --> flowBlocks
  editorState -- "selection" --> selectionOverlay
  clickToPosition -- "pmPos" --> editorState

  subgraph renderingLayer["Visible Rendering Layer"]
    flowBlocks["Flow Blocks Transformation<br/>toFlowblocks()"]
    blockMeasurement["Block Measurement<br/>(measureBlocks()"]
    documentLayout["Document Layout<br/>layoutDocument()"]
    pageRendering["Page Rendering<br/>renderPages()"]
    domPages["Visible DOM Pages"]
  end

  flowBlocks -- "FlowBlock[]" --> blockMeasurement -- "Measure[]" --> documentLayout -- "layout" --> pageRendering --> domPages


  subgraph selectionSync["Selection Sync"]
    selectionOverlay["Selection Overlay"]
    fragmentHitTest["Fragment Hit Test"]
    clickToPosition["Click to Position"]
  end

  selectionOverlay -- "rendered over" --> domPages
  domPages -- "mouse click" --> fragmentHitTest
  fragmentHitTest -- "pageIndex, localX, localY" --> clickToPosition

```


**Diagram: Dual Rendering Component Architecture**

The `PagedEditor` component orchestrates both systems. The hidden ProseMirror instance is rendered by `HiddenProseMirror` and positioned off-screen. The visible pages are rendered by the layout painter pipeline. Selection synchronization bridges user interactions with the editing state.



## Data Flow Pipeline

```mermaid
graph TD

	subgraph Input["Input: ProseMirror State"]
	  PMNode["PMNode (doc)"]
	  Transaction["Transaction"]
	end
	
	PMNode --> toFlowBlocks 
	PMNode -- "triggers re-render" --> toFlowBlocks 
	
	subgraph ConvertionLayer["Convertion Layer"]
	  toFlowBlocks["toFlowBlocks()"]
	  extractFloatingZones["extractFloatingZones()"]
	  FlowBlocks["FlowBlock[]"]
	end
	
	toFlowBlocks --> extractFloatingZones
	toFlowBlocks --> FlowBlocks
	
	extractFloatingZones -- "FloatingImageZone[]" --> measureBlocks
	
	FlowBlocks --> measureBlocks
	FlowBlocks --> layoutDocument
	FlowBlocks --> renderPages 
	
	subgraph MeasurementLayer["Measurement Layer"]
	  measureBlocks["measureBlocks()"]
	  measureParagraph["measureParagraph()"]
	  measureTableBlock["measureTableBLock()"]
	  Measures["Measure[]"]
    end
    
    measureBlocks -->  measureParagraph
	measureBlocks --> measureTableBlock
	measureParagraph --> Measures
	measureTableBlock -->  Measures
	
	Measures --> layoutDocument
	Measures --> renderPages 
	
	subgraph LayoutLayer["Layout Layer"]
	  layoutDocument["layoutDocument()"]
	  createPaginator["createPaginator()"]
	  Layout["Layout"]
	end
	
	layoutDocument --> createPaginator
	createPaginator --> Layout
	Layout --> renderPages
	
	subgraph RenderingLayer["Rendering Layer"]
	  renderPages["renderPages()"]
	  renderParagraph["renderParagraph()"]
	  renderTable["renderTable()"]
	  DOMFragments["DOMFragments"]
	end
	
	renderPages --> renderParagraph
	renderPages --> renderTable
	renderParagraph --> DOMFragments
	renderTable --> DOMFragments
```


**Diagram: Rendering Pipeline Data Flow**

Every ProseMirror state change triggers a full re-render through this pipeline:

1. **Conversion:** `toFlowBlocks()` converts ProseMirror nodes to `FlowBlock[]` with layout-specific attributes
2. **Measurement:** `measureBlocks()` calculates dimensions for each block using canvas text measurement
3. **Layout:** `layoutDocument()` paginates blocks into positioned fragments on pages
4. **Rendering:** `renderPages()` paints the final DOM structure for visual display
   
   

## Hidden ProseMirror Instance

The hidden ProseMirror instance is the **source of truth** for all editing state. It is rendered off-screen at `left: -9999px` but remains fully functional.

### Key Characteristics

|Aspect|Implementation|
|---|---|
|**DOM Position**|`position: absolute; left: -9999px` via `.paged-editor__hidden-pm` CSS class|
|**Component**|`HiddenProseMirror` React component|
|**Responsibilities**|Keyboard input, selection state, undo/redo, command execution, transaction processing|
|**Visibility**|Hidden from user, but accessible to browser for focus/input events|
|**Schema**|Defined by `ExtensionManager` with nodes (paragraph, table, image) and marks (bold, color, font)|

### Component Interface

The `HiddenProseMirror` component exposes imperative methods via ref:

```
export interface HiddenProseMirrorRef {
  getState(): EditorState | null;
  getView(): EditorView | null;
  setSelection(anchor: number, head?: number): void;
  dispatch(tr: Transaction): void;
  focus(): void;
  blur(): void;
}
```

### Why Hidden Instead of Headless

The ProseMirror instance cannot be purely headless because:

1. **Browser input handling** — ProseMirror relies on native browser input events (IME composition, autocorrect, spell check) which require a DOM element
2. **Selection management** — Native `window.getSelection()` is used for copy/paste and keyboard shortcuts
3. **Focus semantics** — ProseMirror's focus tracking integrates with browser focus events

The off-screen positioning preserves these capabilities while keeping the editor invisible.


## Layout Painter System

The layout painter renders the **visible pages** that the user sees. It operates independently from ProseMirror's rendering system.

### Rendering Pipeline Components

```mermaid

graph TD

subgraph Input["Input Data"]
  FlowBlocks["FlowBlock[]"]
  Measures["Measures[]"]
  LayoutObject["Layout Object"]
end

FlowBlocks --> RenderFragments
Measures --> RenderFragments
LayoutObject --> CreatePageContainers

subgraph renderPages["renderPages()"]
  CreatePageContainers["Create Page Containers"]
  RenderFragments["Render Fragments"]
  ApplyPageStyles["Apply Page Styles"]
end

CreatePageContainers --> RenderFragments
RenderFragments --> ApplyPageStyles

ApplyPageStyles --> PageDIVElements
RenderFragments --> FragmentDIVElements

RenderFragments --> renderParagraph
RenderFragments --> renderTable
RenderFragments --> renderImage
RenderFragments --> renderTextBox

subgraph BlockRenders["Block Renders"]
  renderParagraph["renderParagraph()"]
  renderTable["renderTables()"]
  renderImage["renderImage()"]
  renderTextBox["renderTextBox()"]
end

renderParagraph --> renderRuns

subgraph LineRendering["LineRendering"]
  renderRuns["RenderRuns()"]
  ApplyTextFormatting["Apply Text Formatting"]
  PositionInlineElements["Position Inline Elements"]
end

renderRuns --> ApplyTextFormatting
ApplyTextFormatting --> PositionInlineElements

PositionInlineElements --> TextSPANElements


subgraph Output["Output"]
  PageDIVElements["Page DIV Elements"]
  FragmentDIVElements["Fragment DIV Elements"]
  TextSPANElements["Text SPAN Elements"]
end
```


**Diagram: Layout Painter Rendering Pipeline**

The `renderPages()` function is the entry point for visual rendering. It receives a `Layout` object (pages with positioned fragments) and produces DOM elements.

**Sources:** [packages/core/src/layout-painter/renderPage.ts1-100](packages/core/src/layout-painter/renderPage.ts#L1-L100) [packages/core/src/layout-painter/renderParagraph.ts](packages/core/src/layout-painter/renderParagraph.ts) [packages/core/src/layout-painter/renderTable.ts](packages/core/src/layout-painter/renderTable.ts)

### Block Lookup System

The layout painter maintains a `BlockLookup` map for efficient fragment-to-block resolution:

|Type|Purpose|
|---|---|
|`BlockLookup`|Maps `blockId` to `{ block: FlowBlock, measure: Measure }`|
|**Usage**|Enables `renderPages()` to retrieve original block data when rendering fragments|
|**Construction**|Built at render time from `FlowBlock[]` and `Measure[]` arrays|

**Sources:** [packages/core/src/layout-painter/index.ts1-50](packages/core/src/layout-painter/index.ts#L1-L50) [packages/core/src/layout-painter/renderPage.ts50-100](packages/core/src/layout-painter/renderPage.ts#L50-L100)



## Click and Selection Synchronization

User interactions with the visible pages must be mapped back to ProseMirror positions. This bidirectional synchronization is critical for editing.

### Mouse Click Flow


```mermaid

graph TB

UserClick["User Clicks on Visible Page"]
PagedEditor_handlePagesMouseDown["PagedEditor.handlePagesMouseDown()"]
clientXY["clientX, clientY"]
hitTestFragment["hitTestFragment()"]
findFragmentAtCoordinates["Find fragment at coordinates"]
clickToPosition["clickToPosition()"]
calculatePMPositionFromLocalXY["Calculate PM position from localX, localY"]
hiddenPMRef_setSelection["hiddenPMRef.setSelection(pos)"]
ProseMirror_EditorState_updated["ProseMirror EditorState updated"]
PagedEditor_rerenders["PageEditor re-renders"]
SelectionOverlay_updates["SelectionOverlay updates"]

UserClick --> PagedEditor_handlePagesMouseDown --> clientXY --> hitTestFragment --> findFragmentAtCoordinates --> clickToPosition --> calculatePMPositionFromLocalXY --> hiddenPMRef_setSelection --> ProseMirror_EditorState_updated --> PagedEditor_rerenders --> SelectionOverlay_updates
```


**Diagram: Click-to-Position Synchronization Flow**

**Sources:** [packages/react/src/paged-editor/PagedEditor.tsx1200-1400](packages/react/src/paged-editor/PagedEditor.tsx#L1200-L1400) [packages/core/src/layout-bridge/hitTest.ts](packages/core/src/layout-bridge/hitTest.ts) [packages/core/src/layout-bridge/clickToPosition.ts](packages/core/src/layout-bridge/clickToPosition.ts)

### Hit Testing Implementation

The `hitTestFragment()` function performs geometric hit detection:

1. **Page-level hit test:** Determine which page contains the click coordinates
2. **Fragment-level hit test:** Find which fragment on the page intersects the click point
3. **Local coordinate calculation:** Convert page coordinates to fragment-local coordinates

Each fragment stores `pmStart` and `pmEnd` positions for mapping back to the document.

**Sources:** [packages/core/src/layout-bridge/hitTest.ts1-100](packages/core/src/layout-bridge/hitTest.ts#L1-L100)

### Position Calculation

The `clickToPosition()` function converts local fragment coordinates to a ProseMirror position:

- **Paragraph fragments:** Iterate through lines and runs to find the character offset
- **Table fragments:** Determine which cell was clicked, then descend into cell content
- **Binary search:** For long paragraphs, uses binary search to find the nearest character

**Sources:** [packages/core/src/layout-bridge/clickToPosition.ts1-150](packages/core/src/layout-bridge/clickToPosition.ts#L1-L150)

### Selection Overlay

The `SelectionOverlay` component renders the visual selection highlight over the visible pages:

1. **Selection rectangles:** Calculated by `selectionToRects()` from ProseMirror selection state
2. **Caret position:** Single cursor position calculated by `getCaretPosition()`
3. **Rendering:** Absolutely positioned DIVs overlaid on the page content

**Sources:** [packages/react/src/paged-editor/SelectionOverlay.tsx](packages/react/src/paged-editor/SelectionOverlay.tsx) [packages/core/src/layout-bridge/selectionRects.ts](packages/core/src/layout-bridge/selectionRects.ts)

---

## State Management and Re-rendering

The dual rendering system maintains consistency through careful state management.

### State Flow

```mermaid
graph TD

UserInput["User Input<br/>(Keyboard/Mouse)"]
ProseMirror_EditorView_handlesInput["ProseMirror EditorView<br/>handles input"]
CreateTransaction["Create Transaction"]
DispatchTransaction["Dispatch Transaction"]
EditorState_updated["EditorState<br/>updated"]

UserInput --> ProseMirror_EditorView_handlesInput --> CreateTransaction --> DispatchTransaction --> EditorState_updated


EditorState_updated --> onChange_callbackFires
EditorState_updated --> UpdateSelectionOverlay

UpdateSelectionOverlay["Update Selection Overlay"]

onChange_callbackFires["onChange callback fires"]
PagedEditor_rerenders["PagedEditor re-renders"]
toFlowBlocks["toFlowBlocks(state.doc)"]
measureBlocks["measureBlocks(flowBlocks)"]
layoutDocument["layoutDocument(blocks,measures)"]
renderPages["renderPages(layout)"]
UpdateVisiblePagesDOM["Update Visible Pages DOM"]

onChange_callbackFires --> PagedEditor_rerenders --> toFlowBlocks --> measureBlocks --> layoutDocument --> renderPages --> UpdateVisiblePagesDOM


```


**Diagram: State Update and Re-rendering Flow**

**Sources:** [packages/react/src/paged-editor/PagedEditor.tsx400-600](packages/react/src/paged-editor/PagedEditor.tsx#L400-L600) [packages/react/src/paged-editor/HiddenProseMirror.tsx150-250](packages/react/src/paged-editor/HiddenProseMirror.tsx#L150-L250)

### Performance Optimizations

|Optimization|Implementation|Location|
|---|---|---|
|**Paragraph Measurement Caching**|Cache paragraph measures when no floating zones affect layout|[packages/core/src/layout-bridge/measuring.ts746-758](packages/core/src/layout-bridge/measuring.ts#L746-L758)|
|**Debounced Layout**|Layout recalculation is deferred during rapid typing (handled by React)|[packages/react/src/paged-editor/PagedEditor.tsx500-550](packages/react/src/paged-editor/PagedEditor.tsx#L500-L550)|
|**Block ID Stability**|Stable `blockId` values prevent unnecessary fragment re-renders|[packages/core/src/layout-bridge/toFlowBlocks.ts88-92](packages/core/src/layout-bridge/toFlowBlocks.ts#L88-L92)|
|**Measurement Clearing**|`clearAllCaches()` called when document structure changes significantly|[packages/core/src/layout-bridge/measuring.ts50-75](packages/core/src/layout-bridge/measuring.ts#L50-L75)|

**Sources:** [packages/core/src/layout-bridge/measuring.ts](packages/core/src/layout-bridge/measuring.ts) [packages/react/src/paged-editor/PagedEditor.tsx400-800](packages/react/src/paged-editor/PagedEditor.tsx#L400-L800)

---

## When to Modify Which System

Understanding which system to modify is critical for bug fixes and feature development.

### Decision Matrix

|Issue Type|System to Modify|Examples|
|---|---|---|
|**Visual rendering bug**|Layout Painter|Incorrect font size, wrong line spacing, misaligned images|
|**Editing behavior bug**|ProseMirror Extensions|Broken keyboard shortcuts, incorrect command behavior, undo/redo issues|
|**Selection/cursor bug**|Selection Sync Layer|Click not setting cursor correctly, selection highlight offset|
|**Data round-trip bug**|Both Systems|DOCX properties lost on save, formatting not preserved|
|**Performance issue**|Layout Painter (measurement caching)|Slow typing, laggy scrolling, high CPU usage|

**Sources:** [CLAUDE.md130-162](CLAUDE.md?plain=1#L130-L162)

### Common Pitfall: toDOM vs Layout Painter

**Critical:** Modifying `toDOM()` in ProseMirror node specs **will not change visual output** because the user sees the layout painter's output, not ProseMirror's rendered DOM.

The hidden ProseMirror's `toDOM()` is only used for:

- Copy/paste operations (clipboard HTML)
- Internal ProseMirror rendering (off-screen)

To fix visual rendering bugs, modify the layout painter files:

- [packages/core/src/layout-painter/renderParagraph.ts](packages/core/src/layout-painter/renderParagraph.ts)
- [packages/core/src/layout-painter/renderTable.ts](packages/core/src/layout-painter/renderTable.ts)
- [packages/core/src/layout-painter/renderImage.ts](packages/core/src/layout-painter/renderImage.ts)

**Sources:** [CLAUDE.md136-139](CLAUDE.md?plain=1#L136-L139)

### Example: Adding a New Formatting Feature

To add support for a new text formatting attribute (e.g., small caps):

1. **Define the mark** in ProseMirror extensions: [packages/core/src/prosemirror/extensions/marks/](packages/core/src/prosemirror/extensions/marks/)
2. **Parse from DOCX** in document parsers: [packages/core/src/docx/paragraphParser.ts](packages/core/src/docx/paragraphParser.ts)
3. **Convert to FlowBlocks** in layout bridge: [packages/core/src/layout-bridge/toFlowBlocks.ts114-232](packages/core/src/layout-bridge/toFlowBlocks.ts#L114-L232)
4. **Render in layout painter**: [packages/core/src/layout-painter/renderParagraph.ts](packages/core/src/layout-painter/renderParagraph.ts)
5. **Serialize back to DOCX**: [packages/core/src/prosemirror/conversion/fromProseDoc.ts](packages/core/src/prosemirror/conversion/fromProseDoc.ts)

**Sources:** [packages/core/src/prosemirror/extensions/](packages/core/src/prosemirror/extensions/) [packages/core/src/layout-bridge/toFlowBlocks.ts](packages/core/src/layout-bridge/toFlowBlocks.ts) [packages/core/src/layout-painter/renderParagraph.ts](packages/core/src/layout-painter/renderParagraph.ts)

---

## Architecture Benefits and Tradeoffs

### Benefits

1. **WYSIWYG Fidelity:** Layout painter can implement Word-specific rendering logic (line breaking, text measurement, pagination) without ProseMirror constraints
2. **Rich Editing:** ProseMirror provides full editing capabilities (undo/redo, collaborative editing, complex commands) without layout concerns
3. **Separation of Concerns:** Editing state and visual presentation are independently testable and maintainable
4. **Performance:** Layout painter can optimize rendering (caching, lazy measurement) independently of editing state

**Sources:** [CLAUDE.md88-109](CLAUDE.md?plain=1#L88-L109)

### Tradeoffs

1. **Complexity:** Two rendering systems must be kept in sync, increasing cognitive load
2. **Duplication:** Some logic (e.g., text formatting) appears in both ProseMirror marks and layout painter rendering
3. **Performance Cost:** Full re-render on every state change (mitigated by caching and React optimizations)
4. **Debugging Difficulty:** Visual bugs may be in layout painter, editing bugs may be in ProseMirror, or synchronization bugs may be in both

**Sources:** [CLAUDE.md175-178](CLAUDE.md?plain=1#L175-L178) [packages/react/src/paged-editor/PagedEditor.tsx1-25](packages/react/src/paged-editor/PagedEditor.tsx#L1-L25)

---

## Implementation Files

### Core Components

|File|Purpose|
|---|---|
|[packages/react/src/paged-editor/PagedEditor.tsx](packages/react/src/paged-editor/PagedEditor.tsx)|Main orchestrator component, manages both rendering systems|
|[packages/react/src/paged-editor/HiddenProseMirror.tsx](packages/react/src/paged-editor/HiddenProseMirror.tsx)|Hidden ProseMirror instance wrapper|
|[packages/react/src/paged-editor/SelectionOverlay.tsx](packages/react/src/paged-editor/SelectionOverlay.tsx)|Visual selection highlight rendering|

### Layout Bridge

|File|Purpose|
|---|---|
|[packages/core/src/layout-bridge/toFlowBlocks.ts](packages/core/src/layout-bridge/toFlowBlocks.ts)|ProseMirror to FlowBlock conversion|
|[packages/core/src/layout-bridge/measuring.ts](packages/core/src/layout-bridge/measuring.ts)|Text and block measurement using canvas|
|[packages/core/src/layout-bridge/clickToPosition.ts](packages/core/src/layout-bridge/clickToPosition.ts)|Click coordinates to PM position mapping|
|[packages/core/src/layout-bridge/hitTest.ts](packages/core/src/layout-bridge/hitTest.ts)|Geometric hit testing for fragments|
|[packages/core/src/layout-bridge/selectionRects.ts](packages/core/src/layout-bridge/selectionRects.ts)|Selection to visual rectangles conversion|

### Layout Engine

|File|Purpose|
|---|---|
|[packages/core/src/layout-engine/index.ts](packages/core/src/layout-engine/index.ts)|Main layout algorithm (pagination)|
|[packages/core/src/layout-engine/paginator.ts](packages/core/src/layout-engine/paginator.ts)|Page state management|
|[packages/core/src/layout-engine/types.ts](packages/core/src/layout-engine/types.ts)|Type definitions for layout system|

### Layout Painter

|File|Purpose|
|---|---|
|[packages/core/src/layout-painter/renderPage.ts](packages/core/src/layout-painter/renderPage.ts)|Main rendering entry point|
|[packages/core/src/layout-painter/renderParagraph.ts](packages/core/src/layout-painter/renderParagraph.ts)|Paragraph rendering with line-by-line text|
|[packages/core/src/layout-painter/renderTable.ts](packages/core/src/layout-painter/renderTable.ts)|Table rendering with borders and cells|
|[packages/core/src/layout-painter/renderImage.ts](packages/core/src/layout-painter/renderImage.ts)|Image rendering with transforms|


---

# 2.2 Document Model
# Document Model

Relevant source files

- [](AGENTS_README.md?plain=1)
- [](examples/astro/src/components/Editor.tsx)
- [](examples/plugins/docxtemplater/src/App.tsx)
- [](examples/remix/app/components/Editor.tsx)
- [](examples/vite/public/two-column-test.docx)
- [](packages/core/src/docx/sectionParser.ts)
- [](packages/core/src/layout-bridge/toFlowBlocks.ts)
- [](packages/core/src/layout-engine/index.ts)
- [](packages/core/src/layout-engine/paginator.ts)
- [](packages/core/src/layout-engine/types.ts)
- [](packages/core/src/prosemirror/conversion/fromProseDoc.ts)
- [](packages/core/src/prosemirror/conversion/toProseDoc.ts)
- [](packages/core/src/prosemirror/extensions/core/ParagraphExtension.ts)
- [](packages/core/src/prosemirror/schema/nodes.ts)
- [](packages/react/src/paged-editor/PagedEditor.tsx)
- [](src/main.tsx)

## Purpose and Scope

The **Document Model** is the canonical in-memory representation of a DOCX document within the editor. It provides a structured, type-safe TypeScript interface that directly maps to the ECMA-376 (Office Open XML) specification, enabling lossless round-trip editing of `.docx` files.

This page covers:

- The type hierarchy and structure of the Document Model
- How it maps to OOXML XML elements
- Block-level elements (paragraphs, tables) and inline content (runs, fields)
- The formatting system for text and paragraphs
- Section properties for page layout

For information about how the Document Model is converted to/from ProseMirror nodes for editing, see [Document Processing Pipeline](docx-editor/2.3-document-processing-pipeline). For details on DOCX file parsing and serialization, see [Parsing & Conversion](docx-editor/7.2-parsing-and-conversion) and [Serialization & Repacking](docx-editor/7.3-serialization-and-repacking).

---

## Document Type Hierarchy

The Document Model uses a hierarchical type structure that mirrors the OOXML document organization. At the root is the `Document` type, which contains a `package` property representing the DOCX package structure.

### Core Type Structure


```mermaid
graph

Document --> package --> DocumentBody

Document["Document<br/>(root type)"]
package["package"]

subgraph Body
	DocumentBody["DocumentBody"]
    Body_content["content: Array"]
    finalSectionProperties
    sections
    comments
end 

DocumentBody --> Body_content
DocumentBody --> finalSectionProperties
DocumentBody --> sections
DocumentBody --> comments

Body_content --> Paragraph
Body_content --> Table

subgraph P
   Paragraph
   Paragraph_content["content: ParagraphContent[]"]
   Paragraph_formatting["formatting: ParagraphFormatting"]
   sectionProperties["sectionProperties"]
end

Paragraph --> Paragraph_content
Paragraph --> Paragraph_formatting
Paragraph --> sectionProperties

Paragraph_content --> Run
Paragraph_content --> Hyperlink
Paragraph_content --> SimpleField
Paragraph_content --> ComplexField
Paragraph_content --> Image

subgraph R
  Run["Run"]
  Run_content["content: RunContent[]"]
  Run_formatting["formatting: TextFormatting"]
end

Run --> Run_content
Run --> Run_formatting

Run_content --> Text
Run_content --> Tab
Run_content --> Break


subgraph T 
  Table
  Table_rows["rows: TableRow[]"]
  Table_cells["cells: TableCell[]"]
  blocks["blocks: Paragraph[]"]
end


Hyperlink
SimpleField
ComplexField
Image["Image(drawing)"]
Text
Tab
Break


```
**Sources:** [packages/core/src/prosemirror/conversion/toProseDoc.ts1-90](packages/core/src/prosemirror/conversion/toProseDoc.ts#L1-L90) [packages/core/src/prosemirror/conversion/fromProseDoc.ts1-111](packages/core/src/prosemirror/conversion/fromProseDoc.ts#L1-L111)

---

## ECMA-376 (Office Open XML) Mapping

The Document Model types map directly to OOXML XML elements defined in ECMA-376 Part 1 (§17 WordprocessingML). This one-to-one mapping ensures that all document properties are preserved during editing.

### Document Structure Mapping

|Document Model Type|OOXML Element|Description|
|---|---|---|
|`Document`|`<w:document>`|Root document container|
|`DocumentBody`|`<w:body>`|Document body content|
|`Paragraph`|`<w:p>`|Paragraph block|
|`ParagraphFormatting`|`<w:pPr>`|Paragraph properties|
|`Run`|`<w:r>`|Text run with formatting|
|`TextFormatting`|`<w:rPr>`|Run properties (font, color, etc.)|
|`Table`|`<w:tbl>`|Table element|
|`TableRow`|`<w:tr>`|Table row|
|`TableCell`|`<w:tc>`|Table cell|
|`SectionProperties`|`<w:sectPr>`|Section properties (page size, margins, columns)|

### OOXML Property Preservation

The Document Model uses **original formatting preservation** to maintain lossless round-trips. Key properties are stored in `_originalFormatting` fields:

```
// Example: Paragraph preserves original OOXML properties
interface ParagraphAttrs {
  // ... editable properties ...
  
  /** Original inline paragraph formatting from DOCX (pre-style-resolution).
   *  Used by fromProseDoc for lossless round-trip serialization. */
  _originalFormatting?: ParagraphFormatting;
  
  /** Full section properties for paragraphs that end a section.
   *  Used by layout engine for per-section column/page config and round-trip. */
  _sectionProperties?: SectionProperties;
}

```

**Sources:** [packages/core/src/prosemirror/schema/nodes.ts107-114](packages/core/src/prosemirror/schema/nodes.ts#L107-L114) [packages/core/src/prosemirror/conversion/fromProseDoc.ts234-271](packages/core/src/prosemirror/conversion/fromProseDoc.ts#L234-L271)

---

## Block-Level Elements

Block-level elements are the primary content containers in the Document Model. They appear in the `DocumentBody.content` array and represent paragraphs and tables.

### Paragraph Type

```mermaid
graph 
subgraph Paragraph
  type["type: paragraph"]
  paraId
  textId
  content["content: ParagraphContent[]"]
  sectionProperties["sectionProperties?: SectionProperties"]
end

Paragraph --> ParagraphFormatting

content --> Run
content --> Hyperlink
content --> SimpleField
content --> ComplexField
content --> commentRange["CommentRange: Start|End"]
content --> bookmark["bookmark: Start|End"]

subgraph ParagraphFormatting["ParagraphFormatting"]
  alignment
  space["space: Before|After"]
  indent["indent: Left|Right|FirstLine"]
  numPr["numPr (list properties)"]
  styleId
  borders
  tabs
end


```

**Key Properties:**

- `paraId` / `textId`: OOXML paragraph and text IDs for tracking changes
- `formatting`: Paragraph-level formatting (alignment, spacing, indentation, borders, shading)
- `content`: Array of inline elements (runs, hyperlinks, fields, images)
- `sectionProperties`: If present, marks the end of a section and defines page layout for that section
- `listRendering`: Pre-computed list marker information (bullet/number format, marker text)

**Sources:** [packages/core/src/prosemirror/conversion/toProseDoc.ts91-192](packages/core/src/prosemirror/conversion/toProseDoc.ts#L91-L192) [packages/core/src/prosemirror/conversion/fromProseDoc.ts127-165](packages/core/src/prosemirror/conversion/fromProseDoc.ts#L127-L165)

### Table Type

```mermaid
graph 

subgraph Table
  Table_type["type: table"]
  Table_formatting["formatting?: TableFormatting"]
  Table_rows["rows: TableRow[]"]
end

Table_formatting --> TableFormatting
Table_rows --> TableRow

subgraph TableFormatting
  width["width:widthType"]
  justification
  columnWidths["columnWidths(w:tblGrid)"]
  cellMargins["cellMargins(w:tblCellMar)"]
  floating["floating(w:tblpPr)"]
  borders["borders(w:tblBorders)"]
  styleId["styleId(w:tblStyle)"]
  look["look(w:tblLook)"]
end

subgraph TableRow
  Row_cells["cells: TableCell[]"]
  Row_formatting["formatting: TableRowFormatting"]
end

Row_cells --> TableCell

subgraph TableCell
  Cell_content["content: Paragraph[]"]
  Cell_formatting["formatting: TableCellFormatting"]
end

Cell_content --> Paragraph

Cell_formatting --> TableCellFormatting

subgraph TableCellFormatting
  gridSpan["gridSpan(colspan)"]
  vMerge["vMerge(rowspan)"]
  verticalAlign
  borders
  shading
end

```

**Key Properties:**

- `rows`: Array of table rows
- `formatting.columnWidths`: Column width definitions from `<w:tblGrid>` (in twips)
- `formatting.floating`: Floating table properties (`<w:tblpPr>`) for text-wrapped tables
- `formatting.look`: Conditional formatting flags (`<w:tblLook>`) for first row, last row, etc.
- `TableCell.formatting.gridSpan`: Column span
- `TableCell.formatting.vMerge`: Vertical merge indicator (`restart`/`continue` for rowspan)

**Sources:** [packages/core/src/prosemirror/conversion/toProseDoc.ts446-623](packages/core/src/prosemirror/conversion/toProseDoc.ts#L446-L623) [packages/core/src/prosemirror/conversion/fromProseDoc.ts723-872](packages/core/src/prosemirror/conversion/fromProseDoc.ts#L723-L872)

---

## Inline Content (ParagraphContent)

Inline content elements appear within paragraphs and represent text runs, hyperlinks, fields, images, and other inline objects.

### ParagraphContent Type Union

```mermaid
graph

subgraph P["ParagraphContent<br/>(union type)"]
  commentRangeStart
  commentRangeEnd
  bookmarkStart
  bookmarkEnd
end

P --> Run
P --> Hyperlink
P --> SimpleField
P --> ComplexField
P --> DrawingContent["DrawingContent<br/>type: drawing"]
P --> InlineSdt

P --> Insertion["Insertion tracked change"]

P --> Deletion["Deletion tracked change"]

subgraph Run
  Run_content["content: RunContent[]"]
  Run_formatting["formatting?: TextFormatting"]
end

Run_content --> Text
Run_content --> Tab

DrawingContent --> Image

subgraph Image
  src
  size
  position
  wrapType
end

```

### Run and TextFormatting

A `Run` contains formatted text with properties defined in `TextFormatting`:

|TextFormatting Property|OOXML Element|Description|
|---|---|---|
|`bold`|`<w:b>`|Bold text|
|`italic`|`<w:i>`|Italic text|
|`underline`|`<w:u>`|Underline style and color|
|`strike` / `doubleStrike`|`<w:strike>` / `<w:dstrike>`|Strikethrough|
|`fontSize`|`<w:sz>`|Font size in half-points|
|`fontFamily`|`<w:rFonts>`|Font family (ascii, hAnsi, eastAsia, cs)|
|`color`|`<w:color>`|Text color (RGB or theme color)|
|`highlight`|`<w:highlight>`|Highlight color|
|`vertAlign`|`<w:vertAlign>`|Superscript/subscript|

**Sources:** [packages/core/src/prosemirror/conversion/toProseDoc.ts622-750](packages/core/src/prosemirror/conversion/toProseDoc.ts#L622-L750) [packages/core/src/layout-bridge/toFlowBlocks.ts112-232](packages/core/src/layout-bridge/toFlowBlocks.ts#L112-L232)

### Fields (PAGE, NUMPAGES, DATE, etc.)

Fields are dynamic content placeholders that get resolved at render time:

- **SimpleField** (`<w:fldSimple>`): Self-contained field with instruction string
- **ComplexField** (`<w:fldChar>`): Field with begin/separate/end markers

Common field types:

- `PAGE`: Current page number
- `NUMPAGES`: Total page count
- `DATE` / `TIME`: Date/time stamps
- `HYPERLINK`: Hyperlink field (alternative to `<w:hyperlink>`)

Fields are converted to `FieldRun` in the layout bridge and substituted during rendering.

**Sources:** [packages/react/src/paged-editor/PagedEditor.tsx1000-1061](packages/react/src/paged-editor/PagedEditor.tsx#L1000-L1061) [packages/core/src/layout-bridge/toFlowBlocks.ts303-323](packages/core/src/layout-bridge/toFlowBlocks.ts#L303-L323)

---

## Formatting System

The Document Model uses two primary formatting types: `ParagraphFormatting` for block-level formatting and `TextFormatting` for run-level formatting.

```mermaid

graph

subgraph PF["ParagraphFormatting"]
  alignment["alignment: left|center|right|both"]
  numPr["numId|ilvl"]
  borders
  shading
  tabs["tabs: TabStop[]"]
  pageBreakBefore
  keepNext
  keepLines
  styleId
  outlineLevel["outlineLevel (0-9)"]
end

PF --> Spacing
PF --> Identation
PF --> numPr

subgraph Spacing
  spaceBefore["spaceBefore(twips)"]
  spaceAfter["spaceAfter(twips)"]
  lineSpacing["lineSpacing (twips or 240ths)"]
  lineSpacingRule["lineSpacingRule: auto|exact|atLeast"]
end


```
### ParagraphFormatting Properties

**OOXML Units:**

- **Twips**: 1/1440 inch (e.g., `spaceBefore`, `indentLeft`)
- **Half-points**: Font size (e.g., `fontSize: 24` = 12pt)
- **240ths**: Line spacing multiplier (e.g., `lineSpacing: 360` = 1.5 line spacing when `lineSpacingRule: 'auto'`)

**Sources:** [packages/core/src/prosemirror/conversion/toProseDoc.ts246-355](packages/core/src/prosemirror/conversion/toProseDoc.ts#L246-L355) [packages/core/src/prosemirror/schema/nodes.ts26-115](packages/core/src/prosemirror/schema/nodes.ts#L26-L115)

### Style Resolution

The Document Model supports style-based formatting through the `styleId` property. When styles are provided during conversion, the system resolves formatting through the style chain:

1. **Document defaults** (`docDefaults`)
2. **Normal style** (if no explicit `styleId`)
3. **Style chain** (`basedOn` inheritance)
4. **Inline properties** (highest priority)

This resolution happens in `toProseDoc` using the `StyleResolver`:

```
// Style resolution merges base style with inline formatting
if (styleResolver) {
  const resolved = styleResolver.resolveParagraphStyle(styleId);
  const stylePpr = resolved.paragraphFormatting;
  
  // Apply style-based values as defaults (inline overrides)
  attrs.alignment = formatting?.alignment ?? stylePpr?.alignment;
  attrs.spaceBefore = formatting?.spaceBefore ?? stylePpr?.spaceBefore;
  // ... other properties
}
```

**Sources:** [packages/core/src/prosemirror/conversion/toProseDoc.ts273-309](packages/core/src/prosemirror/conversion/toProseDoc.ts#L273-L309)

---

## Section Properties

Section properties define page layout and are stored in two places:

1. **Per-section**: `Paragraph.sectionProperties` (marks end of a section)
2. **Final section**: `DocumentBody.finalSectionProperties`

### SectionProperties Structure

```mermaid
graph

subgraph SectionProperties
  page_size
  margins
  columns
  sectionStart["sectionStart: continuous|nextPage|oddPage|eventPage"]
  headerRefs["headerRefs: headerDefault|headerFirst|headerEven"]
  footerRefs["footerRefs: footerDefault|footerFirst|footerEvent"]
  footnote_properties
end

page_size --> PageSize
margins --> Margins
columns --> Columns

subgraph PageSize
pageWidth
pageHeight
orientation
end

subgraph Margins
margin["margin: Top|Bottom|Left|Right"]
headerDistance
footerDistance
gutter
end

subgraph Columns
columnCount
columnSpace
equalWidth
separator["separator(vertical line)"]
end

```

### Section Break Handling

Per ECMA-376 §17.6.22, section properties define the **current** section's layout. The section break type (`sectionStart`) specifies how the **next** section begins:

- `continuous`: Next section starts immediately (allows column changes mid-page)
- `nextPage`: Next section starts on a new page
- `oddPage` / `evenPage`: Next section starts on the next odd/even page

The layout engine uses this information to handle multi-section documents with varying page layouts.

**Sources:** [packages/core/src/docx/sectionParser.ts1-223](packages/core/src/docx/sectionParser.ts#L1-L223) [packages/core/src/layout-engine/index.ts148-175](packages/core/src/layout-engine/index.ts#L148-L175)

---

## Round-Trip Fidelity Strategy

The Document Model preserves all OOXML properties to ensure lossless round-trips. This is achieved through several mechanisms:

### Original Formatting Preservation

The conversion system stores original OOXML formatting in `_originalFormatting` fields, which are used during serialization:

```
// fromProseDoc preserves original formatting
function paragraphAttrsToFormatting(attrs: ParagraphAttrs): ParagraphFormatting | undefined {
  // If we have the original inline formatting from the DOCX, use it as a base
  // for lossless round-trip. This preserves properties like contextualSpacing,
  // widowControl, beforeAutospacing, runProperties, etc.
  if (attrs._originalFormatting) {
    const orig = attrs._originalFormatting;
    const result = { ...orig };
    
    // Override properties that user may have changed via editor commands
    if (attrs.alignment !== (orig.alignment || undefined)) {
      result.alignment = attrs.alignment || undefined;
    }
    // ... other overrides
    
    return result;
  }
  
  // Fallback: reconstruct formatting from individual attrs
  // (for newly created paragraphs)
}
```

### Property Mapping Table

|Document Model|Storage Location|Purpose|
|---|---|---|
|`ParagraphAttrs._originalFormatting`|Paragraph attributes|Preserves inline paragraph properties|
|`ParagraphAttrs._sectionProperties`|Paragraph attributes|Preserves full section properties|
|`TableAttrs._originalFormatting`|Table attributes|Preserves table properties|
|`TableCellAttrs._originalFormatting`|Cell attributes|Preserves cell-specific properties|
|`paraId` / `textId`|Paragraph|OOXML paragraph/text IDs for change tracking|
|`bookmarks`|Paragraph|Bookmark anchors for TOC and cross-references|

### Relationship Preservation

The Document Model preserves OOXML relationships through IDs:

- **Images**: `rId` in `Image.rId` maps to relationship in `word/_rels/document.xml.rels`
- **Hyperlinks**: `rId` in `Hyperlink.rId` maps to external relationship
- **Headers/Footers**: `headerDefault`, `footerFirst`, etc. reference relationship IDs
- **Styles**: `styleId` references style definitions in `word/styles.xml`
- **Numbering**: `numId` references numbering definitions in `word/numbering.xml`

**Sources:** [packages/core/src/prosemirror/conversion/fromProseDoc.ts234-315](packages/core/src/prosemirror/conversion/fromProseDoc.ts#L234-L315) [packages/core/src/prosemirror/schema/nodes.ts107-241](packages/core/src/prosemirror/schema/nodes.ts#L107-L241)

---

## Conversion Pipeline Integration

The Document Model serves as the bridge between DOCX files and the editing system. It is converted to and from ProseMirror nodes during the editing lifecycle.

### Document Model in the Processing Pipeline

```mermaid

graph 

DOCXFile["DOCX File<br/>(ArrayBuffer)"]
JSZip["JSZip<br/>unzip"]
XMLParts["XML Parts<br/>word/document.xml"]
DOCXParser["DOCX Parser<br/>parseDocument()"]
DocumentModel["Document Model"]
toProseDoc["toProseDoc()"]
ProseMirror_Document["ProseMirror<br/>Document"]

DOCXFile --> JSZip --> XMLParts --> DOCXParser --> DocumentModel --> toProseDoc --> ProseMirror_Document

ProseMirror_Document --> UserEditing
ProseMirror_Document --> fromProseDoc

UserEditing
UserEditing --> ProseMirror_Document

fromProseDoc["fromProseDoc()"]
DOCXSerializer["DOCX Serializer<br/>serializeDocument()"]

fromProseDoc --> DocumentModel -->  DOCXSerializer -->  XMLParts   --> JSZip -->  DOCXFile
```

### Conversion Function Signatures

**DOCX → Document Model:**

```
// packages/core/src/docx/parser.ts
function parseDocument(xml: string, rels: RelationshipMap): DocumentBody

```

**Document Model → ProseMirror:**

```
// packages/core/src/prosemirror/conversion/toProseDoc.ts
function toProseDoc(document: Document, options?: ToProseDocOptions): PMNode
```

**ProseMirror → Document Model:**

```
// packages/core/src/prosemirror/conversion/fromProseDoc.ts
function fromProseDoc(pmDoc: PMNode, baseDocument?: Document): Document
```

**Document Model → DOCX:**

```
// packages/core/src/docx/serializer.ts
function serializeDocument(document: Document): string
```

**Sources:** [packages/core/src/prosemirror/conversion/toProseDoc.ts62-89](packages/core/src/prosemirror/conversion/toProseDoc.ts#L62-L89) [packages/core/src/prosemirror/conversion/fromProseDoc.ts59-87](packages/core/src/prosemirror/conversion/fromProseDoc.ts#L59-L87)

---

## Summary

The Document Model is the cornerstone of the editor's architecture, providing:

1. **Type-safe representation** of DOCX documents in TypeScript
2. **Direct ECMA-376 mapping** for all Office Open XML elements
3. **Lossless round-trip** preservation through original formatting storage
4. **Clean separation** between document structure and editing state (ProseMirror)
5. **Foundation for rendering** via conversion to FlowBlocks in the layout engine

The model supports the full DOCX feature set including:

- Multi-level lists with custom numbering formats
- Tables with complex borders, merged cells, and floating positioning
- Section breaks with per-section page layout (columns, margins, orientation)
- Fields (PAGE, NUMPAGES, DATE) resolved at render time
- Track changes (insertions, deletions) with revision metadata
- Comments with threaded replies
- Hyperlinks and bookmarks for cross-references

By maintaining a strict separation between the immutable Document Model and the mutable ProseMirror state, the editor achieves both editing flexibility and file format fidelity.



---

# 2.3 Document Processing Pipeline
# Document Processing Pipeline

Relevant source files

- [](examples/vite/public/two-column-test.docx)
- [](packages/core/src/docx/relsParser.ts)
- [](packages/core/src/docx/rezip.ts)
- [](packages/core/src/docx/sectionParser.ts)
- [](packages/core/src/docx/selectiveSave.test.ts)
- [](packages/core/src/docx/selectiveSave.ts)
- [](packages/core/src/layout-bridge/toFlowBlocks.ts)
- [](packages/core/src/layout-engine/index.ts)
- [](packages/core/src/layout-engine/paginator.ts)
- [](packages/core/src/layout-engine/types.ts)
- [](packages/core/src/prosemirror/conversion/fromProseDoc.ts)
- [](packages/core/src/prosemirror/conversion/toProseDoc.ts)
- [](packages/core/src/prosemirror/extensions/core/ParagraphExtension.ts)
- [](packages/core/src/prosemirror/schema/nodes.ts)
- [](packages/react/src/paged-editor/PagedEditor.tsx)

The Document Processing Pipeline describes the complete flow of data from loading a DOCX file through editing to saving changes back to disk. This pipeline ensures round-trip fidelity while providing a WYSIWYG editing experience.

This page covers the four primary phases (Load, Edit, Render, Save) and the conversions between data formats. For details on the dual rendering architecture that powers the visible display, see [Dual Rendering System](docx-editor/2.1-dual-rendering-system). For the Document Model structure, see [Document Model](docx-editor/2.2-document-model).

## Pipeline Overview

The editor processes documents through four distinct phases, each with its own data format and responsibilities:

```mermaid
graph

subgraph LoadPhase["Load Phase"]
  LP_DOCXFile["DOCX File<br/>(ArrayBuffer)"]
  parseDocx["parseDocx()"]
  LP_DocumentModel["Document Model"]
end

LP_DOCXFile --> parseDocx --> LP_DocumentModel

LP_DocumentModel --> toProseDoc

subgraph EditPhase["Edit Phase"]
  toProseDoc["toProseDoc()"]
  ProseMirror_Document["ProseMirror<br/>Document"]
  fromProseDoc["fromProseDoc()"]
  EP_DocumentModel["Document Model<br/>(updated)"]
end

toProseDoc --> ProseMirror_Document --> fromProseDoc --> EP_DocumentModel

ProseMirror_Document --> toFlowBlocks
EP_DocumentModel --> serializeDocument

subgraph SavePhase["Save Phase"]
  serializeDocument["serializeDocument()<br/>serializer/documentSerializer.ts"]
  repackDocx["repackDocx"]
  EP_DOCXFile["DOCX File<br/>(ArrayBuffer)"]
end

serializeDocument --> repackDocx --> EP_DOCXFile

subgraph RenderPhase["Render Phase"]
  toFlowBlocks["toFlowBlocks()<br/>layout-bridge/toFlowBlocks.ts"]
  measureBlocks["measureBlocks()<br/>PagedEditor.tsx"]
  layoutDocument["layoutDocument()<br/>layout-engine/index.ts"]
  renderPages["renderPages()<br/>layout-painter/renderPage.ts"]
end

toFlowBlocks --> measureBlocks --> layoutDocument --> renderPages

```

**Sources:** [packages/react/src/paged-editor/PagedEditor.tsx1-15](packages/react/src/paged-editor/PagedEditor.tsx#L1-L15) [packages/core/src/prosemirror/conversion/toProseDoc.ts1-13](packages/core/src/prosemirror/conversion/toProseDoc.ts#L1-L13) [packages/core/src/prosemirror/conversion/fromProseDoc.ts1-11](packages/core/src/prosemirror/conversion/fromProseDoc.ts#L1-L11) [packages/core/src/layout-bridge/toFlowBlocks.ts1-6](packages/core/src/layout-bridge/toFlowBlocks.ts#L1-L6) [packages/core/src/layout-engine/index.ts1-5](packages/core/src/layout-engine/index.ts#L1-L5)

## Load Phase

The Load phase converts a DOCX file (ZIP archive) into the Document Model, preserving all OOXML properties for round-trip fidelity.

### DOCX Parsing Pipeline

```mermaid
graph 

ArrayBuffer["ArrayBuffer<br/>(DOCX bytes)"]

JSZip_loadAsync["JSZip.loadAsync()<br/>docx/unzip.ts"]

extractDocxContent["extractDocxContent()<br/>docx/unzip.ts"]

RawDocxContent["RawDocxContent<br/>{xml, media, rels}"]

ArrayBuffer --> JSZip_loadAsync --> extractDocxContent --> RawDocxContent

RawDocxContent --> document
RawDocxContent --> styles
RawDocxContent --> numbering

subgraph XMLParsing["XML Parsing"]
  document["document.xml"]
  styles["styles.xml"]
  numbering["numbering.xml"]
  parseDocument["parseDocument()<br/>docx/parser.ts"]
  parseStyles["parseStyles()<br/>docx/stylesParser.ts"]
  parseNumbering["parseNumbering()<br/>docx/numberingParser.ts"]
end

document --> parseDocument
styles --> parseStyles
numbering --> parseNumbering

parseDocument --> DocumentBody
parseStyles --> StyleDefinitions
parseNumbering --> NumberingDefinitions

subgraph DocumentAsssemble["Document Assembly"]
  DocumentBody["DocumentBody<br/>{content, sections}"]
  StyleDefinitions
  NumberingDefinitions
  DocumentPackage["Document.package"]
end

DocumentBody --> DocumentPackage
StyleDefinitions --> DocumentPackage
NumberingDefinitions --> DocumentPackage







```

The parser converts OOXML elements to strongly-typed structures:

- **Paragraphs**: `w:p` → `Paragraph` with `ParagraphFormatting`
- **Runs**: `w:r` → `Run` with `TextFormatting`
- **Tables**: `w:tbl` → `Table` with row/cell formatting
- **Images**: `w:drawing` → `Image` with embedded media references

**Key Functions:**

- `parseDocx()` [packages/core/src/docx/parser.ts](packages/core/src/docx/parser.ts) - Main entry point
- `parseDocument()` - Converts document.xml to block content
- `parseStyles()` - Extracts style definitions for resolution
- `parseNumbering()` - Parses list numbering definitions

**Sources:** [packages/core/src/docx/parser.ts](packages/core/src/docx/parser.ts) [packages/core/src/docx/unzip.ts](packages/core/src/docx/unzip.ts)

## Edit Phase

The Edit phase converts between the Document Model and ProseMirror's internal representation, enabling rich text editing with operational transforms.

### Document Model ↔ ProseMirror Conversion

```mermaid

graph

subgraph fromProseDoc["fromProseDoc.ts"]
  ProseMirror["ProseMirror<br/>Document"]
  extractBlocks["extractBlocks()"]
  convertPMParagraph["convertPMParagrah()"]
  FP_DocumentModel["Document Model<br/>Paragraph[]"]
end
ProseMirror --> extractBlocks --> convertPMParagraph --> FP_DocumentModel

convertPMParagraph --> StyleResolver

subgraph StyleResolution["Style Resolution"]
  StyleResolver["StyleResolver<br/>createStyelResolver()"]
  InheritedProperties["Inherited Properties<br/>spacing, indent"]
  InlineProperties["Inline Properties<br/>user overrides"]
end

StyleResolver --> InheritedProperties

StyleResolver --> convertParagraph
InlineProperties --> convertParagraph

subgraph toProseDoc["toProseDoc.ts"]
  TP_DocumentModel["Document Model<br/>Paragraph[]"]
  convertParagraph["convertParagraph()"]
  PMNode["PMNode<br/>ParagraphAttrs"]
  ProseMirrorDocument["ProseMirror<br/>Document"]
end
TP_DocumentModel --> convertParagraph --> PMNode --> ProseMirrorDocument
```

### Conversion Details

#### toProseDoc: Document → ProseMirror

Converts Document Model to ProseMirror format, resolving style-based formatting:

1. **Style Resolution** [packages/core/src/prosemirror/conversion/toProseDoc.ts99-115](packages/core/src/prosemirror/conversion/toProseDoc.ts#L99-L115)
    
    - Creates `StyleResolver` from style definitions
    - Resolves paragraph formatting from style chain
    - Merges style-based and inline properties
2. **Paragraph Conversion** [packages/core/src/prosemirror/conversion/toProseDoc.ts250-354](packages/core/src/prosemirror/conversion/toProseDoc.ts#L250-L354)
    
    - Maps `ParagraphFormatting` → `ParagraphAttrs`
    - Converts spacing (twips → pixels)
    - Preserves `_originalFormatting` for round-trip
3. **Run Conversion**
    
    - Extracts marks from `TextFormatting`
    - Coalesces consecutive runs with same formatting
    - Handles hyperlinks, images, fields

**Sources:** [packages/core/src/prosemirror/conversion/toProseDoc.ts62-89](packages/core/src/prosemirror/conversion/toProseDoc.ts#L62-L89)

#### fromProseDoc: ProseMirror → Document

Converts edited ProseMirror state back to Document Model:

1. **Block Extraction** [packages/core/src/prosemirror/conversion/fromProseDoc.ts92-111](packages/core/src/prosemirror/conversion/fromProseDoc.ts#L92-L111)
    
    - Iterates PM document children
    - Converts paragraphs, tables, text boxes
2. **Formatting Preservation** [packages/core/src/prosemirror/conversion/fromProseDoc.ts235-315](packages/core/src/prosemirror/conversion/fromProseDoc.ts#L235-L315)
    
    - Uses `_originalFormatting` as base (lossless round-trip)
    - Only overrides properties changed by user
    - Avoids inlining style-inherited values
3. **Run Coalescing** [packages/core/src/prosemirror/conversion/fromProseDoc.ts323-450](packages/core/src/prosemirror/conversion/fromProseDoc.ts#L323-L450)
    
    - Groups consecutive text with identical marks
    - Creates single `Run` per formatting run
    - Handles tracked changes, comments

**Sources:** [packages/core/src/prosemirror/conversion/fromProseDoc.ts59-87](packages/core/src/prosemirror/conversion/fromProseDoc.ts#L59-L87)

### ProseMirror Schema Integration

The conversion uses the ProseMirror schema defined by extensions:

|Node Type|Attributes|Source|
|---|---|---|
|`paragraph`|`alignment`, `spacing`, `indent`, `numPr`, `styleId`|[packages/core/src/prosemirror/extensions/core/ParagraphExtension.ts247-284](packages/core/src/prosemirror/extensions/core/ParagraphExtension.ts#L247-L284)|
|`table`|`styleId`, `columnWidths`, `justification`, `floating`|[packages/core/src/prosemirror/schema/nodes.ts176-197](packages/core/src/prosemirror/schema/nodes.ts#L176-L197)|
|`tableCell`|`colspan`, `rowspan`, `borders`, `margins`|[packages/core/src/prosemirror/schema/nodes.ts213-241](packages/core/src/prosemirror/schema/nodes.ts#L213-L241)|
|`image`|`src`, `width`, `height`, `position`, `wrapType`|[packages/core/src/prosemirror/schema/nodes.ts134-173](packages/core/src/prosemirror/schema/nodes.ts#L134-L173)|

**Sources:** [packages/core/src/prosemirror/schema/nodes.ts1-242](packages/core/src/prosemirror/schema/nodes.ts#L1-L242)

## Render Phase

The Render phase converts ProseMirror state into positioned page fragments for display. This is triggered on every ProseMirror transaction.

### Layout Engine Pipeline


```mermaid

graph

subgraph Conversion
  ProseMirrorDocument["ProseMirror<br/>Document"]
  toFlowBlocks["toFlowBlocks()<br/>layout-bridge/toFlowBlocks.ts"]
  FlowBlocks["FlowBlock[]<br/>{ParagraphBlock, TableBlock}"]
end

ProseMirrorDocument --> toFlowBlocks --> FlowBlocks

FlowBlocks --> extractFloatingZones
FlowBlocks --> measureBlocks
FlowBlocks --> layoutDocument

subgraph Measurement
  extractFloatingZones["extractFloatingZones()<br/>PagedEditor.ts"]
  FloatingImageZones["FloatingImageZone[]<br/>{leftMargin, topY}"]
  measureBlocks["measureBlocks()<br/>PagedEditor.ts"]
  Measures["Measure[]<br/>{lines, totalHeight}"]
end

extractFloatingZones --> FloatingImageZones --> measureBlocks --> Measures

Measures --> layoutDocument

subgraph Pagination
  layoutDocument["layoutDocument()<br/>layout-engine/index.ts"]
  createPaginator["createPaginator()<br/>paginator.ts"]
  layoutParagraph["layoutParagraph()<br/>layout-engine/index.ts"]
  layoutTable["layooutTable()<br/>layout-engine/index.ts"]
  Layout["Layout<br/>{pages, fragments}"]
end

layoutDocument --> createPaginator
createPaginator --> layoutParagraph
createPaginator --> layoutTable
layoutParagraph --> Layout
layoutTable --> Layout

Layout --> renderPages

subgraph Painting["Painting<br/>layout-painter/renderPage.ts"]
  renderPages["renderPages()"]
  renderParagraph["renderParagraph()"]
  renderTable["renderTable()"]
  DOMElements["DOM Elements"]
end

renderPages --> renderParagraph
renderPages --> renderTable
renderParagraph --> DOMElements
renderTable --> DOMElements

```
**Sources:** [packages/react/src/paged-editor/PagedEditor.tsx38-96](packages/react/src/paged-editor/PagedEditor.tsx#L38-L96) [packages/core/src/layout-bridge/toFlowBlocks.ts1-42](packages/core/src/layout-bridge/toFlowBlocks.ts#L1-L42) [packages/core/src/layout-engine/index.ts1-28](packages/core/src/layout-engine/index.ts#L1-L28)

### Conversion: ProseMirror → FlowBlocks

The `toFlowBlocks()` function converts ProseMirror nodes to layout engine input:

**Paragraph Conversion** [packages/core/src/layout-bridge/toFlowBlocks.ts631-648](packages/core/src/layout-bridge/toFlowBlocks.ts#L631-L648)

```
PM paragraph → ParagraphBlock
  - Extract runs (text, tabs, images, fields)
  - Convert attrs (alignment, spacing, indent)
  - Track pmStart/pmEnd for click mapping
```

**Table Conversion** [packages/core/src/layout-bridge/toFlowBlocks.ts812-901](packages/core/src/layout-bridge/toFlowBlocks.ts#L812-L901)

```
PM table → TableBlock
  - Convert rows/cells recursively
  - Extract column widths (twips → pixels)
  - Handle floating tables (tblpPr)
```

**Image Conversion** [packages/core/src/layout-bridge/toFlowBlocks.ts906-941](packages/core/src/layout-bridge/toFlowBlocks.ts#L906-L941)

```
PM image → ImageBlock or ImageRun
  - Block-level for anchored images
  - Inline run for floating images
  - Preserve position attributes
```

**Sources:** [packages/core/src/layout-bridge/toFlowBlocks.ts237-400](packages/core/src/layout-bridge/toFlowBlocks.ts#L237-L400)

### Measurement: Calculating Dimensions

The `measureBlocks()` function calculates dimensions for each block:

**Paragraph Measurement** [packages/react/src/paged-editor/PagedEditor.tsx731-761](packages/react/src/paged-editor/PagedEditor.tsx#L731-L761)

- Uses canvas 2D context for text measurement
- Breaks text into lines based on `contentWidth`
- Handles floating image exclusion zones
- Caches results for performance

**Table Measurement** [packages/react/src/paged-editor/PagedEditor.tsx439-571](packages/react/src/paged-editor/PagedEditor.tsx#L439-L571)

- Calculates column widths from spans
- Measures cell contents recursively
- Applies row height rules (exact, atLeast, auto)
- Accounts for cell padding

**Floating Zone Extraction** [packages/react/src/paged-editor/PagedEditor.tsx590-726](packages/react/src/paged-editor/PagedEditor.tsx#L590-L726)

- Scans blocks for floating images/tables
- Calculates exclusion zones (topY, bottomY, margins)
- Groups margin-relative zones by page position
- Provides zones to paragraph measurement

**Sources:** [packages/react/src/paged-editor/PagedEditor.tsx731-905](packages/react/src/paged-editor/PagedEditor.tsx#L731-L905)

### Pagination: Positioning on Pages

The `layoutDocument()` function distributes fragments across pages:

**Core Algorithm** [packages/core/src/layout-engine/index.ts108-277](packages/core/src/layout-engine/index.ts#L108-L277)

1. Create paginator with page size/margins/columns
2. Apply contextual spacing suppression
3. Compute keepNext chains for widow/orphan control
4. For each block:
    - Handle page/column breaks
    - Ensure keepNext chains stay together
    - Call block-specific layout function
    - Update cursor position

**Paginator State Management** [packages/core/src/layout-engine/paginator.ts61-243](packages/core/src/layout-engine/paginator.ts#L61-L243)

- Tracks `cursorY` position on current page
- Manages multi-column layout state
- Creates new pages when content doesn't fit
- Reserves space for footnotes per page

**Block Layout Functions**

- `layoutParagraph()` [packages/core/src/layout-engine/index.ts280-330](packages/core/src/layout-engine/index.ts#L280-L330) - Splits paragraphs across pages by line range
- `layoutTable()` [packages/core/src/layout-engine/index.ts345-485](packages/core/src/layout-engine/index.ts#L345-L485) - Splits tables by row, repeats headers
- `layoutImage()` [packages/core/src/layout-engine/index.ts490-510](packages/core/src/layout-engine/index.ts#L490-L510) - Places anchored images at absolute position

**Sources:** [packages/core/src/layout-engine/index.ts108-550](packages/core/src/layout-engine/index.ts#L108-L550) [packages/core/src/layout-engine/paginator.ts1-243](packages/core/src/layout-engine/paginator.ts#L1-L243)

### Painting: Rendering to DOM

The `renderPages()` function creates visible DOM elements:

**Page Rendering Loop**

```
// For each page in layout
for (const page of layout.pages) {
  const pageDiv = renderPage(page, blocks, measures, ...)
  container.appendChild(pageDiv)
}
```

**Fragment Rendering**

- `renderParagraph()` - Creates `<div>` with styled runs, handles fields (PAGE, NUMPAGES)
- `renderTable()` - Creates `<table>` with borders, cell padding, vertical alignment
- `renderImage()` - Creates `<img>` with positioning/wrapping styles

**Sources:** [packages/core/src/layout-painter/renderPage.ts](packages/core/src/layout-painter/renderPage.ts)

## Save Phase

The Save phase converts the Document Model back to DOCX format, with optimizations for minimal file changes.

### Serialization and Repacking

```mermaid

graph

subgraph Decision
  DocumentModel["Document Model<br/>{modified}"]
  TrackChanges["Track Changes<br/>onDocumentChange"]
  ChangedParagraphSet["Changed<br/>Paragraph Ids Set"]
  StructuralChanges["Structural changes?<br/>add/delete blocks"]
end

DocumentModel --> TrackChanges
TrackChanges --> ChangedParagraphSet
TrackChanges --> StructuralChanges

ChangedParagraphSet --"No strctural changes"--> SSP_serializeDocument
StructuralChanges --"Yes"--> FSP_serializeDocument

subgraph SelectiveSavePath
  SSP_serializeDocument["serializeDocument()<br/>full XML"]
  buildPatchedDocumentXml["buildPatchedDocumentXml()"]
  PatchedDocumentXml["Patched document.xml<br/>{only changed}"]
  applyUpdatesToZip["applyUpdatesToZip()<br/>rezip.ts"]
end

SSP_serializeDocument --> buildPatchedDocumentXml --> PatchedDocumentXml --> applyUpdatesToZip

applyUpdatesToZip --> DOCXFile

subgraph FullSavePath
  FSP_serializeDocument["serializeDocument()<br/>documentSerializer.ts"]
  processNewImages["processNewImages()<br/>rezip.ts"]
  processNewHyperlinks["processNewHyperlinks()<br/>rezip.ts"]
  repackDocx["repackDocx<br/>rezip.ts"]  
end

FSP_serializeDocument --> processNewImages --> processNewHyperlinks --> repackDocx

repackDocx --> DOCXFile

DOCXFile["DOCX File<br/>ArrayBuffer"]

```

**Sources:** [packages/core/src/docx/selectiveSave.ts70-170](packages/core/src/docx/selectiveSave.ts#L70-L170) [packages/core/src/docx/rezip.ts328-400](packages/core/src/docx/rezip.ts#L328-L400)

### Selective Save Optimization

For documents with `paraId` tracking, the editor can patch only changed paragraphs:

**Safety Checks** [packages/core/src/docx/selectiveSave.ts76-85](packages/core/src/docx/selectiveSave.ts#L76-L85)

1. No structural changes (paragraph add/delete)
2. No untracked paragraph changes
3. No new images or hyperlinks (require relationship updates)

**XML Patching** [packages/core/src/docx/selectiveXmlPatch.ts150-220](packages/core/src/docx/selectiveXmlPatch.ts#L150-L220)

1. Parse original and serialized XML
2. Find `<w:p>` elements by `w14:paraId`
3. Extract changed paragraph XML from serialized document
4. Replace in original XML, preserving unchanged parts
5. Validate patch safety (paragraph count unchanged)

**Performance Impact:**

- Full repack: ~500ms for 50-page document
- Selective save: ~50ms (10x faster)

**Sources:** [packages/core/src/docx/selectiveSave.ts70-170](packages/core/src/docx/selectiveSave.ts#L70-L170) [packages/core/src/docx/selectiveXmlPatch.ts1-220](packages/core/src/docx/selectiveXmlPatch.ts#L1-L220)

### Full Serialization

When selective save cannot be used, full serialization regenerates document.xml:

**Document Serialization** [packages/core/src/docx/serializer/documentSerializer.ts](packages/core/src/docx/serializer/documentSerializer.ts)

- Converts `Paragraph[]` → `<w:body>` XML
- Serializes runs, tables, images with all attributes
- Preserves original formatting properties

**Relationship Management** [packages/core/src/docx/rezip.ts148-302](packages/core/src/docx/rezip.ts#L148-L302)

- Assigns new `rId` values to new images/hyperlinks
- Adds binary media files to `word/media/`
- Updates `word/_rels/document.xml.rels`
- Updates `[Content_Types].xml` for new extensions

**ZIP Repacking** [packages/core/src/docx/rezip.ts328-400](packages/core/src/docx/rezip.ts#L328-L400)

- Copies all files from original ZIP
- Replaces modified XML files
- Compresses with DEFLATE level 6
- Returns new `ArrayBuffer`

**Sources:** [packages/core/src/docx/rezip.ts328-520](packages/core/src/docx/rezip.ts#L328-L520)

## Data Flow Integration

The pipeline phases integrate in the PagedEditor component:

### Component Architecture

```mermaid
graph

subgraph PageEditorComponent["Page Editor Component"]
  Props["Props<br/>{document, styles}"]
  toProseDoc["toProseDoc()"]
  HiddenProseMirror["HiddenProseMirror<br/>Off-screen editor"]
  LayoutState["Layout State<br/>{blocks, measures, layout}"]
  VisibleDOM["Visible DOM<br/>renderPages()"]
end

Props --> toProseDoc --> HiddenProseMirror 

HiddenProseMirror --> PMEditorState
LayoutState --> measureBlocks

subgraph EditFlow["Edit Flow"]
  PMEditorState["PM Editor State"]
  PMTransaction["PM Transaction"]
  onDocumentChange["onDocumentChange<br/>fromProseDoc()"]
end

PMEditorState --"User edit"--> PMTransaction

onDocumentChange --> measureBlocks

subgraph RenderFlow["Render Flow"]
  stateToFlowBlocks["state -> toFlowBlocks()"]
  PMEditorView["PM EditorView"]
  measureBlocks["measureBlocks()<br/>layoutDocument()"]
  PaintDOM["Paint DOM"]
end

stateToFlowBlocks --> LayoutState
PMEditorView --> onDocumentChange
measureBlocks --> PaintDOM
```

**Sources:** [packages/react/src/paged-editor/PagedEditor.tsx1-127](packages/react/src/paged-editor/PagedEditor.tsx#L1-L127)

### State Update Cycle

When the user edits in the hidden ProseMirror editor:

1. **Transaction Applied** [packages/react/src/paged-editor/PagedEditor.tsx1165-1180](packages/react/src/paged-editor/PagedEditor.tsx#L1165-L1180)
    
    - ProseMirror processes keystroke/command
    - Updates `EditorState` with new document
2. **Document Conversion** [packages/react/src/paged-editor/PagedEditor.tsx1175-1180](packages/react/src/paged-editor/PagedEditor.tsx#L1175-L1180)
    
    - Calls `fromProseDoc()` to convert PM → Document
    - Invokes `onDocumentChange` callback with new Document
3. **Layout Recalculation** [packages/react/src/paged-editor/PagedEditor.tsx1215-1250](packages/react/src/paged-editor/PagedEditor.tsx#L1215-L1250)
    
    - Converts PM state → FlowBlocks via `toFlowBlocks()`
    - Measures blocks with floating zone support
    - Runs layout engine to generate new page fragments
4. **Render Update** [packages/react/src/paged-editor/PagedEditor.tsx1300-1330](packages/react/src/paged-editor/PagedEditor.tsx#L1300-L1330)
    
    - React re-renders with new layout
    - `renderPages()` creates updated DOM structure
    - Selection overlay updates to match cursor position

**Sources:** [packages/react/src/paged-editor/PagedEditor.tsx1165-1330](packages/react/src/paged-editor/PagedEditor.tsx#L1165-L1330)

### Performance Optimizations

The pipeline includes several performance optimizations:

|Optimization|Location|Impact|
|---|---|---|
|Measurement caching|[packages/core/src/layout-bridge/measuring.ts](packages/core/src/layout-bridge/measuring.ts)|Avoids re-measuring unchanged paragraphs|
|Selective save|[packages/core/src/docx/selectiveSave.ts](packages/core/src/docx/selectiveSave.ts)|10x faster for small edits|
|Incremental layout|[packages/core/src/layout-engine/index.ts](packages/core/src/layout-engine/index.ts)|Only re-lays out affected blocks|
|Canvas context reuse|[packages/core/src/layout-bridge/measuring.ts19-25](packages/core/src/layout-bridge/measuring.ts#L19-L25)|Single canvas for all measurements|

**Sources:** [packages/react/src/paged-editor/PagedEditor.tsx72-78](packages/react/src/paged-editor/PagedEditor.tsx#L72-L78) [packages/core/src/docx/selectiveSave.ts70-170](packages/core/src/docx/selectiveSave.ts#L70-L170)

Dismiss

Refresh this wiki

Enter email to refresh

### On this page

- [Document Processing Pipeline](docx-editor/2.3-document-processing-pipeline#document-processing-pipeline)
- [Pipeline Overview](docx-editor/2.3-document-processing-pipeline#pipeline-overview)
- [Load Phase](docx-editor/2.3-document-processing-pipeline#load-phase)
- [DOCX Parsing Pipeline](docx-editor/2.3-document-processing-pipeline#docx-parsing-pipeline)
- [Edit Phase](docx-editor/2.3-document-processing-pipeline#edit-phase)
- [Document Model ↔ ProseMirror Conversion](docx-editor/2.3-document-processing-pipeline#document-model-prosemirror-conversion)
- [Conversion Details](docx-editor/2.3-document-processing-pipeline#conversion-details)
- [toProseDoc: Document → ProseMirror](docx-editor/2.3-document-processing-pipeline#toprosedoc-document-prosemirror)
- [fromProseDoc: ProseMirror → Document](docx-editor/2.3-document-processing-pipeline#fromprosedoc-prosemirror-document)
- [ProseMirror Schema Integration](docx-editor/2.3-document-processing-pipeline#prosemirror-schema-integration)
- [Render Phase](docx-editor/2.3-document-processing-pipeline#render-phase)
- [Layout Engine Pipeline](docx-editor/2.3-document-processing-pipeline#layout-engine-pipeline)
- [Conversion: ProseMirror → FlowBlocks](docx-editor/2.3-document-processing-pipeline#conversion-prosemirror-flowblocks)
- [Measurement: Calculating Dimensions](docx-editor/2.3-document-processing-pipeline#measurement-calculating-dimensions)
- [Pagination: Positioning on Pages](docx-editor/2.3-document-processing-pipeline#pagination-positioning-on-pages)
- [Painting: Rendering to DOM](docx-editor/2.3-document-processing-pipeline#painting-rendering-to-dom)
- [Save Phase](docx-editor/2.3-document-processing-pipeline#save-phase)
- [Serialization and Repacking](docx-editor/2.3-document-processing-pipeline#serialization-and-repacking)
- [Selective Save Optimization](docx-editor/2.3-document-processing-pipeline#selective-save-optimization)
- [Full Serialization](docx-editor/2.3-document-processing-pipeline#full-serialization)
- [Data Flow Integration](docx-editor/2.3-document-processing-pipeline#data-flow-integration)
- [Component Architecture](docx-editor/2.3-document-processing-pipeline#component-architecture)
- [State Update Cycle](docx-editor/2.3-document-processing-pipeline#state-update-cycle)
- [Performance Optimizations](docx-editor/2.3-document-processing-pipeline#performance-optimizations)



---

# 2 Core Architecture
# Core Architecture

Relevant source files

- [CLAUDE.md](CLAUDE.md?plain=1)
- [README.md](README.md?plain=1)


This page explains the fundamental architectural patterns and systems that power the docx-editor. It covers the dual rendering system, document model structure, processing pipeline, and extension architecture that form the foundation of the editor.

For detailed information about specific subsystems:

- **Dual rendering implementation details**: see [Dual Rendering System](docx-editor/2.1-dual-rendering-system)
- **Document model type structure**: see [Document Model](docx-editor/2.2-document-model)
- **DOCX loading and saving**: see [Document Processing Pipeline](docx-editor/2.3-document-processing-pipeline)
- **React components and UI**: see [React Components](docx-editor/5-react-components)
- **Plugin development**: see [Plugin System](docx-editor/6-plugin-system)

---

## Architectural Overview

The docx-editor is built on several core architectural patterns that enable WYSIWYG editing with Word fidelity while maintaining a clean separation of concerns.

### Key Architectural Principles

|Principle|Implementation|Rationale|
|---|---|---|
|**Dual Rendering**|Hidden ProseMirror + Visible Layout Painter|ProseMirror handles editing state; custom renderer provides pixel-perfect Word fidelity|
|**Framework Separation**|`@eigenpal/docx-core` package is framework-agnostic|Enables React, Vue, and headless usage from same core|
|**Immutable Document Model**|`Document` type maps to ECMA-376|Ensures round-trip fidelity when loading/saving DOCX files|
|**Two-Phase Extension Init**|Schema build → Runtime init|Resolves extension dependencies and circular references|
|**Manager Pattern**|`Subscribable` base class for managers|Clean separation between core logic and UI framework state|




## System Architecture

### High-Level Component Structure



```mermaid
flowchart TB

    %% =========================
    %% React Layer
    %% =========================
    subgraph React_Layer
        DE["DocxEditor (main component)"]
        PE["PageEditor (visible pages)"]
        FB["FormattingBar (toolbar UI)"]
        PH["PluginHost (plugin wrapper)"]
    end

    %% =========================
    %% Core Layer
    %% =========================
    subgraph Core_Layer
        HPM["HiddenProseMirror (editing state)"]
        LE["Layout Engine (pagination)"]
        EM["ExtensionManager (schema builder)"]
    end

    %% =========================
    %% Processing Layer
    %% =========================
    subgraph Processing_Layer
        PARSER["Parser (XML -> Document)"]
        SERIAL["Serializer (Document -> XML)"]
        TOPM["toProseDoc (Document -> PM)"]
        FROMPM["fromProseDoc (PM -> Document)"]
        DOC["Document (ECMA-376 model)"]
    end

    %% =========================
    %% External Libraries
    %% =========================
    subgraph External_Libraries
        PM["ProseMirror (editing engine)"]
        JSZIP["JSZip (DOCX packaging)"]
        DOCTPL["docxtemplater (templates)"]
    end

    %% =========================
    %% React connections
    %% =========================
    DE --> PE
    DE --> FB
    DE --> PH

    %% =========================
    %% Core connections
    %% =========================
    PE --> HPM
    PE --> LE

    HPM --> EM
    EM --> PM

    %% =========================
    %% Processing connections
    %% =========================
    PARSER --> DOC
    DOC --> SERIAL

    DOC --> TOPM
    TOPM --> HPM

    HPM --> FROMPM
    FROMPM --> DOC

    %% =========================
    %% External integrations
    %% =========================
    SERIAL --> JSZIP
    PARSER --> JSZIP

    TOPM --> DOCTPL
```

```
una arquitectura por capas bien marcada.

🔥 1. Núcleo real del sistema
HiddenProseMirror = source of truth operativo
Document (ECMA-376) = source of truth persistente

👉 Tenés doble modelo (esto es clave y peligroso si no lo controlás bien).

⚠️ 2. Zona crítica (donde se rompen los editores DOCX)
toProseDoc
fromProseDoc

Esto es básicamente:

un compilador bidireccional DOCX ↔ ProseMirror

Si eso no es:

determinístico
idempotente

→ aparecen bugs tipo:

pérdida de formato
corrupción de documento
diffs inconsistentes

🧠 3. Layout Engine separado (muy buena decisión)
No depende de ProseMirror directamente
Permite:
paginación tipo Word
export a PDF
virtualización

👉 Esto es diseño de nivel “producto serio”.

🧩 4. ExtensionManager = punto de poder
arma el schema de ProseMirror
integra plugins

👉 Esto es donde podés enchufar:

contracts DSL
reglas de negocio (ej: pharma 👀)
validaciones regulatorias


Estás a un paso de tener:

👉 un “DOCX Application Platform”, no solo un editor
```

```
Nivel 2 (te lo recomiendo fuerte)

Convertir esto en:

Editor Core = Engine
+
Contracts DSL = Semantic Layer
+
Plugins = Capabilities

```

## Dual Rendering Architecture

The editor employs a sophisticated dual rendering system where two separate rendering engines work in concert:

### Hidden ProseMirror Instance

The `HiddenProseMirror` component renders ProseMirror off-screen at `left: -9999px`. This instance:

- Maintains the canonical editing state (selection, undo/redo stack, marks)
- Receives all keyboard input and processes commands
- Triggers state changes that propagate to the visible renderer
- Uses CSS class `.paged-editor__hidden-pm`

### Visible Layout Painter

The `PagedEditor` component renders the visual representation using a custom layout engine:

- Reads ProseMirror state but does not use ProseMirror's `toDOM` rendering
- Implements its own rendering logic in `layout-painter/` modules
- Provides pixel-perfect Word fidelity with pagination
- Re-renders entirely when ProseMirror state changes


```mermaid

flowchart LR

    %% =========================
    %% User Input
    %% =========================
    KE["Keyboard Events"]
    MC["Mouse Clicks"]

    %% =========================
    %% Hidden ProseMirror
    %% =========================
    subgraph Hidden_ProseMirror
        EV["EditorView (off-screen)"]
        ES["EditorState (canonical state)"]
        CMD["Commands (formatting, etc)"]
    end

    %% =========================
    %% Visible Rendering
    %% =========================
    subgraph Visible_Rendering
        PE["PagedEditor.tsx"]
        LE["Layout Engine"]
        RP["renderPages (DOM output)"]
    end

    %% =========================
    %% Mouse Mapping
    %% =========================
    MP["getPositionFromMouse (pixel -> PM position)"]

    %% =========================
    %% Flow
    %% =========================

    KE --> EV
    EV --> ES

    ES --> CMD
    CMD --> ES

    ES -->|state change| PE
    PE --> LE
    LE --> RP

    MC --> MP
    MP --> EV

    %% Feedback loop (render → interaction context)
    RP --> MP
```

```markdown

Lo que realmente muestra este diagrama (clave)
🔁 1. Loop central del editor
Input → EditorState → Render → Input mapping → EditorState

👉 Esto es un sistema reactivo cerrado, no un flujo lineal.

🧠 2. Separación fuerte (muy buena)
HiddenProseMirror
maneja verdad lógica (estado, comandos)
Visible Rendering
solo proyecta (layout + DOM)

👉 patrón: CQRS-like en UI

Command side → ProseMirror
Query side → Layout Engine
⚠️ 3. Punto más delicado

getPositionFromMouse (pixel → PM position)

Esto es:

una función de mapping espacial

Si falla:

cursor incorrecto
selección rota
UX inconsistente

👉 es literalmente el “hit-testing engine” del editor

🔥 4. Insight importante

Tenés 3 modelos distintos coexistiendo:

EditorState (PM) → semántico
Layout (boxes/pagination) → geométrico
DOM renderizado → visual

Y estás haciendo sync entre los 3.

Eso no es trivial → esto ya es nivel:

Google Docs
Notion (con variaciones)
Si te empujo un poco más (vale la pena)

Este diagrama + los anteriores = ya tenés:

👉 Arquitectura completa de un editor WYSIWYG con paginación real

Lo siguiente potente sería formalizar esto como:

Editor Runtime Model:
- Intent Layer (commands)
- State Layer (ProseMirror)
- Projection Layer (layout)
- Interaction Layer (mouse/keyboard mapping)

Y ahí sí podés:

testear cada capa aislada
versionar comportamiento (clave para pharma/regulado)
enchufar tu DSL contractual arriba

Si querés, el siguiente paso interesante sería unificar TODOS los diagramas en:

👉 un único modelo coherente (runtime + data + plugins + API)

Eso ya te queda como:

blueprint de producto
o base para whitepaper técnico serio.
```



**Why This Design?**

|Challenge|Solution|
|---|---|
|ProseMirror's default rendering doesn't match Word|Custom layout painter with Word-specific measurement and pagination|
|Need ProseMirror's editing capabilities|Keep ProseMirror instance for state management and command system|
|Selection mapping between renderers|`getPositionFromMouse` converts pixel coordinates to document positions|
|Performance of dual rendering|Layout engine uses measurement caching; ProseMirror instance is lightweight off-screen|

## Document Model

The `Document` type serves as the canonical representation of a DOCX file, mapping directly to ECMA-376 (Office Open XML) structures.

### Document Type Structure


```mermaid
flowchart TD
    A["Document (root type)"]

    A --> B["body: BodyElement[] (content)"]
    A --> C["styles: Styles (formatting definitions)"]
    A --> D["numbering?: Numbering (list definitions)"]
    A --> E["settings: Settings (document settings)"]

    B --> F["Paragraph (paragraph element)"]
    B --> G["Table (table element)"]
    B --> H["SectionProperties (page setup)"]

    F --> I["properties?: ParagraphProperties"]
    F --> J["runs: Run[] (text runs)"]

    J --> K["properties?: RunProperties"]
    J --> L["content: RunContent[] (text/images)"]
```


**Key Type Definitions:**

|Type|Location|Purpose|
|---|---|---|
|`Document`|[packages/core/src/types/document.ts](packages/core/src/types/document.ts)|Root document structure|
|`Paragraph`|[packages/core/src/types/document.ts](packages/core/src/types/document.ts)|Paragraph with properties and runs|
|`Run`|[packages/core/src/types/document.ts](packages/core/src/types/document.ts)|Text run with character formatting|
|`Table`|[packages/core/src/types/document.ts](packages/core/src/types/document.ts)|Table with rows and cells|
|`Styles`|[packages/core/src/types/styles.ts](packages/core/src/types/styles.ts)|Style definitions (heading, normal, etc.)|
|`SectionProperties`|[packages/core/src/types/document.ts](packages/core/src/types/document.ts)|Page layout (margins, orientation, columns)|

The document model is designed for:

- **Round-trip fidelity**: Preserve all DOCX properties when loading and saving
- **Immutability**: Types are read-only; conversions create new instances
- **Type safety**: Full TypeScript coverage of ECMA-376 structures

**Sources:** [packages/core/src/types/document.ts](packages/core/src/types/document.ts) [CLAUDE.md139-143](CLAUDE.md?plain=1#L139-L143)

---

## Document Processing Pipeline

Documents flow through four distinct phases:

### Pipeline Phases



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

```mermaid
flowchart LR

    A["DOCFile (ArrayBuffer)"]

    subgraph "1.Load Phase"
        L1["unzip.ts<br/>(JSZip)"]
        L2["XML files<br/>(document.xml, etc)"]
        L3["Parser<br/>(paragraphParser.ts, etc)"]
        L4["Document<br/>(model)"]
    end

    subgraph "2.Edit Phase"
        E1["toProseDoc.ts<br/>(conversion)"]
        E2["ProseMirror Doc<br/>(editing format)"]
        E3["Extension System<br/>(schema & plugins)"]
        E4["Editor State<br/>(live editing)"]
        E5["fromProseDoc.ts<br/>(conversion)"]
        E6["Document<br/>(model)"]
    end

    subgraph "4.Save Phase"
        S1["Serializer<br/>(paragraphSerialzier.ts, etc)"]
        S2["rezip.ts<br/>(JSZip)"]
        S3["DOCX file<br/>(ArrayBuffer)"]
    end

    subgraph "3.Render Phase"
        R1["toFlowBlocks<br/>(PM >FlowBlocks)"]
        R2["measureBlocks.ts<br/>(dimensions)"]
        R3["Paginator<br/>(layout)"]
        R4["Layout Output<br/>renderPages.ts<br/>(DOM)"]
    end

    A --> L1 --> L2 --> L3 --> L4 --> E1 --> E2 --> E3 --> E4 --> E5 --> E6 --> S1 --> S2 --> S3
    E2 --> R1 --> R2 --> R3 --> R4
```

### Phase Details

|Phase|Input|Output|Key Files|
|---|---|---|---|
|**Load**|DOCX ArrayBuffer|`Document` model|[packages/core/src/docx/unzip.ts](packages/core/src/docx/unzip.ts) [packages/core/src/docx/parser.ts](packages/core/src/docx/parser.ts)|
|**Edit**|`Document` model|ProseMirror state|[packages/core/src/prosemirror/conversion/toProseDoc.ts](packages/core/src/prosemirror/conversion/toProseDoc.ts) [packages/core/src/prosemirror/conversion/fromProseDoc.ts](packages/core/src/prosemirror/conversion/fromProseDoc.ts)|
|**Render**|ProseMirror state|Rendered DOM|[packages/core/src/layout-painter/](packages/core/src/layout-painter/)|
|**Save**|`Document` model|DOCX ArrayBuffer|[packages/core/src/docx/serializer/](packages/core/src/docx/serializer/) [packages/core/src/docx/rezip.ts](packages/core/src/docx/rezip.ts)|




## Extension System

The `ExtensionManager` implements a two-phase initialization system that builds the ProseMirror schema and runtime plugins.

### Extension Architecture

```mermaid
flowchart TD

    %% ===== Extension Bundles =====
    subgraph EB["Extension Bundles"]
        A["StarterKit.ts<br/>(default extensions)"]
        B["Custom Extensions<br/>(user-provided)"]
    end

    %% ===== Extension Types =====
    subgraph ET["Extension Types"]
        C["Node Extensions<br/>(ParagraphExtension, etc)"]
        D["Mark Extensions<br/>(BoldExtension, etc)"]
        E["Feature Extensions<br/>(HistoryExtension, etc)"]
    end

    %% ===== Extension Manager =====
    subgraph EM["ExtensionManager"]
        F["buildSchema()<br/>(phase 1)"]
        G["ProseMirror Schema<br/>(nodes & marks)"]
        H["initializeRuntime()<br/>(phase 2)"]
        I["ProseMirror Plugins<br/>(commands & keymaps)"]
    end

    %% ===== Runtime =====
    subgraph RT["Runtime"]
        J["EditorState"]
        K["EditorView"]
    end

    %% ===== Flow =====
    A --> C
    A --> D
    A --> E

    B --> C
    B --> D
    B --> E

    C --> F
    D --> F
    E --> F

    F --> G
    G --> H
    H --> I

    I --> J
    J --> K

    %% relación directa schema -> runtime
    G --> J
```


### Extension Types

|Type|Purpose|Example Extensions|Key Methods|
|---|---|---|---|
|**Node**|Define block/inline structures|`ParagraphExtension`, `TableExtension`, `ImageExtension`|`schema()`, `toProseNode()`, `fromProseNode()`|
|**Mark**|Define inline formatting|`BoldExtension`, `ColorExtension`, `FontExtension`|`schema()`, `toProseAttrs()`, `fromProseAttrs()`|
|**Feature**|Add editing behavior|`HistoryExtension`, `ListExtension`, `BaseKeymapExtension`|`plugins()`, `commands()`|

### Two-Phase Initialization

**Phase 1: Schema Building** (`buildSchema()`)

- Collects node and mark specs from all extensions
- Resolves dependencies between extensions
- Creates the ProseMirror schema synchronously
- Returns schema before EditorState exists

**Phase 2: Runtime Initialization** (`initializeRuntime()`)

- Called after EditorState is created
- Installs plugins, commands, and keymaps
- Resolves circular dependencies (e.g., commands need state, state needs schema)
- Returns array of ProseMirror plugins


## Plugin System

The plugin system provides extensibility at the React layer, separate from the ProseMirror extension system.

### Plugin Architecture

```mermaid

flowchart LR

%% Manager Layer
subgraph Manager_Layer
    PLM["PluginLifecycleManager<br/>(state coordination)"]
    Subscribable["Subscribable<br/>(base class)"]
    AutoSave["AutoSaveManager"]
    TableSel["TableSelectionManager"]
    Layout["LayoutCoordinator"]

    PLM --> Subscribable
    Subscribable --> AutoSave
    Subscribable --> TableSel
    Subscribable --> Layout
end

%% React Plugin Layer
subgraph React_Plugin_Layer
    PluginHost["PluginHost<br/>(wrapper component)"]
    ReactPlugin["ReactEditorPlugin<br/>(interface)"]
    Panel["renderPanel()<br/>(sidebar UI)"]
    Overlay["renderOverlay()<br/>(modal UI)"]

    PluginHost --> ReactPlugin
    ReactPlugin --> Panel
    ReactPlugin --> Overlay
end

%% ProseMirror Integration
subgraph ProseMirror_Integration
    PMPlugins["ProseMirror Plugins<br/>(via extensions)"]
    EditorState[EditorState]

    PMPlugins --> EditorState
end

%% Cross-layer connections
PluginHost --> PLM
ReactPlugin -. optional .-> PMPlugins
Subscribable --> EditorState

```



### Manager Pattern

Managers extend `Subscribable` to expose state to React components:

| Manager                  | Purpose                                   | Location                                                                                                                                                           |
| ------------------------ | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `PluginLifecycleManager` | Coordinates plugin lifecycle and state    | [packages/react/src/plugins/PluginLifecycleManager.ts](packages/react/src/plugins/PluginLifecycleManager.ts) |
| `AutoSaveManager`        | Manages auto-save intervals and callbacks | [packages/core/src/managers/AutoSaveManager.ts](packages/core/src/managers/AutoSaveManager.ts)               |
| `TableSelectionManager`  | Tracks table cell selection state         | [packages/core/src/managers/TableSelectionManager.ts](packages/core/src/managers/TableSelectionManager.ts)   |
| `LayoutCoordinator`      | Coordinates layout and pagination state   | [packages/core/src/managers/LayoutCoordinator.ts](packages/core/src/managers/LayoutCoordinator.ts)           |

**Subscribable Pattern:**

```
// Managers extend Subscribable
class MyManager extends Subscribable<MyState> {
  // Update state triggers React re-render
  setState(newState: Partial<MyState>) { ... }
}
 
// React components subscribe
const state = useSubscribable(manager);
```

**Sources:** [packages/react/src/plugins/PluginHost.tsx](packages/react/src/plugins/PluginHost.tsx) [packages/core/src/base/Subscribable.ts](packages/core/src/base/Subscribable.ts) [CLAUDE.md163-172](CLAUDE.md?plain=1#L163-L172)

---

## Monorepo Package Structure

The codebase is organized as a monorepo with clear separation of concerns:

### Package Dependencies


```mermaid
flowchart LR

%% Monorepo Packages
subgraph Monorepo_Packages
    ReactPkg["@eigenpal/docx-js-editor<br/>(React UI)"]
    AgentsPkg["@eigenpal/docx-editor-agents<br/>(Agent API)"]
    CorePkg["@eigenpal/docx-core<br/>(framework-agnostic)"]
end

%% External Dependencies
subgraph External_Dependencies
    React[react]
    DocxTemplater[docxtemplater]
    JSZip[jszip]
    ProseMirror[prosemirror-*]
end

%% Internal relationships
ReactPkg --> CorePkg
AgentsPkg -. peer dep .-> CorePkg

%% External dependencies
ReactPkg --> React
CorePkg --> DocxTemplater
CorePkg --> JSZip
CorePkg --> ProseMirror
```


### Package Responsibilities

|Package|Exports|Dependencies|
|---|---|---|
|`@eigenpal/docx-core`|`Document`, `ExtensionManager`, layout engine, parsers/serializers|ProseMirror, JSZip, docxtemplater|
|`@eigenpal/docx-js-editor`|`DocxEditor`, `PluginHost`, toolbar components, dialogs|`@eigenpal/docx-core`, React|
|`@eigenpal/docx-editor-vue`|Vue components wrapping core functionality|`@eigenpal/docx-core`, Vue|
|`@eigenpal/docx-editor-agents`|`DocumentAgent` for headless operations|`@eigenpal/docx-core` (peer)|

**Why This Structure?**

- Core package contains all non-UI logic, making it reusable across frameworks
- React package is the primary UI implementation
- Vue package demonstrates framework portability
- Agent package shows headless usage for automation



## Key Design Patterns

### Immutability and Pure Functions

The codebase emphasizes immutability and pure transformations:

- Document model types are readonly
- Conversions create new objects rather than mutating
- ProseMirror state is immutable by design

### Separation of Concerns

|Concern|Layer|Example|
|---|---|---|
|Document structure|Core types|`Document`, `Paragraph`, `Run`|
|Editing behavior|ProseMirror extensions|`BoldExtension`, `ListExtension`|
|Visual rendering|Layout painter|`renderParagraph.ts`, `renderTable.ts`|
|UI controls|React components|`FormattingBar`, `TablePropertiesDialog`|
|State coordination|Managers|`AutoSaveManager`, `LayoutCoordinator`|

### Performance Optimizations

| Technique               | Implementation                         | Benefit                |
| ----------------------- | -------------------------------------- | ---------------------- |
| Lazy loading            | Dynamic imports for dialogs            | Faster initial load    |
| Measurement caching     | Layout engine caches text measurements | Faster re-renders      |
| Selective serialization | Only serialize changed parts           | Faster saves           |
| Virtual scrolling       | Render only visible pages              | Handle large documents |


---

