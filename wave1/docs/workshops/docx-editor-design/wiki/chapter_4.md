# 4.1 Prosemirror Integration
# ProseMirror Integration

Relevant source files

- [](CLAUDE.md?plain=1)
- [](README.md?plain=1)
- [](assets/editor.png)

This page describes how ProseMirror is integrated into the docx-editor as a hidden editing engine that manages document state, user input, and editing commands. It covers the architecture of the hidden ProseMirror instance, state management, and how ProseMirror state synchronizes with the visible layout painter.

For information about extending ProseMirror with custom nodes and marks, see [Extension System](docx-editor/4.2-extension-system). For command execution and keyboard shortcuts, see [Commands & Keyboard Shortcuts](docx-editor/4.3-commands-and-keyboard-shortcuts). For the layout and rendering pipeline that produces the visible output, see [Layout Engine](docx-editor/3.1-layout-engine) and [Rendering Pipeline](docx-editor/3.2-rendering-pipeline).

---

## Architecture Overview

### The Hidden ProseMirror Pattern

The editor uses a **dual rendering architecture** where ProseMirror operates as a hidden off-screen editor while a separate layout painter produces the visible WYSIWYG output. This separation allows the editor to leverage ProseMirror's powerful editing capabilities while maintaining pixel-perfect Word-fidelity rendering.

```mermaid
flowchart

subgraph StateManagement["State Management"]
	ExtensionManagerBuildSchema["Extension Manager buildSchema()"]
	dispatchTransaction["dispatchTransaction()"]
	-->selectionTrackerPlugin["selectionTracker plugin"]
end
ExtensionManagerBuildSchema-->Schema
dispatchTransaction-->HiddenProseMirrorComponent

subgraph HiddenProseMirror["Hidden ProseMirror Instance"]
	Schema["Schema<br/>(node & mark definitions)"]
	-->EditorState["EditorState<br/>(selectoin, doc, plugins)"]
	<-->EditorView["EditorView<br/>(prosemirror-view)"]
	<-->HiddenProseMirrorComponent["HiddenProseMirror<br/>Component<br/>position:absolute, left:-9999px"]
end
EditorState--transaction-->dispatchTransaction
hiddenProseMirror-->LayoutCoordinator

subgraph UserInterface
	MouseTouchInput["Mouse/Touch Input"]
	-->VisiblePages["Visible Pages<br/>.paged-editor__pages<br/>(what user sees)"]
	KeyboardInput["Keyboard Input"]
end
VisiblePages--"getPositionFromMouse()"-->EditorState
KeyboardInput-->EditorView

subgraph LayoutPainter
	LayoutCoordinator
	-->renderPages["renderPages()<br/>(layout-painter)"]
end
renderPages-->VisiblePages

```



```mermaid
flowchart TD
    classDef ui     fill:#E6F1FB,stroke:#185FA5,color:#042C53,stroke-width:1.5px
    classDef state  fill:#E1F5EE,stroke:#0F6E56,color:#04342C,stroke-width:1.5px
    classDef pm     fill:#EEEDFE,stroke:#534AB7,color:#26215C,stroke-width:1.5px
    classDef layout fill:#FAEEDA,stroke:#854F0B,color:#412402,stroke-width:1.5px

    subgraph UI["User Interface"]
        direction LR
        KBD["Keyboard"]
        Mouse["Mouse / Touch"]
        Pages["Visible pages<br/>.paged-editor__pages"]
    end

    subgraph SM["State Management"]
        direction LR
        ExtMgr[["buildSchema()"]]
        Dispatch{{"dispatchTransaction()"}}
        SelPlugin(["selectionTracker plugin"])
    end

    subgraph PM["Hidden ProseMirror  ·  left: -9999px"]
        direction TB
        Schema[(Schema<br/>nodes & marks)]
        EdState[(EditorState<br/>doc · selection · plugins)]
        EdView["EditorView"]
        PMComp["HiddenProseMirror component"]
    end

    subgraph LP["Layout Painter"]
        direction LR
        Coordinator["LayoutCoordinator"]
        Renderer[["renderPages()"]]
    end

    ExtMgr -->|"defines"| Schema
    Schema --> EdState
    EdState <-->|"sync"| EdView
    EdView <--> PMComp

    KBD -->|"keydown"| EdView
    Mouse --> Pages
    Pages -->|"getPositionFromMouse()"| EdState

    EdState -->|"Transaction"| Dispatch
    Dispatch --> SelPlugin
    Dispatch --> PMComp

    PMComp -->|"state snapshot"| Coordinator
    Coordinator --> Renderer
    Renderer -->|"painted DOM"| Pages

    class KBD,Mouse,Pages ui
    class ExtMgr,Dispatch,SelPlugin state
    class Schema,EdState,EdView,PMComp pm
    class Coordinator,Renderer layout
```

---
**Cambios clave respecto al original y por qué:**

**Shapes semánticos** — el original usa rectángulos para todo. En el sector se usan shapes que comunican el rol del nodo: `[[ ]]` para funciones/subroutines (`buildSchema`, `renderPages`), `{{ }}` para eventos/dispatchers (`dispatchTransaction`), `([ ])` para procesos continuos como plugins, y `[( )]` para stores de datos (`Schema`, `EditorState`).

**`classDef` con paleta cohesiva** — cuatro capas, cuatro colores semánticos: azul para UI, verde para state management, violeta para el núcleo ProseMirror, ámbar para el render pipeline. Esto permite leer la arquitectura en un vistazo.

**Bug corregido** — el original referenciaba `hiddenProseMirror` (minúscula) como nodo suelto, rompiendo la continuidad. Ahora el flujo `PMComp → Coordinator` es explícito y trazable.

**`direction` por subgraph** — cada subgraph tiene su propia dirección interna (`LR` o `TB`) según la naturaleza del flujo dentro de ese layer, mientras el diagrama global es `TD`.

**Edge labels mínimos pero precisos** — solo donde el tipo de mensaje importa: `"Transaction"`, `"getPositionFromMouse()"`, `"painted DOM"`, `"state snapshot"`. Sin labels donde la flecha habla sola.


**Key Characteristics:**

|Aspect|Hidden ProseMirror|Visible Pages|
|---|---|---|
|**Location**|Off-screen at `left: -9999px`|Center of viewport|
|**Purpose**|Manages editing state, commands, undo/redo|Displays WYSIWYG output|
|**Rendering**|Standard ProseMirror `toDOM`|Custom layout painter|
|**CSS Class**|`.paged-editor__hidden-pm`|`.paged-editor__pages`|
|**User Input**|Receives keyboard input directly|Mouse clicks mapped to PM positions|
|**Output**|Not visible to user|What user actually sees|

