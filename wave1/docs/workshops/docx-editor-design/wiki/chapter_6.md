# 6.1 Plugin Architecture
# Plugin Architecture

Relevant source files

- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/AutoSaveManager.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/ClipboardManager.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/EditorCoordinator.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/ErrorManager.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/LayoutCoordinator.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/PluginLifecycleManager.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/Subscribable.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/TableSelectionManager.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/index.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/types.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx)

This page describes the plugin system architecture, which provides extensibility for the docx-editor. The system operates at two levels: **React plugins** for UI extensions (panels, overlays, custom controls) and **ProseMirror extensions** for editing behavior (nodes, marks, commands). For practical guidance on creating custom plugins, see [Creating Plugins](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins). For documentation of built-in manager classes, see [Manager Classes](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes).

## Overview

The plugin architecture enables third-party developers to extend the editor without modifying core code. It consists of:

- **PluginHost** - React component that wraps the editor and manages plugin lifecycle
- **PluginLifecycleManager** - Framework-agnostic class handling initialization, state updates, and cleanup
- **ReactEditorPlugin** interface - Contract for React-level plugins with panels and overlays
- **Manager classes** - Subscribable state containers for specific features (auto-save, table selection, layout coordination)
- **Subscribable base class** - Framework-agnostic publish-subscribe pattern for state management

The system separates concerns: ProseMirror extensions handle document editing logic, while React plugins handle UI concerns like sidebars, dialogs, and visual overlays.

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx1-699](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L1-L699) [packages/core/src/managers/PluginLifecycleManager.ts1-149](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/PluginLifecycleManager.ts#L1-L149) [packages/core/src/managers/Subscribable.ts1-54](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/Subscribable.ts#L1-L54)

## Two-Layer Architecture

The plugin system operates at two distinct levels to cleanly separate editing logic from UI concerns:

**React plugins** (`ReactEditorPlugin`) provide:

- UI panels positioned left, right, or bottom of the editor
- Visual overlays rendered on top of the editor canvas
- ProseMirror plugins for document manipulation
- Lifecycle hooks for initialization and state updates

**ProseMirror extensions** (managed by `ExtensionManager`) provide:

- Node and mark definitions for the schema
- Commands and keyboard shortcuts
- Input rules and paste handlers
- Transaction transformations

This separation allows React plugins to use ProseMirror extensions internally while maintaining framework independence at the core level.

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx8-26](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L8-L26) [packages/core/src/managers/PluginLifecycleManager.ts1-149](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/PluginLifecycleManager.ts#L1-L149)

## PluginHost Component

The `PluginHost` component wraps the editor and provides the plugin runtime environment. It handles rendering, lifecycle management, and state synchronization.

### Component Responsibilities

The `PluginHost` component at [packages/react/src/plugin-api/PluginHost.tsx201-693](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L201-L693) manages:

1. **Plugin initialization** - Calls `PluginLifecycleManager.initialize()` with plugin configs when `editorView` becomes available [packages/react/src/plugin-api/PluginHost.tsx250-267](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L250-L267)
2. **State synchronization** - Subscribes to `PluginLifecycleManager` via `useSyncExternalStore` [packages/react/src/plugin-api/PluginHost.tsx223-226](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L223-L226)
3. **CSS injection** - Injects plugin-specific styles and base styles [packages/react/src/plugin-api/PluginHost.tsx270-273](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L270-L273) [packages/react/src/plugin-api/PluginHost.tsx315-318](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L315-L318)
4. **DOM event listeners** - Wraps editor dispatch and attaches input/focus/click listeners [packages/react/src/plugin-api/PluginHost.tsx276-312](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L276-L312)
5. **Panel rendering** - Groups plugins by position and renders collapsible panels [packages/react/src/plugin-api/PluginHost.tsx594-671](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L594-L671)
6. **Overlay rendering** - Renders overlays and right panels inside the viewport [packages/react/src/plugin-api/PluginHost.tsx472-551](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L472-L551)
7. **ProseMirror plugin injection** - Collects and injects ProseMirror plugins into the editor [packages/react/src/plugin-api/PluginHost.tsx392-400](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L392-L400)

### Usage Pattern

```
<PluginHost plugins={[myPlugin1, myPlugin2]} ref={hostRef}>
  <DocxEditor document={doc} />
</PluginHost>

```

The host clones the child editor element and injects props at [packages/react/src/plugin-api/PluginHost.tsx577-592](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L577-L592):

- `externalPlugins` - ProseMirror plugins from all plugins
- `pluginOverlays` - React elements for overlays
- `onRenderedDomContextReady` - Callback to receive rendering context
- `onEditorViewReady` - Callback to receive editor view instance

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx192-693](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L192-L693)

## Plugin Lifecycle

Plugins follow a three-phase lifecycle managed by `PluginLifecycleManager`:

### Initialization Phase

When `editorView` becomes available, `PluginHost` calls `lifecycleManager.initialize(configs, editorView)` at [packages/react/src/plugin-api/PluginHost.tsx262](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L262-L262)

The manager calls each plugin's `initialize` function [packages/core/src/managers/PluginLifecycleManager.ts76-79](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/PluginLifecycleManager.ts#L76-L79):

```
for (const plugin of plugins) {
  if (plugin.initialize && !this.pluginStates.has(plugin.id)) {
    this.pluginStates.set(plugin.id, plugin.initialize(editorView));
  }
}
```

The returned value becomes the plugin's initial state, stored in the internal `pluginStates` map.

### State Update Phase

The manager's `updateStates(editorView)` method is called on:

- Editor input events [packages/react/src/plugin-api/PluginHost.tsx294](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L294-L294)
- Focus events [packages/react/src/plugin-api/PluginHost.tsx296](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L296-L296)
- Click events [packages/react/src/plugin-api/PluginHost.tsx296](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L296-L296)
- Transaction dispatch [packages/react/src/plugin-api/PluginHost.tsx300-303](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L300-L303)

The method iterates through plugins and calls `onStateChange` [packages/core/src/managers/PluginLifecycleManager.ts88-106](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/PluginLifecycleManager.ts#L88-L106):

```
updateStates(editorView: EditorView): boolean {
  let anyChanged = false;
  for (const plugin of this.plugins) {
    if (plugin.onStateChange) {
      const newState = plugin.onStateChange(editorView);
      if (newState !== undefined) {
        this.pluginStates.set(plugin.id, newState);
        anyChanged = true;
      }
    }
  }
  
  if (anyChanged) {
    this.version++;
    this.emitSnapshot();
  }
  
  return anyChanged;
}

```

Plugins should return `undefined` if state hasn't changed to avoid unnecessary re-renders.

### Cleanup Phase

On unmount, `PluginHost` returns a cleanup function [packages/react/src/plugin-api/PluginHost.tsx264-266](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L264-L266) that calls `lifecycleManager.destroy()`, which invokes each plugin's `destroy` hook [packages/core/src/managers/PluginLifecycleManager.ts130-140](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/PluginLifecycleManager.ts#L130-L140)

**Sources:** [packages/core/src/managers/PluginLifecycleManager.ts52-148](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/PluginLifecycleManager.ts#L52-L148) [packages/react/src/plugin-api/PluginHost.tsx250-312](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L250-L312)

## Manager System

The manager system provides a framework-agnostic pattern for state management using the `Subscribable` base class.

### Subscribable Base Class

The `Subscribable<TSnapshot>` abstract class at [packages/core/src/managers/Subscribable.ts12-53](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/Subscribable.ts#L12-L53) implements the publish-subscribe pattern compatible with React's `useSyncExternalStore` and Vue's `watchEffect`:

The base class provides:

- **Listener management** - `subscribe()` adds/removes listeners [packages/core/src/managers/Subscribable.ts24-29](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/Subscribable.ts#L24-L29)
- **Snapshot stability** - `getSnapshot()` returns cached snapshot until state changes [packages/core/src/managers/Subscribable.ts35-37](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/Subscribable.ts#L35-L37)
- **Change notification** - `setSnapshot()` notifies all listeners [packages/core/src/managers/Subscribable.ts43-52](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/Subscribable.ts#L43-L52)

Both `subscribe` and `getSnapshot` are bound methods (arrow functions), safe to pass directly to `useSyncExternalStore`.

### Manager Class Hierarchy

The codebase includes several manager classes for specific features:

|Manager Class|Snapshot Type|Purpose|
|---|---|---|
|`PluginLifecycleManager`|`PluginLifecycleSnapshot`|Plugin state tracking and lifecycle|
|`AutoSaveManager`|`AutoSaveSnapshot`|Auto-save to localStorage with recovery|
|`TableSelectionManager`|`TableSelectionSnapshot`|Table cell selection state|
|`LayoutCoordinator`|`LayoutCoordinatorSnapshot`|Layout pipeline and selection overlays|
|`EditorCoordinator`|`EditorCoordinatorSnapshot`|Document loading and zoom management|
|`ErrorManager`|`ErrorManagerSnapshot`|Error notification queue|

Each manager exposes a specific snapshot type containing the minimal state needed for UI rendering. Managers handle complex business logic internally while exposing simple, immutable snapshots to UI frameworks.

**Sources:** [packages/core/src/managers/Subscribable.ts1-54](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/Subscribable.ts#L1-L54) [packages/core/src/managers/index.ts1-74](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/index.ts#L1-L74) [packages/core/src/managers/types.ts1-138](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/types.ts#L1-L138)

## Panel System

Plugins can render UI panels positioned on the left, right, or bottom of the editor. Panels are collapsible, resizable, and configured via `PanelConfig`.

### Panel Configuration

The `PanelConfig` interface defines panel behavior [packages/react/src/plugin-api/types.ts](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/types.ts):

```
interface PanelConfig {
  position?: 'left' | 'right' | 'bottom';  // Default: 'right'
  defaultSize?: number;                    // Default: 280px
  minSize?: number;                        // Default: 200px
  maxSize?: number;                        // Default: 500px
  resizable?: boolean;                     // Default: true
  collapsible?: boolean;                   // Default: true
  defaultCollapsed?: boolean;              // Default: false
}
```

Default configuration is defined at [packages/react/src/plugin-api/PluginHost.tsx28-36](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L28-L36)

### Panel Rendering

The `PluginHost` groups plugins by position at [packages/react/src/plugin-api/PluginHost.tsx595-609](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L595-L609):

```
const pluginsByPosition = useMemo(() => {
  const left: EditorPlugin[] = [];
  const right: EditorPlugin[] = [];
  const bottom: EditorPlugin[] = [];
  
  for (const plugin of plugins) {
    if (!plugin.Panel) continue;
    const position = plugin.panelConfig?.position ?? 'right';
    if (position === 'left') left.push(plugin);
    else if (position === 'bottom') bottom.push(plugin);
    else right.push(plugin);
  }
  
  return { left, right, bottom };
}, [plugins]);

```

**Left and bottom panels** are rendered in standard containers [packages/react/src/plugin-api/PluginHost.tsx676-687](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L676-L687)

**Right panels** are rendered inside the viewport as overlays that scroll with content [packages/react/src/plugin-api/PluginHost.tsx490-536](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L490-L536) This keeps right panels adjacent to the page content rather than fixed to the window edge. Panel position is calculated based on the first page's right edge [packages/react/src/plugin-api/PluginHost.tsx419-468](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L419-L468)

### Panel Component Props

Each panel component receives [packages/react/src/plugin-api/PluginHost.tsx658-666](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L658-L666):

```
<Panel
  editorView={editorView}
  doc={editorView?.state.doc ?? null}
  scrollToPosition={scrollToPosition}
  selectRange={selectRange}
  pluginState={pluginState}
  panelWidth={size}
  renderedDomContext={renderedDomContext ?? null}
/>

```

The `scrollToPosition` and `selectRange` callbacks allow panels to interact with the editor programmatically [packages/react/src/plugin-api/PluginHost.tsx321-355](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L321-L355)

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx28-36](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L28-L36) [packages/react/src/plugin-api/PluginHost.tsx594-671](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L594-L671) [packages/react/src/plugin-api/PluginHost.tsx419-468](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L419-L468)

## Overlay System

Plugins can render custom visual overlays on top of the editor canvas for highlights, decorations, and interactive elements.

### Overlay Rendering Flow

The overlay system allows plugins to render visual elements positioned absolutely over the editor content. Common use cases include:

- Selection highlights
- Comment markers
- Error indicators
- Drag handles
- Custom decorations

### Overlay Container

The `PluginHost` creates overlay elements at [packages/react/src/plugin-api/PluginHost.tsx472-551](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L472-L551) For each plugin with a `renderOverlay` function:

```
if (plugin.renderOverlay) {
  const pluginState = lifecycleSnapshot.states.get(plugin.id);
  overlays.push(
    <div key={`overlay-${plugin.id}`} className="plugin-overlay" data-plugin-id={plugin.id}>
      {plugin.renderOverlay(renderedDomContext, pluginState, editorView)}
    </div>
  );
}
```

The `renderOverlay` function receives:

- `renderedDomContext` - Rendering context with page positions, zoom, and container references
- `pluginState` - Current plugin state from the lifecycle manager
- `editorView` - ProseMirror editor view for position queries

### CSS Pointer Events

Overlay containers have `pointer-events: none` by default [packages/react/src/plugin-api/PluginHost.tsx166-176](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L166-L176) to allow clicks to pass through to the editor. Individual overlay elements should set `pointer-events: auto` on interactive regions.

The CSS structure at [packages/react/src/plugin-api/PluginHost.tsx167-190](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L167-L190) ensures overlays don't interfere with editor interaction:

```
.plugin-overlays-container {
  position: absolute;
  pointer-events: none;
  overflow: visible;
  z-index: 5;
}
 
.plugin-overlay {
  position: absolute;
  pointer-events: none;
}
```

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx166-190](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L166-L190) [packages/react/src/plugin-api/PluginHost.tsx472-551](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L472-L551)

## State Management

Plugin state is managed through the `PluginLifecycleManager` and exposed to React components via `useSyncExternalStore`.

### State Flow

### Update Debouncing

State updates are debounced via `requestAnimationFrame` to batch rapid changes [packages/react/src/plugin-api/PluginHost.tsx283-288](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L283-L288):

```
let pendingUpdate: number | null = null;
const debouncedUpdate = () => {
  if (pendingUpdate) cancelAnimationFrame(pendingUpdate);
  pendingUpdate = requestAnimationFrame(updatePluginStates);
};
```

This prevents excessive re-renders during rapid input events.

### Transaction Interception

The `PluginHost` wraps the editor's `dispatch` function to catch all transactions [packages/react/src/plugin-api/PluginHost.tsx299-303](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L299-L303):

```
const originalDispatch = editorView.dispatch.bind(editorView);
editorView.dispatch = (tr: unknown) => {
  (originalDispatch as (tr: unknown) => void)(tr);
  debouncedUpdate();
};
```

This ensures plugin state updates whenever the document changes.

### Accessing Plugin State

The `PluginHost` exposes imperative methods via ref at [packages/react/src/plugin-api/PluginHost.tsx380-389](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L380-L389):

```
useImperativeHandle(ref, () => ({
  getPluginState,
  setPluginState,
  getEditorView: () => editorView,
  refreshPluginStates,
}), [getPluginState, setPluginState, editorView, refreshPluginStates]);
```

These methods delegate to the `PluginLifecycleManager` [packages/react/src/plugin-api/PluginHost.tsx358-377](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L358-L377)

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx276-312](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L276-L312) [packages/react/src/plugin-api/PluginHost.tsx358-389](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L358-L389) [packages/core/src/managers/PluginLifecycleManager.ts84-118](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/PluginLifecycleManager.ts#L84-L118)

## Style Injection

Plugin styles are managed through a framework-agnostic `injectStyles` utility.

### Style Injection Flow

The `injectStyles` function at [packages/core/src/managers/PluginLifecycleManager.ts27-46](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/PluginLifecycleManager.ts#L27-L46) creates a `<style>` element with a unique ID and returns a cleanup function:

```
export function injectStyles(pluginId: string, css: string): () => void {
  const styleId = `plugin-styles-${pluginId}`;
  
  const existing = document.getElementById(styleId);
  if (existing) {
    existing.remove();
  }
  
  const style = document.createElement('style');
  style.id = styleId;
  style.textContent = css;
  document.head.appendChild(style);
  
  return () => {
    const el = document.getElementById(styleId);
    if (el) {
      el.remove();
    }
  };
}

```

The `PluginHost` component injects plugin styles at [packages/react/src/plugin-api/PluginHost.tsx270-273](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L270-L273):

```
useEffect(() => {
  const cleanups = plugins.filter((p) => p.styles).map((p) => injectStyles(p.id, p.styles!));
  return () => cleanups.forEach((fn) => fn());
}, [plugins]);
```

Base `PluginHost` styles (panel layout, toggle buttons, overlay containers) are injected separately at [packages/react/src/plugin-api/PluginHost.tsx315-318](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L315-L318) using styles defined at [packages/react/src/plugin-api/PluginHost.tsx42-190](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L42-L190)

**Sources:** [packages/core/src/managers/PluginLifecycleManager.ts23-46](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/PluginLifecycleManager.ts#L23-L46) [packages/react/src/plugin-api/PluginHost.tsx38-318](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L38-L318)

## Integration with ProseMirror

Plugins can provide ProseMirror plugins that are automatically installed in the editor.

### ProseMirror Plugin Collection

The `PluginHost` collects ProseMirror plugins from all registered plugins at [packages/react/src/plugin-api/PluginHost.tsx392-400](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L392-L400):

```
const externalProseMirrorPlugins = useMemo(() => {
  const pmPlugins: ProseMirrorPlugin[] = [];
  for (const plugin of plugins) {
    if (plugin.proseMirrorPlugins) {
      pmPlugins.push(...plugin.proseMirrorPlugins);
    }
  }
  return pmPlugins;
}, [plugins]);
```

These are injected into the editor via the `externalPlugins` prop when cloning the child element [packages/react/src/plugin-api/PluginHost.tsx579](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L579-L579)

### Plugin Integration Pattern

A typical plugin structure combining React UI with ProseMirror behavior:

```
const myPlugin: ReactEditorPlugin = {
  id: 'my-plugin',
  name: 'My Plugin',
  
  // ProseMirror plugins for document manipulation
  proseMirrorPlugins: [
    new Plugin({
      key: new PluginKey('my-plugin'),
      state: { /* ... */ },
      view: () => ({ /* ... */ })
    })
  ],
  
  // React panel for UI
  Panel: MyPluginPanel,
  panelConfig: { position: 'right' },
  
  // Lifecycle hooks
  initialize: (view) => ({ /* initial state */ }),
  onStateChange: (view) => ({ /* updated state */ }),
  destroy: () => { /* cleanup */ }
};
```

The ProseMirror plugins are installed in the editor's plugin array, while the React panel receives the current editor state via the `pluginState` prop.

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx392-400](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L392-L400) [packages/react/src/plugin-api/PluginHost.tsx577-592](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L577-L592)



### On this page

- [Plugin Architecture](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#plugin-architecture)
- [Overview](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#overview)
- [Two-Layer Architecture](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#two-layer-architecture)
- [PluginHost Component](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#pluginhost-component)
- [Component Responsibilities](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#component-responsibilities)
- [Usage Pattern](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#usage-pattern)
- [Plugin Lifecycle](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#plugin-lifecycle)
- [Initialization Phase](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#initialization-phase)
- [State Update Phase](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#state-update-phase)
- [Cleanup Phase](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#cleanup-phase)
- [Manager System](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#manager-system)
- [Subscribable Base Class](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#subscribable-base-class)
- [Manager Class Hierarchy](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#manager-class-hierarchy)
- [Panel System](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#panel-system)
- [Panel Configuration](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#panel-configuration)
- [Panel Rendering](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#panel-rendering)
- [Panel Component Props](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#panel-component-props)
- [Overlay System](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#overlay-system)
- [Overlay Rendering Flow](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#overlay-rendering-flow)
- [Overlay Container](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#overlay-container)
- [CSS Pointer Events](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#css-pointer-events)
- [State Management](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#state-management)
- [State Flow](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#state-flow)
- [Update Debouncing](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#update-debouncing)
- [Transaction Interception](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#transaction-interception)
- [Accessing Plugin State](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#accessing-plugin-state)
- [Style Injection](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#style-injection)
- [Style Injection Flow](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#style-injection-flow)
- [Integration with ProseMirror](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#integration-with-prosemirror)
- [ProseMirror Plugin Collection](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#prosemirror-plugin-collection)
- [Plugin Integration Pattern](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture#plugin-integration-pattern)



---

# 6.2 Creating Plugins
# Creating Plugins

Relevant source files

- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/README.md?plain=1)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/assets/editor.png)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/AutoSaveManager.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/ClipboardManager.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/EditorCoordinator.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/ErrorManager.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/LayoutCoordinator.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/PluginLifecycleManager.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/Subscribable.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/TableSelectionManager.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/index.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/types.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx)

This page provides a practical guide for creating custom plugins that extend the editor's functionality. Plugins can add UI panels, render overlays on the document, inject ProseMirror extensions, and maintain their own state. For information about the plugin architecture and lifecycle management, see [Plugin Architecture](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture). For documentation on the built-in manager classes, see [Manager Classes](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes).

---

## Plugin Interface

Plugins implement the `ReactEditorPlugin` interface, which defines the contract between your plugin and the `PluginHost` component. The interface consists of required identification fields and optional lifecycle hooks, UI components, and extension points.

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx22-24](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L22-L24)

### Required Fields

|Field|Type|Description|
|---|---|---|
|`id`|`string`|Unique identifier for the plugin (used for state storage and CSS injection)|
|`name`|`string`|Human-readable plugin name (displayed in panel headers)|

### Optional Fields

|Field|Type|Description|
|---|---|---|
|`initialize`|`(view: EditorView) => T`|Create initial plugin state when editor loads|
|`onStateChange`|`(view: EditorView) => T \| undefined`|Update plugin state when editor changes|
|`destroy`|`() => void`|Clean up resources when plugin unmounts|
|`Panel`|`React.ComponentType<PanelProps>`|React component for sidebar panel UI|
|`renderOverlay`|`(context, state, view) => ReactNode`|Render decorations/highlights in viewport|
|`proseMirrorPlugins`|`ProseMirrorPlugin[]`|ProseMirror plugins to inject into editor|
|`panelConfig`|`PanelConfig`|Panel positioning and sizing configuration|
|`styles`|`string`|CSS styles to inject for this plugin|

**Sources:** [packages/react/src/plugin-api/types.ts1-100](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/types.ts#L1-L100) [packages/core/src/managers/types.ts120-138](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/types.ts#L120-L138)

---

## Plugin Lifecycle

Plugins follow a three-phase lifecycle managed by `PluginLifecycleManager`: initialization, state updates, and destruction.

**Sources:** [packages/core/src/managers/PluginLifecycleManager.ts52-148](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/PluginLifecycleManager.ts#L52-L148) [packages/react/src/plugin-api/PluginHost.tsx250-267](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L250-L267)

### initialize(editorView)

Called once when the plugin is mounted. Use this to:

- Create initial plugin state
- Register event listeners
- Initialize external resources
- Return the initial state object

The `PluginLifecycleManager` calls this method and stores the returned state in a map keyed by plugin ID.

**Sources:** [packages/core/src/managers/PluginLifecycleManager.ts68-82](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/PluginLifecycleManager.ts#L68-L82)

### onStateChange(editorView)

Called whenever the editor state changes (selection, document edits, etc.). Use this to:

- Compute derived state from the editor
- Check selection or document structure
- Return `undefined` if state hasn't changed (optimization)
- Return new state to trigger a re-render

State updates are debounced via `requestAnimationFrame` to avoid excessive re-renders.

**Sources:** [packages/core/src/managers/PluginLifecycleManager.ts87-106](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/PluginLifecycleManager.ts#L87-L106) [packages/react/src/plugin-api/PluginHost.tsx276-311](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L276-L311)

### destroy()

Called when the plugin is unmounted. Use this to:

- Remove event listeners
- Cancel timers
- Release external resources
- Clear cached data

**Sources:** [packages/core/src/managers/PluginLifecycleManager.ts121-140](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/PluginLifecycleManager.ts#L121-L140)

---

## Minimal Plugin Example

Here's a minimal plugin that tracks the document word count:

```
import type { ReactEditorPlugin } from '@eigenpal/docx-js-editor';
import type { EditorView } from 'prosemirror-view';
 
interface WordCountState {
  wordCount: number;
}
 
export const wordCountPlugin: ReactEditorPlugin = {
  id: 'word-count',
  name: 'Word Count',
  
  initialize: (view: EditorView): WordCountState => {
    return { wordCount: countWords(view.state.doc.textContent) };
  },
  
  onStateChange: (view: EditorView): WordCountState | undefined => {
    const newCount = countWords(view.state.doc.textContent);
    return { wordCount: newCount };
  },
};
 
function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}
```

This plugin:

- Defines a unique `id` and human-readable `name`
- Implements `initialize` to compute initial word count
- Implements `onStateChange` to recompute on every edit
- Stores state in a simple `{ wordCount: number }` object

**Usage:**

```
<PluginHost plugins={[wordCountPlugin]}>
  <DocxEditor documentBuffer={buffer} />
</PluginHost>
```

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx201-267](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L201-L267) [README.md59-69](https://github.com/eigenpal/docx-editor/blob/74f74f87/README.md?plain=1#L59-L69)

---

## Adding UI Panels

Panels are sidebar components that display plugin-specific UI. The `Panel` component receives editor state and can interact with the document.

### PanelProps Interface

```
interface PanelProps {
  editorView: EditorView | null;
  doc: Node | null;
  scrollToPosition: (pos: number) => void;
  selectRange: (from: number, to: number) => void;
  pluginState: unknown;
  panelWidth: number;
  renderedDomContext: RenderedDomContext | null;
}
```

|Property|Description|
|---|---|
|`editorView`|ProseMirror editor view for dispatching transactions|
|`doc`|Current ProseMirror document node|
|`scrollToPosition`|Scroll to a specific document position|
|`selectRange`|Select a range of text|
|`pluginState`|Your plugin's state (returned from `initialize`/`onStateChange`)|
|`panelWidth`|Current panel width in pixels|
|`renderedDomContext`|Rendering context for position calculations|

**Sources:** [packages/react/src/plugin-api/types.ts40-60](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/types.ts#L40-L60)

### Example: Word Count Panel

```
import type { PanelProps } from '@eigenpal/docx-js-editor';
 
function WordCountPanel({ pluginState }: PanelProps) {
  const state = pluginState as WordCountState;
  
  return (
    <div style={{ padding: '16px' }}>
      <h3>Word Count</h3>
      <p>Total words: {state.wordCount}</p>
    </div>
  );
}
 
export const wordCountPlugin: ReactEditorPlugin = {
  id: 'word-count',
  name: 'Word Count',
  initialize: (view) => ({ wordCount: countWords(view.state.doc.textContent) }),
  onStateChange: (view) => ({ wordCount: countWords(view.state.doc.textContent) }),
  Panel: WordCountPanel,
  panelConfig: {
    position: 'right',
    defaultSize: 240,
    collapsible: true,
  },
};
```

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx472-550](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L472-L550) [packages/react/src/plugin-api/types.ts62-72](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/types.ts#L62-L72)

### Panel Configuration

The `panelConfig` object controls panel positioning and behavior:

```
interface PanelConfig {
  position?: 'left' | 'right' | 'bottom';
  defaultSize?: number;          // Width (left/right) or height (bottom) in pixels
  minSize?: number;              // Minimum size when resizing
  maxSize?: number;              // Maximum size when resizing
  resizable?: boolean;           // Allow user to resize
  collapsible?: boolean;         // Show collapse/expand button
  defaultCollapsed?: boolean;    // Start collapsed
}
```

Default values:

```
const DEFAULT_PANEL_CONFIG = {
  position: 'right',
  defaultSize: 280,
  minSize: 200,
  maxSize: 500,
  resizable: true,
  collapsible: true,
  defaultCollapsed: false,
};

```

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx27-36](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L27-L36) [packages/react/src/plugin-api/types.ts62-72](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/types.ts#L62-L72)

---

## Adding Overlays

Overlays render decorations, highlights, or interactive elements directly on the document viewport. They scroll with the content and can be positioned relative to document elements.

### RenderedDomContext

The `renderOverlay` method receives a `RenderedDomContext` object that provides:

|Property|Type|Description|
|---|---|---|
|`pagesContainer`|`HTMLElement`|Scroll container for pages|
|`zoom`|`number`|Current zoom level (1.0 = 100%)|
|`getContainerOffset()`|`() => { x: number, y: number }`|Offset of container in viewport|

**Sources:** [packages/react/src/plugin-api/types.ts74-95](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/types.ts#L74-L95)

### Example: Selection Highlight Overlay

```
export const highlightPlugin: ReactEditorPlugin = {
  id: 'highlight',
  name: 'Highlights',
  
  renderOverlay: (context, pluginState, editorView) => {
    if (!editorView) return null;
    
    const { selection } = editorView.state;
    if (selection.empty) return null;
    
    // Find DOM node for selection
    const domStart = editorView.domAtPos(selection.from);
    const element = domStart.node.parentElement;
    if (!element) return null;
    
    // Get element position
    const rect = element.getBoundingClientRect();
    const containerOffset = context.getContainerOffset();
    
    // Calculate position in overlay coordinate system
    const x = (rect.left - containerOffset.x) / context.zoom;
    const y = (rect.top - containerOffset.y) / context.zoom;
    
    return (
      <div
        style={{
          position: 'absolute',
          left: `${x}px`,
          top: `${y}px`,
          width: `${rect.width / context.zoom}px`,
          height: `${rect.height / context.zoom}px`,
          background: 'rgba(255, 255, 0, 0.3)',
          pointerEvents: 'none',
        }}
      />
    );
  },
};
```

**Overlay Rendering Flow:**

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx470-550](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L470-L550) [packages/react/src/plugin-api/types.ts40-47](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/types.ts#L40-L47)

---

## Adding ProseMirror Extensions

Plugins can inject ProseMirror plugins to extend editing behavior, add custom commands, or handle keyboard shortcuts.

### Example: Auto-Capitalize Plugin

```
import { Plugin as ProseMirrorPlugin } from 'prosemirror-state';
import type { ReactEditorPlugin } from '@eigenpal/docx-js-editor';
 
const autoCapitalizePlugin = new ProseMirrorPlugin({
  key: new PluginKey('autoCapitalize'),
  
  appendTransaction(transactions, oldState, newState) {
    // Auto-capitalize first letter of sentences
    if (!transactions.some(tr => tr.docChanged)) return null;
    
    const tr = newState.tr;
    let modified = false;
    
    newState.doc.descendants((node, pos) => {
      if (node.isText && node.text) {
        const text = node.text;
        // Simple sentence detection
        if (/^[a-z]/.test(text) && pos > 0) {
          const $pos = newState.doc.resolve(pos);
          const before = $pos.nodeBefore;
          if (before?.isText && /[.!?]\s*$/.test(before.text || '')) {
            const capitalized = text[0].toUpperCase() + text.slice(1);
            tr.insertText(capitalized, pos, pos + text.length);
            modified = true;
          }
        }
      }
    });
    
    return modified ? tr : null;
  },
});
 
export const autoCapPlugin: ReactEditorPlugin = {
  id: 'auto-capitalize',
  name: 'Auto Capitalize',
  proseMirrorPlugins: [autoCapitalizePlugin],
};

```

**Plugin Collection and Injection:**

The `PluginHost` collects all `proseMirrorPlugins` arrays from registered plugins and passes them to the child editor via the `externalPlugins` prop.

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx391-400](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L391-L400) [packages/react/src/plugin-api/PluginHost.tsx577-586](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L577-L586)

---

## Plugin State Management

Plugin state flows through the lifecycle manager using the subscribe/snapshot pattern. State updates trigger re-renders of panels and overlays.

### Reading Plugin State

In your `Panel` or `renderOverlay` function, the current state is provided via the `pluginState` parameter:

```
function MyPanel({ pluginState }: PanelProps) {
  const state = pluginState as MyPluginState;
  return <div>Count: {state.count}</div>;
}

```

### Updating Plugin State

State updates happen in two ways:

1. **Automatic via `onStateChange`**: Return new state whenever editor changes
2. **Manual via `setPluginState`**: For state changes not tied to editor state

```
// In Panel component
function MyPanel({ pluginState, editorView }: PanelProps) {
  const pluginHost = useContext(PluginHostContext);
  
  const handleClick = () => {
    // Manual state update
    pluginHost.setPluginState('my-plugin', { count: 42 });
  };
  
  return <button onClick={handleClick}>Update</button>;
}
```

**Note:** Direct `setPluginState` access requires getting the `PluginHostRef`. For most use cases, computing state in `onStateChange` is preferred.

**Sources:** [packages/core/src/managers/PluginLifecycleManager.ts108-118](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/PluginLifecycleManager.ts#L108-L118) [packages/react/src/plugin-api/PluginHost.tsx358-377](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L358-L377)

### State Update Performance

State updates are debounced via `requestAnimationFrame` to prevent excessive re-renders:

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx278-311](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L278-L311)

---

## Styling Plugins

Plugins can inject CSS styles that are scoped to their ID to avoid conflicts.

### CSS Injection

Provide a `styles` string in your plugin definition:

```
export const myPlugin: ReactEditorPlugin = {
  id: 'my-plugin',
  name: 'My Plugin',
  styles: `
    .my-plugin-highlight {
      background: rgba(255, 255, 0, 0.3);
      border-radius: 2px;
    }
    
    .my-plugin-panel-header {
      font-weight: bold;
      padding: 8px;
      border-bottom: 1px solid #e0e0e0;
    }
  `,
  Panel: MyPanel,
};

```

The `PluginHost` automatically injects these styles into a `<style>` element with ID `plugin-styles-{pluginId}` and removes them when the plugin unmounts.

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx269-273](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L269-L273) [packages/core/src/managers/PluginLifecycleManager.ts27-46](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/PluginLifecycleManager.ts#L27-L46)

### Style Organization

For larger plugins, organize styles in a separate file:

```
// myPlugin.styles.ts
export const MY_PLUGIN_STYLES = `
  .my-plugin-container {
    padding: 16px;
  }
  
  .my-plugin-item {
    margin-bottom: 8px;
    cursor: pointer;
  }
  
  .my-plugin-item:hover {
    background: #f5f5f5;
  }
`;
 
// myPlugin.ts
import { MY_PLUGIN_STYLES } from './myPlugin.styles';
 
export const myPlugin: ReactEditorPlugin = {
  id: 'my-plugin',
  name: 'My Plugin',
  styles: MY_PLUGIN_STYLES,
  Panel: MyPanel,
};
```

**CSS Scoping Best Practice:**

Prefix all class names with your plugin ID to avoid conflicts:

```
/* Good */
.word-counter-panel { }
.word-counter-button { }
 
/* Bad - may conflict with other plugins */
.panel { }
.button { }
```

**Sources:** [packages/core/src/managers/PluginLifecycleManager.ts23-46](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/PluginLifecycleManager.ts#L23-L46)

---

## Complete Example: Document Outline Plugin

Here's a complete plugin that displays a document outline panel and allows navigation by clicking headings.

```
import type { ReactEditorPlugin, PanelProps } from '@eigenpal/docx-js-editor';
import type { EditorView } from 'prosemirror-view';
import type { Node as PMNode } from 'prosemirror-model';
 
// ============================================================================
// STATE
// ============================================================================
 
interface OutlineItem {
  text: string;
  level: number;
  pos: number;
}
 
interface OutlineState {
  items: OutlineItem[];
}
 
// ============================================================================
// LIFECYCLE
// ============================================================================
 
function extractOutline(doc: PMNode): OutlineItem[] {
  const items: OutlineItem[] = [];
  
  doc.descendants((node, pos) => {
    if (node.type.name === 'paragraph') {
      const heading = node.attrs.heading;
      if (heading && heading.level) {
        const text = node.textContent.trim();
        if (text) {
          items.push({
            text,
            level: heading.level,
            pos,
          });
        }
      }
    }
  });
  
  return items;
}
 
function initializeOutline(view: EditorView): OutlineState {
  return { items: extractOutline(view.state.doc) };
}
 
function onOutlineStateChange(view: EditorView): OutlineState {
  return { items: extractOutline(view.state.doc) };
}
 
// ============================================================================
// PANEL UI
// ============================================================================
 
function OutlinePanel({ pluginState, scrollToPosition }: PanelProps) {
  const state = pluginState as OutlineState;
  
  if (state.items.length === 0) {
    return (
      <div className="outline-empty">
        No headings found in document
      </div>
    );
  }
  
  return (
    <div className="outline-container">
      {state.items.map((item, index) => (
        <div
          key={index}
          className={`outline-item outline-level-${item.level}`}
          onClick={() => scrollToPosition(item.pos)}
        >
          {item.text}
        </div>
      ))}
    </div>
  );
}
 
// ============================================================================
// STYLES
// ============================================================================
 
const OUTLINE_STYLES = `
  .outline-container {
    padding: 8px 0;
  }
  
  .outline-empty {
    padding: 16px;
    color: #999;
    text-align: center;
    font-size: 14px;
  }
  
  .outline-item {
    padding: 6px 12px;
    cursor: pointer;
    font-size: 14px;
    border-left: 2px solid transparent;
    transition: background 0.15s;
  }
  
  .outline-item:hover {
    background: #f0f0f0;
    border-left-color: #0066cc;
  }
  
  .outline-level-1 {
    font-weight: 600;
    padding-left: 12px;
  }
  
  .outline-level-2 {
    padding-left: 24px;
  }
  
  .outline-level-3 {
    padding-left: 36px;
    font-size: 13px;
  }
  
  .outline-level-4,
  .outline-level-5,
  .outline-level-6 {
    padding-left: 48px;
    font-size: 12px;
  }
`;
 
// ============================================================================
// PLUGIN DEFINITION
// ============================================================================
 
export const outlinePlugin: ReactEditorPlugin = {
  id: 'document-outline',
  name: 'Outline',
  
  initialize: initializeOutline,
  onStateChange: onOutlineStateChange,
  
  Panel: OutlinePanel,
  
  panelConfig: {
    position: 'left',
    defaultSize: 240,
    minSize: 180,
    maxSize: 400,
    collapsible: true,
    defaultCollapsed: false,
  },
  
  styles: OUTLINE_STYLES,
};
```

**Usage:**

```
import { PluginHost } from '@eigenpal/docx-js-editor';
import { outlinePlugin } from './outlinePlugin';
 
function App() {
  return (
    <PluginHost plugins={[outlinePlugin]}>
      <DocxEditor documentBuffer={buffer} />
    </PluginHost>
  );
}
```

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx1-600](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L1-L600) [packages/react/src/plugin-api/types.ts1-100](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/types.ts#L1-L100)

---

## Best Practices

### Performance

1. **Optimize `onStateChange`**: Return `undefined` if state hasn't actually changed to avoid unnecessary re-renders
    
    ```
onStateChange: (view) => {
  const newCount = countWords(view.state.doc.textContent);
  const oldState = /* get previous state somehow */;
  if (newCount === oldState.count) {
    return undefined; // No change
  }
  return { count: newCount };
}
    ```
    
2. **Debounce expensive computations**: Use the built-in RAF debouncing by keeping computations in `onStateChange` lightweight
    
3. **Memoize panel renders**: Use `React.memo` for panel components to prevent re-renders when props haven't changed
    

### State Management

1. **Keep state serializable**: Plugin state should be JSON-serializable for future persistence features
    
2. **Use TypeScript interfaces**: Define clear interfaces for your plugin state
    
3. **Initialize with valid state**: Always return a complete state object from `initialize`, even if it's empty
    

### UI/UX

1. **Provide empty states**: Show helpful messages when panels have no content to display
    
2. **Handle loading states**: If your plugin does async work, include loading indicators in your state
    
3. **Use consistent styling**: Follow the editor's design system for visual coherence
    
4. **Make overlays non-interactive by default**: Set `pointerEvents: 'none'` on overlay containers to let clicks pass through to the editor
    

### Cleanup

1. **Remove event listeners**: Clean up any DOM event listeners in `destroy()`
    
2. **Cancel async operations**: Track and cancel pending promises/timers in `destroy()`
    
3. **Clear references**: Set large objects to null to help garbage collection
    

**Sources:** [packages/core/src/managers/PluginLifecycleManager.ts87-106](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/PluginLifecycleManager.ts#L87-L106) [packages/react/src/plugin-api/PluginHost.tsx187-189](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L187-L189)


### On this page

- [Creating Plugins](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#creating-plugins)
- [Plugin Interface](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#plugin-interface)
- [Required Fields](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#required-fields)
- [Optional Fields](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#optional-fields)
- [Plugin Lifecycle](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#plugin-lifecycle)
- [initialize(editorView)](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#initializeeditorview)
- [onStateChange(editorView)](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#onstatechangeeditorview)
- [destroy()](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#destroy)
- [Minimal Plugin Example](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#minimal-plugin-example)
- [Adding UI Panels](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#adding-ui-panels)
- [PanelProps Interface](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#panelprops-interface)
- [Example: Word Count Panel](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#example-word-count-panel)
- [Panel Configuration](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#panel-configuration)
- [Adding Overlays](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#adding-overlays)
- [RenderedDomContext](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#rendereddomcontext)
- [Example: Selection Highlight Overlay](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#example-selection-highlight-overlay)
- [Adding ProseMirror Extensions](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#adding-prosemirror-extensions)
- [Example: Auto-Capitalize Plugin](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#example-auto-capitalize-plugin)
- [Plugin State Management](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#plugin-state-management)
- [Reading Plugin State](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#reading-plugin-state)
- [Updating Plugin State](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#updating-plugin-state)
- [State Update Performance](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#state-update-performance)
- [Styling Plugins](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#styling-plugins)
- [CSS Injection](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#css-injection)
- [Style Organization](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#style-organization)
- [Complete Example: Document Outline Plugin](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#complete-example-document-outline-plugin)
- [Best Practices](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#best-practices)
- [Performance](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#performance)
- [State Management](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#state-management)
- [UI/UX](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#uiux)
- [Cleanup](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins#cleanup)


---

# 6.3 Manager Classes
# Manager Classes

Relevant source files

- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/AutoSaveManager.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/ClipboardManager.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/EditorCoordinator.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/ErrorManager.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/LayoutCoordinator.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/PluginLifecycleManager.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/Subscribable.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/TableSelectionManager.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/index.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/types.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx)

Manager classes are framework-agnostic business logic components that encapsulate state management and coordination logic for the editor. They use the Subscribable pattern to expose state changes to UI frameworks via a subscribe/getSnapshot interface, making them compatible with React's `useSyncExternalStore`, Vue's reactivity system, and other framework patterns.

For information about the plugin system that uses managers, see [Plugin Architecture](https://deepwiki.com/eigenpal/docx-editor/6.1-plugin-architecture). For creating plugins that leverage managers, see [Creating Plugins](https://deepwiki.com/eigenpal/docx-editor/6.2-creating-plugins).

## Overview

Manager classes were extracted from React components and hooks to separate business logic from presentation. Each manager handles a specific domain of editor functionality and exposes its state through a standardized snapshot interface.

**Sources:** [packages/core/src/managers/index.ts1-74](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/index.ts#L1-L74) [packages/core/src/managers/Subscribable.ts1-54](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/Subscribable.ts#L1-L54)

## The Subscribable Pattern

All stateful managers extend the `Subscribable<TSnapshot>` base class, which implements a lightweight pub/sub pattern for framework integration.

### Class Structure

**Sources:** [packages/core/src/managers/Subscribable.ts1-54](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/Subscribable.ts#L1-L54) [packages/core/src/managers/types.ts1-138](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/types.ts#L1-L138)

### Subscribe/GetSnapshot Pattern

The pattern works by exposing two bound methods that UI frameworks can consume:

|Method|Signature|Description|
|---|---|---|
|`subscribe`|`(listener: () => void) => (() => void)`|Registers a listener and returns an unsubscribe function|
|`getSnapshot`|`() => TSnapshot`|Returns the current snapshot (stable reference)|

**React Integration Example:**

```
const snapshot = useSyncExternalStore(
  manager.subscribe,
  manager.getSnapshot
);

```

**Sources:** [packages/core/src/managers/Subscribable.ts20-38](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/Subscribable.ts#L20-L38)

### State Update Flow

**Sources:** [packages/core/src/managers/Subscribable.ts39-53](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/Subscribable.ts#L39-L53)

## PluginLifecycleManager

Manages the lifecycle of editor plugins including initialization, state updates, and cleanup. Used by `PluginHost` to coordinate plugin behavior.

### Responsibilities

- Initialize plugins with `EditorView` reference
- Track plugin state by plugin ID
- Update all plugin states via `onStateChange` callbacks
- Provide get/set API for plugin state access
- Clean up plugins on destroy

### State Shape

```
interface PluginLifecycleSnapshot {
  states: Map<string, unknown>;  // Plugin ID → state
  version: number;                // Incremented on change
}
```

### Key Methods

|Method|Parameters|Description|
|---|---|---|
|`initialize`|`plugins: PluginLifecycleConfig[], editorView: EditorView`|Initialize all plugins|
|`updateStates`|`editorView: EditorView`|Call `onStateChange` on all plugins|
|`getPluginState<T>`|`pluginId: string`|Get plugin state by ID|
|`setPluginState<T>`|`pluginId: string, state: T`|Set plugin state by ID|
|`destroy`|-|Clean up all plugins|

### Usage Pattern

**Sources:** [packages/core/src/managers/PluginLifecycleManager.ts1-149](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/PluginLifecycleManager.ts#L1-L149) [packages/react/src/plugin-api/PluginHost.tsx220-267](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L220-L267)

### CSS Injection Utility

The manager exports an `injectStyles` utility function for plugin CSS injection:

```
export function injectStyles(pluginId: string, css: string): () => void
```

This creates a `<style>` element with ID `plugin-styles-${pluginId}` and returns a cleanup function. Note that the React `PluginHost` component manages CSS injection separately from the lifecycle manager.

**Sources:** [packages/core/src/managers/PluginLifecycleManager.ts23-46](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/PluginLifecycleManager.ts#L23-L46) [packages/react/src/plugin-api/PluginHost.tsx270-273](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/plugin-api/PluginHost.tsx#L270-L273)

## AutoSaveManager

Provides automatic document saving to `localStorage` with configurable intervals, debouncing, and recovery capabilities.

### Configuration Options

```
interface AutoSaveManagerOptions {
  storageKey?: string;           // Default: 'docx-editor-autosave'
  interval?: number;             // Default: 30000 (30 seconds)
  maxAge?: number;               // Default: 24 hours
  saveOnChange?: boolean;        // Default: true
  debounceDelay?: number;        // Default: 2000 (2 seconds)
  onSave?: (timestamp: Date) => void;
  onError?: (error: Error) => void;
  onRecoveryAvailable?: (savedDocument: SavedDocumentData) => void;
}
```

### State Shape

```
interface AutoSaveSnapshot {
  status: 'idle' | 'saving' | 'saved' | 'error';
  lastSaveTime: Date | null;
  hasRecoveryData: boolean;
  isEnabled: boolean;
}

```

### Key Methods

|Method|Returns|Description|
|---|---|---|
|`onDocumentChanged`|`void`|Notify manager of document updates (triggers debounced save)|
|`save`|`Promise<boolean>`|Manually save document to localStorage|
|`clear`|`void`|Delete auto-saved data from storage|
|`getRecoveryData`|`SavedDocumentData \| null`|Get recovery data if available|
|`acceptRecovery`|`Document \| null`|Accept recovery and return document|
|`dismissRecovery`|`void`|Dismiss recovery and clear saved data|
|`enable` / `disable`|`void`|Enable/disable auto-save and timers|
|`startInterval`|`void`|Start the periodic save timer|
|`destroy`|`void`|Stop timers and perform final save|

### Save Flow

**Sources:** [packages/core/src/managers/AutoSaveManager.ts1-367](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/AutoSaveManager.ts#L1-L367)

### Storage Format

Documents are saved as `SavedDocumentData` with the following structure:

```
interface SavedDocumentData {
  document: Document;    // Serialized with originalBuffer: null
  savedAt: string;       // ISO timestamp
  version: number;       // Format version (currently 1)
  documentId?: string;   // Optional identifier
}

```

**Sources:** [packages/core/src/managers/types.ts59-69](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/types.ts#L59-L69) [packages/core/src/managers/AutoSaveManager.ts47-49](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/AutoSaveManager.ts#L47-L49)

### Utility Functions

The manager exports several utility functions for UI consumption:

|Function|Signature|Description|
|---|---|---|
|`formatLastSaveTime`|`(date: Date \| null) => string`|Format save time as "Just now", "5 minutes ago", etc.|
|`getAutoSaveStatusLabel`|`(status: AutoSaveStatus) => string`|Get display label for status|
|`getAutoSaveStorageSize`|`(storageKey?: string) => number`|Get bytes used by auto-save data|
|`formatStorageSize`|`(bytes: number) => string`|Format bytes as "1.5 KB", "2.3 MB", etc.|
|`isAutoSaveSupported`|`() => boolean`|Check if localStorage is available|

**Sources:** [packages/core/src/managers/AutoSaveManager.ts316-366](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/AutoSaveManager.ts#L316-L366)

## TableSelectionManager

Manages table cell selection state by tracking cell coordinates and providing mutation helpers for table operations.

### State Shape

```
interface TableSelectionSnapshot {
  selectedCell: CellCoordinates | null;
}
 
interface CellCoordinates {
  tableIndex: number;    // Index among all tables in document
  rowIndex: number;      // Row within table
  columnIndex: number;   // Column within table
}
```

### DOM Integration

The manager works with data attributes in the rendered DOM:

```
const TABLE_DATA_ATTRIBUTES = {
  TABLE_INDEX: 'data-table-index',
  ROW_INDEX: 'data-row',
  COLUMN_INDEX: 'data-col',
  TABLE_CELL: 'data-table-cell',
};
```

### Key Methods

|Method|Parameters|Description|
|---|---|---|
|`selectCell`|`coords: CellCoordinates`|Select a specific cell|
|`clearSelection`|-|Clear the current selection|
|`isCellSelected`|`tableIndex, rowIndex, columnIndex`|Check if cell is selected|
|`getSelectedCell`|-|Get currently selected cell|

### Helper Functions

The manager exports DOM query utilities:

|Function|Description|
|---|---|
|`findTableFromClick`|Walk up DOM from click target to find cell coordinates|
|`getTableFromDocument`|Get table by index from Document model|
|`updateTableInDocument`|Immutably update a table in Document|
|`deleteTableFromDocument`|Immutably delete a table from Document|

### Selection Flow

**Sources:** [packages/core/src/managers/TableSelectionManager.ts1-182](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/TableSelectionManager.ts#L1-L182) [packages/core/src/managers/types.ts83-94](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/types.ts#L83-L94)

## LayoutCoordinator

Coordinates the layout engine pipeline state including selection rendering, drag operations, column resizing, and image interactions.

### State Shape

```
interface LayoutCoordinatorSnapshot {
  hasLayout: boolean;
  selectionRects: SelectionRect[];
  caretPosition: CaretPosition | null;
  selectedImageInfo: ImageSelectionInfo | null;
  isFocused: boolean;
  isDragging: boolean;
  isResizingColumn: boolean;
  isImageInteracting: boolean;
  version: number;
}
```

### Supporting Types

```
interface SelectionRect {
  x: number;
  y: number;
  width: number;
  height: number;
  pageIndex: number;
}
 
interface CaretPosition {
  x: number;
  y: number;
  height: number;
  pageIndex: number;
}
 
interface ImageSelectionInfo {
  pmPos: number;
  pageIndex: number;
  rect: { x: number; y: number; width: number; height: number };
  widthEmu: number;
  heightEmu: number;
  isInline: boolean;
}
 
interface ColumnResizeState {
  isResizing: boolean;
  startX: number;
  columnIndex: number;
  tablePmStart: number;
  originalWidths: { left: number; right: number };
}
```

**Sources:** [packages/core/src/managers/LayoutCoordinator.ts29-86](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/LayoutCoordinator.ts#L29-L86)

### Key Methods

**Sources:** [packages/core/src/managers/LayoutCoordinator.ts136-246](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/LayoutCoordinator.ts#L136-L246)

### Coordination Role

`LayoutCoordinator` serves as the central state manager for `PagedEditor`, tracking all interactive state that affects the visual rendering overlays:

- **Selection overlays:** Blue rectangles and blinking caret
- **Drag selection:** Anchor position for text drag
- **Column resize handles:** Position and delta tracking
- **Image resize handles:** Selection box and interaction state
- **Focus state:** Whether the editor has focus

**Sources:** [packages/core/src/managers/LayoutCoordinator.ts1-267](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/LayoutCoordinator.ts#L1-L267)

## EditorCoordinator

Manages the high-level document editor lifecycle including parsing, font loading, zoom level, and ready state.

### State Shape

```
interface EditorCoordinatorSnapshot {
  loadingState: EditorLoadingState;
  parseError: string | null;
  isReady: boolean;
  zoom: number;
  fontsLoaded: boolean;
  version: number;
}
 
type EditorLoadingState = 'idle' | 'parsing' | 'loading-fonts' | 'ready' | 'error';
```

### Configuration

```
interface EditorCoordinatorOptions {
  initialZoom?: number;                    // Default: 1.0
  onChange?: (document: Document) => void;
  onError?: (error: Error) => void;
}
```

### Key Methods

|Method|Parameters|Description|
|---|---|---|
|`setParsingStarted`|-|Signal that DOCX parsing has started|
|`setDocumentLoaded`|`document: Document`|Signal successful parse|
|`setFontsLoaded`|-|Signal font loading complete|
|`setLoadError`|`error: Error`|Signal an error occurred|
|`getDocument`|-|Get the current document|
|`updateDocument`|`document: Document`|Update document after edits|
|`setZoom`|`zoom: number`|Set zoom level (clamped 0.25-4.0)|
|`getZoom`|-|Get current zoom level|

### Loading State Machine

**Sources:** [packages/core/src/managers/EditorCoordinator.ts1-166](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/EditorCoordinator.ts#L1-L166) [packages/core/src/managers/types.ts1-31](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/types.ts#L1-L31)

## ErrorManager

Pub/sub error notification system for displaying errors, warnings, and info messages to users.

### State Shape

```
interface ErrorManagerSnapshot {
  notifications: ErrorNotification[];
}
 
interface ErrorNotification {
  id: string;
  message: string;
  severity: 'error' | 'warning' | 'info';
  details?: string;
  timestamp: number;
  dismissed?: boolean;
}
```

### Key Methods

|Method|Returns|Description|
|---|---|---|
|`showError`|`string`|Show error notification (persistent)|
|`showWarning`|`string`|Show warning (auto-dismissed after 5s)|
|`showInfo`|`string`|Show info message (auto-dismissed after 5s)|
|`dismiss`|`void`|Dismiss notification by ID|
|`clearAll`|`void`|Clear all notifications|
|`destroy`|`void`|Clean up timers|

### Auto-Dismissal Behavior

|Severity|Auto-Dismiss|
|---|---|
|`error`|No (manual dismissal required)|
|`warning`|Yes (5 seconds)|
|`info`|Yes (5 seconds)|

### Notification Flow

**Sources:** [packages/core/src/managers/ErrorManager.ts1-104](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/ErrorManager.ts#L1-L104) [packages/core/src/managers/types.ts97-116](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/types.ts#L97-L116)

## ClipboardManager

Provides clipboard operation utilities for extracting formatted text runs from DOM selections. Unlike other managers, `ClipboardManager` does not extend `Subscribable` and consists only of utility functions.

### Key Functions

|Function|Returns|Description|
|---|---|---|
|`getSelectionRuns`|`Run[]`|Extract formatted runs from current selection|
|`createSelectionFromDOM`|`ClipboardSelection \| null`|Create selection data structure|
|`extractFormattingFromElement`|`Run['formatting']`|Parse computed styles into formatting|
|`cssColorToHex`|`string \| null`|Convert CSS color to hex|

### ClipboardSelection Type

```
interface ClipboardSelection {
  text: string;
  runs: Run[];
  startParagraphIndex: number;
  startRunIndex: number;
  startOffset: number;
  endParagraphIndex: number;
  endRunIndex: number;
  endOffset: number;
  isMultiParagraph: boolean;
}

```

### Run Extraction Process

### Formatting Extraction

The `extractFormattingFromElement` function reads `window.getComputedStyle()` and maps CSS properties to OOXML formatting:

|CSS Property|OOXML Field|Conversion|
|---|---|---|
|`font-weight >= 700`|`bold: true`|Direct boolean|
|`font-style: italic`|`italic: true`|Direct boolean|
|`text-decoration: underline`|`underline: { style: 'single' }`|Object|
|`text-decoration: line-through`|`strike: true`|Direct boolean|
|`font-size`|`fontSize`|`Math.round((px / 1.333) * 2)` (half-points)|
|`font-family`|`fontFamily: { ascii }`|First font in stack|
|`color`|`color: { rgb }`|Convert to hex|
|`background-color`|`shading: { fill: { rgb } }`|Convert to hex|

**Sources:** [packages/core/src/managers/ClipboardManager.ts1-245](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/ClipboardManager.ts#L1-L245)

## Integration Patterns

### React Integration with useSyncExternalStore

All `Subscribable`-based managers integrate with React using `useSyncExternalStore`:

```
import { useSyncExternalStore } from 'react';
import { AutoSaveManager } from '@eigenpal/docx-core';
 
const manager = useMemo(() => new AutoSaveManager(options), []);
const snapshot = useSyncExternalStore(
  manager.subscribe,
  manager.getSnapshot
);
 
// Access state from snapshot
console.log(snapshot.status);  // 'idle' | 'saving' | 'saved' | 'error'

```

### Manager Lifecycle in Components

**Sources:** [packages/core/src/managers/Subscribable.ts1-54](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/Subscribable.ts#L1-L54)

### Multiple Managers Coordination

Components often use multiple managers simultaneously:

```
// DocxEditor component pattern
const autoSaveManager = useMemo(() => new AutoSaveManager(), []);
const errorManager = useMemo(() => new ErrorManager(), []);
const editorCoordinator = useMemo(() => new EditorCoordinator(), []);
 
const autoSaveSnapshot = useSyncExternalStore(
  autoSaveManager.subscribe,
  autoSaveManager.getSnapshot
);
 
const errorSnapshot = useSyncExternalStore(
  errorManager.subscribe,
  errorManager.getSnapshot
);
 
const editorSnapshot = useSyncExternalStore(
  editorCoordinator.subscribe,
  editorCoordinator.getSnapshot
);
```

### Manager-to-Manager Communication

Managers don't directly reference each other. Instead, component code coordinates between them:

```
// Example: Error handling in document loading
try {
  const doc = await parseDocx(buffer);
  editorCoordinator.setDocumentLoaded(doc);
  autoSaveManager.onDocumentChanged(doc);
} catch (error) {
  editorCoordinator.setLoadError(error);
  errorManager.showError('Failed to load document', error.message);
}
```

**Sources:** [packages/core/src/managers/index.ts1-74](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/index.ts#L1-L74)

## Creating Custom Managers

To create a custom manager that follows the same pattern:

### Step 1: Define Snapshot Type

```
interface MyCustomSnapshot {
  someState: string;
  version: number;
}
```

### Step 2: Extend Subscribable

```
import { Subscribable } from '@eigenpal/docx-core';
 
export class MyCustomManager extends Subscribable<MyCustomSnapshot> {
  private _someState: string = 'initial';
  private _version: number = 0;
 
  constructor() {
    super({
      someState: 'initial',
      version: 0,
    });
  }
 
  // Public API methods
  updateState(newState: string): void {
    this._someState = newState;
    this.emitSnapshot();
  }
 
  // Private helper
  private emitSnapshot(): void {
    this._version++;
    this.setSnapshot({
      someState: this._someState,
      version: this._version,
    });
  }
}

```

### Step 3: Use in React

```
const manager = useMemo(() => new MyCustomManager(), []);
const snapshot = useSyncExternalStore(
  manager.subscribe,
  manager.getSnapshot
);
```

**Sources:** [packages/core/src/managers/Subscribable.ts1-54](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/Subscribable.ts#L1-L54)

## Manager Class Summary

|Manager|Purpose|Key State|Timers|Storage|
|---|---|---|---|---|
|`PluginLifecycleManager`|Plugin state tracking|`Map<id, state>`|No|No|
|`AutoSaveManager`|Auto-save to localStorage|`status`, `lastSaveTime`|Yes (interval, debounce)|Yes (localStorage)|
|`TableSelectionManager`|Table cell selection|`selectedCell`|No|No|
|`LayoutCoordinator`|Layout pipeline state|`selectionRects`, `caretPosition`|No|No|
|`EditorCoordinator`|Document lifecycle|`loadingState`, `zoom`|No|No|
|`ErrorManager`|Error notifications|`notifications[]`|Yes (auto-dismiss)|No|
|`ClipboardManager`|Clipboard utilities|N/A (stateless)|No|No|

**Sources:** [packages/core/src/managers/index.ts1-74](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/managers/index.ts#L1-L74)


### On this page

- [Manager Classes](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#manager-classes)
- [Overview](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#overview)
- [The Subscribable Pattern](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#the-subscribable-pattern)
- [Class Structure](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#class-structure)
- [Subscribe/GetSnapshot Pattern](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#subscribegetsnapshot-pattern)
- [State Update Flow](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#state-update-flow)
- [PluginLifecycleManager](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#pluginlifecyclemanager)
- [Responsibilities](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#responsibilities)
- [State Shape](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#state-shape)
- [Key Methods](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#key-methods)
- [Usage Pattern](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#usage-pattern)
- [CSS Injection Utility](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#css-injection-utility)
- [AutoSaveManager](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#autosavemanager)
- [Configuration Options](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#configuration-options)
- [State Shape](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#state-shape-1)
- [Key Methods](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#key-methods-1)
- [Save Flow](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#save-flow)
- [Storage Format](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#storage-format)
- [Utility Functions](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#utility-functions)
- [TableSelectionManager](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#tableselectionmanager)
- [State Shape](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#state-shape-2)
- [DOM Integration](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#dom-integration)
- [Key Methods](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#key-methods-2)
- [Helper Functions](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#helper-functions)
- [Selection Flow](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#selection-flow)
- [LayoutCoordinator](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#layoutcoordinator)
- [State Shape](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#state-shape-3)
- [Supporting Types](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#supporting-types)
- [Key Methods](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#key-methods-3)
- [Coordination Role](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#coordination-role)
- [EditorCoordinator](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#editorcoordinator)
- [State Shape](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#state-shape-4)
- [Configuration](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#configuration)
- [Key Methods](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#key-methods-4)
- [Loading State Machine](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#loading-state-machine)
- [ErrorManager](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#errormanager)
- [State Shape](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#state-shape-5)
- [Key Methods](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#key-methods-5)
- [Auto-Dismissal Behavior](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#auto-dismissal-behavior)
- [Notification Flow](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#notification-flow)
- [ClipboardManager](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#clipboardmanager)
- [Key Functions](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#key-functions)
- [ClipboardSelection Type](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#clipboardselection-type)
- [Run Extraction Process](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#run-extraction-process)
- [Formatting Extraction](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#formatting-extraction)
- [Integration Patterns](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#integration-patterns)
- [React Integration with useSyncExternalStore](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#react-integration-with-usesyncexternalstore)
- [Manager Lifecycle in Components](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#manager-lifecycle-in-components)
- [Multiple Managers Coordination](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#multiple-managers-coordination)
- [Manager-to-Manager Communication](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#manager-to-manager-communication)
- [Creating Custom Managers](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#creating-custom-managers)
- [Step 1: Define Snapshot Type](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#step-1-define-snapshot-type)
- [Step 2: Extend Subscribable](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#step-2-extend-subscribable)
- [Step 3: Use in React](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#step-3-use-in-react)
- [Manager Class Summary](https://deepwiki.com/eigenpal/docx-editor/6.3-manager-classes#manager-class-summary)



---

# 6 Plugin System
# Plugin System

Relevant source files

- [](README.md?plain=1)
- [](assets/editor.png)
- [](packages/core/src/managers/AutoSaveManager.ts)
- [](packages/core/src/managers/ClipboardManager.ts)
- [](packages/core/src/managers/EditorCoordinator.ts)
- [](packages/core/src/managers/ErrorManager.ts)
- [](packages/core/src/managers/LayoutCoordinator.ts)
- [](packages/core/src/managers/PluginLifecycleManager.ts)
- [](packages/core/src/managers/Subscribable.ts)
- [](packages/core/src/managers/TableSelectionManager.ts)
- [](packages/core/src/managers/index.ts)
- [](packages/core/src/managers/types.ts)
- [](packages/react/src/plugin-api/PluginHost.tsx)

The plugin system provides extensibility for the docx-editor through two complementary layers: **React plugins** for UI extensions (panels, overlays, dialogs) and **ProseMirror extensions** for editing behavior (nodes, marks, commands). The system is built on a framework-agnostic core using the Subscribable pattern for state management, with React-specific integration provided by `PluginHost`.

For information about ProseMirror extensions (nodes, marks, features), see [Extension System](/docx-editor/4.2-extension-system). For information about manager classes that use the Subscribable pattern, see [Manager Classes](/docx-editor/6.3-manager-classes).

---

## Architecture Overview

The plugin system operates in two distinct layers:

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx1-201](packages/react/src/plugin-api/PluginHost.tsx#L1-L201) [packages/core/src/managers/PluginLifecycleManager.ts1-149](packages/core/src/managers/PluginLifecycleManager.ts#L1-L149) [packages/core/src/managers/Subscribable.ts1-54](packages/core/src/managers/Subscribable.ts#L1-L54)

---

## Plugin Host Component

### PluginHost

The `PluginHost` component wraps the editor and orchestrates plugin rendering. It accepts an array of `ReactEditorPlugin` objects and injects their functionality into the editor.

**Key Responsibilities:**

- Initialize plugins via `PluginLifecycleManager`
- Inject plugin CSS styles
- Render plugin panels (left, right, bottom positions)
- Render plugin overlays (highlights, decorations)
- Wrap editor dispatch to trigger plugin state updates
- Provide ref methods for plugin state access

**Basic Usage:**

```
import { PluginHost } from '@eigenpal/docx-js-editor';
 
<PluginHost plugins={[templatePlugin, commentPlugin]}>
  <DocxEditor documentBuffer={file} />
</PluginHost>

```

The `PluginHost` clones the child editor element and injects additional props:

- `externalPlugins` - ProseMirror plugins from all registered plugins
- `pluginOverlays` - React nodes for overlay rendering
- `onRenderedDomContextReady` - Callback to receive rendered DOM context
- `onEditorViewReady` - Callback to receive ProseMirror EditorView

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx201-267](packages/react/src/plugin-api/PluginHost.tsx#L201-L267) [packages/react/src/plugin-api/PluginHost.tsx576-595](packages/react/src/plugin-api/PluginHost.tsx#L576-L595)

### Default Panel Configuration

Panels support flexible positioning and behavior:

|Property|Default|Description|
|---|---|---|
|`position`|`'right'`|Panel position: `'left'`, `'right'`, or `'bottom'`|
|`defaultSize`|`280`|Default width (left/right) or height (bottom) in pixels|
|`minSize`|`200`|Minimum panel size in pixels|
|`maxSize`|`500`|Maximum panel size in pixels|
|`resizable`|`true`|Whether the panel can be resized|
|`collapsible`|`true`|Whether the panel can be collapsed|
|`defaultCollapsed`|`false`|Whether the panel starts collapsed|

Right-positioned panels are rendered inside the viewport overlay and scroll with content, positioned dynamically relative to the page edge.

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx27-36](packages/react/src/plugin-api/PluginHost.tsx#L27-L36) [packages/react/src/plugin-api/PluginHost.tsx415-468](packages/react/src/plugin-api/PluginHost.tsx#L415-L468)

---

## Plugin Lifecycle

### Lifecycle Flow

**Sources:** [packages/core/src/managers/PluginLifecycleManager.ts68-82](packages/core/src/managers/PluginLifecycleManager.ts#L68-L82) [packages/core/src/managers/PluginLifecycleManager.ts88-106](packages/core/src/managers/PluginLifecycleManager.ts#L88-L106) [packages/react/src/plugin-api/PluginHost.tsx250-312](packages/react/src/plugin-api/PluginHost.tsx#L250-L312)

### Lifecycle Methods

Each plugin can implement these optional lifecycle methods:

|Method|Called When|Purpose|
|---|---|---|
|`initialize(editorView)`|Plugin is mounted|Return initial plugin state, setup event listeners|
|`onStateChange(editorView)`|After editor transactions|Return updated state based on current editor state|
|`destroy()`|Plugin is unmounted|Cleanup resources, remove listeners|

**Sources:** [packages/core/src/managers/types.ts122-129](packages/core/src/managers/types.ts#L122-L129)

### State Update Mechanism

The `PluginHost` wraps the editor's dispatch function to trigger plugin state updates:

1. User triggers a transaction (typing, selection change, etc.)
2. `editorView.dispatch(tr)` is called (wrapped by PluginHost)
3. Original dispatch executes the transaction
4. `PluginLifecycleManager.updateStates()` is called (debounced via RAF)
5. Each plugin's `onStateChange()` is called
6. Changed states are stored in the `pluginStates` Map
7. Version counter is incremented
8. Subscribers are notified (React re-renders)

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx276-312](packages/react/src/plugin-api/PluginHost.tsx#L276-L312)

---

## Plugin Lifecycle Manager

### PluginLifecycleManager

The `PluginLifecycleManager` class is a framework-agnostic coordinator for plugin state. It extends `Subscribable` to provide state updates to UI frameworks.

**Core Methods:**

```
class PluginLifecycleManager extends Subscribable<PluginLifecycleSnapshot> {
  initialize(plugins: PluginLifecycleConfig[], editorView: EditorView): void
  updateStates(editorView: EditorView): boolean
  getPluginState<T>(pluginId: string): T | undefined
  setPluginState<T>(pluginId: string, state: T): void
  destroy(): void
}

```

**State Shape:**

```
interface PluginLifecycleSnapshot {
  states: Map<string, unknown>;  // Plugin ID -> plugin state
  version: number;                // Incremented on any state change
}
```

The manager maintains:

- `plugins: PluginLifecycleConfig[]` - Active plugin configurations
- `pluginStates: Map<string, unknown>` - Current state for each plugin
- `version: number` - Change tracking counter

**Sources:** [packages/core/src/managers/PluginLifecycleManager.ts52-148](packages/core/src/managers/PluginLifecycleManager.ts#L52-L148) [packages/core/src/managers/types.ts131-137](packages/core/src/managers/types.ts#L131-L137)

### CSS Injection Utility

The core provides a framework-agnostic `injectStyles()` utility for plugin CSS:

```
function injectStyles(pluginId: string, css: string): () => void
```

This creates a `<style>` element with id `plugin-styles-${pluginId}` in the document head. It returns a cleanup function that removes the style element. The React `PluginHost` uses this utility but manages injection/cleanup through React effects.

**Sources:** [packages/core/src/managers/PluginLifecycleManager.ts26-46](packages/core/src/managers/PluginLifecycleManager.ts#L26-L46) [packages/react/src/plugin-api/PluginHost.tsx38-39](packages/react/src/plugin-api/PluginHost.tsx#L38-L39) [packages/react/src/plugin-api/PluginHost.tsx270-273](packages/react/src/plugin-api/PluginHost.tsx#L270-L273)

---

## Subscribable Pattern

### Subscribable Base Class

All manager classes extend `Subscribable<TSnapshot>`, which provides a pub/sub pattern compatible with React's `useSyncExternalStore` and Vue's `watchEffect`:

**Sources:** [packages/core/src/managers/Subscribable.ts12-53](packages/core/src/managers/Subscribable.ts#L12-L53) [packages/core/src/managers/index.ts9-73](packages/core/src/managers/index.ts#L9-L73)

### Subscribable API

The base class provides three methods:

|Method|Description|
|---|---|
|`subscribe(listener: () => void): () => void`|Register a listener, returns unsubscribe function|
|`getSnapshot(): TSnapshot`|Get the current immutable snapshot|
|`setSnapshot(snapshot: TSnapshot): void`|Update snapshot and notify listeners (protected)|

**React Integration:**

```
import { useSyncExternalStore } from 'react';
 
const snapshot = useSyncExternalStore(
  manager.subscribe,
  manager.getSnapshot
);
```

Subclasses call `setSnapshot()` whenever their state changes. The base class handles listener notification and ensures that `getSnapshot()` returns a stable reference until the state actually changes.

**Sources:** [packages/core/src/managers/Subscribable.ts12-53](packages/core/src/managers/Subscribable.ts#L12-L53)

---

## ReactEditorPlugin Interface

### Plugin Definition

A `ReactEditorPlugin` defines a plugin's UI and behavior:

```
interface ReactEditorPlugin {
  id: string;                              // Unique plugin identifier
  name: string;                            // Display name
  
  // Lifecycle (optional)
  initialize?(editorView: EditorView): unknown;
  onStateChange?(editorView: EditorView): unknown;
  destroy?(): void;
  
  // UI (optional)
  Panel?: React.ComponentType<PanelProps>;
  renderOverlay?(
    context: RenderedDomContext,
    pluginState: unknown,
    editorView: EditorView | null
  ): React.ReactNode;
  
  // Styling (optional)
  styles?: string;
  panelConfig?: PanelConfig;
  
  // ProseMirror integration (optional)
  proseMirrorPlugins?: ProseMirrorPlugin[];
}
```

**Panel Props:**

```
interface PanelProps {
  editorView: EditorView | null;
  doc: Node | null;
  scrollToPosition: (pos: number) => void;
  selectRange: (from: number, to: number) => void;
  pluginState: unknown;
  panelWidth: number;
  renderedDomContext: RenderedDomContext;
}
```

**Sources:** [packages/react/src/plugin-api/types.ts](packages/react/src/plugin-api/types.ts) (referenced in PluginHost)

### Rendered DOM Context

The `RenderedDomContext` provides access to the rendered page layout for overlay rendering:

```
interface RenderedDomContext {
  pagesContainer: HTMLElement;        // Container with all rendered pages
  zoom: number;                       // Current zoom level
  getContainerOffset(): { x: number; y: number };  // Offset for positioning
}
```

This allows plugins to position overlays precisely relative to document content. Right-positioned panels receive this context to render within the viewport.

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx213-216](packages/react/src/plugin-api/PluginHost.tsx#L213-L216) [packages/react/src/plugin-api/PluginHost.tsx553-565](packages/react/src/plugin-api/PluginHost.tsx#L553-L565)

---

## Panel System

### Panel Rendering

Panels are rendered in three possible positions:

1. **Left panels** - Rendered in a `plugin-panels-left` container
2. **Right panels** - Rendered inside the viewport overlay (scrolls with content)
3. **Bottom panels** - Rendered in a `plugin-panels-bottom` container

Right panels are positioned dynamically based on the first page's right edge:

```
// Calculate panel position relative to page right edge
const pageRect = firstPage.getBoundingClientRect();
const containerRect = pagesContainer.getBoundingClientRect();
const pageRightInContainer = (pageRect.right - containerRect.left) / zoom;
const panelLeft = containerOffset.x + pageRightInContainer + 5;  // 5px gap

```

This ensures panels remain aligned with pages as the user scrolls vertically.

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx418-468](packages/react/src/plugin-api/PluginHost.tsx#L418-L468) [packages/react/src/plugin-api/PluginHost.tsx490-535](packages/react/src/plugin-api/PluginHost.tsx#L490-L535)

### Panel Collapse Toggle

Collapsible panels include a toggle button with auto-rotating icons:

```
.plugin-panel-toggle {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 8px;
  background: transparent;
  border: none;
  cursor: pointer;
}
 
.plugin-panel.collapsed .plugin-panel-toggle {
  writing-mode: vertical-rl;
  text-orientation: mixed;
  flex-direction: column;
}
 
.plugin-panel.collapsed .plugin-panel-toggle-icon {
  transform: rotate(90deg);
}
```

The `PluginHost` manages collapsed state using a `Set<string>` of collapsed plugin IDs, initialized from `panelConfig.defaultCollapsed`.

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx42-191](packages/react/src/plugin-api/PluginHost.tsx#L42-L191) [packages/react/src/plugin-api/PluginHost.tsx229-238](packages/react/src/plugin-api/PluginHost.tsx#L229-L238) [packages/react/src/plugin-api/PluginHost.tsx403-413](packages/react/src/plugin-api/PluginHost.tsx#L403-L413)

---

## Overlay System

### Overlay Rendering

Plugins can render overlays on top of the document by implementing `renderOverlay()`:

```
renderOverlay(
  context: RenderedDomContext,
  pluginState: unknown,
  editorView: EditorView | null
): React.ReactNode
```

Overlays are rendered in a `plugin-overlays-container` with `pointer-events: none` to allow editor interactions. Individual overlay elements can opt-in to mouse events by setting `pointer-events: auto`.

**Container Structure:**

```
<div class="plugin-overlays-container">
  <div class="plugin-overlay" data-plugin-id="plugin-1">
    <!-- Plugin 1 overlay content -->
  </div>
  <div class="plugin-overlay" data-plugin-id="plugin-2">
    <!-- Plugin 2 overlay content -->
  </div>
</div>
```

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx166-190](packages/react/src/plugin-api/PluginHost.tsx#L166-L190) [packages/react/src/plugin-api/PluginHost.tsx470-488](packages/react/src/plugin-api/PluginHost.tsx#L470-L488)

### Overlay Positioning

Overlays receive `RenderedDomContext` to calculate positions relative to document content:

```
const context = {
  pagesContainer: document.querySelector('.layout-pages-container'),
  zoom: 1.0,
  getContainerOffset: () => ({ x: 0, y: 0 })
};
 
// Example: Position overlay at a specific PM position
const coords = editorView.coordsAtPos(pmPos);
const overlay = (
  <div style={{
    position: 'absolute',
    left: `${coords.left / context.zoom}px`,
    top: `${coords.top / context.zoom}px`
  }}>
    {/* Overlay content */}
  </div>
);
```

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx476-485](packages/react/src/plugin-api/PluginHost.tsx#L476-L485)

---

## Manager Classes

The editor provides several built-in manager classes that plugins can use or extend:

**Sources:** [packages/core/src/managers/index.ts28-73](packages/core/src/managers/index.ts#L28-L73)

### Manager Usage Pattern

All managers follow the same pattern:

1. **Create instance:**
    
    ```
    const manager = new AutoSaveManager({ interval: 30000 });
    ```
    
2. **Subscribe in React:**
    
    ```
const snapshot = useSyncExternalStore(
  manager.subscribe,
  manager.getSnapshot
);

    ```
    
3. **Call manager methods:**
    
    ```
manager.save();
manager.enable();

    ```
    
4. **Cleanup:**
    
    ```
    manager.destroy();
    ```
    

For detailed documentation on specific managers, see [Manager Classes](/docx-editor/6.3-manager-classes).

**Sources:** [packages/core/src/managers/AutoSaveManager.ts74-310](packages/core/src/managers/AutoSaveManager.ts#L74-L310) [packages/core/src/managers/TableSelectionManager.ts151-181](packages/core/src/managers/TableSelectionManager.ts#L151-L181) [packages/core/src/managers/ErrorManager.ts16-103](packages/core/src/managers/ErrorManager.ts#L16-L103)

---

## ProseMirror Integration

### Providing ProseMirror Plugins

Plugins can provide ProseMirror plugins through the `proseMirrorPlugins` array:

```
const myPlugin: ReactEditorPlugin = {
  id: 'my-plugin',
  name: 'My Plugin',
  proseMirrorPlugins: [
    new ProseMirrorPlugin({
      key: new PluginKey('my-plugin'),
      state: {
        init: () => ({ /* initial state */ }),
        apply: (tr, state) => { /* update state */ }
      },
      props: {
        handleKeyDown: (view, event) => { /* handle keys */ }
      }
    })
  ]
};
```

The `PluginHost` collects all ProseMirror plugins from registered plugins and passes them to the editor via the `externalPlugins` prop.

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx391-400](packages/react/src/plugin-api/PluginHost.tsx#L391-L400) [packages/react/src/plugin-api/PluginHost.tsx577-579](packages/react/src/plugin-api/PluginHost.tsx#L577-L579)

### Editor View Access

Plugins receive the `EditorView` in multiple contexts:

1. **Initialization:** `initialize(editorView)` is called when the plugin is mounted
2. **State changes:** `onStateChange(editorView)` is called after transactions
3. **Panel props:** `Panel` receives `editorView` as a prop
4. **Overlay rendering:** `renderOverlay()` receives `editorView` as a parameter

Plugins can use the view to:

- Read editor state: `editorView.state`
- Dispatch transactions: `editorView.dispatch(tr)`
- Get DOM coordinates: `editorView.coordsAtPos(pos)`
- Focus the editor: `editorView.focus()`

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx254-263](packages/react/src/plugin-api/PluginHost.tsx#L254-L263) [packages/react/src/plugin-api/PluginHost.tsx523-529](packages/react/src/plugin-api/PluginHost.tsx#L523-L529)

---

## Creating a Plugin Example

### Basic Plugin Structure

Here's a minimal plugin that displays document statistics in a right panel:

```
import type { ReactEditorPlugin } from '@eigenpal/docx-js-editor';
 
interface StatsState {
  paragraphs: number;
  words: number;
  characters: number;
}
 
export const statsPlugin: ReactEditorPlugin = {
  id: 'document-stats',
  name: 'Document Statistics',
  
  // Initialize state
  initialize: (editorView) => {
    return calculateStats(editorView.state.doc);
  },
  
  // Update state on changes
  onStateChange: (editorView) => {
    return calculateStats(editorView.state.doc);
  },
  
  // Render panel UI
  Panel: ({ pluginState }) => {
    const stats = pluginState as StatsState;
    return (
      <div className="stats-panel">
        <div>Paragraphs: {stats.paragraphs}</div>
        <div>Words: {stats.words}</div>
        <div>Characters: {stats.characters}</div>
      </div>
    );
  },
  
  // Panel configuration
  panelConfig: {
    position: 'right',
    defaultSize: 200,
    collapsible: true
  },
  
  // Plugin styles
  styles: `
    .stats-panel {
      padding: 16px;
      font-size: 14px;
    }
    .stats-panel > div {
      margin-bottom: 8px;
    }
  `
};
 
function calculateStats(doc: Node): StatsState {
  // Implementation omitted for brevity
  return { paragraphs: 0, words: 0, characters: 0 };
}
```

### Plugin with Overlay

Here's a plugin that highlights search results with an overlay:

```
export const searchPlugin: ReactEditorPlugin = {
  id: 'search',
  name: 'Search',
  
  initialize: () => {
    return { query: '', matches: [] };
  },
  
  // Render highlights as overlay
  renderOverlay: (context, pluginState, editorView) => {
    if (!editorView) return null;
    
    const state = pluginState as { matches: number[] };
    return (
      <>
        {state.matches.map((pos, i) => {
          const coords = editorView.coordsAtPos(pos);
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: `${coords.left / context.zoom}px`,
                top: `${coords.top / context.zoom}px`,
                width: '100px',
                height: '20px',
                backgroundColor: 'yellow',
                opacity: 0.3,
                pointerEvents: 'none'
              }}
            />
          );
        })}
      </>
    );
  },
  
  Panel: ({ pluginState, editorView }) => {
    // Search UI implementation
    return <div>Search panel</div>;
  }
};

```

**Sources:** Based on patterns from [packages/react/src/plugin-api/PluginHost.tsx470-535](packages/react/src/plugin-api/PluginHost.tsx#L470-L535)

---

## Plugin Ref Methods

The `PluginHost` exposes a ref API for programmatic access:

```
interface PluginHostRef {
  getPluginState<T>(pluginId: string): T | undefined;
  setPluginState<T>(pluginId: string, state: T): void;
  getEditorView(): EditorView | null;
  refreshPluginStates(): void;
}

```

**Usage:**

```
const pluginHostRef = useRef<PluginHostRef>(null);
 
<PluginHost ref={pluginHostRef} plugins={plugins}>
  <DocxEditor documentBuffer={file} />
</PluginHost>
 
// Access plugin state
const stats = pluginHostRef.current?.getPluginState<StatsState>('document-stats');
 
// Update plugin state manually
pluginHostRef.current?.setPluginState('my-plugin', { custom: 'data' });
 
// Force plugin state refresh
pluginHostRef.current?.refreshPluginStates();
```

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx358-388](packages/react/src/plugin-api/PluginHost.tsx#L358-L388) [packages/react/src/plugin-api/PluginHost.tsx380-388](packages/react/src/plugin-api/PluginHost.tsx#L380-L388)

---

## Summary

The plugin system provides a layered architecture for extending the editor:

1. **Core Layer:** Framework-agnostic `PluginLifecycleManager` and `Subscribable` base class
2. **React Layer:** `PluginHost` component for UI integration
3. **ProseMirror Layer:** Optional ProseMirror plugins for editing behavior

Key design principles:

- **Separation of concerns:** UI (React) and state management (core) are decoupled
- **Reactive state:** All state updates flow through the Subscribable pattern
- **Flexible rendering:** Panels and overlays can be positioned and styled independently
- **Lifecycle management:** Plugins have clear initialization, update, and cleanup phases
- **Type safety:** Full TypeScript support with generic state typing

For creating custom editing behavior, see [Extension System](/docx-editor/4.2-extension-system). For examples of manager classes, see [Manager Classes](/docx-editor/6.3-manager-classes).

**Sources:** [packages/react/src/plugin-api/PluginHost.tsx1-595](packages/react/src/plugin-api/PluginHost.tsx#L1-L595) [packages/core/src/managers/PluginLifecycleManager.ts1-149](packages/core/src/managers/PluginLifecycleManager.ts#L1-L149) [packages/core/src/managers/Subscribable.ts1-54](packages/core/src/managers/Subscribable.ts#L1-L54) [packages/core/src/managers/index.ts1-74](packages/core/src/managers/index.ts#L1-L74)


### On this page

- [Plugin System](/docx-editor/6-plugin-system#plugin-system)
- [Architecture Overview](/docx-editor/6-plugin-system#architecture-overview)
- [Plugin Host Component](/docx-editor/6-plugin-system#plugin-host-component)
- [PluginHost](/docx-editor/6-plugin-system#pluginhost)
- [Default Panel Configuration](/docx-editor/6-plugin-system#default-panel-configuration)
- [Plugin Lifecycle](/docx-editor/6-plugin-system#plugin-lifecycle)
- [Lifecycle Flow](/docx-editor/6-plugin-system#lifecycle-flow)
- [Lifecycle Methods](/docx-editor/6-plugin-system#lifecycle-methods)
- [State Update Mechanism](/docx-editor/6-plugin-system#state-update-mechanism)
- [Plugin Lifecycle Manager](/docx-editor/6-plugin-system#plugin-lifecycle-manager)
- [PluginLifecycleManager](/docx-editor/6-plugin-system#pluginlifecyclemanager)
- [CSS Injection Utility](/docx-editor/6-plugin-system#css-injection-utility)
- [Subscribable Pattern](/docx-editor/6-plugin-system#subscribable-pattern)
- [Subscribable Base Class](/docx-editor/6-plugin-system#subscribable-base-class)
- [Subscribable API](/docx-editor/6-plugin-system#subscribable-api)
- [ReactEditorPlugin Interface](/docx-editor/6-plugin-system#reacteditorplugin-interface)
- [Plugin Definition](/docx-editor/6-plugin-system#plugin-definition)
- [Rendered DOM Context](/docx-editor/6-plugin-system#rendered-dom-context)
- [Panel System](/docx-editor/6-plugin-system#panel-system)
- [Panel Rendering](/docx-editor/6-plugin-system#panel-rendering)
- [Panel Collapse Toggle](/docx-editor/6-plugin-system#panel-collapse-toggle)
- [Overlay System](/docx-editor/6-plugin-system#overlay-system)
- [Overlay Rendering](/docx-editor/6-plugin-system#overlay-rendering)
- [Overlay Positioning](/docx-editor/6-plugin-system#overlay-positioning)
- [Manager Classes](/docx-editor/6-plugin-system#manager-classes)
- [Manager Usage Pattern](/docx-editor/6-plugin-system#manager-usage-pattern)
- [ProseMirror Integration](/docx-editor/6-plugin-system#prosemirror-integration)
- [Providing ProseMirror Plugins](/docx-editor/6-plugin-system#providing-prosemirror-plugins)
- [Editor View Access](/docx-editor/6-plugin-system#editor-view-access)
- [Creating a Plugin Example](/docx-editor/6-plugin-system#creating-a-plugin-example)
- [Basic Plugin Structure](/docx-editor/6-plugin-system#basic-plugin-structure)
- [Plugin with Overlay](/docx-editor/6-plugin-system#plugin-with-overlay)
- [Plugin Ref Methods](/docx-editor/6-plugin-system#plugin-ref-methods)
- [Summary](/docx-editor/6-plugin-system#summary)



---