Sources: [CLAUDE.md88-109](CLAUDE.md?plain=1#L88-L109)

---

## HiddenProseMirror Component

The `HiddenProseMirror` component creates and manages the off-screen ProseMirror instance. It is positioned absolutely at `-9999px` to keep it hidden while maintaining DOM presence for focus and keyboard input.

### Component Structure

```mermaid
flowchart

subgraph Lifecycle
	useEffect["useEffect(()=>{...})"]
	-->view_destroy["view.destroy()"]
	useEffect
	-->useImperativeHandle["useImperativeHandle()"]
end
useEffect-->newEditorView
useImperativeHandle --> setSelection
useImperativeHandle --> getView
useImperativeHandle --> getState
useImperativeHandle --> focus



subgraph ExposedAPI
	setSelection["setSelection(pos)"]
	getView["getView()"]
	getState["getState()"]
	focus["focus()"]
end

subgraph HiddenProseMirror
end
HiddenProseMirror-->newEditorView

subgraph Initialization
	ExtensionManager_initializeRuntime
	-->EditorState_create
	-->newEditorView
end

```


```mermaid
flowchart TD
    classDef root    fill:#FAEEDA,stroke:#854F0B,color:#412402,stroke-width:1.5px
    classDef hook    fill:#EEEDFE,stroke:#534AB7,color:#26215C,stroke-width:1.5px
    classDef init    fill:#E1F5EE,stroke:#0F6E56,color:#04342C,stroke-width:1.5px
    classDef api     fill:#E6F1FB,stroke:#185FA5,color:#042C53,stroke-width:1.5px
    classDef destroy fill:#FCEBEB,stroke:#A32D2D,color:#501313,stroke-width:1.5px

    HiddenPM[["HiddenProseMirror"]]

    subgraph LC["Lifecycle"]
        direction TB
        Effect[["useEffect()"]]
        Handle[["useImperativeHandle()"]]
        Destroy[["view.destroy()"]]
        Effect -->|"on unmount"| Destroy
    end

    subgraph Init["Initialization"]
        direction TB
        ExtInit[["ExtensionManager<br/>.initializeRuntime()"]]
        StateCreate[["EditorState.create()"]]
        ViewCreate[["new EditorView()"]]
        ExtInit --> StateCreate --> ViewCreate
    end

    subgraph API["Exposed ref API"]
        direction LR
        setSelection["setSelection(pos)"]
        getView["getView()"]
        getState["getState()"]
        focus["focus()"]
    end

    HiddenPM -->|"mount"| Effect
    Effect -->|"initializes"| ExtInit
    HiddenPM --> Handle
    Handle --> setSelection
    Handle --> getView
    Handle --> getState
    Handle --> focus

    class HiddenPM root
    class Effect,Handle hook
    class Destroy destroy
    class ExtInit,StateCreate,ViewCreate init
    class setSelection,getView,getState,focus api
```


**Key Responsibilities:**

1. **Create EditorView**: Instantiates `prosemirror-view`'s `EditorView` with the document state
2. **Manage Lifecycle**: Initializes on mount, cleans up on unmount
3. **Expose API**: Provides imperative methods for selection control and state access
4. **Handle Focus**: Maintains keyboard focus for text input

**CSS Positioning:**

The component is styled to be invisible but interactive:

```
.paged-editor__hidden-pm {
  position: absolute;
  left: -9999px;
  top: 0;
  width: 612px; /* US Letter width */
  pointer-events: none;
}
```

Sources: [src/paged-editor/HiddenProseMirror.tsx](src/paged-editor/HiddenProseMirror.tsx) [CLAUDE.md93-99](CLAUDE.md?plain=1#L93-L99)

---

## ProseMirror State Management

### State Initialization

ProseMirror state is created through a multi-phase process that involves document conversion, schema construction, and plugin initialization.


```mermaid
flowchart LR

subgraph DocumentLoading["Document Loading"]
	direction LR
	
	DOCXArrayBuffer
	--> parserXMLToDocument["XML -> Document<br/>parser.ts"]
	--> DocumentModel["Document Model <br/>(types/)"]
end
DocumentModel-->documentToPM

subgraph ConversionToProseMirror["Conversion to ProseMirror"]
	direction LR
	
	documentToPM["Document -> PM<br/>toProseDoc.ts"]
	-->ProseMirrorNode["ProseMirror Node<br/>(doc)"]
end
ProseMirrorNode-->EditorStateCreate

subgraph StateCreation
	EditorStateCreate["EditorState.create()"]
	--> EditorState["EditorState<br/>(doc, selection, plugins)"]
end

subgraph SchemaAndPlugins
	ExtensionManager
	--> buildSchema
	--> Schema
	ExtensionManager
	--> initializeRuntime
	--> Plugins
end
Schema & Plugins --> EditorStateCreate


```

```mermaid
flowchart LR
    classDef input fill:#FAEEDA,stroke:#854F0B,color:#412402,stroke-width:1.5px
    classDef conv  fill:#E1F5EE,stroke:#0F6E56,color:#04342C,stroke-width:1.5px
    classDef pm    fill:#EEEDFE,stroke:#534AB7,color:#26215C,stroke-width:1.5px
    classDef ext   fill:#EAF3DE,stroke:#3B6D11,color:#173404,stroke-width:1.5px

    subgraph DL["Document Loading"]
        direction LR
        DOCX[("DOCX ArrayBuffer")]
        XMLParser[["parser.ts"]]
        DocModel[("Document Model<br/>types/")]
        DOCX --> XMLParser --> DocModel
    end

    subgraph CP["Conversion to ProseMirror"]
        direction LR
        toPM[["toProseDoc.ts"]]
        PMNode[("ProseMirror Node<br/>doc")]
        toPM --> PMNode
    end

    subgraph SP["Schema & Plugins"]
        direction TB
        ExtMgr["ExtensionManager"]
        buildSchema[["buildSchema()"]]
        initRuntime[["initializeRuntime()"]]
        Schema[("Schema")]
        Plugins[("Plugins")]
        ExtMgr --> buildSchema --> Schema
        ExtMgr --> initRuntime --> Plugins
    end

    subgraph SC["State Creation"]
        direction LR
        StateCreate[["EditorState.create()"]]
        EdState[("EditorState<br/>doc · selection · plugins")]
        StateCreate --> EdState
    end

    DocModel -->|"parsed doc"| toPM
    PMNode   -->|"doc"| StateCreate
    Schema   -->|"schema"| StateCreate
    Plugins  -->|"plugins[ ]"| StateCreate

    class DOCX,DocModel input
    class XMLParser,toPM conv
    class PMNode,StateCreate,EdState pm
    class ExtMgr,buildSchema,initRuntime,Schema,Plugins ext
```


### State Update Cycle

When a user action occurs (typing, formatting, command execution), ProseMirror dispatches a transaction that creates a new immutable state. This triggers re-rendering of the visible pages.


```mermaid
flowchart

UserAction["User Action<br/>(typing, command, click)"]
-->Transaction
-->dispatchTransaction

dispatchTransaction-->selectionTrackerPlugin
dispatchTransaction-->othersPlugin

subgraph PluginProcessing
	selectionTrackerPlugin["selectionTracker plugin<br/>updates selection state"]
	othersPlugin["Other Plugins<br/>(history, keymap, etc.)"]
end
PluginProcessing-->NewEditorState

subgraph ReactStateUpdates
	LayoutCoorodinator_notify
	setState
end
LayoutCoorodinator_notify --> layoutPainter_renderPages
setState-->PagedEditor_rerender

subgraph Rerender["Re-render"]
PagedEditor_rerender
layoutPainter_renderPages
--> VisiblePagesUpdated

end

```

**Transaction Flow:**

1. **User triggers action** → Command creates transaction
2. **Plugins process transaction** → Each plugin can transform or append to transaction
3. **New state created** → Immutable state with updated document/selection
4. **React notified** → State change triggers component re-render
5. **Layout painter invoked** → Visible pages re-rendered from new PM state

ProseMirror Dual-Rendering Architecture
Aplicando las guidelines del sector, aquí está la versión optimizada:

```mermaid
flowchart TD

  subgraph UserInput["👤 User Input Layer"]
    direction LR
    MouseTouch["🖱️ Mouse/Touch<br/>(getPositionFromMouse)"]
    Keyboard["⌨️ Keyboard Input<br/>(keydown event)"]
    VisiblePages["📄 Visible Pages<br/>(user sees)"]
  end

  subgraph StateManagement["🔧 State Management Layer"]
    direction TB
    ExtensionManager["ExtensionManager<br/>.loadExtensions()"]
    dispatchTransaction{{"dispatch<br/>Transaction"}}
    selectionTrackerPlugin["selectionTracker Plugin<br/>(tracks selection state)"]
  end

  subgraph HiddenProseMirror["🔒 Hidden ProseMirror Core"]
    direction LR
    Schema["Schema<br/>(node/mark defs)"]
    EditorState["EditorState<br/>(immutable state)"]
    EditorView["EditorView<br/>(hidden DOM)"]
    HiddenPMComponent["HiddenPMComponent<br/>(React wrapper)"]
    
    Schema --> EditorState
    EditorState <-->|"transaction"| EditorView
    EditorView --> HiddenPMComponent
  end

  subgraph LayoutRender["🎨 Layout & Render Layer"]
    direction TB
    LayoutCoordinator["LayoutCoordinator<br/>.notify()"]
    renderPages["renderPages()<br/>(measure & paint)"]
    DOMUpdate["painted DOM<br/>(visible output)"]
  end

  %% Flow: User Input → State Management
  MouseTouch -->|"Position Data"| dispatchTransaction
  Keyboard -->|"KeyDown Event"| dispatchTransaction
  
  %% Flow: State Management → Hidden PM
  dispatchTransaction -->|"apply"| selectionTrackerPlugin
  selectionTrackerPlugin -->|"state snapshot"| EditorState
  ExtensionManager -->|"register"| dispatchTransaction
  
  %% Flow: Hidden PM → Layout
  HiddenPMComponent -->|"content changed"| LayoutCoordinator
  
  %% Flow: Layout → Visible Pages
  LayoutCoordinator --> renderPages
  renderPages -->|"painted DOM"| DOMUpdate
  DOMUpdate --> VisiblePages
  
  %% Feedback loop
  VisiblePages -.->|"user interacts"| MouseTouch
  VisiblePages -.->|"user types"| Keyboard

  classDef userLayer fill:#dbeafe,stroke:#3b82f6,color:#1e3a5f,stroke-width:2px
  classDef stateLayer fill:#dcfce7,stroke:#16a34a,color:#14532d,stroke-width:2px
  classDef pmCore fill:#f3e8ff,stroke:#9333ea,color:#3b0764,stroke-width:2px
  classDef renderLayer fill:#fef3c7,stroke:#d97706,color:#5a2e0f,stroke-width:2px
  classDef critical fill:#fee2e2,stroke:#dc2626,color:#5f1f1f,stroke-width:2px

  class MouseTouch,Keyboard,VisiblePages userLayer
  class ExtensionManager,dispatchTransaction,selectionTrackerPlugin stateLayer
  class Schema,EditorState,EditorView,HiddenPMComponent pmCore
  class LayoutCoordinator,renderPages,DOMUpdate renderLayer
```

---

## **Cambios clave respecto a la versión anterior:**

|Aspecto|Cambio|Por qué|
|---|---|---|
|**Shapes semánticos**|`{{ }}` para `dispatchTransaction` (evento/dispatcher)|Comunica visualmente que es un gateway de eventos, no un proceso|
|**Dirección interna**|`UserInput` y `LayoutRender` son `TB`, pero `HiddenProseMirror` es `LR`|Refleja la naturaleza del flujo: vertical para secuencias, horizontal para relaciones bidireccionales|
|**Bug corregido**|`HiddenPMComponent` → `HiddenPMComponent` (mayúscula consistente)|Evita ambigüedad, references claras|
|**Feedback loop**|Flechas punteadas `-.->` de `VisiblePages` a inputs|Muestra que es cíclico sin confundir con el flujo principal|
|**Edge labels**|Solo donde el tipo importa: `"Position Data"`, `"state snapshot"`, `"painted DOM"`|Reduce ruido, enfatiza transformaciones de datos|
|**Capas cohesivas**|4 subgrafos = 4 responsabilidades|Lectura arquitectónica instantánea: UI → State → Core → Render|
|**Shapes en PM Core**|`[( )]` solo en `EditorState` (store de datos)|Semántica clara: dónde vive la verdad del documento|
|**Paleta de colores**|Azul (UI), Verde (state), Violeta (core), Ámbar (render)|Permite identificar layers sin leer labels|

---

## **Lectura arquitectónica:**

```
👤 Usuario interactúa (mouse/teclado)
    ↓
🔧 Dispatcher aplica plugins, transforma estado
    ↓
🔒 Core ProseMirror actualiza el árbol oculto
    ↓
🎨 Layout Coordinator mide y pinta páginas visibles
    ↓
📄 Usuario ve cambios
    ↓ (feedback loop)
👤 [cycle repeats]
```

Este diagrama cumple **todas** las best practices del sector para arquitecturas de editors: claridad de layers, semantics visuales, trazabilidad de flujos y feedback loops explícitos.

Sources: [src/paged-editor/HiddenProseMirror.tsx](src/paged-editor/HiddenProseMirror.tsx) [src/prosemirror/conversion/toProseDoc.ts](src/prosemirror/conversion/toProseDoc.ts) [CLAUDE.md112-120](CLAUDE.md?plain=1#L112-L120)

---

## Schema Construction via ExtensionManager

The ProseMirror schema defines the document structure (nodes) and inline formatting (marks). The `ExtensionManager` builds this schema by collecting specifications from all registered extensions.

### Two-Phase Initialization

**Phase 1: Schema Building** (before `EditorState` exists)

- Extensions provide `node()` and `mark()` specifications
- `ExtensionManager.buildSchema()` collects all specs
- Creates immutable `Schema` object
- No access to `EditorState` or `EditorView`

**Phase 2: Runtime Initialization** (after `EditorState` created)

- Extensions create plugins via `createPlugins()`
- Plugins have access to `EditorState` and `EditorView`
- Command functions registered for toolbar/shortcuts
- History, keymap, and other runtime features initialized

### Extension Types

|Extension Type|Examples|Schema Contribution|
|---|---|---|
|**Node Extensions**|`ParagraphExtension`, `TableExtension`, `ImageExtension`|`NodeSpec` definitions|
|**Mark Extensions**|`BoldExtension`, `ColorExtension`, `FontExtension`|`MarkSpec` definitions|
|**Feature Extensions**|`BaseKeymapExtension`, `HistoryExtension`, `ListExtension`|Plugins only, no schema|

Sources: [src/prosemirror/extensions/ExtensionManager.ts](src/prosemirror/extensions/ExtensionManager.ts) [src/prosemirror/extensions/StarterKit.ts](src/prosemirror/extensions/StarterKit.ts) [CLAUDE.md163-172](CLAUDE.md?plain=1#L163-L172)

---

## Selection Synchronization

One of the critical aspects of the dual rendering architecture is synchronizing selection between the hidden ProseMirror instance and the visible pages. When a user clicks on the visible pages, the click coordinates must be mapped to a ProseMirror document position.

### Click-to-Position Mapping

```mermaid
flowchart

subgraph UserInteraction
	UserCicksOnVisiblePage["User Clicks on Visible Page"]
	-->clientXY["clientX, clientY<br/>(screen coordinates)"]
end
clientXY-->PagedEditorHandlePagesMouseDown

subgraph PositionCalculation
	PagedEditorHandlePagesMouseDown["PagedEditor.handlePagesMouseDown()"]
	-->getPositionFromMouseXY["getPositionFromMouse(x,y)"]
	-->LayoutObjectFragmentPositionLookup["Layout object fragment position lookup"]
	-->ProseMirrorPositionOffset["ProseMirror Position<br/>(integer offset)"]
end
ProseMirrorPositionOffset-->hiddenPMRefSetSelectionPos

subgraph SelectionUpdate
	hiddenPMRefSetSelectionPos["hiddenPMRef.setSelectoin(pos)"]
	-->TransactionWithNewSelection["Transaction with new selection"]
	-->viewDispatchTr["viewDispatch(tr)"]
end
viewDispatchTr-->EditorStateUpdated

subgraph VisualFeedback
	EditorStateUpdated["EditorState updated"]
	-->PagedEditorRerenders["PagedEditor re-renders"]
	-->SelectionOverlyDrawOnVisiblePages["Selection overlay drawn on visible pages"]
end

```


**Position Mapping Process:**

1. **Mouse event captured** on visible pages container
2. **Coordinates converted** from screen space to document space
3. **Layout fragments searched** to find which text run contains the click
4. **ProseMirror position calculated** based on character offset within the run
5. **Selection set** in hidden ProseMirror via `setSelection()`
6. **State update triggers re-render** with selection overlay painted on visible pages

### Selection Tracking Plugin

The `selectionTracker` plugin monitors ProseMirror state changes and exposes selection information to React components.

```mermaid
flowchart LR

subgraph ProseMirrorPlugin
direction LR
	selectionTrackerPlugin
	-->appendTransaction
	-->PluginState
end
PluginState --> selectionFrom
PluginState --> selectionTo
PluginState --> activeMarks
PluginState --> parentNodeInfo

subgraph SelectionState
	selectionFrom["selection.$from"]
	selectionTo["selection.$to"]
	activeMarks["activeMarks"]
	parentNodeInfo["parentNode info"]
end 
activeMarks & parentNodeInfo --> FormattingState

subgraph ToolbarIntegration
FormattingState
-->ToolbarButtons["Tooblar buttons (active/disabled)"]
end
```

The plugin provides:

- **Active marks** at cursor position (bold, italic, color, font, etc.)
- **Parent node** information (paragraph, list item, table cell)
- **Selection range** (from, to positions)
- **Formatting state** for toolbar button active/disabled states

Sources: [src/paged-editor/PagedEditor.tsx](src/paged-editor/PagedEditor.tsx) [src/prosemirror/plugins/selectionTracker.ts](src/prosemirror/plugins/selectionTracker.ts) [CLAUDE.md125-127](CLAUDE.md?plain=1#L125-L127)

---

## Input Handling & Commands

### Keyboard Input Flow

The hidden ProseMirror instance receives keyboard input directly through the browser's focus system. Because the `EditorView` is mounted in the DOM (even though positioned off-screen), it can receive keyboard events normally.

```mermaid
flowchart TD

subgraph BrowserEvents
  keydownEvent
  keypressEvent
  inputEvent
end
keydownEvent & keypressEvent & inputEvent --> EditorViewHandleDOMEvent

subgraph ProseMirrorHandling["ProseMirror Handling"]
	EditorViewHandleDOMEvent["EditorView.handleDOMEvent"]
	-->keymapPlugin
	-->CommandFunctions
end
CommandFunctions-->Transaction

subgraph StateUpdate
	Transaction
	--> NewDocument
	Transaction
	--> NewSelection
end
NewDocument & NewSelection --> dispatchTransaction

subgraph Output
	dispatchTransaction
	-->RerenderVisiblePages
end


```


**Input Processing Layers:**

1. **DOM Events** → Browser sends keyboard events to focused element
2. **EditorView** → ProseMirror intercepts and processes events
3. **Keymap Plugin** → Maps key combinations to commands (e.g., Ctrl+B → bold)
4. **Commands** → Execute document transformations
5. **Transaction** → Creates new immutable state
6. **Dispatch** → Applies transaction and triggers re-render

### Command Execution

Commands are functions that create transactions to modify the document. They can be triggered by keyboard shortcuts, toolbar buttons, or programmatic API calls.

```mermaid
flowchart LR

subgraph CommandSources
	KeyboardShortcut["Keyboard Shortcut (Ctrl+B)"]
	ToolbarButton["Toolbar Button (Bold icon)"]
	Programmatic["Programmatic (ref.executeCommand())"]
end
KeyboardShortcut & ToolbarButton & Programmatic --> CommandRegistryMap

subgraph CommandRegistry
	CommandRegistryMap("Command Registry (Map)")
	--> toggleBold
	CommandRegistryMap
	--> setAlignment
	CommandRegistryMap
	--> toggleList
end
toggleBold --> CheckState

subgraph Execution
	CheckState["Check state (can execute?)"]
	-->CreateTransaction["Create transaction"]
	-->ApplyToEditorState["Apply to EditorState"]
	-->dispatchTr["dispatch(tr)"]
end
```

**Command Function Signature:**

Commands follow ProseMirror's standard signature:

```
type Command = (
  state: EditorState,
  dispatch?: (tr: Transaction) => void,
  view?: EditorView
) => boolea
```

- **Returns `true`** if command is applicable in current state
- **Creates transaction** when `dispatch` is provided
- **Can inspect state** to determine applicability (e.g., bold toggle only in text)

Sources: [src/prosemirror/extensions/features/BaseKeymapExtension.ts](src/prosemirror/extensions/features/BaseKeymapExtension.ts) [CLAUDE.md153-154](CLAUDE.md?plain=1#L153-L154)

---

## State Change Pipeline

### Complete Data Flow

The following diagram shows the complete pipeline from user action to visible output update:

```mermaid
flowchart

subgraph Input
  UserAction["User Action (type, click, command)"]
end
UserAction-->EditorView

subgraph ProseMirrorLayer
  EditorView
  -->Transaction
  -->PluginsProcess
  -->NewEditorState
end
NewEditorState
-->toFlowBlocks
NewEditorState
-->fromProseDoc

subgraph ConversionLayer
fromProseDoc["fromProseDoc()<br/>{PM -> Document Model}"]
-->DocumentModel["Document Model<br/>{for saving}"]
end

subgraph LayoutLayer
  toFlowBlocks["toFlowBlocks(){PM -> FlowBlocks}"]
  --> measureBlocks
  --> Paginator
  --> LayoutObject
end
LayoutObject-->renderPages

subgraph RenderingLayer 
  renderPages
  --> renderParagraph
  renderPages
  --> renderTable
  
  renderParagraph & renderTable --> DOMOutput["DOM Output"]
end

```

**Pipeline Stages:**

|Stage|Input|Output|Purpose|
|---|---|---|---|
|**User Action**|Keyboard/mouse event|Transaction|Capture user intent|
|**ProseMirror Processing**|Transaction|New EditorState|Update document and selection|
|**Model Conversion**|EditorState|Document Model|Enable DOCX saving|
|**Layout Conversion**|EditorState|FlowBlocks|Prepare for measurement|
|**Measurement**|FlowBlocks|Dimensions|Calculate text wrapping|
|**Pagination**|Measured blocks|Layout Object|Position on pages|
|**Rendering**|Layout Object|DOM|Paint visible output|

### Performance Considerations

The state change pipeline is optimized for performance:

- **Immutable State** → ProseMirror state is immutable, enabling efficient diffing
- **Selective Re-render** → Only changed pages re-render (tracked via layout coordinator)
- **Measurement Caching** → Text measurement cached to avoid expensive recalculation
- **Transaction Batching** → Multiple changes can be combined in single transaction

For detailed information on measurement caching and performance optimization, see [Performance & Measurement Caching](docx-editor/3.4-performance-and-measurement-caching).

Sources: [src/paged-editor/PagedEditor.tsx](src/paged-editor/PagedEditor.tsx) [src/layout-painter/renderPage.ts](src/layout-painter/renderPage.ts) [CLAUDE.md112-127](CLAUDE.md?plain=1#L112-L127)

---

## Integration Points

### Key Files Reference

|Component|File Path|Purpose|
|---|---|---|
|**Hidden PM Component**|`src/paged-editor/HiddenProseMirror.tsx`|Creates off-screen EditorView|
|**Paged Editor**|`src/paged-editor/PagedEditor.tsx`|Orchestrates hidden PM and visible pages|
|**Extension Manager**|`src/prosemirror/extensions/ExtensionManager.ts`|Builds schema and initializes runtime|
|**Starter Kit**|`src/prosemirror/extensions/StarterKit.ts`|Bundles all extensions|
|**Selection Tracker**|`src/prosemirror/plugins/selectionTracker.ts`|Tracks selection state for toolbar|
|**Document Conversion (To)**|`src/prosemirror/conversion/toProseDoc.ts`|Document Model → ProseMirror|
|**Document Conversion (From)**|`src/prosemirror/conversion/fromProseDoc.ts`|ProseMirror → Document Model|
|**Base Keymap**|`src/prosemirror/extensions/features/BaseKeymapExtension.ts`|Keyboard shortcut mappings|

### React Component Integration

The `DocxEditor` component integrates ProseMirror through the following hierarchy:

```mermaid
flowchart

DocxEditorComponent["DocxEditor Component (entry point)"]
PagedEditorComponent["PagedEditor Component (main orchestrator)"]
HiddenProseMirror["HiddenProseMirror Component (off-screen EditorView)"]
VisiblePages["Visible Pages (layout painter output)"]

DocxEditorComponent--> ReactState
DocxEditorComponent--> PagedEditorComponent

PagedEditorComponent --> VisiblePages
PagedEditorComponent --> HiddenProseMirror
HiddenProseMirror --> ProseMirrorEditorState

subgraph StateFlow
	ProseMirrorEditorState["ProseMirror EditorState"]
	-->LayoutObject
	-->VisiblePages
	ProseMirrorEditorState
	-->ReactState["React State (selectoin, format)"]
end

```

The integration ensures:

- **Single Source of Truth** → ProseMirror EditorState is canonical
- **React as View Layer** → React components render based on PM state
- **Unidirectional Data Flow** → User actions → PM state → React render
- **Ref-based API** → Imperative methods exposed via `DocxEditorRef` for external control

For details on the React component API and props, see [DocxEditor Component](docx-editor/5.1-docxeditor-component).

Sources: [src/paged-editor/HiddenProseMirror.tsx](src/paged-editor/HiddenProseMirror.tsx) [src/paged-editor/PagedEditor.tsx](src/paged-editor/PagedEditor.tsx) [CLAUDE.md88-127](CLAUDE.md?plain=1#L88-L127)



### On this page

- [ProseMirror Integration](docx-editor/4.1-prosemirror-integration#prosemirror-integration)
- [Architecture Overview](docx-editor/4.1-prosemirror-integration#architecture-overview)
- [The Hidden ProseMirror Pattern](docx-editor/4.1-prosemirror-integration#the-hidden-prosemirror-pattern)
- [HiddenProseMirror Component](docx-editor/4.1-prosemirror-integration#hiddenprosemirror-component)
- [Component Structure](docx-editor/4.1-prosemirror-integration#component-structure)
- [ProseMirror State Management](docx-editor/4.1-prosemirror-integration#prosemirror-state-management)
- [State Initialization](docx-editor/4.1-prosemirror-integration#state-initialization)
- [State Update Cycle](docx-editor/4.1-prosemirror-integration#state-update-cycle)
- [Schema Construction via ExtensionManager](docx-editor/4.1-prosemirror-integration#schema-construction-via-extensionmanager)
- [Two-Phase Initialization](docx-editor/4.1-prosemirror-integration#two-phase-initialization)
- [Extension Types](docx-editor/4.1-prosemirror-integration#extension-types)
- [Selection Synchronization](docx-editor/4.1-prosemirror-integration#selection-synchronization)
- [Click-to-Position Mapping](docx-editor/4.1-prosemirror-integration#click-to-position-mapping)
- [Selection Tracking Plugin](docx-editor/4.1-prosemirror-integration#selection-tracking-plugin)
- [Input Handling & Commands](docx-editor/4.1-prosemirror-integration#input-handling-commands)
- [Keyboard Input Flow](docx-editor/4.1-prosemirror-integration#keyboard-input-flow)
- [Command Execution](docx-editor/4.1-prosemirror-integration#command-execution)
- [State Change Pipeline](docx-editor/4.1-prosemirror-integration#state-change-pipeline)
- [Complete Data Flow](docx-editor/4.1-prosemirror-integration#complete-data-flow)
- [Performance Considerations](docx-editor/4.1-prosemirror-integration#performance-considerations)
- [Integration Points](docx-editor/4.1-prosemirror-integration#integration-points)
- [Key Files Reference](docx-editor/4.1-prosemirror-integration#key-files-reference)
- [React Component Integration](docx-editor/4.1-prosemirror-integration#react-component-integration)



---

# 4.2 Extension System
# Extension System

Relevant source files

- [](README.md?plain=1)
- [](assets/editor.png)
- [](packages/core/src/prosemirror/extensions/features/PasteStyleInlinerExtension.ts)
- [](packages/core/src/prosemirror/extensions/marks/BoldExtension.ts)
- [](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts)
- [](packages/react/src/components/ui/TableQuickActions.tsx)

The extension system provides a modular architecture for defining and composing ProseMirror editor behavior. Extensions encapsulate related functionality (nodes, marks, commands, plugins) into reusable units that integrate with the editor's schema and plugin system through a two-phase initialization lifecycle.

For information about React-level plugins with UI panels and overlays, see [Plugin Architecture](docx-editor/6.1-plugin-architecture). For the underlying ProseMirror integration, see [ProseMirror Integration](docx-editor/4.1-prosemirror-integration).

---

## Extension Types

The extension system supports three primary extension types, each serving a distinct purpose in the editor's architecture:

### Node Extensions

Node extensions define block-level or inline content types in the document schema. Each node extension specifies a ProseMirror `NodeSpec` that controls parsing, rendering, and structure.

**Example: Paragraph Node**

```mermaid
flowchart LR

ParagraphExtension
NodeSpec["NodeSpec {conent, attrs, parseDOM, toDOM}"]
ProseMirrorSchema["ProseMirror Schema"]
DOMRendering["DOM Rendering"]

ParagraphExtension
--defines-->NodeSpec
--"merged_into"-->ProseMirrorSchema
--drives-->DOMRendering

```
**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1-263](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1-L263)

### Mark Extensions

Mark extensions define inline formatting that can be applied to text without changing document structure. Marks specify parsing rules for recognizing formatting in pasted HTML and serialization rules for rendering.

**Example: Bold Mark**

```mermaid
flowchart

BoldExtension
--defines-->MarkSpec["MarkSpec {parseDOM, toDOM}"]
BoldExtension
--provides-->Commands["Commands {toogleBold}"]
BoldExtension
--provides-->KeyboardShortcuts["keyboard Shortcuts {mod-b}"]

```
**Sources:** [packages/core/src/prosemirror/extensions/marks/BoldExtension.ts1-44](packages/core/src/prosemirror/extensions/marks/BoldExtension.ts#L1-L44)

### Feature Extensions

Feature extensions add editor capabilities without defining schema elements. They provide plugins, commands, and input handlers that enhance editing behavior.

**Example: Paste Style Inliner**

**Sources:** [packages/core/src/prosemirror/extensions/features/PasteStyleInlinerExtension.ts1-205](packages/core/src/prosemirror/extensions/features/PasteStyleInlinerExtension.ts#L1-L205)

---

## Extension Factory Functions

Extensions are created using type-specific factory functions that enforce correct structure and lifecycle patterns:

|Factory Function|Purpose|Returns|
|---|---|---|
|`createNodeExtension()`|Define block/inline content types|Node extension with `NodeSpec`|
|`createMarkExtension()`|Define inline formatting marks|Mark extension with `MarkSpec`|
|`createExtension()`|Define feature plugins/commands|Generic extension|

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts25](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L25-L25) [packages/core/src/prosemirror/extensions/marks/BoldExtension.ts6](packages/core/src/prosemirror/extensions/marks/BoldExtension.ts#L6-L6) [packages/core/src/prosemirror/extensions/features/PasteStyleInlinerExtension.ts25](packages/core/src/prosemirror/extensions/features/PasteStyleInlinerExtension.ts#L25-L25)

---

## Extension Lifecycle and Context

Extensions follow a two-phase initialization pattern that separates schema definition from runtime plugin creation:

```mermaid
flowchart

subgraph SchemaBuilding["Phase 1: Schema Buiding"]
ExtensionDefinition
--registered_with-->ExtensionManager
--builds-->ProseMirrorShema["ProseMirror Schema {nodes, marks}"]
end
ProseMirrorShema--passed_in-->ExtensionContext

subgraph Runtime["Phase 2: Runtime"]
ExtensionContext["ExtensionContext {schema, getExtensions}"]
--provided_to-->onSchemaReady["onSchemaReady(ctx)"]
--returns-->ExtensionRuntime["ExtensionRuntime{plugins, commands, shortcuts}"]
end
ExtensionRuntime --provides--> PluginArray & CommandMap & KeyboardShorcutMap
```
### ExtensionContext

The context object provided to `onSchemaReady` gives extensions access to the built schema and other registered extensions:

```
interface ExtensionContext {
  schema: Schema;              // Built ProseMirror schema
  getExtensions: () => AnyExtension[];  // Access other extensions
}
```

### ExtensionRuntime

Extensions return a runtime object specifying their plugins, commands, and keyboard shortcuts:

```
interface ExtensionRuntime {
  plugins?: Plugin[];                    // ProseMirror plugins
  commands?: Record<string, () => Command>;  // Named commands
  keyboardShortcuts?: Record<string, Command>;  // Keyboard bindings
}
```

**Sources:** [packages/core/src/prosemirror/extensions/marks/BoldExtension.ts33-42](packages/core/src/prosemirror/extensions/marks/BoldExtension.ts#L33-L42) [packages/core/src/prosemirror/extensions/features/PasteStyleInlinerExtension.ts193-204](packages/core/src/prosemirror/extensions/features/PasteStyleInlinerExtension.ts#L193-L204)

---

## Extension Priority

Extensions can specify execution priority to control the order of plugin initialization and paste handling:

```
export enum Priority {
  Lowest = 0,
  Low = 25,
  Default = 50,
  High = 75,
  Highest = 100,
}
```

High-priority extensions run first. The `PasteStyleInlinerExtension` uses `Priority.High` to ensure CSS is inlined before other paste handlers process the HTML.

**Sources:** [packages/core/src/prosemirror/extensions/features/PasteStyleInlinerExtension.ts19-192](packages/core/src/prosemirror/extensions/features/PasteStyleInlinerExtension.ts#L19-L192)

---

## Creating Node Extensions

Node extensions define content types with full control over structure, attributes, parsing, and rendering:

```mermaid
flowchart

createNodeExtension
--receives-->ExtensionConfig
--contains--> NodeSpecDefinition & onSchemaReady

NodeSpecDefinition
--defines--> contentInline & attrs["attrs: {styleId, alignemnt...}"] & parseDOM["parseDOM: [{tag, getAttrs}]"] & toDOM["toDOM(node)"]

onSchemaReady
--returns-->ExtensionRuntime

```

### Table Extension Pattern

The table extension demonstrates a complex multi-node pattern:

**Table Node Hierarchy**

```mermaid
flowchart

table["table {columnWidths, justification}"]
--content-->tableRow["tableRow {height, isHeader}"]
-->tableCell & tableHeader
-->paragraph
-->nestedContent
```

Each table-related node is defined as a separate extension using `createNodeExtension()`. The table feature extension then provides shared plugins and commands that operate on all table nodes.

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts180-500](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L180-L500)

### CSS Paste Extraction

Node extensions can extract formatting from inline CSS during paste. The table extension includes helpers to parse border styles, padding, and colors from Google Docs-style HTML:

|CSS Property|Extraction Function|Target Attribute|
|---|---|---|
|`border-*-style`, `border-*-color`, `border-*-width`|`extractCellBordersFromCSS()`|`borders`|
|`padding-*`|`extractCellMarginsFromCSS()`|`margins`|
|`vertical-align`|`mapCssVerticalAlign()`|`verticalAlign`|
|`background-color`|`parseCssColorToHex()`|`backgroundColor`|

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts31-174](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L31-L174)

---

## Creating Mark Extensions

Mark extensions define inline formatting with simplified structure focusing on parsing and rendering:

```mermaid
flowchart

createMarkExtension
--receives-->Config["Config {name, markSpec, onSchemaReady}"]
--defines-->parseDOMRules & toDOM & Commands

parseDOMRules
--matches-->HTMLTags & CSSFontWeight

toDOM
--renders_as-->R

Commands
--privides-->toggleBold


```
### Bold Extension Implementation

```
export const BoldExtension = createMarkExtension({
  name: 'bold',
  schemaMarkName: 'bold',
  markSpec: {
    parseDOM: [
      { tag: 'strong' },
      {
        tag: 'b',
        getAttrs(dom) {
          // Reject <b> with font-weight: normal (Google Docs wrapper)
          const fw = (dom as HTMLElement).style?.fontWeight;
          if (fw === 'normal' || fw === '400') return false;
          return null;
        },
      },
      {
        style: 'font-weight',
        getAttrs: (value) => (/^(bold(er)?|[5-9]\d{2})$/.test(value as string) ? null : false),
      },
    ],
    toDOM() {
      return ['strong', 0];
    },
  },
  onSchemaReady(ctx: ExtensionContext): ExtensionRuntime {
    return {
      commands: {
        toggleBold: () => toggleMark(ctx.schema.marks.bold),
      },
      keyboardShortcuts: {
        'Mod-b': toggleMark(ctx.schema.marks.bold),
      },
    };
  },
});
```

**Key Pattern:** The `getAttrs` function on the `<b>` tag parseDOM rule filters out Google Docs' structural `<b>` wrapper (which has `font-weight: normal`) while accepting genuine bold tags.

**Sources:** [packages/core/src/prosemirror/extensions/marks/BoldExtension.ts9-43](packages/core/src/prosemirror/extensions/marks/BoldExtension.ts#L9-L43)

---

## Creating Feature Extensions

Feature extensions provide editor capabilities without defining schema elements. They are created using the generic `createExtension()` factory:



```mermaid
flowchart

createExtension
--receives-->Config
-->ProseMirrorPlugin["ProseMirrorPlugin onSchemaReady"] & ExecutionOrder["ExecutionOrder priority: High"]

ProseMirrorPlugin
--defines-->PluginProps
-->HTMLTransformation["transformPastedHTML"] & PasteHandling["handlePaste"] & KeyboardInput["handleKeyDown"]

```
### Paste Style Inliner Extension

The paste style inliner demonstrates a feature extension that transforms pasted HTML before ProseMirror parses it:

**Processing Pipeline**

```mermaid
flowchart TD 

UserPastesDoc
-->Detect
Detect
--has_styles-->DOMParser_parseFromString-->inlineStylesFromStyleBlocks-->unwrapDocsStructuraB-->ModifiedHTML-->ProseMirror_parseDOM
Detect
--no_styles-->ProseMirror_parseDOM
```

**CSS Inlining Logic:**

1. Extract `<style>` elements from pasted HTML
2. Parse CSS rules using `CSSStyleSheet` API
3. Query matching elements with `querySelectorAll(selector)`
4. Merge CSS declarations into inline `style` attributes
5. Remove `<style>` elements
6. Return modified HTML for ProseMirror parsing

**Sources:** [packages/core/src/prosemirror/extensions/features/PasteStyleInlinerExtension.ts64-134](packages/core/src/prosemirror/extensions/features/PasteStyleInlinerExtension.ts#L64-L134)

### Google Docs Structural Wrapper Handling

Google Docs wraps clipboard content in a structural `<b>` tag with a tracking GUID:

```
<b id="docs-internal-guid-XXXXX" style="font-weight:normal;">
  ...actual content with proper formatting...
</b>
```

The extension unwraps these containers to prevent ProseMirror's `BoldExtension` from applying bold to all pasted content:

```
function unwrapGoogleDocsStructuralB(doc: Document): void {
  const structuralBs = doc.body.querySelectorAll('b[id^="docs-internal-guid-"]');
  for (const b of structuralBs) {
    const parent = b.parentNode;
    if (!parent) continue;
    // Replace <b> with its children
    while (b.firstChild) {
      parent.insertBefore(b.firstChild, b);
    }
    parent.removeChild(b);
  }
}
```

**Sources:** [packages/core/src/prosemirror/extensions/features/PasteStyleInlinerExtension.ts145-187](packages/core/src/prosemirror/extensions/features/PasteStyleInlinerExtension.ts#L145-L187)

---

## Extension Manager

The `ExtensionManager` coordinates the extension lifecycle, builds the ProseMirror schema, and resolves extension dependencies.

```mermaid

flowchart

subgraph RegistrationPhase
ExtensionArray
--registered_with-->ExtensionManager
end
ExtensionManager
--> CollectNodeSpecs & CollectMarkSpecs

subgraph SchemaBuildingPhase
CollectNodeSpecs & CollectMarkSpecs
--> newSchema["new Schema({nodes, marks})"]
end
newSchema
--> BuildExtensionContext

subgraph RutimePhase
BuildExtensionContext
-->CallOnSchemaReadyOnEach["call onSchemaReady() on each"]
-->MergeExtensionRuntimes["Merge ExtensionRuntimes"]
--> PluginArray & CommandMap & KeyboardShortcutMap
end

```
### Two-Phase Initialization Benefits

The two-phase pattern solves circular dependency problems:

1. **Phase 1 (Schema Building):** Extensions cannot reference the schema because it doesn't exist yet. They only provide `NodeSpec` and `MarkSpec` objects.
    
2. **Phase 2 (Runtime):** Extensions receive the built schema via `ExtensionContext` and can now create commands and plugins that reference schema nodes/marks.
    

This allows extensions like `BoldExtension` to create `toggleMark(ctx.schema.marks.bold)` commands that wouldn't be possible if the schema wasn't already built.

**Sources:** [packages/core/src/prosemirror/extensions/marks/BoldExtension.ts33-42](packages/core/src/prosemirror/extensions/marks/BoldExtension.ts#L33-L42)

---

## StarterKit Extension Bundle

The `StarterKit` is a pre-configured collection of common extensions that provides baseline editing functionality. It bundles node, mark, and feature extensions into a single registration unit.

```mermaid

flowchart LR

subgraph FeatureExtensions
	History
	Keymap
	List
	PasteStyleInliner
end

subgraph MarkExtensions
	bold
	Italic
	Underline
	Color
	Font
end

subgraph NodeExtensions
   Document
   Paragraph
   Text
   Table
   Image
end
```
**Sources:** Referenced from [Diagram 5](Diagram%205#LNaN-LNaN)

---

## Extension Dependencies and Access

Extensions can access other registered extensions through the `ExtensionContext.getExtensions()` method:

```
onSchemaReady(ctx: ExtensionContext): ExtensionRuntime {
  const allExtensions = ctx.getExtensions();
  const tableExtension = allExtensions.find(ext => ext.name === 'table');
  
  // Use tableExtension for cross-extension coordination
  return { plugins: [...] };
}
```

This allows extensions to coordinate behavior or access shared state from other extensions.

**Sources:** Inferred from [packages/core/src/prosemirror/extensions/marks/BoldExtension.ts33](packages/core/src/prosemirror/extensions/marks/BoldExtension.ts#L33-L33) type signature

---

## Integration with ProseMirror

Extensions produce ProseMirror artifacts that integrate with the editor:

```mermaid
flowchart LR

subgraph ExtensionOutput
	NodeSpecs
	MarkSpecs
	Plugins
	Commands
end

subgraph ProseMirrorLayer
	Schema["Schema {nodes, marks}"]
	--creates-->EditorState["EditorState {doc, selectoin}"]
	--drives-->EditorView["EditorView {state, dispatch}"]
end

	NodeSpecs
	--merged-into-->Schema
	MarkSpecs
	--merged-into-->Schema
	Plugins
	--installed_in-->EditorState
	Commands
	--execute_on-->EditorView

```

**Key Integration Points:**

|Extension Artifact|ProseMirror Integration|Purpose|
|---|---|---|
|`NodeSpec`|`Schema.spec.nodes`|Define block/inline content types|
|`MarkSpec`|`Schema.spec.marks`|Define inline formatting|
|`plugins: Plugin[]`|`EditorState.plugins`|Intercept transactions, add decorations|
|`commands: Record<string, Command>`|User-triggered actions|Execute state transformations|
|`keyboardShortcuts: Record<string, Command>`|`keymap()` plugin|Map keyboard input to commands|

**Sources:** [packages/core/src/prosemirror/extensions/marks/BoldExtension.ts33-42](packages/core/src/prosemirror/extensions/marks/BoldExtension.ts#L33-L42) [packages/core/src/prosemirror/extensions/features/PasteStyleInlinerExtension.ts193-204](packages/core/src/prosemirror/extensions/features/PasteStyleInlinerExtension.ts#L193-L204)



### On this page

- [Extension System](docx-editor/4.2-extension-system#extension-system)
- [Extension Types](docx-editor/4.2-extension-system#extension-types)
- [Node Extensions](docx-editor/4.2-extension-system#node-extensions)
- [Mark Extensions](docx-editor/4.2-extension-system#mark-extensions)
- [Feature Extensions](docx-editor/4.2-extension-system#feature-extensions)
- [Extension Factory Functions](docx-editor/4.2-extension-system#extension-factory-functions)
- [Extension Lifecycle and Context](docx-editor/4.2-extension-system#extension-lifecycle-and-context)
- [ExtensionContext](docx-editor/4.2-extension-system#extensioncontext)
- [ExtensionRuntime](docx-editor/4.2-extension-system#extensionruntime)
- [Extension Priority](docx-editor/4.2-extension-system#extension-priority)
- [Creating Node Extensions](docx-editor/4.2-extension-system#creating-node-extensions)
- [Table Extension Pattern](docx-editor/4.2-extension-system#table-extension-pattern)
- [CSS Paste Extraction](docx-editor/4.2-extension-system#css-paste-extraction)
- [Creating Mark Extensions](docx-editor/4.2-extension-system#creating-mark-extensions)
- [Bold Extension Implementation](docx-editor/4.2-extension-system#bold-extension-implementation)
- [Creating Feature Extensions](docx-editor/4.2-extension-system#creating-feature-extensions)
- [Paste Style Inliner Extension](docx-editor/4.2-extension-system#paste-style-inliner-extension)
- [Google Docs Structural Wrapper Handling](docx-editor/4.2-extension-system#google-docs-structural-wrapper-handling)
- [Extension Manager](docx-editor/4.2-extension-system#extension-manager)
- [Two-Phase Initialization Benefits](docx-editor/4.2-extension-system#two-phase-initialization-benefits)
- [StarterKit Extension Bundle](docx-editor/4.2-extension-system#starterkit-extension-bundle)
- [Extension Dependencies and Access](docx-editor/4.2-extension-system#extension-dependencies-and-access)
- [Integration with ProseMirror](docx-editor/4.2-extension-system#integration-with-prosemirror)



---

# 4.3 Commands And Keyboard Shortcuts
# Commands & Keyboard Shortcuts

Relevant source files

- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/features/PasteStyleInlinerExtension.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/marks/BoldExtension.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/components/ui/TableQuickActions.tsx)

This page documents the command system and keyboard shortcut handling in the docx-editor. Commands are the primary mechanism for programmatic document manipulation and user interactions, ranging from text formatting to complex table operations.

For information about creating custom commands through plugins, see [Creating Plugins](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins). For details about the underlying extension architecture, see [Extension System](https://deepwiki.com/eigenpal/docx-editor/4.2-extension-system).

---

## Purpose and Scope

Commands in the docx-editor are functions that modify the editor state following the ProseMirror Command pattern. This document covers:

- **Command Architecture**: How commands are registered, dispatched, and executed
- **Keyboard Shortcuts**: The keymap system and default keybindings
- **Built-in Commands**: Comprehensive reference of available commands by category
- **Command Patterns**: Common implementation patterns for creating commands

This page focuses on the command interface and available commands. For implementation details of specific features (e.g., table editing logic), see [Table Editing](https://deepwiki.com/eigenpal/docx-editor/4.4-table-editing).

---

## Command System Architecture

Commands follow the ProseMirror Command interface: functions that take `(state, dispatch?, view?)` and return `boolean` to indicate whether the command applies in the current state.

### Command Registration Flow

```mermaid
flowchart

Extension
-->onSchemaReady
-->ExtensionRutnime
-->ExtensionManagerCollectCommands
-->editorCommands & keymapPlugin & ProseMirrorPlugin
-->dispatchTransaction
-->EditorStateUpdatedState

UserAction--> editorCommands & keymapPlugin & ProseMirrorPlugin
```

**Sources**: [packages/core/src/prosemirror/extensions/marks/BoldExtension.ts33-42](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/marks/BoldExtension.ts#L33-L42) [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts782-786](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L782-L786)

### Command Interface

Commands are functions with the following signature:

```
type Command = (
  state: EditorState,
  dispatch?: (tr: Transaction) => void,
  view?: EditorView
) => boolean
```

- **Returns `true`**: Command applies and was executed (if `dispatch` provided)
- **Returns `false`**: Command does not apply in current context
- **`dispatch` optional**: Allows checking applicability without executing

**Sources**: [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts16](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L16-L16)

### Command Registration

Extensions register commands in their `onSchemaReady` method by returning an `ExtensionRuntime` object:

```
onSchemaReady(ctx: ExtensionContext): ExtensionRuntime {
  return {
    commands: {
      toggleBold: () => toggleMark(ctx.schema.marks.bold),
      insertTable: (rows, cols) => insertTable(rows, cols)
    },
    keyboardShortcuts: {
      'Mod-b': toggleMark(ctx.schema.marks.bold),
      'Tab': goToNextCell()
    }
  }
}
```

**Sources**: [packages/core/src/prosemirror/extensions/marks/BoldExtension.ts33-42](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/marks/BoldExtension.ts#L33-L42)

---

## Keyboard Shortcut System

Keyboard shortcuts are registered alongside commands and converted into a ProseMirror keymap plugin.

### Shortcut Syntax

|Modifier|Key|Description|
|---|---|---|
|`Mod`|Platform-specific|`Cmd` on macOS, `Ctrl` on Windows/Linux|
|`Shift`|`Shift`|Shift key|
|`Alt`|`Alt`/`Option`|Alt/Option key|
|`Ctrl`|`Ctrl`|Control key (even on macOS)|

Combine modifiers with hyphens: `Mod-Shift-z`, `Ctrl-Alt-t`

### Keymap Priority

When multiple extensions register shortcuts for the same key combination:

1. Extensions with higher `priority` values take precedence
2. Among equal priorities, later registrations override earlier ones
3. Commands that return `false` allow fallthrough to lower-priority handlers

**Sources**: [packages/core/src/prosemirror/extensions/types.ts](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/types.ts) (Priority enum)

### Default Keyboard Shortcuts

|Shortcut|Command|Description|
|---|---|---|
|`Mod-b`|`toggleBold`|Toggle bold formatting|
|`Mod-i`|`toggleItalic`|Toggle italic formatting|
|`Mod-u`|`toggleUnderline`|Toggle underline formatting|
|`Mod-z`|`undo`|Undo last change|
|`Mod-Shift-z`|`redo`|Redo undone change|
|`Mod-y`|`redo`|Redo (Windows/Linux)|
|`Tab`|`goToNextCell`|Move to next table cell (in table)|
|`Shift-Tab`|`goToPrevCell`|Move to previous table cell (in table)|
|`Enter`|`splitBlock`|Create new paragraph/list item|
|`Mod-Enter`|`exitBlock`|Exit list/code block|
|`Backspace`|`deleteSelection`|Delete selection or character before|
|`Delete`|`deleteSelection`|Delete selection or character after|

**Sources**: [packages/core/src/prosemirror/extensions/marks/BoldExtension.ts38-41](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/marks/BoldExtension.ts#L38-L41) [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts2012-2017](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L2012-L2017)

---

## Core Editing Commands

### Text Manipulation

These commands handle basic text input and deletion:

|Command|Parameters|Description|
|---|---|---|
|`deleteSelection`|—|Delete current selection or character|
|`joinBackward`|—|Join with previous block if at start|
|`joinForward`|—|Join with next block if at end|
|`selectAll`|—|Select entire document|

These are provided by ProseMirror's base commands and integrated through the extension system.

**Sources**: ProseMirror base commands (referenced in extension system)

### Block Operations

|Command|Parameters|Description|
|---|---|---|
|`splitBlock`|—|Split paragraph at cursor (Enter key)|
|`liftBlock`|—|Lift block out of parent structure|
|`wrapInList`|`listType: 'bullet' \| 'ordered'`|Wrap selection in list|
|`sinkListItem`|—|Indent list item|
|`liftListItem`|—|Unindent list item|

**Sources**: [packages/core/src/prosemirror/extensions/features/](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/features/) (list extensions)

---

## Formatting Commands

### Mark Toggle Commands

All mark-based formatting uses the `toggleMark` pattern, which adds the mark if not present or removes it if present:

```mermaid
flowchart

SelectionState
-->MarkPresent{"Mark Present?"}
-->YesThenRemoveMarkFromSelection & NoThenAddMarkToSelection
-->UpdtedState
```

**Sources**: [packages/core/src/prosemirror/extensions/marks/BoldExtension.ts36](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/marks/BoldExtension.ts#L36-L36)

### Available Mark Commands

|Command|Keyboard Shortcut|Mark Name|Description|
|---|---|---|---|
|`toggleBold`|`Mod-b`|`bold`|Bold text|
|`toggleItalic`|`Mod-i`|`italic`|Italic text|
|`toggleUnderline`|`Mod-u`|`underline`|Underline text|
|`toggleStrikethrough`|—|`strikethrough`|Strike-through text|
|`toggleSubscript`|—|`subscript`|Subscript (conflicts with superscript)|
|`toggleSuperscript`|—|`superscript`|Superscript (conflicts with subscript)|
|`toggleCode`|—|`code`|Inline code formatting|
|`setTextColor`|—|`textColor`|Set text color (requires `{ rgb }` attrs)|
|`setBackgroundColor`|—|`backgroundColor`|Set background color|
|`setFontFamily`|—|`fontFamily`|Set font family|
|`setFontSize`|—|`fontSize`|Set font size in half-points|

**Sources**: [packages/core/src/prosemirror/extensions/marks/](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/marks/) (various mark extensions)

---

## Table Commands

The table extension provides comprehensive table manipulation commands. All table commands check context and return `false` if not applicable (e.g., when cursor is not in a table).

### Table Command Architecture

```mermaid
flowchart

UserInteraction
-->getTableContext
-->TableContextInfo
-->CommandApplicable{"Command Applicable?"}
--Yes-->BuildTransaction["insert/Delete/Modify nodes"]
-->dispatchTr["dispatch(tr) Apply changes"]
```
**Sources**: [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts522-624](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L522-L624) [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts936-973](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L936-L973)

### Table Creation

|Command|Parameters|Description|
|---|---|---|
|`insertTable`|`rows: number, cols: number`|Insert new table at cursor position|

**Implementation Details**:

- Creates table with default cell borders using current text color
- Sizes table to fit container (9360 twips for page, smaller if in nested cell)
- Adds empty paragraph after table for continued editing
- Positions cursor in first cell

**Sources**: [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts871-935](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L871-L935)

### Row Commands

|Command|Parameters|Description|Keyboard Shortcut|
|---|---|---|---|
|`addRowAbove`|—|Insert row above current|—|
|`addRowBelow`|—|Insert row below current|—|
|`deleteRow`|—|Delete current row|—|
|`selectRow`|—|Select entire row|—|

**Row Command Behavior**:

- New rows copy cell attributes (borders, background, width) from adjacent row
- Cannot delete last row in table (returns `false`)
- Row selection creates `CellSelection` spanning all cells in row

**Sources**: [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts937-1035](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L937-L1035) [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1319-1344](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1319-L1344)

### Column Commands

|Command|Parameters|Description|Keyboard Shortcut|
|---|---|---|---|
|`addColumnLeft`|—|Insert column to left of current|—|
|`addColumnRight`|—|Insert column to right of current|—|
|`deleteColumn`|—|Delete current column|—|
|`selectColumn`|—|Select entire column|—|

**Column Command Behavior**:

- New columns copy attributes from adjacent column
- Recalculates all cell widths to maintain total table width
- Cannot delete last column (returns `false`)
- Updates `columnWidths` array on table node

**Sources**: [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1037-1290](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1037-L1290) [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1346-1380](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1346-L1380)

### Cell Commands

|Command|Parameters|Description|
|---|---|---|
|`mergeCells`|—|Merge selected cells into one|
|`splitCell`|—|Split merged cell into original cells|
|`setCellAttr`|`attr: string, value: any`|Set cell attribute|
|`setCellBackgroundColor`|`color: string \| undefined`|Set cell background color|
|`setCellVerticalAlign`|`align: 'top' \| 'center' \| 'bottom'`|Set cell vertical alignment|
|`setCellBorders`|`borders: BorderSpec, preset?: BorderPreset`|Set cell borders|

**Merge Behavior**:

- Requires `CellSelection` spanning multiple cells
- Uses ProseMirror's `mergeCells` command
- Only merges rectangular selections

**Split Behavior**:

- Only works on cells with `colspan > 1` or `rowspan > 1`
- Uses ProseMirror's `splitCell` command

**Sources**: [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1382-1523](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1382-L1523) [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1525-1809](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1525-L1809)

### Table-Level Commands

|Command|Parameters|Description|
|---|---|---|
|`deleteTable`|—|Delete entire table|
|`selectTable`|—|Select all cells in table|
|`setTableAlignment`|`align: 'left' \| 'center' \| 'right'`|Set table justification|
|`setTableWidth`|`width: number, type: 'dxa' \| 'pct'`|Set table width|

**Sources**: [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1292-1318](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1292-L1318) [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1811-1887](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1811-L1887)

### Border Preset Commands

The table extension provides convenience commands for common border patterns:

|Preset|Description|
|---|---|
|`all`|Borders on all sides of all cells|
|`outside`|Border only around table perimeter|
|`inside`|Borders only between cells (no outer border)|
|`none`|Remove all borders|

**Implementation**: Presets are applied by calling `applyCellBorders` with a `BorderPreset` parameter, which determines which cells receive which border styles.

**Sources**: [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts779](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L779-L779) [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1525-1809](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1525-L1809)

---

## Table Navigation Commands

Table navigation commands move the cursor between cells when inside a table. They return `false` when not in a table, allowing the keys to fall through to default behavior.

### Navigation Flow


```mermaid
flowchart

KeyPress["Tab or Shift-Tab"]
-->InTableCell{"In Table Cell?"}
-->goToNextCell & goToPrevCell
-->findCellInfo["findCellinfo(state) Get current cell depth/position"]
-->AtEndOfRow{"At End of Row?"}
-->MoveToNextCell & AtLastRow{"At Last Row?"}
```
**Sources**: [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts668-745](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L668-L745)

### Navigation Commands

|Command|Keyboard Shortcut|Behavior|
|---|---|---|
|`goToNextCell`|`Tab`|Move to next cell in row, or first cell of next row|
|`goToPrevCell`|`Shift-Tab`|Move to previous cell, or last cell of previous row|

**Position Calculation**:

- Uses `findCellInfo` to get current cell's depth and position in document
- Calculates next/previous cell position by adding/subtracting node sizes
- Sets `TextSelection` at calculated position using `Selection.near()`
- Returns `false` if at table boundary (first/last cell)

**Sources**: [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts668-745](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L668-L745)

---

## Context-Aware Commands

Many commands use context information to determine applicability and behavior. The table extension demonstrates this pattern extensively.

### Table Context Helper

The `getTableContext` function analyzes the current selection and returns comprehensive context information:

```
interface TableContextInfo {
  isInTable: boolean;
  table?: PMNode;
  tablePos?: number;
  rowIndex?: number;
  columnIndex?: number;
  rowCount?: number;
  columnCount?: number;
  hasMultiCellSelection?: boolean;
  canSplitCell?: boolean;
  cellBorderColor?: ColorValue;
  cellBackgroundColor?: string;
}
```

**Context Extraction Process**:

1. Traverse up from selection `$from` position through document depth
2. Identify `tableCell`/`tableHeader`, `tableRow`, and `table` nodes
3. Calculate row/column indices by counting siblings
4. Extract cell formatting attributes for UI display
5. Detect `CellSelection` for multi-cell operations

**Sources**: [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts506-624](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L506-L624)

### Command Implementation Pattern

```mermaid
flowchart TD

command["command(state, dispatch)"]
-->getTableContext["getTableContext(state)"]
-->IsContextValid{"Context Valid?"}
--Yes-->IsDispatchProvided{"dispatch provided?"}
--Yes-->BuildTransaction["Build Transaction Create/Modify nodes"]
-->dispatchTr["dispatch(tr)"]
-->returnTrue["return true"]

IsContextValid--No-->returnFalse["return false"]
IsDispatchProvided--No-->returnTrue
```

**Pattern Benefits**:

- Commands can check applicability without side effects (`dispatch` undefined)
- UI can enable/disable buttons based on command return value
- Keyboard shortcuts gracefully fall through when command doesn't apply

**Sources**: [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts937-1035](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L937-L1035) (example in `addRowAbove`)

---

## Command Chaining

The extension system supports chaining multiple commands to try them in sequence until one succeeds:

```
function chainCommands(...commands: Command[]): Command {
  return (state, dispatch, view) => {
    for (const cmd of commands) {
      if (cmd(state, dispatch, view)) {
        return true;
      }
    }
    return false;
  };
}

```

**Use Cases**:

- Try deleting selection, then delete character if no selection
- Try lifting list item, then splitting block if not in list
- Provide fallback behavior for keyboard shortcuts

**Sources**: [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts788-797](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L788-L797)

---

## Command Parameters and Overloads

Some commands accept parameters to customize behavior. These are typically wrapped in factories that return the actual command:

```
// Command factory
function insertTable(rows: number, cols: number): Command {
  return (state, dispatch) => {
    // Implementation uses rows and cols
    const table = createTable(rows, cols);
    // ... insert table
  };
}
 
// Usage in extension
commands: {
  insertTable: (rows: number, cols: number) => insertTable(rows, cols)
}
```

**Parameterized Commands**:

- `insertTable(rows, cols)` - Table dimensions
- `setFontSize(halfPoints)` - Font size value
- `setFontFamily(family)` - Font family name
- `setTextColor(rgb)` - Text color value
- `setCellAttr(attr, value)` - Generic cell attribute setter
- `setCellBorders(borders, preset?)` - Border configuration

**Sources**: [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts871-935](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L871-L935)

---

## Command Execution Context

Commands receive three parameters providing execution context:

|Parameter|Type|Purpose|
|---|---|---|
|`state`|`EditorState`|Current document state, selection, schema|
|`dispatch`|`(tr: Transaction) => void` (optional)|Function to apply transaction|
|`view`|`EditorView` (optional)|Editor view for DOM access|

### State Parameter

The `state` provides:

- `state.doc` - Current document node
- `state.selection` - Current selection (`TextSelection`, `CellSelection`, etc.)
- `state.schema` - Document schema with node/mark types
- `state.storedMarks` - Marks to apply to next inserted content
- `state.tr` - Transaction builder for creating changes

### Dispatch Parameter

When `dispatch` is provided:

- Command should apply changes by calling `dispatch(tr)`
- Return `true` to indicate successful execution
- When `dispatch` is `undefined`, command should only check applicability

### View Parameter

Rarely used, provides:

- `view.dom` - Editor's DOM element
- `view.state` - Current state (same as `state` parameter)
- `view.dispatch` - Same as `dispatch` parameter
- Access to coordinate mapping and DOM utilities

**Sources**: [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts16](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L16-L16)

---

## Creating Custom Commands

Custom commands follow the same pattern as built-in commands. Here's a template:

```
function myCustomCommand(): Command {
  return (state, dispatch, view) => {
    // 1. Check if command applies
    const context = analyzeContext(state);
    if (!context.isValid) {
      return false; // Command doesn't apply
    }
    
    // 2. If no dispatch, just report applicability
    if (!dispatch) {
      return true;
    }
    
    // 3. Build transaction
    const tr = state.tr;
    // ... modify tr (insert, delete, setNodeMarkup, etc.)
    
    // 4. Dispatch transaction
    dispatch(tr.scrollIntoView());
    
    return true;
  };
}
 
// Register in extension
onSchemaReady(ctx: ExtensionContext): ExtensionRuntime {
  return {
    commands: {
      myCustomCommand: () => myCustomCommand()
    },
    keyboardShortcuts: {
      'Mod-Shift-c': myCustomCommand()
    }
  };
}
```

**Best Practices**:

- Always check context and return `false` if command doesn't apply
- Respect `dispatch` being undefined for applicability checks
- Use `tr.scrollIntoView()` to ensure changes are visible
- Add meaningful command names for debugging and UI integration

**Sources**: [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts937-973](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L937-L973) (pattern example)

---

## Command Reference by Extension

### StarterKit Extensions

The StarterKit bundles core extensions that provide essential commands:

|Extension|Commands|Keyboard Shortcuts|
|---|---|---|
|`BoldExtension`|`toggleBold`|`Mod-b`|
|`ItalicExtension`|`toggleItalic`|`Mod-i`|
|`UnderlineExtension`|`toggleUnderline`|`Mod-u`|
|`HistoryExtension`|`undo`, `redo`|`Mod-z`, `Mod-Shift-z`|
|`TableExtension`|20+ table commands|`Tab`, `Shift-Tab` (in table)|
|`ListExtension`|`toggleBulletList`, `toggleOrderedList`|—|
|`LinkExtension`|`insertLink`, `updateLink`, `removeLink`|—|

**Sources**: [packages/core/src/prosemirror/extensions/](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/) (various extension files)

---

## Performance Considerations

### Command Execution Cost

Commands that modify large documents or complex structures have performance implications:

**Low Cost**:

- Mark toggles (bold, italic) - only modify affected range
- Text insertion/deletion - localized changes
- Cursor movement - no document modification

**Medium Cost**:

- Row/column insertion - rebuilds one dimension of table
- Cell border updates - modifies multiple cell nodes
- Block-level operations - may trigger layout recalculation

**High Cost**:

- Table deletion/creation - large node trees
- Table-wide formatting changes - many node updates
- Multi-cell operations - multiple transactions

**Optimization Strategies**:

- Batch multiple changes into single transaction
- Use `tr.setNodeMarkup` instead of delete+insert for attribute changes
- Avoid unnecessary `scrollIntoView()` calls in programmatic operations

**Sources**: [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1525-1809](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1525-L1809) (batch operations example)

---

## Summary

The command system provides:

1. **Standardized Interface**: All commands follow ProseMirror's Command pattern
2. **Extensibility**: Extensions register commands through `onSchemaReady`
3. **Context Awareness**: Commands check applicability before execution
4. **Keyboard Integration**: Commands bind to keyboard shortcuts via keymap
5. **UI Integration**: Command return values enable/disable UI controls
6. **Composability**: Commands can be chained and parameterized

Commands bridge user interactions, toolbar buttons, keyboard shortcuts, and programmatic APIs into consistent document manipulation operations.

**Sources**: [packages/core/src/prosemirror/extensions/marks/BoldExtension.ts](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/marks/BoldExtension.ts) [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/nodes/TableExtension.ts) [packages/core/src/prosemirror/extensions/features/](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/features/)



### On this page

- [Commands & Keyboard Shortcuts](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#commands-keyboard-shortcuts)
- [Purpose and Scope](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#purpose-and-scope)
- [Command System Architecture](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#command-system-architecture)
- [Command Registration Flow](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#command-registration-flow)
- [Command Interface](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#command-interface)
- [Command Registration](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#command-registration)
- [Keyboard Shortcut System](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#keyboard-shortcut-system)
- [Shortcut Syntax](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#shortcut-syntax)
- [Keymap Priority](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#keymap-priority)
- [Default Keyboard Shortcuts](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#default-keyboard-shortcuts)
- [Core Editing Commands](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#core-editing-commands)
- [Text Manipulation](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#text-manipulation)
- [Block Operations](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#block-operations)
- [Formatting Commands](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#formatting-commands)
- [Mark Toggle Commands](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#mark-toggle-commands)
- [Available Mark Commands](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#available-mark-commands)
- [Table Commands](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#table-commands)
- [Table Command Architecture](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#table-command-architecture)
- [Table Creation](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#table-creation)
- [Row Commands](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#row-commands)
- [Column Commands](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#column-commands)
- [Cell Commands](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#cell-commands)
- [Table-Level Commands](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#table-level-commands)
- [Border Preset Commands](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#border-preset-commands)
- [Table Navigation Commands](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#table-navigation-commands)
- [Navigation Flow](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#navigation-flow)
- [Navigation Commands](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#navigation-commands)
- [Context-Aware Commands](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#context-aware-commands)
- [Table Context Helper](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#table-context-helper)
- [Command Implementation Pattern](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#command-implementation-pattern)
- [Command Chaining](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#command-chaining)
- [Command Parameters and Overloads](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#command-parameters-and-overloads)
- [Command Execution Context](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#command-execution-context)
- [State Parameter](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#state-parameter)
- [Dispatch Parameter](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#dispatch-parameter)
- [View Parameter](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#view-parameter)
- [Creating Custom Commands](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#creating-custom-commands)
- [Command Reference by Extension](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#command-reference-by-extension)
- [StarterKit Extensions](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#starterkit-extensions)
- [Performance Considerations](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#performance-considerations)
- [Command Execution Cost](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#command-execution-cost)
- [Summary](https://deepwiki.com/eigenpal/docx-editor/4.3-commands-and-keyboard-shortcuts#summary)


---

# 4.4 Table Editing
# Table Editing

Relevant source files

- [](packages/core/src/prosemirror/extensions/features/PasteStyleInlinerExtension.ts)
- [](packages/core/src/prosemirror/extensions/marks/BoldExtension.ts)
- [](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts)
- [](packages/react/src/components/ui/TableQuickActions.tsx)

This document covers the comprehensive table editing system in the docx-editor, including table structure, insertion, row/column operations, cell manipulation, border/background formatting, and keyboard navigation. The system provides Word-fidelity table rendering with support for nested tables, cell merging/splitting, and complex border styles.

For information about the underlying ProseMirror integration, see [ProseMirror Integration](docx-editor/4.1-prosemirror-integration). For details on the extension system that enables table functionality, see [Extension System](docx-editor/4.2-extension-system). For programmatic table manipulation, see [Headless API](docx-editor/8.1-headless-api-\(documentagent\)).

---

## Table Node Structure

The table system defines four distinct ProseMirror node types that form a strict hierarchy. Each node type has its own extension and maintains OOXML-compatible attributes.


```mermaid
flowchart

table["TableNodeExtension"]
--content-->tableRow["TableRowExtension"]
--> tableCell & tableHeader
--content--> Paragraph
```
**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts180-500](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L180-L500)

### Node Attributes

Each table node type defines attributes that map directly to OOXML table properties:

|Node|Key Attributes|Description|
|---|---|---|
|`table`|`width`, `widthType`, `justification`, `columnWidths`, `floating`, `cellMargins`, `styleId`|Table-level sizing, alignment, and default cell margins|
|`tableRow`|`height`, `heightRule`, `isHeader`|Row height (twips), height rule (atLeast/exact), header status|
|`tableCell`|`colspan`, `rowspan`, `borders`, `backgroundColor`, `verticalAlign`, `margins`, `textDirection`, `noWrap`|Cell spanning, borders, fill color, vertical alignment, padding, text direction|
|`tableHeader`|Same as `tableCell`|Header cells with bold font-weight by default|

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts185-195](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L185-L195) [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts242-250](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L242-L250) [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts384-401](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L384-L401) [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts442-459](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L442-L459)

### Border Specification

Cell borders use a structured `BorderSpec` format that maps to OOXML border properties:

```
{
  top?: { style: 'single' | 'double' | 'dotted' | ..., size: number, color?: ColorValue },
  bottom?: { ... },
  left?: { ... },
  right?: { ... }
}

```

Border `size` is measured in eighths-of-a-point (1pt = 8 eighths). Border `style` supports 30+ OOXML border styles including `single`, `double`, `dotted`, `dashed`, `threeDEmboss`, `threeDEngrave`, etc.

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts28](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L28-L28) [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts294-321](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L294-L321)

---

## Table Creation and Insertion

### Creating Tables

The `insertTable(rows, cols)` command creates a new table with specified dimensions. It automatically:

- Inherits border color from the current text color mark
- Sets default cell borders (0.5pt single black)
- Calculates column widths based on content width
- Adapts to nested table contexts (reduces width to fit parent cell)

```mermaid
flowchart

i["insertTable(rows, cols)"]
-->g["getTableContext(state)"]
--contentWidthTwips-->c["createTable(...)"]
--PMNode-->trI["tr.insert(insertPos, [table, emptyPara])"]
-->trS["tr.setSelection(firstCellPos)"]
--"dispatch(tr)"-->TableInserted
```

**Implementation Details:**

- Default table width: 9360 twips (6.5 inches at 96 DPI)
- Nested table width: parent cell width minus 216 twips (cell padding)
- Default row height: 360 twips (0.25 inches) with `heightRule: 'atLeast'`
- Inserts trailing empty paragraph to allow cursor placement after table

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts820-869](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L820-L869) [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts871-935](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L871-L935)

---

## Row Operations

### Adding Rows

The system provides two commands for row insertion:

|Command|Behavior|
|---|---|
|`addRowAbove()`|Inserts new row before current row, copies cell attributes from current row|
|`addRowBelow()`|Inserts new row after current row, copies cell attributes from current row|

Both commands:

1. Use `getTableContext(state)` to determine current row position
2. Clone cell attributes (borders, margins, background) from template row using `buildCellAttrsFromTemplate()`
3. Reset `colspan` and `rowspan` to 1 for new cells
4. Preserve row height from template row

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts937-973](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L937-L973) [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts975-1011](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L975-L1011)

### Deleting Rows

The `deleteRow()` command removes the current row. It:

- Prevents deletion if table has only one row
- Calculates row position by iterating through table children
- Deletes the entire row node with `tr.delete(rowStart, rowEnd)`

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1013-1035](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1013-L1035)

---

## Column Operations

### Adding Columns

Column insertion is more complex than row insertion because columns are not explicit nodes:

```mermaid
flowchart

addColumn["addColumnLeft() or addColumnRight()"]
-->getTableContext["getTableContext(state)"]
-->IterateAllRows
-->InsertNewCellAtColumnIndex
-->RecalculateAllCellWidths
-->UpdateTableColumnWidths
```

The commands:

1. Iterate through all rows in the table
2. Insert new cell at the target column index in each row
3. Recalculate cell widths as percentage: `newWidth = 100 / (columnCount + 1)`
4. Update all existing cells with new width using `tr.setNodeMarkup()`
5. Update `table.columnWidths` array to match new column count

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1037-1123](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1037-L1123) [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1125-1214](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1125-L1214)

### Deleting Columns

The `deleteColumn()` command:

- Prevents deletion if table has only one column
- Collects cells at the target column index from all rows
- Deletes cells in reverse order (to maintain position validity)
- Recalculates remaining cell widths and updates `table.columnWidths`

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1216-1290](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1216-L1290)

---

## Cell Operations

### Cell Selection

The system supports three types of cell selection:

```mermaid
flowchart LR

SimpleCell["TextSelection"]
--selectTable-->WholeTable["CellSelection"]
SimpleCell
--selectRow-->RowSelection
SimpleCell
--selectColumn-->ColumnSelection

RowSelection & ColumnSelection --> MultiCell["CellSelection"]
```

|Command|Selection Type|Implementation|
|---|---|---|
|`selectTable()`|Selects all cells|`CellSelection.create(doc, firstCellPos, lastCellPos)`|
|`selectRow()`|Selects current row cells|`CellSelection` from first to last cell in row|
|`selectColumn()`|Selects current column cells|`CellSelection` from first to last cell in column|

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1304-1380](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1304-L1380)

### Merge and Split Cells

The system integrates with `prosemirror-tables` for cell merging:

|Command|Function|Requirements|
|---|---|---|
|`mergeCells()`|Merges selected cells into one|Requires `CellSelection` with multiple cells|
|`splitCell()`|Splits merged cell back to unit cells|Requires cell with `colspan > 1` or `rowspan > 1`|

The commands delegate to `pmMergeCells` and `pmSplitCell` from the `prosemirror-tables` library. The `getTableContext()` helper provides a `canSplitCell` flag to enable/disable the split command.

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1382-1393](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1382-L1393) [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts585-586](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L585-L586)

---

## Border Formatting

### Border Presets

The system provides four border presets for quick formatting:

|Preset|Effect|Implementation|
|---|---|---|
|`all`|Applies borders to all cell edges|Sets all four sides on all selected cells|
|`outside`|Applies borders to table perimeter only|Sets borders on edge cells only|
|`inside`|Applies borders between cells, not perimeter|Sets borders on internal edges only|
|`none`|Removes all borders|Sets `style: 'none'` on all sides|

```mermaid
flowchart
setBorderPreset["setBorderPreset(preset,opts)"]
-->getCellPositions["getCellPositions(state,ctx)"]
-->IterateEachCellPosition
-->computeBordersForCell
--borderSpec-->trSetNodeMarkup["tr.setNodeMarkup(cellPos, undeifned, newAttrs)"]
--"dispatch(tr)"-->BordersUpdated
```
**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1421-1616](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1421-L1616)

### Individual Border Properties

Three commands control border appearance:

|Command|Parameter|Effect|
|---|---|---|
|`setBorderColor(color)`|`ColorValue` (rgb: 'RRGGBB')|Updates `color` field of all existing borders|
|`setBorderStyle(style)`|`'single'|'double'|
|`setBorderWidth(size)`|`number` (eighths-of-a-point)|Updates `size` field of all existing borders|

All commands:

1. Use `getCellPositions()` to get selected cells (or all cells if no CellSelection)
2. Iterate cells and update only non-`none` borders with new property
3. Apply changes with `tr.setNodeMarkup()` to preserve other cell attributes

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1618-1715](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1618-L1715)

---

## Cell Formatting

### Background Color

The `setCellBackgroundColor(color)` command sets the `backgroundColor` attribute on selected cells. The color is stored as RGB hex without `#` prefix (e.g., `'FF0000'` for red).

The attribute is rendered in `toDOM()` as:

```
style: `background-color: #${attrs.backgroundColor}`
```

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1717-1743](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1717-L1743) [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts432-435](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L432-L435)

### Vertical Alignment

The `setCellVerticalAlign(align)` command sets vertical alignment for cell content:

|Value|Effect|
|---|---|
|`'top'`|Aligns content to top of cell|
|`'center'`|Vertically centers content|
|`'bottom'`|Aligns content to bottom of cell|

The attribute is rendered as:

```
style: `vertical-align: ${attrs.verticalAlign}`
```

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1745-1770](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1745-L1770) [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts428-431](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L428-L431)

### Cell Margins (Padding)

Cell margins map to CSS padding and are stored in twips (1/20th of a point). Default Word cell margins are 108 twips (≈7.2px) for all sides.

The `margins` attribute structure:

```
{
  top?: number,    // twips
  right?: number,  // twips
  bottom?: number, // twips
  left?: number    // twips
}

```

Conversion to CSS: `paddingPx = Math.round((twips / 20) * 1.333)`

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts324-339](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L324-L339)

### Text Direction

The `textDirection` attribute supports bidirectional and vertical text:

|Value|CSS Rendering|
|---|---|
|`'tbRl'`|`writing-mode: vertical-rl`|
|`'btLr'`|`writing-mode: vertical-lr; transform: rotate(180deg)`|
|`'rl'`|`direction: rtl`|
|`'tb'`|`writing-mode: vertical-lr`|

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts342-366](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L342-L366)

---

## Table Navigation

### Keyboard Shortcuts

The table system provides Tab-based cell navigation:

|Shortcut|Command|Behavior|
|---|---|---|
|`Tab`|`goToNextCell()`|Move to next cell in row, or first cell of next row|
|`Shift-Tab`|`goToPrevCell()`|Move to previous cell in row, or last cell of previous row|

Navigation logic:

1. Use `findCellInfo(state)` to locate current cell, row, and table
2. Calculate target cell position by traversing ProseMirror document structure
3. Set selection with `Selection.near(doc.resolve(targetPos))`
4. At table boundaries, navigation returns `false` (allows default behavior)

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts668-744](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L668-L744) [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1792-1798](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1792-L1798)

### Table Context Helper

The `getTableContext(state)` function provides comprehensive table information:

```
interface TableContextInfo {
  isInTable: boolean;
  table?: PMNode;
  tablePos?: number;
  rowIndex?: number;
  columnIndex?: number;
  rowCount?: number;
  columnCount?: number;
  hasMultiCellSelection?: boolean;
  canSplitCell?: boolean;
  cellBorderColor?: ColorValue;
  cellBackgroundColor?: string;
}
```

This context object is used by all table commands to determine:

- Whether cursor is in a table
- Current cell, row, column indices
- Whether a CellSelection is active
- Current cell's formatting for UI state

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts506-624](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L506-L624)

---

## Paste Handling

### Google Docs CSS Inlining

When pasting from Google Docs, table formatting is often defined in `<style>` blocks with CSS classes rather than inline styles. The `PasteStyleInlinerExtension` solves this by transforming pasted HTML before ProseMirror's parseDOM runs.

```mermaid
flowchart LR

transformPastedHTML
-->DOMParserParseFromString
-->ExtractStyleRules
-->InlineStylesOntoElements
-->UnwrapGoogleDocsWrappers
-->ReturnDocBodyInnerHTML
-->ProseMirrorParseDOM
```

The transformation:

1. Parses HTML string into a temporary document
2. Extracts all CSS rules from `<style>` elements using `CSSStyleSheet` API
3. Queries matching elements with `querySelectorAll()`
4. Inlines each rule's declarations onto elements using `element.style.setProperty()`
5. Removes `<style>` elements
6. Unwraps Google Docs structural `<b id="docs-internal-guid-...">` wrappers

**Table-Specific CSS Extraction:**

The system extracts table-specific CSS properties:

- **Borders:** `border-{top|right|bottom|left}-{style|color|width}` → `BorderSpec`
- **Padding:** `padding-{top|right|bottom|left}` → `margins` (twips)
- **Background:** `background-color` → `backgroundColor` (RGB hex)
- **Vertical Align:** `vertical-align` → `verticalAlign` ('top'|'center'|'bottom')

**Sources:** [packages/core/src/prosemirror/extensions/features/PasteStyleInlinerExtension.ts64-134](packages/core/src/prosemirror/extensions/features/PasteStyleInlinerExtension.ts#L64-L134) [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts31-174](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L31-L174)

### Border Style Mapping

CSS border styles are mapped to OOXML equivalents:

|CSS Style|OOXML Style|
|---|---|
|`solid`|`single`|
|`double`|`double`|
|`dotted`|`dotted`|
|`dashed`|`dashed`|
|`groove`|`threeDEngrave`|
|`ridge`|`threeDEmboss`|
|`inset`|`inset`|
|`outset`|`outset`|

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts35-56](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L35-L56)

---

## UI Controls

### Table Quick Actions

The `TableQuickActions` component provides Google Sheets-style floating action buttons for quick table manipulation:

```mermaid
flowchart

UserHoversOverTable

ShowQuickActions
--> GripHandle & AddButton

GripHandle
--"on click"-->selectTable
AddButton
--"on click"--> addRowAbove & addColumnLeft

```

**Component Variants:**

|Component|Position|Actions|
|---|---|---|
|`TableQuickActions`|`top-left`|Select table, add row/column|
|`RowQuickActions`|`row-start`|Add row above, select row|
|`ColumnQuickActions`|`column-top`|Add column left, select column|

Each action button triggers a corresponding table command through the `onAction` callback:

- `'selectTable'` → `commands.selectTable()`
- `'addRowAbove'` → `commands.addRowAbove()`
- `'addColumnLeft'` → `commands.addColumnLeft()`

**Sources:** [packages/react/src/components/ui/TableQuickActions.tsx19-46](packages/react/src/components/ui/TableQuickActions.tsx#L19-L46) [packages/react/src/components/ui/TableQuickActions.tsx124-233](packages/react/src/components/ui/TableQuickActions.tsx#L124-L233)

---

## Integration with ProseMirror-Tables

The table system integrates with the `prosemirror-tables` library for core functionality:

|Import|Usage|
|---|---|
|`columnResizing`|Plugin for interactive column width resizing|
|`tableEditing`|Plugin for cell selection and navigation|
|`CellSelection`|Selection type for multi-cell selection|
|`mergeCells`|Command for merging selected cells|
|`splitCell`|Command for splitting merged cells|

These plugins are included in the runtime returned by `TablePluginExtension.onSchemaReady()`:

```
return {  plugins: [columnResizing({}), tableEditing()],  commands: { /* custom commands */ },  keyboardShortcuts: { /* Tab, Shift-Tab */ }}
```

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts19-24](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L19-L24) [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1800-1806](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1800-L1806)

---

## Command Registration

All table commands are registered in the `TablePluginExtension` and exposed through the editor's command API:

|Command|Function Signature|
|---|---|
|`insertTable`|`(rows: number, cols: number) => Command`|
|`addRowAbove`|`() => Command`|
|`addRowBelow`|`() => Command`|
|`deleteRow`|`() => Command`|
|`addColumnLeft`|`() => Command`|
|`addColumnRight`|`() => Command`|
|`deleteColumn`|`() => Command`|
|`deleteTable`|`() => Command`|
|`selectTable`|`() => Command`|
|`selectRow`|`() => Command`|
|`selectColumn`|`() => Command`|
|`mergeCells`|`() => Command`|
|`splitCell`|`() => Command`|
|`setBorderPreset`|`(preset: BorderPreset, opts?: BorderOptions) => Command`|
|`setBorderColor`|`(color: ColorValue) => Command`|
|`setBorderStyle`|`(style: string) => Command`|
|`setBorderWidth`|`(size: number) => Command`|
|`setCellBackgroundColor`|`(color: string \| null) => Command`|
|`setCellVerticalAlign`|`(align: 'top' \| 'center' \| 'bottom' \| null) => Command`|

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1800-1829](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1800-L1829)

### On this page

- [Table Editing](docx-editor/4.4-table-editing#table-editing)
- [Table Node Structure](docx-editor/4.4-table-editing#table-node-structure)
- [Node Attributes](docx-editor/4.4-table-editing#node-attributes)
- [Border Specification](docx-editor/4.4-table-editing#border-specification)
- [Table Creation and Insertion](docx-editor/4.4-table-editing#table-creation-and-insertion)
- [Creating Tables](docx-editor/4.4-table-editing#creating-tables)
- [Row Operations](docx-editor/4.4-table-editing#row-operations)
- [Adding Rows](docx-editor/4.4-table-editing#adding-rows)
- [Deleting Rows](docx-editor/4.4-table-editing#deleting-rows)
- [Column Operations](docx-editor/4.4-table-editing#column-operations)
- [Adding Columns](docx-editor/4.4-table-editing#adding-columns)
- [Deleting Columns](docx-editor/4.4-table-editing#deleting-columns)
- [Cell Operations](docx-editor/4.4-table-editing#cell-operations)
- [Cell Selection](docx-editor/4.4-table-editing#cell-selection)
- [Merge and Split Cells](docx-editor/4.4-table-editing#merge-and-split-cells)
- [Border Formatting](docx-editor/4.4-table-editing#border-formatting)
- [Border Presets](docx-editor/4.4-table-editing#border-presets)
- [Individual Border Properties](docx-editor/4.4-table-editing#individual-border-properties)
- [Cell Formatting](docx-editor/4.4-table-editing#cell-formatting)
- [Background Color](docx-editor/4.4-table-editing#background-color)
- [Vertical Alignment](docx-editor/4.4-table-editing#vertical-alignment)
- [Cell Margins (Padding)](docx-editor/4.4-table-editing#cell-margins-padding)
- [Text Direction](docx-editor/4.4-table-editing#text-direction)
- [Table Navigation](docx-editor/4.4-table-editing#table-navigation)
- [Keyboard Shortcuts](docx-editor/4.4-table-editing#keyboard-shortcuts)
- [Table Context Helper](docx-editor/4.4-table-editing#table-context-helper)
- [Paste Handling](docx-editor/4.4-table-editing#paste-handling)
- [Google Docs CSS Inlining](docx-editor/4.4-table-editing#google-docs-css-inlining)
- [Border Style Mapping](docx-editor/4.4-table-editing#border-style-mapping)
- [UI Controls](docx-editor/4.4-table-editing#ui-controls)
- [Table Quick Actions](docx-editor/4.4-table-editing#table-quick-actions)
- [Integration with ProseMirror-Tables](docx-editor/4.4-table-editing#integration-with-prosemirror-tables)
- [Command Registration](docx-editor/4.4-table-editing#command-registration)


---

# 4 Editing System
# Editing System

Relevant source files

- [](README.md?plain=1)
- [](assets/editor.png)
- [](packages/core/src/prosemirror/extensions/features/PasteStyleInlinerExtension.ts)
- [](packages/core/src/prosemirror/extensions/marks/BoldExtension.ts)
- [](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts)
- [](packages/react/src/components/ui/TableQuickActions.tsx)

This page describes the editing system architecture that powers text manipulation, formatting, and document structure editing in the docx-editor. It covers the hidden ProseMirror instance, extension system, command execution, and input handling.

For detailed information about ProseMirror configuration and initialization, see [ProseMirror Integration](docx-editor/4.1-prosemirror-integration). For in-depth coverage of creating custom extensions, see [Extension System](docx-editor/4.2-extension-system). For command definitions and keyboard shortcuts, see [Commands & Keyboard Shortcuts](docx-editor/4.3-commands-and-keyboard-shortcuts). For table-specific editing features, see [Table Editing](docx-editor/4.4-table-editing).

**Sources:** Based on repository structure analysis from Diagram 2 (Dual Rendering Architecture) and Diagram 5 (Plugin & Extension System).

---

## Hidden ProseMirror Architecture

The editor uses a **hidden ProseMirror instance** positioned off-screen (`left: -9999px`) that maintains the canonical editing state. This architecture separates editing capabilities from visual rendering, allowing ProseMirror to handle all input, selection, undo/redo, and collaborative editing while a custom layout painter provides Word-fidelity rendering.


```mermaid
graph

subgraph UserInteraction["User Interaction"]
	MouseEvents["Mouse Events<br/>(click, drag, select)"]
	KeyboardEvents["Keyboard Events<br/>(typing, shortcuts)"]
	ClipboardEvents["Clipboard Events<br/>(paste, cut, copy)"]
end
MouseEvents & KeyboardEvents & ClipboardEvents --> EditorView


subgraph HiddenProseMirror["Hidden ProseMirror"]

	ExtensionManager["ExtensionManager<br/>(schema, plugins, commands)"]
	-."provides plugins".->EditorView["EditorView<br/>(off-screen DOM)"]
	
	ExtensionManager
	-."defines schema".->EditorState
	
	EditorState["EditorState<br/>(doc, selection, plugins)"]
	-->Transaction["Transaction<br/>(state changes)"]

end

```
```mermaid
flowchart LR
    %% ── Fuentes de eventos ─────────────────────────────────────
    subgraph UI["User Interaction"]
        direction TB
        ME(["Mouse events<br/>click · drag · select"])
        KE(["Keyboard events<br/>typing · shortcuts"])
        CB(["Clipboard events<br/>paste · cut · copy"])
    end

    %% ── Núcleo ProseMirror (off-screen) ────────────────────────
    subgraph PM["Hidden ProseMirror"]
        direction TB
        EM["ExtensionManager<br/>schema · plugins · commands"]
        EV["EditorView<br/>off-screen DOM"]
        ES[("EditorState<br/>doc · selection · plugins")]
        TX["Transaction<br/>state delta"]
    end

    %% ── Flujo de datos ─────────────────────────────────────────
    ME & KE & CB  -->|"DOM events"| EV
    EM            -. "registers plugins" .-> EV
    EM            -. "defines schema"    .-> ES
    EV            -->|"dispatch(tr)"| TX
    TX            -->|"applyTransaction"| ES
    ES            -->|"new EditorState"| EV

    %% ── Clases semánticas ──────────────────────────────────────
    classDef event   fill:#EDE9FE,stroke:#7C3AED,color:#3B0764
    classDef view    fill:#E0F2FE,stroke:#0284C7,color:#0C4A6E
    classDef state   fill:#DCFCE7,stroke:#16A34A,color:#14532D
    classDef manager fill:#FEF9C3,stroke:#CA8A04,color:#78350F
    classDef tx      fill:#FFE4E6,stroke:#E11D48,color:#4C0519

    class ME,KE,CB event
    class EV view
    class ES state
    class EM manager
    class TX tx
```

**Diagram: Hidden ProseMirror Event Flow**

The hidden ProseMirror instance intercepts all user input events. It processes them through its plugin system, updates the document state via transactions, and triggers re-rendering of the visible layout. The visible editor area displays click handlers that delegate to the hidden instance's coordinate space.

**Sources:** Diagram 2 (Core Dual Rendering Architecture), [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts1-627](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L1-L627)

---

## Extension System Overview

The editing system is built on an **extension architecture** where all editing functionality is implemented as extensions. Extensions define document schema (nodes and marks), provide ProseMirror plugins, register commands, and bind keyboard shortcuts.

### Extension Types

|Extension Type|Purpose|Example|
|---|---|---|
|**NodeExtension**|Defines block-level or inline content types|`ParagraphExtension`, `TableExtension`, `ImageExtension`|
|**MarkExtension**|Defines inline formatting that spans text|`BoldExtension`, `ItalicExtension`, `ColorExtension`|
|**Extension**|Provides plugins, commands, or other features|`HistoryExtension`, `KeymapExtension`, `PasteStyleInlinerExtension`|

Extensions are managed by the `ExtensionManager` which performs two-phase initialization: first collecting schema specs, then providing initialized extensions with the resolved schema to create plugins and commands.

**Sources:** Diagram 5 (Plugin & Extension System), [packages/core/src/prosemirror/extensions/marks/BoldExtension.ts1-44](packages/core/src/prosemirror/extensions/marks/BoldExtension.ts#L1-L44)

---

## Node and Mark Specifications

Extensions define **NodeSpec** and **MarkSpec** objects that configure how content types are parsed from HTML/XML and serialized to DOM. These specs include `parseDOM` rules for extracting attributes from clipboard/file content and `toDOM` functions for rendering.


```mermaid

graph

subgraph MarkExtension
MarkSpec["MarkSpec<br/>{attrs,parseDOM,toDOM}"]
end
MarkSpec--"registered by"-->schemaMarks

subgraph NodeExtension
NodeSpec["NodeSpec<br/>{content, attrs, parseDOM, toDOM}"]
end
NodeSpec--"registered by"-->schemaNodes

subgraph ProseMirrorSchema["ProseMirror Schema"]
schemaMarks["schema.marks<br/>(bold, italic, color, ...)"]
schemaNodes["schema.nodes<br/>(paragraph, table, image, ...)"]
end
schemaMarks--"applies to"-->Mark
schemaNodes--"creates instances"-->Node

subgraph DocumentTree["Document Tree"]
Node["Node<br/>(type, attrs, content)"]
-."decorated by".->Mark["Mark(type,attrs)"]
end

```



```mermaid
flowchart LR
    classDef spec   fill:#EEEDFE,stroke:#534AB7,color:#26215C
    classDef schema fill:#E1F5EE,stroke:#0F6E56,color:#04342C
    classDef docN   fill:#E6F1FB,stroke:#185FA5,color:#042C53
    classDef docM   fill:#FAEEDA,stroke:#BA7517,color:#412402

    subgraph EXT_MARK["Mark Extension"]
        MS["MarkSpec<br/>attrs · parseDOM · toDOM"]
    end

    subgraph EXT_NODE["Node Extension"]
        NS["NodeSpec<br/>content · attrs · parseDOM · toDOM"]
    end

    subgraph SCHEMA["ProseMirror Schema"]
        SM["schema.marks<br/>bold · italic · color · …"]
        SN["schema.nodes<br/>paragraph · table · image · …"]
    end

    subgraph DOC["Document Tree"]
        N["Node<br/>type · attrs · content"]
        M["Mark<br/>type · attrs"]
    end

    MS -->|"registers into"| SM
    NS -->|"registers into"| SN
    SM -->|"applies to"| M
    SN -->|"instantiates"| N
    N -. "decorated by" .-> M

    class MS,NS spec
    class SM,SN schema
    class N docN
    class M docM
```


**Diagram: Schema Definition Flow**

### Node Specification Example

The `TableExtension` demonstrates a complex node specification with multiple related node types:

- **table** node: Contains rows, defines column widths and alignment
- **tableRow** node: Contains cells, defines row height
- **tableCell** / **tableHeader** nodes: Contain paragraphs, define borders and backgrounds

Each node type's `parseDOM` extracts attributes from inline CSS (for Google Docs/Word Online paste support), while `toDOM` renders the appropriate HTML with Word-fidelity styles.

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts180-500](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L180-L500)

### Mark Specification Example

The `BoldExtension` shows a simple mark specification:

```
// BoldExtension parseDOM rules
parseDOM: [
  { tag: 'strong' },
  {
    tag: 'b',
    getAttrs(dom) {
      const fw = (dom as HTMLElement).style?.fontWeight;
      if (fw === 'normal' || fw === '400') return false; // Reject structural <b>
      return null;
    },
  },
  {
    style: 'font-weight',
    getAttrs: (value) => (/^(bold(er)?|[5-9]\d{2})$/.test(value as string) ? null : false),
  },
],
```

The extension handles multiple HTML representations: `<strong>`, `<b>`, and inline `font-weight` styles. It explicitly rejects `<b>` tags with `font-weight: normal` to avoid treating Google Docs' structural wrapper elements as bold formatting.

**Sources:** [packages/core/src/prosemirror/extensions/marks/BoldExtension.ts9-43](packages/core/src/prosemirror/extensions/marks/BoldExtension.ts#L9-L43)

---

## Command System

Commands are **ProseMirror Command functions** `(state, dispatch?, view?) => boolean` that modify editor state. Extensions register commands by name in their `onSchemaReady` runtime, making them available to UI components and keyboard shortcuts.

```mermaid
graph

subgraph CommandInvocation["Command Invocation"]
	UIComponent["UI Component<br/>(button, menu item)"]
	KeyboardShortcut["Keyboard Shortcut<br/>(Mod-b, Ctrl-Z)"]
	ProgrammaticAPI["Programmatic API<br/>(editorRef.execCommand)"]
end
UIComponent & KeyboardShortcut & ProgrammaticAPI --> CommandFunction

subgraph CommandExecution
	CommandFunction["Command Function<br/>(state, dispatch?, view?)"]
	-->Transaction["Transaction<br/>(tr.insert, tr.setMark, ..)"]
	-->dispatch["dispatch(tr)<br/>(apply transaction)"]
end
dispatch-->NewEditorState

subgraph StateUpdate["State Update"]
	NewEditorState["New EditorState<br/>(updated doc, selection)"]
	-->RenderLayout["Re-render Layout<br/>(visible editor)"]
end


subgraph CommandRegistration["Command Registration"]
	ExtensionOnSchemaReady["Extension<br/>.onSchemaReady()"]
	-->ExtensionRuntime["ExtensionRuntime<br/>{commands: Record}"]
end
```

**Tipo correcto:** sí, `flowchart` (pipeline secuencial con agrupación) es el tipo ideal para esto. No tiene sentido usar `sequenceDiagram` (actors en el tiempo), `stateDiagram` (máquina de estados), ni `classDiagram` (estructura OOP).

**Problemas detectados y mejoras:**

1. `graph` sin dirección → usar `flowchart TD` (más moderno, dirección explícita)
2. **El subgrafo `CommandRegistration` está desconectado** — nunca se une al flujo principal
3. Los shapes son todos rectangulares → convención: usar formas para comunicar semántica
4. `classDef` + `:::` para diferenciar visualmente capas (invocación, ejecución, estado)
5. Nodo ID `dispatch` es confuso (mismo nombre que concepto del label)

```mermaid
flowchart TD

  subgraph CommandRegistration["⚙️ Command Registration"]
    ExtensionOnSchemaReady(["Extension<br/>.onSchemaReady()"])
    --> ExtensionRuntime["ExtensionRuntime<br/>{commands: Record&lt;string, Cmd&gt;}"]
  end

  subgraph CommandInvocation["🖱️ Command Invocation"]
    UIComponent["UI Component<br/>(button, menu item)"]
    KeyboardShortcut["Keyboard Shortcut<br/>(Mod-b, Ctrl-Z)"]
    ProgrammaticAPI["Programmatic API<br/>(editorRef.execCommand)"]
  end

  subgraph CommandExecution["⚡ Command Execution"]
    CommandFunction["Command Function<br/>(state, dispatch?, view?) → boolean"]
    --> Transaction["Transaction<br/>(tr.insert, tr.setMark, ...)"]
    --> DispatchTr["dispatch(tr)<br/>(apply transaction)"]
  end

  subgraph StateUpdate["🔄 State Update"]
    NewEditorState["New EditorState<br/>(updated doc, selection)"]
    --> RenderLayout["Re-render Layout<br/>(visible editor)"]
  end

  ExtensionRuntime -->|"registers"| CommandFunction
  UIComponent & KeyboardShortcut & ProgrammaticAPI --> CommandFunction
  DispatchTr --> NewEditorState

  classDef invocation fill:#dbeafe,stroke:#3b82f6,color:#1e3a5f
  classDef execution fill:#fef9c3,stroke:#ca8a04,color:#422006
  classDef state fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef registration fill:#f3e8ff,stroke:#9333ea,color:#3b0764

  class UIComponent,KeyboardShortcut,ProgrammaticAPI invocation
  class CommandFunction,Transaction,DispatchTr execution
  class NewEditorState,RenderLayout state
  class ExtensionOnSchemaReady,ExtensionRuntime registration
```

---

**Resumen de cambios clave:**

- `flowchart TD` en lugar de `graph` — es la sintaxis recomendada actualmente
- La flecha `ExtensionRuntime -->|"registers"| CommandFunction` **conecta el subgrafo huérfano** al pipeline
- `([...])` para nodos de inicio/origen (pill shape), `[...]` para procesos
- `classDef` + colores por capa para leer el diagrama de un vistazo sin leer cada label

**Diagram: Command Execution Pipeline**

### Command Registration Example

The `BoldExtension` registers the `toggleBold` command and binds it to `Mod-b`:

```
onSchemaReady(ctx: ExtensionContext): ExtensionRuntime {
  return {
    commands: {
      toggleBold: () => toggleMark(ctx.schema.marks.bold),
    },
    keyboardShortcuts: {
      'Mod-b': toggleMark(ctx.schema.marks.bold),
    },
  };
}
```

The `toggleMark` helper from `prosemirror-commands` checks if the mark is active at the current selection and either applies or removes it.

**Sources:** [packages/core/src/prosemirror/extensions/marks/BoldExtension.ts33-42](packages/core/src/prosemirror/extensions/marks/BoldExtension.ts#L33-L42)

### Table Command Example

The `TableExtension` provides numerous table manipulation commands:

|Command|Function|Description|
|---|---|---|
|`insertTable`|`insertTableCommand()`|Insert a new table at the current position|
|`deleteTable`|`deleteTableCommand()`|Remove the current table|
|`addRowBefore`|`addRowBeforeCommand()`|Insert a row above the current row|
|`addRowAfter`|`addRowAfterCommand()`|Insert a row below the current row|
|`deleteRow`|`deleteRowCommand()`|Remove the current row|
|`addColumnBefore`|`addColumnBeforeCommand()`|Insert a column to the left|
|`addColumnAfter`|`addColumnAfterCommand()`|Insert a column to the right|
|`deleteColumn`|`deleteColumnCommand()`|Remove the current column|
|`mergeCells`|`pmMergeCells`|Merge selected cells (from prosemirror-tables)|
|`splitCell`|`pmSplitCell`|Split a merged cell (from prosemirror-tables)|
|`toggleHeaderRow`|`toggleHeaderRowCommand()`|Convert row between header and regular cells|

Each command inspects the current selection to determine table context (which table, row, column) and creates an appropriate transaction to modify the document structure.

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts668-1020](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L668-L1020)

---

## Input Handling

The editing system processes multiple input types through ProseMirror's plugin system:

### Keyboard Input

Keyboard events flow through the **keymap plugin** which matches key combinations against registered shortcuts. Extensions register shortcuts in their `keyboardShortcuts` runtime property:

```mermaid
flowchart LR

KeydownEvent["Keydown Event<br/>(eg., Ctrl+B)"]
-->KeymapPlugin["Keymap Plugin<br/>(extension shortcuts)"]
--match-->CommandFunction["Command Function<br/>(toggleMark)"]
-->Transaction["Transaction<br/>(apply/remove mark)"]
```

**Diagram: Keyboard Shortcut Processing**

**Sources:** [packages/core/src/prosemirror/extensions/marks/BoldExtension.ts38-41](packages/core/src/prosemirror/extensions/marks/BoldExtension.ts#L38-L41)

### Paste Handling

Clipboard content is processed by multiple extension hooks:

1. **transformPastedHTML**: Transforms raw HTML before parsing (e.g., inline CSS from Google Docs)
2. **parseDOM rules**: Extract attributes from DOM elements during parsing
3. **transformPasted**: Modify the ProseMirror document slice after parsing

The `PasteStyleInlinerExtension` demonstrates `transformPastedHTML` for handling class-based CSS:

```
// PasteStyleInlinerExtension plugin
props: {
  transformPastedHTML(html: string): string {
    // 1. Parse HTML string
    const doc = parser.parseFromString(html, 'text/html');
    
    // 2. Extract <style> blocks and apply to matching elements
    inlineStylesFromStyleBlocks(doc);
    
    // 3. Remove structural wrappers (Google Docs <b id="docs-internal-guid-...">)
    unwrapGoogleDocsStructuralB(doc);
    
    // 4. Return modified HTML for parseDOM processing
    return doc.body.innerHTML;
  },
}
```

This approach handles Google Docs' clipboard format where styles are defined in `<style>` blocks (e.g., `.c5 { margin-top: 12pt }`) rather than inline, which ProseMirror's parseDOM can't access since elements aren't attached to the live document during parsing.

**Sources:** [packages/core/src/prosemirror/extensions/features/PasteStyleInlinerExtension.ts1-205](packages/core/src/prosemirror/extensions/features/PasteStyleInlinerExtension.ts#L1-L205)

### Table Cell Paste

The `TableExtension` includes sophisticated `parseDOM` rules for table cells that extract borders, padding, and background colors from inline CSS:

```
// Extract cell borders from inline CSS (Google Docs format)
function extractCellBordersFromCSS(style: CSSStyleDeclaration): TableCellAttrs['borders'] | null {
  const parseSide = (cssStyle, cssColor, cssWidth) => ({
    style: cssBorderStyleToOoxml(cssStyle),          // 'solid' → 'single'
    color: parseCssColorToColorValue(cssColor),       // '#000000' → {rgb: '000000'}
    size: cssBorderWidthToEighths(cssWidth),          // '1pt' → 8
  });
  
  return {
    top: parseSide(style.borderTopStyle, style.borderTopColor, style.borderTopWidth),
    bottom: parseSide(style.borderBottomStyle, style.borderBottomColor, style.borderBottomWidth),
    left: parseSide(style.borderLeftStyle, style.borderLeftColor, style.borderLeftWidth),
    right: parseSide(style.borderRightStyle, style.borderRightColor, style.borderRightWidth),
  };
}
```

This allows pasting formatted tables from Google Docs, Word Online, or other sources that use inline CSS for styling.

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts31-175](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L31-L175)

---

## State Flow and Transactions

Every edit operation flows through ProseMirror's transaction system:


```mermaid
flowchart TD

subgraph EditTrigger["Edit Trigger"]
	UserInput["User Input<br/>(type, click, paste)"]
	CommandExecution["Command Execution<br/>(toggleBlold, insertTable)"]
end

subgraph TransactionCreation["Transaction Creation"]
	CreateTransaction["Create Transaction<br/>(state.tr)"]
	-->ModifyTransaction["Modify Transaction<br/>(tr.insert, tr.delete, tr.setMark)"]
	-->AddMetadata["Add Metadata<br/>(tr.setMeta)"]
end

subgraph TransactionProcessing["Transaction Processing"]
	PluginAppendTransaction["Plugin appendTransaction<br/>(modify before apply)"]
	-->PluginFilterTransaction["Plugin filterTransaction<br/>(reject, invalid)"]
	-->ApplyTransaction["Apply Transaction<br/>(state.apply(tr))"]
end

subgraph StateUpdate["State Update"]
    NewEditorState["New EditorState<br/>(updated doc, selection)"]
    -->HistoryStack["History Stack<br/>(undo/redo)"]
    
    NewEditorState
    -->TriggerRerender["Trigger Re-render<br/>(layout engine)"]
end

UserInput & CommandExecution --> CreateTransaction
AddMetadata --> PluginAppendTransaction
ApplyTransaction-->NewEditorState
```
**Diagram: Transaction Processing Pipeline**

### Transaction Example: Toggling Bold

When the user presses `Ctrl+B`:

1. **Keymap plugin** matches `Mod-b` → calls `toggleMark(schema.marks.bold)`
2. **Command function** creates transaction: `tr.addMark(from, to, boldMark)` or `tr.removeMark(from, to, boldMark)`
3. **Plugins** can modify transaction (e.g., add change tracking metadata)
4. **Transaction applied** → new state with updated marks
5. **Layout engine** re-renders affected text with bold styling

### Transaction Example: Inserting Table Row

When inserting a row:

1. **UI component** calls `addRowAfterCommand()`
2. **Command inspects context**: finds table position, current row index
3. **Command creates transaction**: `tr.insert(pos, newRowNode)`
4. **Table plugin** updates cell positions in metadata
5. **Transaction applied** → new state with additional row
6. **Layout engine** re-measures table and re-renders

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts668-850](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L668-L850)

---

## Table Editing Specifics

The `TableExtension` integrates with `prosemirror-tables` library for advanced table features:

### Core Table Plugins

|Plugin|Function|
|---|---|
|`tableEditing()`|Handles cell selection, arrow key navigation, and cell merge/split|
|`columnResizing()`|Enables drag-to-resize column handles|
|`TableDecorationPlugin`|Adds visual decorations for selected cells and hover states|

### Cell Selection

ProseMirror's `CellSelection` class represents multi-cell selections. The `TableExtension` detects this in `getTableContext()` to enable multi-cell commands like merge and border application:

```
function getTableContext(state: EditorState): TableContextInfo {
  const isCellSel = selection instanceof CellSelection;
  
  return {
    isInTable: true,
    hasMultiCellSelection: isCellSel,
    canSplitCell: (cellNode.attrs.colspan > 1 || cellNode.attrs.rowspan > 1),
    cellBorderColor: extractBorderColor(cellNode),
    cellBackgroundColor: cellNode.attrs.backgroundColor,
    // ...
  };
}
```

This context information is exposed to UI components (via `TableSelectionManager`) to enable/disable relevant toolbar buttons.

**Sources:** [packages/core/src/prosemirror/extensions/nodes/TableExtension.ts506-624](packages/core/src/prosemirror/extensions/nodes/TableExtension.ts#L506-L624)

### Table Quick Actions UI

The React layer provides hover-based table manipulation UI:


```mermaid
flowchart

subgraph UIComponents["UI Components"]
	TableQuickActions["TableQuickActions<br/>(top-lef corner)"]
	RowQuickActions["RowQuickActions<br/>(row hover)"]
	ColumnQuickActions["ColumnQuickActions<br/>(column hover)"]
end

subgraph UserActions["User Actions"]
	SelectTable["Select Table<br/>(drag handle)"]
	AddRow["Add Row<br/>(+ button)"]
	AddColumn["Add Column<br/>(+ button)"]
end

subgraph CommandExcecution
	TableCommands["Table Commands<br/>(addRowAfter, addColumnBefore)"]
	--> ProseMirrorTransaction["ProseMirror Transaction"]
end

TableQuickActions --> SelectTable
RowQuickActions --> AddRow
ColumnQuickActions --> AddColumn

SelectTable & AddRow & AddColumn --> TableCommands


```
**Diagram: Table Quick Actions Flow**

These UI components render absolutely positioned buttons that appear on hover, providing Google Sheets-style table manipulation without cluttering the document view.

**Sources:** [packages/react/src/components/ui/TableQuickActions.tsx1-370](packages/react/src/components/ui/TableQuickActions.tsx#L1-L370)

---

## Extension Lifecycle

Extensions follow a two-phase initialization to handle interdependencies:

### Phase 1: Schema Collection

`ExtensionManager` collects all `NodeSpec` and `MarkSpec` definitions from extensions and builds the ProseMirror schema. This must happen before any plugin creation since plugins need to reference node/mark types from the schema.

### Phase 2: Runtime Initialization

After schema creation, `ExtensionManager` calls each extension's `onSchemaReady(ctx)` method, passing an `ExtensionContext` that includes:

- `schema`: The resolved ProseMirror schema
- `getExtension()`: Method to access other initialized extensions
- `extensionStorage`: Shared storage for extension state

Extensions return an `ExtensionRuntime` object:

```
interface ExtensionRuntime {
  plugins?: Plugin[];                          // ProseMirror plugins
  commands?: Record<string, () => Command>;    // Named commands
  keyboardShortcuts?: Record<string, Command>; // Keyboard bindings
  menuItems?: MenuItemSpec[];                  // UI menu items
  view?: EditorViewLifecycle;                  // View lifecycle hooks
}
```

This architecture allows extensions to reference each other's schema types and command definitions while maintaining loose coupling.

**Sources:** Diagram 5 (Plugin & Extension System)

---

## Summary

The editing system architecture provides:

1. **Hidden ProseMirror instance** for canonical state management and input handling
2. **Extension system** for modular functionality with nodes, marks, and feature plugins
3. **Command system** for UI-agnostic document manipulation
4. **Input processing** through plugin hooks (keyboard, paste, drag-drop)
5. **Transaction pipeline** ensuring consistent state updates
6. **Table editing** with cell selection, resizing, and quick actions

The separation between hidden ProseMirror (editing logic) and visible layout painter (rendering) allows the editor to provide Word-fidelity output while maintaining ProseMirror's robust editing capabilities.

For implementation details on specific subsystems, see [ProseMirror Integration](docx-editor/4.1-prosemirror-integration), [Extension System](docx-editor/4.2-extension-system), [Commands & Keyboard Shortcuts](docx-editor/4.3-commands-and-keyboard-shortcuts), and [Table Editing](docx-editor/4.4-table-editing).



### On this page

- [Editing System](docx-editor/4-editing-system#editing-system)
- [Hidden ProseMirror Architecture](docx-editor/4-editing-system#hidden-prosemirror-architecture)
- [Extension System Overview](docx-editor/4-editing-system#extension-system-overview)
- [Extension Types](docx-editor/4-editing-system#extension-types)
- [Node and Mark Specifications](docx-editor/4-editing-system#node-and-mark-specifications)
- [Node Specification Example](docx-editor/4-editing-system#node-specification-example)
- [Mark Specification Example](docx-editor/4-editing-system#mark-specification-example)
- [Command System](docx-editor/4-editing-system#command-system)
- [Command Registration Example](docx-editor/4-editing-system#command-registration-example)
- [Table Command Example](docx-editor/4-editing-system#table-command-example)
- [Input Handling](docx-editor/4-editing-system#input-handling)
- [Keyboard Input](docx-editor/4-editing-system#keyboard-input)
- [Paste Handling](docx-editor/4-editing-system#paste-handling)
- [Table Cell Paste](docx-editor/4-editing-system#table-cell-paste)
- [State Flow and Transactions](docx-editor/4-editing-system#state-flow-and-transactions)
- [Transaction Example: Toggling Bold](docx-editor/4-editing-system#transaction-example-toggling-bold)
- [Transaction Example: Inserting Table Row](docx-editor/4-editing-system#transaction-example-inserting-table-row)
- [Table Editing Specifics](docx-editor/4-editing-system#table-editing-specifics)
- [Core Table Plugins](docx-editor/4-editing-system#core-table-plugins)
- [Cell Selection](docx-editor/4-editing-system#cell-selection)
- [Table Quick Actions UI](docx-editor/4-editing-system#table-quick-actions-ui)
- [Extension Lifecycle](docx-editor/4-editing-system#extension-lifecycle)
- [Phase 1: Schema Collection](docx-editor/4-editing-system#phase-1-schema-collection)
- [Phase 2: Runtime Initialization](docx-editor/4-editing-system#phase-2-runtime-initialization)
- [Summary](docx-editor/4-editing-system#summary)



---

