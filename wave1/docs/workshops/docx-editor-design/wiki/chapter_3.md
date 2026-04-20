# 3.1 Layout Engine
# Layout Engine

Relevant source files

- [](public/two-column-test.docx)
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

The layout engine converts measured document blocks into positioned fragments on pages, handling pagination, multi-column layouts, section breaks, and floating objects. It implements a sophisticated three-stage pipeline: **Conversion** (ProseMirror → FlowBlocks), **Measurement** (calculate dimensions with text wrapping), and **Pagination** (position fragments on pages).

For rendering the layout output to the DOM, see [Rendering Pipeline](docx-editor/3.2-rendering-pipeline). For floating object positioning details, see [Floating Objects & Text Wrapping](docx-editor/3.3-floating-objects-and-text-wrapping).

---

## Architecture Overview

The layout engine operates as a pure function that takes blocks and measurements as input and produces a complete page layout. The system is designed for WYSIWYG fidelity with Microsoft Word, supporting complex features like multi-column sections, floating images with text wrapping, and table pagination with repeating headers.

**Layout Engine Pipeline**

```mermaid
graph

subgraph Input
  ProseMirrorDocument["ProseMirror<br/>Document"]
  SectionProperties["Section Properties<br/>(margins, columns)"]
end

ProseMirrorDocument --> toFlowBlocks
SectionProperties --> toFlowBlocks
SectionProperties --> layoutDocument

subgraph ConversionStage["Conversion Stage"]
  toFlowBlocks["toFlowBlocks()<br/>toFlowBlocks.ts"]
  FlowBlocks["FlowBlock[]<br/>(paragraph, table, image)"]
end

toFlowBlocks --> FlowBlocks

FlowBlocks --> extractFloatingZones
FlowBlocks --> layoutDocument

subgraph MeasurementStage["Measurement Stage<br/>PagedEditor.ts"]
  extractFloatingZones["extractFloatingZones()"]
  measureBlocks["measureBlocks()"]
  measureParagraph["measureParagraph()<br/>measuring.ts"]
  measureTableBlock["measureTableBlock()"]
  Measures["Measure[]<br/>(dimensions)"]
end

extractFloatingZones --> measureBlocks
measureBlocks --> measureParagraph
measureBlocks --> measureTableBlock
measureParagraph --> Measures
measureTableBlock --> Measures

Measures --> layoutDocument


subgraph PaginationStage["Pagination Stage"]
  layoutDocument["layoutDocument()"]
  createPaginator["createPaginator()<br/>paginator.ts"]
  layoutParagraph["layoutParagraph()"]
  layoutTable["layoutTable()"]
  Pages["Page[]<br/>(positioned fragments)"]
end

layoutDocument --> createPaginator
layoutDocument --> layoutParagraph
layoutDocument --> layoutTable

createPaginator --> Pages
layoutParagraph --> Pages
layoutTable --> Pages

Pages --> Layout 

subgraph Output
  Layout["Layout<br/>(pageSize, pages, columns)"]
end
```

**Sources:** [packages/core/src/layout-engine/index.ts1-836](packages/core/src/layout-engine/index.ts#L1-L836) [packages/react/src/paged-editor/PagedEditor.tsx1-2000](packages/react/src/paged-editor/PagedEditor.tsx#L1-L2000) [packages/core/src/layout-bridge/toFlowBlocks.ts1-1000](packages/core/src/layout-bridge/toFlowBlocks.ts#L1-L1000)

---

## Core Types and Data Flow

The layout engine uses a type hierarchy that maps from document structure through measurement to final positioning.

**Type Hierarchy and Flow**

```mermaid

graph 

subgraph FlowBlockTypes["FlowBlock Types"]
ParagraphBlock["ParagraphBlock<br/>{runs, attrs}"]
TableBlock["TableBlock<br/>{rows, columnsWidths}"]
ImageBlock["ImageBlock<br/>{str, width, height}"]
SectionBreakBlock["SectionBreakBlock<br/>{type, columns}"]
end

ParagraphBlock --"measureBlock()"--> ParagraphMeasure
TableBlock --"measureTableBlock()"--> TableMeasure
ImageBlock --"measureBlock()"--> ImageMeasure

subgraph MeasureTypes["Measure Types"]
ParagraphMeasure["ParagraphMeasure<br/>{lines[], totalheight}"]
TableMeasure["TableMeasure<br/>{rows[], totalHeight}"]
ImageMeasure["ImageMeasure<br/>{widht, height}"]
end

ParagraphMeasure --"layoutParagraph()"--> ParagraphFragment
TableMeasure --"layoutTable()"--> TableFragment
ImageMeasure --"layoutImage()"--> ImageFragment

subgraph FragmentTypes["Fragment Types"]
ParagraphFragment["ParagraphFragment<br/>{x, y, fromLine, toLine}"]
TableFragment["TableFragment<br/>{x, y, fromRow, toRow}"]
ImageFragment["ImageFragment<br/>{x, y, isAnchored}"]
end

ParagraphFragment --> Page
TableFragment --> Page
ImageFragment --> Page

subgraph LayoutOutput["Layout Output"]
Page["Page<br/>{fragments[], margins, size}"]
Layout["Layout<br/>{pages[],pageSize}"]
end

Page-->Layout

```

**Key Types:**

- **`FlowBlock`**: Input representation of document content, created by `toFlowBlocks()` from ProseMirror nodes
- **`Measure`**: Dimensional information after measuring (line heights, table cell sizes, etc.)
- **`Fragment`**: Positioned content on a specific page with x/y coordinates
- **`Page`**: Container for fragments with margin and size metadata
- **`Layout`**: Final output containing all pages

**Sources:** [packages/core/src/layout-engine/types.ts1-836](packages/core/src/layout-engine/types.ts#L1-L836) [packages/core/src/layout-engine/index.ts1-50](packages/core/src/layout-engine/index.ts#L1-L50)

---

## Pagination Algorithm

The `layoutDocument()` function implements a single-pass pagination algorithm that processes blocks sequentially and uses a `Paginator` to manage page and column state.

**Algorithm Flow:**

|Step|Function|Purpose|
|---|---|---|
|1|`createPaginator()`|Initialize page state with margins and column config|
|2|`applyContextualSpacing()`|Suppress spacing between same-style paragraphs (OOXML §17.3.1.9)|
|3|`computeKeepNextChains()`|Pre-compute paragraph chains that must stay together|
|4|Block loop|Process each block with its measure|
|5|`layoutParagraph()` / `layoutTable()`|Create fragments and add to current page|
|6|`paginator.ensureFits()`|Advance to new page/column if needed|
|7|Section breaks|Update column config and optionally force page break|

**Pagination State Management:**

The `Paginator` tracks:

- `cursorY`: current Y position on page
- `columnIndex`: current column (0-based)
- `contentBottom`: maximum Y before page bottom margin
- `trailingSpacing`: accumulated space after previous block (for spacing collapse)


```mermaid
graph

StartLayoutDocument["Start layoutDocument()"]
--> createPaginator["createPaginator()<br/>pageSize, margins, columns"]
--> applyContextualSpacing["applyContextualSpacing()<br/>suppress between same-style"]
--> computeKeepNextChains["computeKeepNextChains()<br/>Identify paragraph groups"]
--> ForEachBlock{"For each block i"}
ForEachBlock --> ChainFitsOnCurrentPage
ForEachBlock --> ReturnLayout
ForEachBlock --> LayoutBlock

ChainFitsOnCurrentPage{"Chain fits on current page?"}
ChainFitsOnCurrentPage --"Yes"-->LayoutBlock
ChainFitsOnCurrentPage --"No, force break"--> paginatorForcePageBreak

paginatorForcePageBreak["paginator.forcePageBreak()"]
paginatorForcePageBreak
--> LayoutBlock["Layout block<br/>(paragraph/table/image)"]
--> paginatorAddFragment["paginator.addFragment()<br/>(fragment, height, spacing)"]
--> paginatorEnsureFits["paginator.ensureFits()<br/>advance if needed"]
--> SectionBreak{"Section break?"}
--yes--> paginatorUpdateColumns
--> ForEachBlock

SectionBreak --> ForEachBlock
```

**Key Functions:**

- **`layoutDocument(blocks, measures, options)`** [packages/core/src/layout-engine/index.ts108-277](packages/core/src/layout-engine/index.ts#L108-L277): Main entry point
- **`createPaginator(options)`** [packages/core/src/layout-engine/paginator.ts61-313](packages/core/src/layout-engine/paginator.ts#L61-L313): Creates page state manager
- **`addFragment(fragment, height, spaceBefore, spaceAfter)`** [packages/core/src/layout-engine/paginator.ts208-241](packages/core/src/layout-engine/paginator.ts#L208-L241): Adds fragment and advances cursor
- **`ensureFits(height)`** [packages/core/src/layout-engine/paginator.ts181-202](packages/core/src/layout-engine/paginator.ts#L181-L202): Advances to next page/column if needed

**Sources:** [packages/core/src/layout-engine/index.ts108-277](packages/core/src/layout-engine/index.ts#L108-L277) [packages/core/src/layout-engine/paginator.ts1-316](packages/core/src/layout-engine/paginator.ts#L1-L316)

---

## Paragraph Layout

Paragraphs are split across pages/columns when necessary, creating multiple `ParagraphFragment` instances for a single `ParagraphBlock`.

**Paragraph Splitting Logic:**

```

FUNCTION layoutParagraph(block, measure):

    // 1. Caso vacío
    IF measure.lines.length == 0 THEN
        fragment = createFragment(
            height = 0,
            spacingOnly = TRUE
        )
        RETURN fragment
    END IF


    // 2. Inicialización
    currentLineIndex = 0
    spaceBefore = block.attrs.spaceBefore
    spaceAfter  = block.attrs.spaceAfter


    // 3. Loop principal de líneas
    WHILE currentLineIndex < measure.lines.length DO

        state = paginator.getCurrentState()
        availableHeight = getAvailableHeight(state)


        // 4. Calcular cuántas líneas entran
        fittingLines = 0
        accumulatedHeight = 0

        FOR i FROM currentLineIndex TO measure.lines.length - 1 DO
            lineHeight = measure.lines[i].height

            IF accumulatedHeight + lineHeight > availableHeight THEN
                BREAK
            END IF

            accumulatedHeight += lineHeight
            fittingLines += 1
        END FOR


        // 5. Crear fragmento
        fragment = createParagraphFragment(
            fromLine = currentLineIndex,
            toLine = currentLineIndex + fittingLines,
            continuesFromPrev = (currentLineIndex > 0),
            continuesOnNext = (currentLineIndex + fittingLines < measure.lines.length)
        )


        // 6. Agregar fragmento al paginador
        paginator.addFragment(
            fragment,
            linesHeight = accumulatedHeight,
            effectiveSpaceBefore = spaceBefore,
            effectiveSpaceAfter = spaceAfter
        )


        // 7. Avanzar índice
        currentLineIndex = currentLineIndex + fittingLines


        // 8. ¿Quedan más líneas?
        IF currentLineIndex < measure.lines.length THEN
            nextLineHeight = measure.lines[currentLineIndex].height
            paginator.ensureFits(nextLineHeight)
        END IF

    END WHILE


    // 9. Fin
    RETURN
END FUNCTION

```

**Spacing Collapse Rules:**

1. **`spaceBefore`** is only applied to the first fragment of a paragraph
2. **`spaceAfter`** is only applied to the last fragment of a paragraph
3. Space before collapses with trailing spacing from the previous block (max, not sum)
4. Space is suppressed at the top of a page/column (`isAtTop` check)

**Sources:** [packages/core/src/layout-engine/index.ts282-385](packages/core/src/layout-engine/index.ts#L282-L385) [packages/core/src/layout-engine/paginator.ts208-241](packages/core/src/layout-engine/paginator.ts#L208-L241)

---

## Table Layout

Tables support pagination with repeating header rows. When a table spans multiple pages, header rows (marked with `isHeader: true`) are prepended to continuation fragments.

**Table Pagination:**

|Feature|Implementation|
|---|---|
|Header detection|`countHeaderRows(block)` [packages/core/src/layout-engine/index.ts391-401](packages/core/src/layout-engine/index.ts#L391-L401) scans for consecutive `isHeader: true` rows|
|Header height|`getHeaderRowsHeight(measure, headerRowCount)` [packages/core/src/layout-engine/index.ts406-412](packages/core/src/layout-engine/index.ts#L406-L412) calculates total header height|
|Row splitting|Tables split at row boundaries; individual rows never split across pages|
|Continuation fragments|`continuesFromPrev: true`, `headerRowCount: N` for non-first fragments|

**Table Layout Algorithm:**

```
FUNCTION layoutTable(block, measure):

    // 1. Headers
    headerRowCount = countHeaderRows(block)
    headerRowsHeight = getHeaderRowsHeight(block)


    // 2. Inicialización
    currentRowIndex = 0


    // 3. Loop principal
    WHILE currentRowIndex < measure.rows.length DO

        availableHeight = paginator.getAvailableHeight()


        // 4. ¿Primer fragmento?
        isFirstFragment = (currentRowIndex == 0)


        fittingRows = 0
        accumulatedHeight = 0


        // 5. Calcular filas que entran
        IF isFirstFragment THEN

            // SIN headers
            FOR i FROM currentRowIndex TO measure.rows.length - 1 DO
                rowHeight = measure.rows[i].height

                IF accumulatedHeight + rowHeight > availableHeight THEN
                    BREAK
                END IF

                accumulatedHeight += rowHeight
                fittingRows += 1
            END FOR

        ELSE

            // CON headers (restar altura)
            availableHeight = availableHeight - headerRowsHeight

            FOR i FROM currentRowIndex TO measure.rows.length - 1 DO
                rowHeight = measure.rows[i].height

                IF accumulatedHeight + rowHeight > availableHeight THEN
                    BREAK
                END IF

                accumulatedHeight += rowHeight
                fittingRows += 1
            END FOR

        END IF


        // 6. Crear fragmento de tabla
        fragment = createTableFragment(
            fromRow = currentRowIndex,
            toRow = currentRowIndex + fittingRows,
            continuesFromPrev = (currentRowIndex > 0),
            continuesOnNext = (currentRowIndex + fittingRows < measure.rows.length),
            headerRowCount = (currentRowIndex > 0 ? headerRowCount : 0)
        )


        // 7. Altura total del fragmento
        fragmentHeight = accumulatedHeight
        IF currentRowIndex > 0 THEN
            fragmentHeight += headerRowsHeight
        END IF


        // 8. Agregar al paginador
        paginator.addFragment(fragment, fragmentHeight)


        // 9. Avanzar índice
        currentRowIndex = currentRowIndex + fittingRows


        // 10. ¿Quedan filas?
        IF currentRowIndex < measure.rows.length THEN
            nextRowHeight = measure.rows[currentRowIndex].height

            requiredHeight = nextRowHeight + headerRowsHeight
            paginator.ensureFits(requiredHeight)
        END IF

    END WHILE


    // 11. Fin
    RETURN
END FUNCTION
```

**Floating Tables:**

Floating tables (with `block.floating` property) are positioned using `layoutFloatingTable()` [packages/core/src/layout-engine/index.ts575-651](packages/core/src/layout-engine/index.ts#L575-L651) which calculates absolute X/Y positions based on `tblpX`, `tblpXSpec`, `tblpY`, `tblpYSpec` attributes and adds the fragment with `isFloating: true`.

**Sources:** [packages/core/src/layout-engine/index.ts417-651](packages/core/src/layout-engine/index.ts#L417-L651) [packages/core/src/layout-engine/types.ts313-348](packages/core/src/layout-engine/types.ts#L313-L348)

---

## Multi-Column Layout

The layout engine supports multi-column sections per OOXML specification, with column configuration provided by `ColumnLayout` objects.

**Column Configuration:**

```
type ColumnLayout = {
  count: number;        // Number of columns
  gap: number;          // Gap between columns (pixels)
  equalWidth?: boolean; // All columns same width
  separator?: boolean;  // Draw separator line (w:sep)
}
```

**Column Positioning:**

The `Paginator` calculates column positions dynamically:

```
columnWidth = (contentWidth - (count - 1) × gap) / count
columnX[i] = leftMargin + i × (columnWidth + gap)
```

**Column Advancement:**

When content doesn't fit in the current column, `advanceColumn()` [packages/core/src/layout-engine/paginator.ts163-174](packages/core/src/layout-engine/paginator.ts#L163-L174) either:

1. Moves to next column on same page (increments `columnIndex`, resets `cursorY` to `columnRegionTop`)
2. Creates new page if already in last column

**Continuous Section Breaks:**

For continuous section breaks (column change mid-page), `updateColumns()` [packages/core/src/layout-engine/paginator.ts264-279](packages/core/src/layout-engine/paginator.ts#L264-L279) sets `columnRegionTop = cursorY` so that new columns start below existing content, not at page top.

**Sources:** [packages/core/src/layout-engine/paginator.ts46-313](packages/core/src/layout-engine/paginator.ts#L46-L313) [packages/core/src/layout-engine/index.ts250-262](packages/core/src/layout-engine/index.ts#L250-L262)

---

## Section Breaks

Section breaks change page layout mid-document (margins, columns, orientation). The layout engine processes section breaks via `handleSectionBreak()`.

**Section Break Types:**

|Type|Behavior|
|---|---|
|`continuous`|Column change on same page (no page break)|
|`nextPage`|Start new page|
|`evenPage`|Start next even-numbered page|
|`oddPage`|Start next odd-numbered page|

**Section Processing:**

```mermaid
flowchart TD

    Start["handleSectionBreak(block, paginator, nextColumns, type)"]

    CheckType{type?}

    Start --> CheckType

    CheckType -->|continuous| UpdateCols
    CheckType -->|nextPage| NewPage
    CheckType -->|evenPage| CheckEven
    CheckType -->|oddPage| CheckOdd

    %% --- Continuous ---
    UpdateCols["paginator.updateColumns(nextColumns)<br/>columnRegionTop = cursorY"]
    UpdateCols --> End

    %% --- Next Page ---
    NewPage["paginator.forcePageBreak()<br/>paginator.updateColumns(nextColumns)"]
    NewPage --> End

    %% --- Even Page ---
    CheckEven{"Current page is odd?"}
    CheckEven -->|Yes| BlankPage1
    CheckEven -->|No| NewPageEven

    BlankPage1["Create blank page<br/>then new page"]
    BlankPage1 --> NewPageEven

    NewPageEven["paginator.forcePageBreak()"]
    NewPageEven --> UpdateEven

    UpdateEven["paginator.updateColumns(nextColumns)"]
    UpdateEven --> End

    %% --- Odd Page ---
    CheckOdd{"Current page is even?"}
    CheckOdd -->|Yes| BlankPage2
    CheckOdd -->|No| NewPageOdd

    BlankPage2["Create blank page<br/>then new page"]
    BlankPage2 --> NewPageOdd

    NewPageOdd["paginator.forcePageBreak()"]
    NewPageOdd --> UpdateOdd

    UpdateOdd["paginator.updateColumns(nextColumns)"]
    UpdateOdd --> End

    End["Return"]
```

```
function handleSectionBreak(block, paginator, nextColumns, type):

    currentPage = paginator.currentPageNumber()

    switch type:

        case "continuous":
            # No page break, solo cambio de layout
            paginator.updateColumns(nextColumns)
            paginator.setColumnRegionTop(paginator.cursorY)
            return

        case "nextPage":
            paginator.forcePageBreak()
            paginator.updateColumns(nextColumns)
            return

        case "evenPage":
            if isOdd(currentPage):
                # estamos en impar → necesitamos insertar blank page
                paginator.insertBlankPage()

            paginator.forcePageBreak()
            paginator.updateColumns(nextColumns)
            return

        case "oddPage":
            if isEven(currentPage):
                # estamos en par → necesitamos insertar blank page
                paginator.insertBlankPage()

            paginator.forcePageBreak()
            paginator.updateColumns(nextColumns)
            return
```

**Section Configuration Indexing:**

The layout engine pre-scans blocks to build section configurations [packages/core/src/layout-engine/index.ts149-167](packages/core/src/layout-engine/index.ts#L149-L167) Per ECMA-376 §17.6.22, each section break carries the **current** section's properties, so section N's blocks use `sectionConfigs[N]`.

**Sources:** [packages/core/src/layout-engine/index.ts653-744](packages/core/src/layout-engine/index.ts#L653-L744) [packages/core/src/docx/sectionParser.ts1-550](packages/core/src/docx/sectionParser.ts#L1-L550)

---

## Measurement System

The measurement system calculates precise dimensions for all block types, handling complex features like floating image text wrapping and custom tab stops.


```mermaid
flowchart TD

    A["measureBlocks(blocks, contentWidth)"]
    B["extractFloatingZones(blocks)"]
    C["measureBlock(block, width, floatingZones, cumulativeY)"]

    A --> B
    A --> C

    %% Dispatch por tipo
    C -->|paragraph| D["measureParagraph(block, width, opts)"]
    C -->|table| E["measureTableBlock(block, width)"]
    C -->|image| F["Return {width, height}"]
    C -->|textBox| G["Measure inner paragraphs + margins"]

    %% Paragraph flow
    D --> H{"Cache?"}
    H -->|Hit| I["Return cached measure"]
    H -->|Miss| J["Line breaking:<br/>measureText + zones + metrics"]
    J --> K["setCachedParagraphMeasure()"]

    %% Table flow
    E --> L["Cell loop:<br/>measureBlock(cellContent, cellWidth - padding)"]
    L --> M["Row height:<br/>max(cell heights) + heightRule"]
```
**Measurement Functions:**

Perfecto—este segundo diagrama ya es el **core del motor de layout**. Te lo bajo a pseudocódigo limpio, respetando exactamente los caminos: floating → dispatch por tipo → caching → line breaking → tablas → etc.

---

## 🧠 `measureBlocks`

```pseudo
function measureBlocks(blocks, contentWidth):
    floatingZones = extractFloatingZones(blocks)

    results = []
    cumulativeY = 0

    for block in blocks:
        measure = measureBlock(
            block,
            contentWidth,
            floatingZones,
            cumulativeY
        )

        results.push(measure)
        cumulativeY += measure.height

    return results
```

---

## 🧩 `extractFloatingZones`

```pseudo
function extractFloatingZones(blocks):
    zones = []

    for block in blocks:
        if block.isFloating():
            zones.push({
                x: block.x,
                y: block.y,
                width: block.width,
                height: block.height
            })

    return zones
```

---

## 🔀 `measureBlock` (dispatcher central)

```pseudo
function measureBlock(block, width, floatingZones, cumulativeY):

    switch block.type:

        case "paragraph":
            return measureParagraph(block, width, {
                floatingZones,
                offsetY: cumulativeY
            })

        case "table":
            return measureTableBlock(block, width)

        case "image":
            return {
                width: block.width,
                height: block.height
            }

        case "textBox":
            inner = measureBlocks(block.children, width)
            height = sum(inner.heights) + block.margins
            return { width, height }

        default:
            return { width: 0, height: 0 }
```

---

## ✍️ `measureParagraph` (lo más complejo)

```pseudo
function measureParagraph(block, width, opts):

    cacheKey = buildCacheKey(block, width, opts)

    cached = getCachedParagraphMeasure(cacheKey)
    if cached exists:
        return cached

    lines = lineBreak(block.text, width, opts)

    height = 0
    for line in lines:
        height += line.ascent + line.descent + line.leading

    result = {
        width: width,
        height: height,
        lines: lines
    }

    setCachedParagraphMeasure(cacheKey, result)

    return result
```

---

## 🧵 `lineBreak`

```pseudo
function lineBreak(text, width, opts):

    words = tokenize(text)
    lines = []
    currentLine = new Line()

    for word in words:

        wordWidth = measureText(word)

        availableWidth = applyFloatingZones(
            currentLine.y,
            width,
            opts.floatingZones
        )

        if currentLine.width + wordWidth > availableWidth:
            lines.push(currentLine)
            currentLine = new Line()

        currentLine.add(word, wordWidth)

    if currentLine not empty:
        lines.push(currentLine)

    return finalizeMetrics(lines)
```

---

## 🧱 `measureTableBlock`

```pseudo
function measureTableBlock(block, width):

    tableWidth = width
    rows = []

    for row in block.rows:

        cellHeights = []

        for cell in row.cells:

            innerMeasure = measureBlock(
                cell.content,
                cell.width - cell.padding
            )

            cellHeights.push(innerMeasure.height)

        rowHeight = max(cellHeights)

        if row.heightRule == "fixed":
            rowHeight = row.fixedHeight

        rows.push(rowHeight)

    totalHeight = sum(rows)

    return {
        width: tableWidth,
        height: totalHeight
    }
```

---

## 🧠 Ideas clave (lo importante de verdad)

Este diseño tiene varias decisiones fuertes:

### 1. Layout en dos fases implícitas

- Primero: `measureBlocks` (layout vertical)
    
- Después (en otro pipeline): paginación
    

👉 Esto es correcto tipo Word / InDesign.

---

### 2. Floating zones afectan line breaking (clave)

```pseudo
availableWidth = applyFloatingZones(...)
```

👉 Esto es lo que lo hace **nivel Word real**, no un layout simple.

---

### 3. Cache agresivo en párrafos

- Evita recalcular line breaking (carísimo)
    
- Clave para performance en docs grandes
    

---

### 4. Recursividad total

- tablas → celdas → blocks → paragraphs
    
- textBox → measureBlocks()
    

👉 Esto te da composición infinita.

---

### 5. Separación perfecta de responsabilidades

|Función|Responsabilidad|
|---|---|
|measureBlocks|flujo vertical|
|measureBlock|dispatch|
|measureParagraph|tipografía|
|measureTableBlock|layout tabular|
|lineBreak|algoritmo crítico|

---


**Floating Zone Application:**

For paragraphs, `measureParagraph()` accepts `floatingZones` that define left/right margins per Y range. Each line checks zone overlap and adjusts its width:

```
effectiveWidth = baseWidth - leftMargin - rightMargin
```

Zones are calculated in `extractFloatingZones()` [packages/react/src/paged-editor/PagedEditor.tsx590-726](packages/react/src/paged-editor/PagedEditor.tsx#L590-L726) which scans for floating images and tables, extracting their positions and wrap distances.

**Sources:** [packages/react/src/paged-editor/PagedEditor.tsx590-905](packages/react/src/paged-editor/PagedEditor.tsx#L590-L905) [packages/core/src/layout-bridge/measuring.ts1-500](packages/core/src/layout-bridge/measuring.ts#L1-L500)

---

## Floating Objects and Text Wrapping

Floating images and tables create exclusion zones that affect paragraph line widths. The system supports both margin-relative (page-anchored) and paragraph-relative positioning.

**Floating Zone Calculation:**

```mermaid
flowchart TD

    Start["extractFloatingZones(blocks, contentWidth)"]
    ScanBlocks["Scan blocks for floating images/tables"]

    CheckFloat{"Is floating?\n(wrapType, position)"}

    CalcPos["Calculate topY, bottomY\nfrom position.vertical\n(margin/paragraph relative)"]

    CalcMargins["Calculate leftMargin/rightMargin\nfrom position.horizontal\n(align left/right/center)"]

    CreateZone["FloatingZoneWithAnchor {\n leftMargin, rightMargin,\n topY, bottomY,\n anchorBlockIndex,\n isMarginRelative\n}"]

    GroupZones["Group margin-relative zones by topY\nmove all to earliest anchor\n(for left+right image pairs)"]

    ByAnchor["Build zonesByAnchor map:\nblockIndex → FloatingImageZone[]"]

    Return["Return zones with anchors"]

    Start --> ScanBlocks
    ScanBlocks --> CheckFloat

    CheckFloat -- "Yes" --> CalcPos
    CheckFloat -- "No" --> ScanBlocks

    CalcPos --> CalcMargins
    CalcMargins --> CreateZone
    CreateZone --> GroupZones
    GroupZones --> ByAnchor
    ByAnchor --> Return
```

**Zone Application During Measurement:**

When measuring blocks, `measureBlocks()` [packages/react/src/paged-editor/PagedEditor.tsx817-905](packages/react/src/paged-editor/PagedEditor.tsx#L817-L905) tracks:

- `cumulativeY`: running Y offset from last floating anchor
- `activeZones`: zones affecting current block
- Reset `cumulativeY` and replace `activeZones` when reaching a floating anchor block

Each paragraph line checks if `paragraphYOffset + lineY` overlaps with any active zone's `[topY, bottomY]` range, reducing line width by the zone's margins.

__Wrap Distance (dist_):_*

OOXML defines `distTop`, `distBottom`, `distLeft`, `distRight` for spacing between floating object and text. These are added to the zone's Y and margin ranges:

```
zoneTopY = imageY - distTop
zoneBottomY = imageY + imageHeight + distBottom
leftMargin = imageWidth + distRight  (for left-aligned images)
rightMargin = imageWidth + distLeft  (for right-aligned images)
```

**Sources:** [packages/react/src/paged-editor/PagedEditor.tsx590-905](packages/react/src/paged-editor/PagedEditor.tsx#L590-L905) [packages/core/src/layout-bridge/measuring.ts1-500](packages/core/src/layout-bridge/measuring.ts#L1-L500)

---

## Keep-Together Logic

The `keepNext` and `keepLines` paragraph attributes prevent page breaks within or between paragraphs. The layout engine pre-computes "chains" of paragraphs that must stay together.

**Keep-Together Attributes:**

|Attribute|Behavior|
|---|---|
|`keepNext`|Keep this paragraph with the next one (no page break between)|
|`keepLines`|Keep all lines of this paragraph together (no split across pages)|
|`pageBreakBefore`|Force page break before this paragraph|

**Chain Computation:**

`computeKeepNextChains()` [packages/core/src/layout-engine/keep-together.ts1-150](packages/core/src/layout-engine/keep-together.ts#L1-L150) builds a map of chain start indices to block index arrays:

```
Map<number, number[]>  // startIdx → [idx1, idx2, ...]
```

Chains are broken by:

- `pageBreakBefore: true` on a paragraph
- Section breaks, page breaks, column breaks
- Non-paragraph blocks (tables, images)

**Chain Fitting:**

Before laying out a chain start, `layoutDocument()` checks if the entire chain fits on the current page:

```
if (chainHeight > availableHeight && 
    chainHeight <= pageContentHeight &&
    state.page.fragments.length > 0) {
  paginator.forcePageBreak();
}

```

The guard `chainHeight <= pageContentHeight` prevents infinite loops for oversized chains.

**Sources:** [packages/core/src/layout-engine/keep-together.ts1-150](packages/core/src/layout-engine/keep-together.ts#L1-L150) [packages/core/src/layout-engine/index.ts186-219](packages/core/src/layout-engine/index.ts#L186-L219)

---

## Performance Optimizations

The layout engine includes several performance optimizations for handling large documents efficiently.

**Measurement Caching:**

Paragraph measurements are cached when no floating zones affect the block [packages/react/src/paged-editor/PagedEditor.tsx746-758](packages/react/src/paged-editor/PagedEditor.tsx#L746-L758):

```
const cached = getCachedParagraphMeasure(pBlock, contentWidth);
if (cached) return cached;
 
const result = measureParagraph(pBlock, contentWidth, opts);
setCachedParagraphMeasure(pBlock, contentWidth, result);

```

Cache key: `JSON.stringify(block.runs) + contentWidth`

Cache is invalidated:

- On document change (ProseMirror transaction)
- When floating zones are active (positions may change)

**Canvas Context Reuse:**

Font measurement uses a shared canvas context [packages/core/src/layout-bridge/measuring.ts50-100](packages/core/src/layout-bridge/measuring.ts#L50-L100) with `measureText()`. The context is reset between measurements to ensure clean state.

**Block Timeout Detection:**

Slow blocks trigger warnings [packages/react/src/paged-editor/PagedEditor.tsx885-889](packages/react/src/paged-editor/PagedEditor.tsx#L885-L889):

```
if (blockTime > 500) {
  console.warn(`Block ${blockIndex} (${block.kind}) took ${blockTime}ms`);
}
```

**Oversized Fragment Handling:**

When a single fragment exceeds page capacity, the paginator places it on an empty page to avoid infinite loops [packages/core/src/layout-engine/paginator.ts188-194](packages/core/src/layout-engine/paginator.ts#L188-L194):

```
if (safeHeight > columnCapacity) {
  if (state.cursorY !== state.topMargin) {
    state = advanceColumn(state);
  }
  return state; // Allow overflow
}
```

**Sources:** [packages/react/src/paged-editor/PagedEditor.tsx746-905](packages/react/src/paged-editor/PagedEditor.tsx#L746-L905) [packages/core/src/layout-bridge/measuring.ts1-500](packages/core/src/layout-bridge/measuring.ts#L1-L500) [packages/core/src/layout-engine/paginator.ts181-202](packages/core/src/layout-engine/paginator.ts#L181-L202)


---

# 3.2 Rendering Pipeline
# Rendering Pipeline

Relevant source files

- [](CLAUDE.md?plain=1)
- [](e2e/fixtures/float-wrap-comprehensive-test.docx)
- [](e2e/tests/float-text-wrapping.spec.ts)
- [](examples/vite/public/float-wrap-comprehensive-test.docx)
- [](examples/vite/public/table-float-image-test.docx)
- [](packages/core/src/layout-painter/renderPage.ts)
- [](packages/core/src/layout-painter/renderParagraph.ts)
- [](packages/core/src/layout-painter/renderTable.ts)
- [](scripts/create-float-wrap-test.mjs)

## Purpose and Scope

The rendering pipeline transforms layout engine output (pages, fragments, measurements) into DOM elements that display in the browser. This pipeline is part of the **visible rendering system** in the editor's dual rendering architecture, producing the static WYSIWYG output that users see.

**Scope of this document:**

- How layout data structures are converted to DOM
- Paragraph, table, and image rendering logic
- Text styling, alignment, and wrapping application
- Floating image positioning and text wrapping

**Related pages:**

- For layout calculation and pagination, see [Layout Engine](docx-editor/3.1-layout-engine)
- For floating object architecture, see [Floating Objects & Text Wrapping](docx-editor/3.3-floating-objects-and-text-wrapping)
- For the dual rendering system overview, see [Dual Rendering System](docx-editor/2.1-dual-rendering-system)

---

## Architecture Overview

The rendering pipeline operates in a strict one-way flow: layout output → DOM elements. It rebuilds the entire visible representation on each ProseMirror state change, ensuring WYSIWYG fidelity without complex DOM diffing.

```mermaid
graph

subgraph Input["Input: Layout Engine Output"]
  LayoutObject["Layout Object<br/>{pages, fragments, measures}"]
  BlockLookup["BlockLookup<br/>(map of block IDs to blocks/measures)"]
end
LayoutObject-->renderPage
BlockLookup-->renderPage

subgraph RenderingPipeline["Rendering Pipeline"]
renderPage["renderPage()<br/>layout-painter/renderPage.ts"]
FragmentRenderers["FragmentRenders<br/>(paragraph, table, image, textbox)"]
extractFloatingImagesFromParagraph["extractFloatingImagesFromParagraph()<br/>Extract floating images"]
renderFloatingImagesLayer["renderFloatingImagesLayer()<br/>Position floating images"]
end

renderPage --> FragmentRenderers
renderPage --> extractFloatingImagesFromParagraph --> renderFloatingImagesLayer
renderPage --> PageDOMElements

FragmentRenderers --> renderTextBoxFragment
FragmentRenderers --> renderImageFragment
FragmentRenderers --> renderTableFragment
FragmentRenderers --> renderParagraphFragment

subgraph FragmentSpecificRenderer["Fragment-Specific Renderer"]
renderTextBoxFragment["renderTextBoxFragment()<br/>renderTextBox.ts"]
renderImageFragment["renderImageFragment()<br/>renderImage.ts"]
renderTableFragment["renderTableFragment()<br/>renderTable.ts"]
renderParagraphFragment["renderParagraphFragment()<br/>renderParagraph.ts"]
end


subgraph Output["Output: DOM"]
PageDOMElements["Page DOM Elements<br/>.layout-page"]
ContentArea["Content Area<br/>.layout-page-content"]
FloatingImageLayer["Floating Image Layer<br/>.layout-floating-images-layer"]
PositionedFragments["Positioned Fragments<br/>.layout-paragraph, .layout-table"]
end

PageDOMElements --> ContentArea
ContentArea --> FloatingImageLayer
ContentArea --> PositionedFragments

```

**Sources:**

- [packages/core/src/layout-painter/renderPage.ts1-906](packages/core/src/layout-painter/renderPage.ts#L1-L906)
- [packages/core/src/layout-painter/renderParagraph.ts1-100](packages/core/src/layout-painter/renderParagraph.ts#L1-L100)
- [packages/core/src/layout-painter/renderTable.ts1-50](packages/core/src/layout-painter/renderTable.ts#L1-L50)

---

## Phase 1: Page Setup and Floating Image Extraction

The `renderPage()` function begins by creating the page container and content area, then extracts floating images from paragraph blocks before rendering any fragments.

### Page Container Creation

```mermaid
graph

PageData["Page Data<br/>{size, margins, fragments}"]
--> createPageElement["Create .layout-page element"]
--> applyPageStyles["apply Page Styles()<br/>{size, bg, borders}"]
--> createPageContent["Create .layout-page.content"]
--> applyContentAreaStyles["applyContentAreaStyles()<br/>{margin, offsets}"]
```


The page element uses absolute positioning for fragments within a content area that accounts for page margins.

**Sources:**

- [packages/core/src/layout-painter/renderPage.ts183-226](packages/core/src/layout-painter/renderPage.ts#L183-L226)
- [packages/core/src/layout-painter/renderPage.ts230-240](packages/core/src/layout-painter/renderPage.ts#L230-L240)

### Floating Image Extraction

Before rendering paragraph fragments, the pipeline extracts all floating images (square, tight, through wrap types) from paragraph runs and calculates their page-level positions.

```mermaid
graph 

PageFragments["Page Fragments<br/>[all fragments on page]"]
--> filterParagraphFragments["Filter paragraph fragments"]
--> extractFloatingImagesFromParagraph["extractFloatingImagesFromParagraph()"]
--> forEachImageRun

subgraph forEachImageRun["For Each ImageRun"]
 isFloatingImageRun["isFloatingImageRun()<br/>check wrapType"]
 --> calculateXYposition["Calculate X, Y posittion<br/>{horizontal/vertical position}"]
 --> determineSidePosition["Determine side: left/right<br/>(based on X position)"]
 --> deriveWrapTextFromCssFloat["Derive wrapText from cssFloat<br/>left->.text on right,<br/>riht->.text on left"]
end

forEachImageRun --> ArrayOfPageFloatingImage["Array of PageFloatingImage<br/>{src,widht,hegith,x,y,side,wrapText}"]

--> FloatingExclusionRects["FloatinExclusionRect[]<br/>(for text wrapping calculation)"]

```

**Key logic:**

- `isFloatingImageRun()` checks if `wrapType` is `'square'`, `'tight'`, or `'through'`, or if `displayMode` is `'float'`
- Horizontal position: determined by `position.horizontal` (posOffset, align) or `cssFloat`
- Vertical position: determined by `position.vertical` (posOffset, relativeTo)
- Side determination: `x > contentWidth / 2` means right side
- WrapText derivation: `cssFloat='left'` → `wrapText='right'` (text flows on right), `cssFloat='right'` → `wrapText='left'`

**Sources:**

- [packages/core/src/layout-painter/renderPage.ts274-290](packages/core/src/layout-painter/renderPage.ts#L274-L290)
- [packages/core/src/layout-painter/renderPage.ts293-404](packages/core/src/layout-painter/renderPage.ts#L293-L404)
- [packages/core/src/layout-painter/renderPage.ts729-803](packages/core/src/layout-painter/renderPage.ts#L729-L803)

---

## Phase 2: Floating Image Layer Rendering

Extracted floating images render in a dedicated `position: absolute` layer with `z-index: 10`, positioned above paragraph content but allowing clicks through with `pointer-events: none` on the layer (individual images have `pointer-events: auto`).

```mermaid
graph

PageFloatingImages["PageFloatingImage[]"]
--> createImagesLayer["Create .layout-floating-images-layer<br/>(absolute, z-index, 10)"]
--> ForEachFloatingImage

subgraph ForEachFloatingImage
  createFloatingImage["Create .layout-page-floating-image<br/>(absolute positionend)"]
  --> setTopLeftFromXY["Set top/left from x,y"]
  --> createImgElement["Create img element<br/>(width, height, src)"]
  --> setDataPM["Set data-pm-start, data-pm-end<br/>(for click-to-select)"]
end
```

**Sources:**

- [packages/core/src/layout-painter/renderPage.ts454-492](packages/core/src/layout-painter/renderPage.ts#L454-L492)

---

## Phase 3: Fragment Rendering with Floating Awareness

After floating images are positioned, the pipeline renders each fragment. For paragraph fragments, the system re-measures the paragraph with floating zones to calculate per-line text wrapping margins.

### Fragment Positioning and Re-measurement

```mermaid

flowchart TD

PageFragments["Page Fragments<br/>(from layout engine)"]
--> ForEachFragment

FloatingImageZones["FloatingImageZone[]<br/>(leftMargin, rightMargin, topY, bottomY)"]
--> IfParagraph

subgraph ForEachFragment["For Each Fragment"]

GetBlockAndMeasure["BlockLookup.get(fragmentId)<br/>Get block and measure"]
--> CheckFragmentType{"check fragment type"}

CheckFragmentType --> IfParagraph
CheckFragmentType --> IfTable
CheckFragmentType --> IfImage

subgraph IfParagraph
measureParagraph["measureParagraph(block, contentWidth, foaltingZones, paragraphYOffset)"]
renderParagraphFragment["renderParagraphFragment(fragment, block, re-measured-measure)"]
end



subgraph IfTable
renderTableFragment["renderTableFragment(fragment, block, measure)"]
end

subgraph IfImage
renderImageFragment["renderimageFragment(fragment, block)"]
end

IfParagraph --> applyFragmentStyles
IfTable --> applyFragmentStyles
IfImage --> applyFragmentStyles

end

applyFragmentStyles["applyFragmentStyles()<br/>(absolute position: x, y, width)"]
--> appendToPageContent["append to .layout-page-content"]

```



**Key insight:** Re-measurement with `floatingZones` produces new `MeasuredLine` objects with `leftOffset` and `rightOffset` values that account for floating images at each line's Y position. These offsets are applied as CSS margins during line rendering.

**Sources:**

- [packages/core/src/layout-painter/renderPage.ts815-876](packages/core/src/layout-painter/renderPage.ts#L815-L876)
- [packages/core/src/layout-painter/renderPage.ts248-262](packages/core/src/layout-painter/renderPage.ts#L248-L262)

---

## Phase 4: Paragraph Fragment Rendering

`renderParagraphFragment()` builds paragraph DOM by rendering lines, applying borders, shading, and indentation.

### Paragraph Structure

```mermaid

graph 

ParagrahFragment
--> createParagraphElement
ParagrahBlock
--> createParagraphElement
ParagraphMeasure
--> createParagraphElement

createParagraphElement["Create .layout-paragraph element(position: relative)"]
--> setData["set data-block-id, data-from-line, data-to-line, data-pm-start, data-pm-end"]
--> applyAlignment["apply text-align from attrs.alignment(left,center,right,justify)"]
--> applyBorders["apply borders from attrs.borders (with Word-style gropuing logic)"]
--> applyBackgroundColor["apply backgroun-color from attrs.shading"]
--> ForEachLine

subgraph ForEachLine["For Each Line"]
renderLine["renderLine(block, line, alignment)"]
end

```

**Border grouping logic:** Adjacent paragraphs with identical `pBdr` form a group. Only the first paragraph shows `top` border, only the last shows `bottom` border, interior paragraphs show `between` border as their top border.

**Sources:**

- [packages/core/src/layout-painter/renderParagraph.ts836-1011](packages/core/src/layout-painter/renderParagraph.ts#L836-L1011)
- [packages/core/src/layout-painter/renderParagraph.ts814-824](packages/core/src/layout-painter/renderParagraph.ts#L814-L824)
- [packages/core/src/layout-painter/renderParagraph.ts928-1010](packages/core/src/layout-painter/renderParagraph.ts#L928-L1010)

### Line Rendering

Each line is a `.layout-line` div with explicit `height` and `lineHeight`. Runs within the line are rendered with `white-space: pre` to prevent wrapping and preserve consecutive spaces.

**Floating margin application:** `line.leftOffset` and `line.rightOffset` come from the re-measurement phase with floating zones. They're applied as CSS margins to push text away from floating images.

```mermaid

graph

MeasuredLine
--> sliceRunsForLine
--> createLineDiv
--> setWhiteSpace
--> setMargins
--> IfJustifyAlignment

subgraph IfJustifyAlignment
  UseTextAlignAndSetExplicitWith
end

IfJustifyAlignment --> ForEachRun

subgraph ForEachRun
renderRun["renderTextRun/TabRun/ImageRun/FieldRun"]
end

```

**Sources:**

- [packages/core/src/layout-painter/renderParagraph.ts618-799](packages/core/src/layout-painter/renderParagraph.ts#L618-L799)
- [packages/core/src/layout-painter/renderParagraph.ts1081-1088](packages/core/src/layout-painter/renderParagraph.ts#L1081-L1088)
- [packages/core/src/layout-painter/renderParagraph.ts1068-1079](packages/core/src/layout-painter/renderParagraph.ts#L1068-L1079)

### Run Rendering

|Run Type|Renderer Function|Key Features|
|---|---|---|
|Text|`renderTextRun()`|Font family, size, bold, italic, color, underline, strike, superscript/subscript, hyperlinks, comment highlights, tracked changes|
|Tab|`renderTabRun()`|Calculated width from `calculateTabWidth()`, leader characters (dot, hyphen, underscore)|
|Image|`renderImageRun()`|Inline (flows with text), block (own line), floating (skipped - rendered at page level)|
|Line Break|`renderLineBreakRun()`|`<br>` element|
|Field|`renderFieldRun()`|PAGE, NUMPAGES, DATE, TIME field substitution|

**Text run styling application:**

```mermaid
graph

TextRun["TextRun<br/>(text, fontFamily, fontSize, bold, italic, color, underline, strike, highlight)"]
--> CreateLayoutTextSpan["Create .layout-run-text-span"]
--> ApplyStyles

subgraph ApplyStyles["Apply Styles"]
resolveFontFamily["fontFamily -> resolveFontFamily().cssFallback"]
-->fontSize["fontSize(pt) -> px<br/>(fontSize * 9672)"]
-->fontStyle["bold -> font-weight:bold<br/>italic -> font-style: italic"]
-->color("color->color")
-->decorationLine("underline/strike <br/>-> text-decoration-line")
-->highlight("hightlight -> background-color")
-->commentIds("commentIds -> yellow highlight + border")
-->change("isInsertion -> green bg + dashed border<br/>isDeletion -> reg bg + strikethrough")
end

ApplyStyles --> IfHyperlink["If hyperlink: wrap in tag"]
-->SetTextContent["Set textContent"]

```

**Tab width calculation:** Tabs are rendered as `inline-block` spans with explicit width calculated by `calculateTabWidth()` based on current X position, explicit tab stops, and text following the tab (for center/end/decimal alignment).

**Sources:**

- [packages/core/src/layout-painter/renderParagraph.ts103-201](packages/core/src/layout-painter/renderParagraph.ts#L103-L201)
- [packages/core/src/layout-painter/renderParagraph.ts218-252](packages/core/src/layout-painter/renderParagraph.ts#L218-L252)
- [packages/core/src/layout-painter/renderParagraph.ts257-284](packages/core/src/layout-painter/renderParagraph.ts#L257-L284)
- [packages/core/src/layout-painter/renderParagraph.ts309-381](packages/core/src/layout-painter/renderParagraph.ts#L309-L381)
- [packages/core/src/layout-painter/renderParagraph.ts399-435](packages/core/src/layout-painter/renderParagraph.ts#L399-L435)
- [packages/core/src/layout-painter/renderParagraph.ts717-795](packages/core/src/layout-painter/renderParagraph.ts#L717-L795)

---

## Phase 5: Table Fragment Rendering

`renderTableFragment()` builds table structure with absolute-positioned rows and cells, handling rowSpan, colSpan, borders, and cell content.

### Table Structure

```mermaid
graph

TableFragment["TableFragment<br/>(blockId, fromRow, toRow, width, height)"]
-->CreateLayoutTableDiv
TableBlock["TableBlock<br/>(rows, justification, indent)"]
-->CreateLayoutTableDiv
TableMeasure["TableMeasure<br/>(columnsWidths, rows with heights)"]
-->CreateLayoutTableDiv

CreateLayoutTableDiv["Create .layout-table div<br/>(absolute positioned)"]
--> AddLayoutTableResizeHandleAtColumnBoundaries["Add .layout-table-resize-handel divs at column boundaries"]
--> ForEachRow

subgraph ForEachRow
CreateLayoutTableRowDiv["Create .layout-table-row div<br/>(absolute, top: cumulative-y)"]
-->TrackSpanningCellsAcrossRows["Track spanning cells across rows"]
-->ForEachCell

subgraph ForEachCell
  SkipColumnsOccupiedByRowSpan["Skip columns occupied by rowSpan"]
  -->renderTableCell["renderTableCell<br/>(cell, measure, x, rowHeight)"]
  -->IfRowSpanMoreOne
  
  subgraph IfRowSpanMoreOne["If rowSpan > 1: sum"]
    sumHeightsOfSpannedRows["sum heights of spanned rows"]
  end
end
end


```

`graph` y `flowchart` son **exactamente lo mismo** en Mermaid — solo es un alias. El render es idéntico.


```mermaid
flowchart TD

%% Inputs
TF["TableFragment<br/>(blockId, fromRow, toRow, width, height)"]
TB["TableBlock<br/>(rows, justification, indent)"]
TM["TableMeasure<br/>(columnWidths, rows with heights)"]

TF & TB & TM --> CreateDiv

%% Main flow
CreateDiv["Create .layout-table div<br/>(absolute positioned)"]
--> Handles["Add .layout-table-resize-handle<br/>at column boundaries"]
--> RowLoop

subgraph RowLoop["For each row"]
  %% direction TD
  RowDiv["Create .layout-table-row div<br/>(top: cumulative-y)"]
  --> SpanTracker["spanTracker.advanceRow()"]
  --> CellLoop

  subgraph CellLoop["For each cell"]
    %% direction TD
    Skip{spanTracker<br/>occupied?}
    Skip -->|sí| NextCell(( ))
    Skip -->|no| HeightDec

    HeightDec{rowSpan > 1?}
    HeightDec -->|sí| SumH["sum rows[i..i+n].height"]
    HeightDec -->|no| RowH["height = row.height"]

    SumH & RowH --> Render["renderTableCell<br/>(cell, measure, x, height)"]
  end
end
```

Los tres cambios concretos respecto al tuyo:

1. **`TF & TB & TM --> CreateDiv`** — los tres inputs entran en una sola línea, menos ruido
2. **Rombos `{}`** para decisiones en lugar de rectángulos — el agente y el humano distinguen inmediatamente "decisión" de "acción"
3. **Edges etiquetados** (`|sí|` / `|no|`) — elimina ambigüedad en bifurcaciones


```
createLayoutTableDiv(fragment, block, measure)
│
│  fragment → { blockId, fromRow, toRow, width, height }
│  block    → { rows, justification, indent }
│  measure  → { columnWidths[], rows[{ height, cells[] }] }
│
├─ 1. Crear div.layout-table  (position: absolute)
│
├─ 2. Agregar resize handles
│     └─ un handle por cada límite entre columnas (columnWidths)
│
├─ 3. cumulativeY = 0 / spanTracker = {}
│
└─ 4. Para cada row en measure.rows:
      │
      ├─ Crear div.layout-table-row  (top: cumulativeY)
      ├─ spanTracker.advanceRow()
      │
      └─ Para cada (colIdx, cell) en row.cells:
            │
            ├─ [skip] si spanTracker.isOccupied(colIdx) → continuar
            │
            ├─ cellHeight = rowSpan == 1  → row.height
            │               rowSpan  > 1  → sum(rows[rowIdx..rowIdx+rowSpan].height)
            │
            └─ renderTableCell(cell, measure, x: columnWidths[colIdx], cellHeight)
      
      cumulativeY += row.height
```
**Sources:**

- [packages/core/src/layout-painter/renderTable.ts681-747](packages/core/src/layout-painter/renderTable.ts#L681-L747)
- [packages/core/src/layout-painter/renderTable.ts541-669](packages/core/src/layout-painter/renderTable.ts#L541-L669)

### Cell Rendering and Floating Images

Cells render their content paragraphs and nested tables, extracting and positioning floating images within the cell's coordinate system.

```mermaid
graph TD

TableCell["TableCell<br/>(blocks, borders, background, padding)"]
--> CreateTableCellDiv["Create .layout-table-cell div<br/>(absolute, box-sizing: border-box)"]
--> ApplyBorders["Apply borders<br/>(collapse shared borders, background, padding, vertical-align)"]
--> CreateTableCellContentDiv["Create .lyout-table-cell-content div<br/>(width: cellWidth-padding)"]
--> extractCellFloatingImages["extractCellFloatingImages()<br/>Extract floating images from cell paragraphs"]
--> BuildFloatingImageZones["Build FloatingImageZone[] for cell"]
--> RenderFlaotingImagesLayer["Render .layout-cell-floating-images-layes"]
--> ForEachBlockInCell

subgraph ForEachBlockInCell["For Each Block in Cell"]
subgraph CheckBlockType["Check block type"]
  IfParagraph{"If paragraph?"}
  -->measureParagraph["measureParagraph<br/>(block, contentWidth, flaotingZones, cumulativeY)"]
  -->renderParagraphFragment["renderParagraphFragment(synthetic framgent)"]
  
  IfTable{"If table?"}
  -->renderNestedTable["renderNestedTable()"]
end
end

```





```mermaid
flowchart TD
    Start(["TableCell<br/>(blocks, borders, background, padding)"]) 
    --> CreateDiv["Create .layout-table-cell div<br/>(absolute, box-sizing: border-box)"]
    --> ApplyBorders["Apply borders, background, padding<br/>collapse shared borders, vertical-align"]
    --> CreateContentDiv["Create .layout-table-cell-content div<br/>(width: cellWidth - padding)"]
    --> ExtractImages["extractCellFloatingImages()<br/>Extract floating images from paragraphs"]
    --> BuildZones["Build FloatingImageZone[]<br/>for current cell"]
    --> RenderImageLayer["Render .layout-cell-floating-images-layer"]
    --> LoopBlocks["For Each Block in Cell"]
    
    LoopBlocks --> CheckType{Block Type?}
    
    CheckType -->|Paragraph| MeasurePara["measureParagraph()<br/>(block, contentWidth,<br/>floatingZones, cumulativeY)"]
    --> RenderPara["renderParagraphFragment<br/>(synthetic fragment)"]
    --> UpdateY["Update cumulative Y<br/>position"]
    
    CheckType -->|Table| RenderTable["renderNestedTable()"]
    --> UpdateY
    
    CheckType -->|Other Block| ProcessOther["Process block<br/>based on type"]
    --> UpdateY
    
    UpdateY --> MoreBlocks{More blocks<br/>in cell?}
    
    MoreBlocks -->|Sí| CheckType
    MoreBlocks -->|No| End(["✓ Cell rendered"])
    
    style Start fill:#e1f5ff
    style CreateDiv fill:#e1f5ff
    style ApplyBorders fill:#e1f5ff
    style CreateContentDiv fill:#e1f5ff
    style ExtractImages fill:#f3e5f5
    style BuildZones fill:#f3e5f5
    style RenderImageLayer fill:#f3e5f5
    style MeasurePara fill:#e8f5e9
    style RenderPara fill:#e8f5e9
    style RenderTable fill:#e8f5e9
    style ProcessOther fill:#e8f5e9
    style UpdateY fill:#fff3e0
    style CheckType fill:#fff3e0
    style MoreBlocks fill:#fff3e0
```


**Key difference from page-level floating:** Cell floating images are positioned within the cell's content area (cell-relative coordinates), not page-relative. The floating zone calculation uses the same `wrapText` logic but within the cell's width.

**Sources:**

- [packages/core/src/layout-painter/renderTable.ts434-522](packages/core/src/layout-painter/renderTable.ts#L434-L522)
- [packages/core/src/layout-painter/renderTable.ts76-180](packages/core/src/layout-painter/renderTable.ts#L76-L180)
- [packages/core/src/layout-painter/renderTable.ts184-328](packages/core/src/layout-painter/renderTable.ts#L184-L328)

### Border Collapse Strategy

Tables use a "bottom wins" and "right wins" strategy to avoid double-thick borders:

- Each cell's **right** border represents the shared edge with the column to its right
- Each cell's **bottom** border represents the shared edge with the row below
- Only the **first row** draws its **top** border (table's top edge)
- Only the **first column** draws its **left** border (table's left edge)

**Sources:**

- [packages/core/src/layout-painter/renderTable.ts467-481](packages/core/src/layout-painter/renderTable.ts#L467-L481)

---

## Phase 6: Field Substitution

Field runs (PAGE, NUMPAGES, DATE, TIME) are resolved during rendering using the `RenderContext` that carries page number and total page count.

```mermaid
graph LR

RenderContext["RenderContext(pageNumer, totalPages)"]
-->PAGE
RenderContext
-->NUMPAGES

FieldRun["FieldRun(fieldType, fallback, formatting)"]
-->PAGE
FieldRun-->NUMPAGES
FieldRun-->DATE
FieldRun-->TIME
FieldRun-->OTHER

subgraph FieldResolution["Fiedl Resolution"]
PAGE["PAGE -> String(pageNumber)"]
NUMPAGES["NUMPAGES -> new Date().toLocalDateString()"]
DATE["DATE -> new Date().toLocaleDateString()"]
TIME["TIME -> new Date().toLocaleTimeString()"]
OTHER["OTHER -> use fallback"]
end

PAGE & NUMPAGES & DATE & TIME & OTHER --> CreateTextRun

CreateTextRun["Create TextRun with resolved text"]
-->renderTextRun["renderTextRun(resolved)"]

```



```mermaid
flowchart TD
    Start([Resolver Field]) --> Input["<b>Input:</b><br/>RenderContext: pageNumber, totalPages<br/>FieldRun: fieldType, fallback, formatting"]
    
    Input --> CheckType{¿Qué tipo<br/>de field?}
    
    CheckType -->|PAGE| ResolvePage["pageNumber<br/>→ String"]
    CheckType -->|NUMPAGES| ResolveNumPages["totalPages<br/>→ String"]
    CheckType -->|DATE| ResolveDate["new Date()<br/>.toLocaleDateString()"]
    CheckType -->|TIME| ResolveTime["new Date()<br/>.toLocaleTimeString()"]
    CheckType -->|OTHER| ResolveFallback["Usar fallback"]
    
    ResolvePage --> CreateRun["Crear TextRun<br/>con texto resuelto<br/>y formatting"]
    ResolveNumPages --> CreateRun
    ResolveDate --> CreateRun
    ResolveTime --> CreateRun
    ResolveFallback --> CreateRun
    
    CreateRun --> Render["renderTextRun<br/>textoResuelto"]
    
    Render --> End(["✓ Field renderizado"])
    
```



- [packages/core/src/layout-painter/renderParagraph.ts399-435](packages/core/src/layout-painter/renderParagraph.ts#L399-L435)
- [packages/core/src/layout-painter/renderPage.ts106-118](packages/core/src/layout-painter/renderPage.ts#L106-L118)

---

## Phase 7: Header, Footer, and Footnote Rendering

Headers and footers render similarly to page content, with floating image support. Footnotes render at the page bottom with a separator line.

### Header/Footer Rendering

```mermaid
graph

HeaderFooterContent["HeaderFooterContent(blocks, measures, height)"]
--> CreateDivContainer["Create div container (position: relative)"]
--> ForEachBlock

subgraph ForEachBlock["For Each Block"]
  IFParagraph{"If paragraph?"}
  -->extractFloatingImages["extractract floating images"]
  -->FilterOutFloatingImageRuns["Filter out floating image runs"]
  -->renderParagraphFragment["renderParagraphFragment(modified block)"]
  -->TrackCumulativeYPosition["Track cumulative Y position"]
  
  
  extractFloatingImages-->ForEachFloatingImage
  subgraph ForEachFloatingImage
     CreateImgElement["Create img element<br/>(absolute positioned)"]
     -->CalculateHorizationPosition["Calculate horizontal position<br/>(left,center,right,posOffset)"]
     -->CalculateVerticalPosition["Calculate vertical position<br/>(relative to paragraph Y)"]
  end
end
 
```



```mermaid
flowchart TD
    Start(["HeaderFooterContent<br/>(blocks, measures, height)"])
    --> CreateContainer["Create div container<br/>(position: relative)"]
    --> LoopBlocks["For Each Block"]
    
    LoopBlocks --> CheckBlock{Block Type?}
    
    CheckBlock -->|Paragraph| ExtractImages["extractFloatingImages()"]
    --> FilterRuns["Filter out floating image runs<br/>from block"]
    --> RenderPara["renderParagraphFragment<br/>(modified block)"]
    --> TrackY["Track cumulative Y position"]
    
    ExtractImages --> LoopImages["For Each Floating Image"]
    
    LoopImages --> CreateImg["Create img element<br/>(position: absolute)"]
    --> CalcHoriz["Calculate horizontal position<br/>(left, center, right, posOffset)"]
    --> CalcVert["Calculate vertical position<br/>(relative to paragraph Y)"]
    --> ApplyPos["Apply position to img element"]
    
    ApplyPos --> MoreImages{More floating<br/>images?}
    
    MoreImages -->|Sí| LoopImages
    MoreImages -->|No| TrackY
    
    CheckBlock -->|Other Block| ProcessOther["Process block type"]
    --> TrackY
    
    TrackY --> MoreBlocks{More blocks?}
    
    MoreBlocks -->|Sí| CheckBlock
    MoreBlocks -->|No| End(["✓ Header/Footer rendered"])
    
    style Start fill:#e1f5ff
    style CreateContainer fill:#e1f5ff
    style ExtractImages fill:#f3e5f5
    style FilterRuns fill:#f3e5f5
    style LoopImages fill:#f3e5f5
    style CreateImg fill:#fff3e0
    style CalcHoriz fill:#fff3e0
    style CalcVert fill:#fff3e0
    style ApplyPos fill:#fff3e0
    style RenderPara fill:#e8f5e9
    style TrackY fill:#e8f5e9
    style CheckBlock fill:#ffebee
    style MoreImages fill:#ffebee
    style MoreBlocks fill:#ffebee
```

**Mejoras principales:**

✅ **Flowchart TD** - flujo vertical clara  
✅ **Loops anidados explícitos** - bloque principal contiene loop de imágenes  
✅ **Convergencia correcta** - ambos loops cierran y vuelven al flujo principal  
✅ **Decisiones claras** - `CheckBlock`, `MoreImages`, `MoreBlocks`  
✅ **Códigos de colores**:

- 🔵 Azul: inicialización
- 🟣 Morado: extracción y filtrado de imágenes
- 🟡 Amarillo: cálculo de posiciones
- 🟢 Verde: renderizado y tracking
- 🔴 Rojo: decisiones y control de loops

✅ **Typos corregidos**: "extractract" → "Extract", "Horizational" → "Horizontal"  
✅ **Entrada y salida explícitas**



**Sources:**

- [packages/core/src/layout-painter/renderPage.ts495-652](packages/core/src/layout-painter/renderPage.ts#L495-L652)

### Footnote Area Rendering


```mermaid
graph

FootnoteRenderItems["FootnoteRenderItem[]<br/>(displayNumber,text)"]
-->CreateFootnoteArea["Create .layout-footnote-area"]
-->CreateSeparatorDiv["Create separator div<br/>(33% width, 0.5px height)"]
-->ForEachFootnote

subgraph ForEachFootnote["For Each Footnote"]
  CreateDiv["Create div<br/>(10px font, line-height 1.3)"]
  -->CreateSupForDisplayNumber["Create sup for displayNumber"]
  -->CreateTextNodeforContent["Create text node for content"]
end
```



```mermaid
flowchart TD
    Start(["FootnoteRenderItem[]<br/>(displayNumber, text)"])
    --> CreateArea["Create .layout-footnote-area"]
    --> CreateSeparator["Create separator div<br/>(width: 33%, height: 0.5px)"]
    --> LoopFootnotes["For Each Footnote"]
    
    LoopFootnotes --> CreateDiv["Create div<br/>(font-size: 10px,<br/>line-height: 1.3)"]
    --> CreateSup["Create sup element<br/>for displayNumber"]
    --> CreateTextNode["Create text node<br/>for content"]
    --> AppendToDiv["Append sup + text to div"]
    --> AppendToArea["Append div to footnote area"]
    
    AppendToArea --> MoreFootnotes{More footnotes?}
    
    MoreFootnotes -->|Sí| LoopFootnotes
    MoreFootnotes -->|No| End(["✓ Footnotes rendered"])
    
    style Start fill:#e1f5ff
    style CreateArea fill:#e1f5ff
    style CreateSeparator fill:#e1f5ff
    style CreateDiv fill:#f3e5f5
    style CreateSup fill:#f3e5f5
    style CreateTextNode fill:#f3e5f5
    style AppendToDiv fill:#e8f5e9
    style AppendToArea fill:#e8f5e9
    style LoopFootnotes fill:#fff3e0
    style MoreFootnotes fill:#fff3e0
```

**Mejoras principales:**

✅ **Flowchart TD** - flujo vertical claro  
✅ **Loop explícito** - con decisión "¿más footnotes?"  
✅ **Paso de "append"** - agregué los pasos de agregar elementos al DOM  
✅ **Códigos de colores**:

- 🔵 Azul: inicialización y setup
- 🟣 Morado: creación de elementos
- 🟢 Verde: inserción en DOM
- 🟡 Amarillo: control del loop

✅ **HTML semántico claro** - `sup` es el elemento para superíndices  
✅ **Entrada y salida explícitas**




**Sources:**

- [packages/core/src/layout-painter/renderPage.ts655-697](packages/core/src/layout-painter/renderPage.ts#L655-L697)

---

## CSS Class Naming Convention

The rendering pipeline uses consistent class naming for styling and selection:

|Element Type|CSS Class|Purpose|
|---|---|---|
|Page container|`.layout-page`|Top-level page wrapper|
|Content area|`.layout-page-content`|Content area within margins|
|Page header|`.layout-page-header`|Header region|
|Page footer|`.layout-page-footer`|Footer region|
|Floating image layer|`.layout-floating-images-layer`|Page-level floating images|
|Page floating image|`.layout-page-floating-image`|Individual floating image container|
|Paragraph fragment|`.layout-paragraph`|Paragraph container|
|Line|`.layout-line`|Individual line within paragraph|
|Text run|`.layout-run .layout-run-text`|Text span|
|Tab run|`.layout-run .layout-run-tab`|Tab span|
|Image run|`.layout-run .layout-run-image`|Inline image|
|Line break|`.layout-run .layout-run-linebreak`|Line break|
|Table|`.layout-table`|Table container|
|Table row|`.layout-table-row`|Table row|
|Table cell|`.layout-table-cell`|Table cell|
|Cell content|`.layout-table-cell-content`|Cell content wrapper|
|Cell floating layer|`.layout-cell-floating-images-layer`|Cell-level floating images|
|Cell floating image|`.layout-cell-floating-image`|Individual cell floating image|

**Sources:**

- [packages/core/src/layout-painter/renderPage.ts96-103](packages/core/src/layout-painter/renderPage.ts#L96-L103)
- [packages/core/src/layout-painter/renderParagraph.ts35-43](packages/core/src/layout-painter/renderParagraph.ts#L35-L43)
- [packages/core/src/layout-painter/renderTable.ts29-39](packages/core/src/layout-painter/renderTable.ts#L29-L39)

---

## Data Attributes for Selection and Debugging

The rendering pipeline attaches data attributes to enable click-to-select and debugging:

|Attribute|Purpose|Applied To|
|---|---|---|
|`data-page-number`|Page number (1-indexed)|`.layout-page`|
|`data-block-id`|Block ID from layout engine|Fragments, tables|
|`data-pm-start`|ProseMirror start position|Fragments, runs, images|
|`data-pm-end`|ProseMirror end position|Fragments, runs, images|
|`data-from-line`|Starting line index|Paragraph fragments|
|`data-to-line`|Ending line index|Paragraph fragments|
|`data-from-row`|Starting row index|Table fragments|
|`data-to-row`|Ending row index|Table fragments|
|`data-row-index`|Row index in table|Table rows|
|`data-cell-index`|Cell index in row|Table cells|
|`data-column-index`|Column index in grid|Table cells|
|`data-row-span`|Row span value|Cells with rowSpan > 1|
|`data-comment-id`|Comment ID|Text runs with comments|
|`data-change-author`|Tracked change author|Text runs with tracked changes|
|`data-change-date`|Tracked change date|Text runs with tracked changes|
|`data-revision-id`|Revision ID|Text runs with tracked changes|

**Sources:**

- [packages/core/src/layout-painter/renderParagraph.ts206-213](packages/core/src/layout-painter/renderParagraph.ts#L206-L213)
- [packages/core/src/layout-painter/renderParagraph.ts849-861](packages/core/src/layout-painter/renderParagraph.ts#L849-L861)
- [packages/core/src/layout-painter/renderTable.ts699-709](packages/core/src/layout-painter/renderTable.ts#L699-L709)

---

## Integration with Click-to-Select

The `PagedEditor` component uses `data-pm-start` and `data-pm-end` attributes to map mouse clicks to ProseMirror positions. The `getPositionFromMouse()` function walks the DOM tree to find the deepest element with PM position data.

**Flow:**

1. User clicks on visible page
2. `handlePagesMouseDown()` captures event
3. `getPositionFromMouse(clientX, clientY)` walks DOM upward from `event.target`
4. Finds closest element with `data-pm-start` attribute
5. Calls `hiddenPMRef.current.setSelection(position)`
6. Hidden ProseMirror updates selection
7. Visible pages re-render with selection overlay

**Sources:**

- See [Dual Rendering System](docx-editor/2.1-dual-rendering-system) for click-to-select flow details

---

## Performance Considerations

The rendering pipeline fully rebuilds visible DOM on every ProseMirror state change. Key optimizations:

1. **Measurement caching:** Layout engine caches measurements; rendering only converts cached data to DOM
2. **Fragment-level granularity:** Only fragments that change positions/content need re-rendering (future optimization target)
3. **No DOM diffing:** Simpler code path than React-style reconciliation
4. **Floating image deduplication:** `renderedInlineImageKeys` Set prevents duplicate rendering of images across fragment boundaries
5. **Canvas-based font measurement:** Font metrics calculated once during measurement, not during rendering

**Bottleneck:** Large documents (1000+ paragraphs) can have slow re-renders. Future optimization: track which fragments changed and only re-render those.

**Sources:**

- [packages/core/src/layout-painter/renderParagraph.ts536-546](packages/core/src/layout-painter/renderParagraph.ts#L536-L546)
- [packages/core/src/layout-painter/renderParagraph.ts1040-1079](packages/core/src/layout-painter/renderParagraph.ts#L1040-L1079)

---

## Testing Infrastructure

The rendering pipeline has comprehensive E2E tests that verify visual output:

**Test file:** [e2e/tests/float-text-wrapping.spec.ts](e2e/tests/float-text-wrapping.spec.ts)

**Test fixtures:**

- [e2e/fixtures/float-wrap-comprehensive-test.docx](e2e/fixtures/float-wrap-comprehensive-test.docx) - All wrap types, positions, and table cell scenarios
- [examples/vite/public/table-float-image-test.docx](examples/vite/public/table-float-image-test.docx) - Floating images in table cells

**Test approach:**

1. Load DOCX fixture
2. Query rendered DOM for CSS classes (`.layout-floating-images-layer`, `.layout-line`)
3. Measure positions and margins using `getBoundingClientRect()`
4. Assert that text lines have appropriate offsets
5. Assert that floating images are positioned at expected coordinates
6. Assert no overlaps between text and floating images

**Example test:** "table cell text wraps around floating images" verifies that lines inside `.layout-table-cell-content` with `.layout-cell-floating-images-layer` have `marginLeft` or `marginRight` applied.

**Sources:**

- [e2e/tests/float-text-wrapping.spec.ts1-328](e2e/tests/float-text-wrapping.spec.ts#L1-L328)
- [e2e/tests/float-text-wrapping.spec.ts268-294](e2e/tests/float-text-wrapping.spec.ts#L268-L294)

Dismiss

Refresh this wiki

Enter email to refresh

### On this page

- [Rendering Pipeline](docx-editor/3.2-rendering-pipeline#rendering-pipeline)
- [Purpose and Scope](docx-editor/3.2-rendering-pipeline#purpose-and-scope)
- [Architecture Overview](docx-editor/3.2-rendering-pipeline#architecture-overview)
- [Phase 1: Page Setup and Floating Image Extraction](docx-editor/3.2-rendering-pipeline#phase-1-page-setup-and-floating-image-extraction)
- [Page Container Creation](docx-editor/3.2-rendering-pipeline#page-container-creation)
- [Floating Image Extraction](docx-editor/3.2-rendering-pipeline#floating-image-extraction)
- [Phase 2: Floating Image Layer Rendering](docx-editor/3.2-rendering-pipeline#phase-2-floating-image-layer-rendering)
- [Phase 3: Fragment Rendering with Floating Awareness](docx-editor/3.2-rendering-pipeline#phase-3-fragment-rendering-with-floating-awareness)
- [Fragment Positioning and Re-measurement](docx-editor/3.2-rendering-pipeline#fragment-positioning-and-re-measurement)
- [Phase 4: Paragraph Fragment Rendering](docx-editor/3.2-rendering-pipeline#phase-4-paragraph-fragment-rendering)
- [Paragraph Structure](docx-editor/3.2-rendering-pipeline#paragraph-structure)
- [Line Rendering](docx-editor/3.2-rendering-pipeline#line-rendering)
- [Run Rendering](docx-editor/3.2-rendering-pipeline#run-rendering)
- [Phase 5: Table Fragment Rendering](docx-editor/3.2-rendering-pipeline#phase-5-table-fragment-rendering)
- [Table Structure](docx-editor/3.2-rendering-pipeline#table-structure)
- [Cell Rendering and Floating Images](docx-editor/3.2-rendering-pipeline#cell-rendering-and-floating-images)
- [Border Collapse Strategy](docx-editor/3.2-rendering-pipeline#border-collapse-strategy)
- [Phase 6: Field Substitution](docx-editor/3.2-rendering-pipeline#phase-6-field-substitution)
- [Phase 7: Header, Footer, and Footnote Rendering](docx-editor/3.2-rendering-pipeline#phase-7-header-footer-and-footnote-rendering)
- [Header/Footer Rendering](docx-editor/3.2-rendering-pipeline#headerfooter-rendering)
- [Footnote Area Rendering](docx-editor/3.2-rendering-pipeline#footnote-area-rendering)
- [CSS Class Naming Convention](docx-editor/3.2-rendering-pipeline#css-class-naming-convention)
- [Data Attributes for Selection and Debugging](docx-editor/3.2-rendering-pipeline#data-attributes-for-selection-and-debugging)
- [Integration with Click-to-Select](docx-editor/3.2-rendering-pipeline#integration-with-click-to-select)
- [Performance Considerations](docx-editor/3.2-rendering-pipeline#performance-considerations)
- [Testing Infrastructure](docx-editor/3.2-rendering-pipeline#testing-infrastructure)


---

# 3.3 Floating Objects And Text Wrapping
# Floating Objects & Text Wrapping

Relevant source files

- [](e2e/fixtures/float-wrap-comprehensive-test.docx)
- [](e2e/tests/float-text-wrapping.spec.ts)
- [](examples/vite/public/float-wrap-comprehensive-test.docx)
- [](examples/vite/public/table-float-image-test.docx)
- [](packages/core/src/layout-painter/renderPage.ts)
- [](packages/core/src/layout-painter/renderParagraph.ts)
- [](packages/core/src/layout-painter/renderTable.ts)
- [](scripts/create-float-wrap-test.mjs)

This page documents the system for rendering floating images and tables with text wrapping in the docx-editor. Floating objects (images and tables with `wp:anchor` positioning) are positioned absolutely on the page while text flows around them according to OOXML wrap specifications.

For information about inline images that flow with text, see [Rendering Pipeline](docx-editor/3.2-rendering-pipeline). For table layout without floating behavior, see [Table Editing](docx-editor/4.4-table-editing).

## Overview

The floating object system implements Microsoft Word's text wrapping behavior where images and tables can be positioned independently of paragraph flow, with text wrapping around them. The system operates at two levels:

- **Page-level floating objects**: Extracted from body paragraphs and positioned in a dedicated layer
- **Cell-level floating objects**: Extracted from table cell paragraphs and positioned within the cell's coordinate system

Both levels use the same underlying mechanism: floating objects create exclusion zones that reduce available line width during paragraph measurement, causing text to wrap around them.

**Sources:** [packages/core/src/layout-painter/renderPage.ts1-100](packages/core/src/layout-painter/renderPage.ts#L1-L100) [packages/core/src/layout-painter/renderTable.ts48-180](packages/core/src/layout-painter/renderTable.ts#L48-L180)

## System Architecture

```mermaid
graph

subgraph DocumentProcessing["Document Processing"]
  ProseMirrorDocument["ProseMirrorDocument"]
  -->toFlowBlocks["toFlowBlocks<br/>Convert to FlowBlocks"]
  -->ParagraphBlocks["ParagraphBlock[]<br/>with ImageRuns"]
end

ParagraphBlocks-->extractFloatingImagesFromParagraph
ParagraphBlocks-->extractCellFloatingImages

subgraph ExtractionPhase["Extraction Phase<br/>renderPage.ts"]
  extractFloatingImagesFromParagraph["extractFlaotingImagesFromParagraph()"]
  -->PageFloatingImages["PageFloatingImage[]"]
  extractCellFloatingImages["extractCellFlaotingImages()"]
  -->CellFloatingImages["CellFloatingImage[]"]
end

PageFloatingImages-->renderFloatingImagesLayer
CellFloatingImages-->FloatingExclusionRects

subgraph MeasurementPhase["Measurement Phase<br/>renderPage.ts"]
FloatingExclusionRects["FloatingExclusionRect[]<br/>Position + dimensions"]
-->rectsToFloatingZones["rectsToFloatingZones()"]
-->FloatingImageZones["FloatingImageZone[]<br/>left/rightMargin/topY/bottomY"]
-->measureParagraph["measureParagraph()<br/>with floatingZones"]
-->MeasuredLines["MeasuredLine[]<br/>leftOffset/rightOffset"]
end

MeasuredLines-->renderParagraphFragment

subgraph RenderingPhase["Rendering Phase<br/>renderPage.ts"]
renderFloatingImagesLayer["renderFloatingImagesLayer()"]
CellFloatingLayer["Cell floating layer"]
renderParagraphFragment["renderParagraphFragment()<br/>Apply line margins"]
renderFloatingImagesLayer & CellFloatingLayer & renderParagraphFragment --> DOMOutput["DOM Output"]
end
```

**Sources:** [packages/core/src/layout-painter/renderPage.ts292-450](packages/core/src/layout-painter/renderPage.ts#L292-L450) [packages/core/src/layout-painter/renderTable.ts76-267](packages/core/src/layout-painter/renderTable.ts#L76-L267) [packages/core/src/layout-bridge/measuring.ts1-50](packages/core/src/layout-bridge/measuring.ts#L1-L50)

Aquí está convertido a **flowchart** con las 3 fases bien diferenciadas:

```mermaid
flowchart TD
    Start(["ProseMirrorDocument"])
    
    subgraph DocumentProcessing["📄 Document Processing"]
        toFlowBlocks["toFlowBlocks()<br/>Convert to FlowBlocks"]
        --> ParagraphBlocks["ParagraphBlock[]<br/>with ImageRuns"]
    end
    
    Start --> toFlowBlocks
    
    ParagraphBlocks --> ExtractPageImages["extractFloatingImagesFromParagraph()"]
    ParagraphBlocks --> ExtractCellImages["extractCellFloatingImages()"]
    
    subgraph ExtractionPhase["🔍 Extraction Phase"]
        ExtractPageImages --> PageFloatingImages["PageFloatingImage[]"]
        ExtractCellImages --> CellFloatingImages["CellFloatingImage[]"]
    end
    
    PageFloatingImages --> RenderImageLayer["renderFloatingImagesLayer()"]
    
    CellFloatingImages --> FloatingRects["FloatingExclusionRect[]<br/>(position + dimensions)"]
    
    subgraph MeasurementPhase["📐 Measurement Phase"]
        FloatingRects --> RectsToZones["rectsToFloatingZones()"]
        --> FloatingZones["FloatingImageZone[]<br/>(left/rightMargin,<br/>topY, bottomY)"]
        --> MeasurePara["measureParagraph()<br/>with floatingZones"]
        --> MeasuredLines["MeasuredLine[]<br/>(leftOffset, rightOffset)"]
    end
    
    MeasuredLines --> RenderPara["renderParagraphFragment()<br/>Apply line margins"]
    
    subgraph RenderingPhase["🎨 Rendering Phase"]
        RenderImageLayer
        CellFloatingLayer["Cell floating layer"]
        RenderPara
        RenderImageLayer --> DOM["DOM Output"]
        CellFloatingLayer --> DOM
        RenderPara --> DOM
    end
    
    style DocumentProcessing fill:#e1f5ff
    style ExtractionPhase fill:#f3e5f5
    style MeasurementPhase fill:#fff3e0
    style RenderingPhase fill:#e8f5e9
    style DOM fill:#c8e6c9,stroke:#4caf50,stroke-width:2px
```

**Mejoras principales:**

✅ **Flowchart TD** - flujo vertical claro de arriba a abajo  
✅ **3 fases diferenciadas** - con subgrafos y colores distintos  
✅ **Flujo de datos explícito**:

- ParagraphBlocks → 2 extracciones paralelas
- Cell images → cadena de transformación (Rects → Zones → Measured)
- Page images → renderizado directo

✅ **Convergencia final** - las 3 capas confluyen en DOM Output  
✅ **Emojis** - para identificar rápido cada fase  
✅ **Typos corregidos**: "Flaoting" → "Floating"  
✅ **DOM Output destacado** - bordes y color especial  
✅ **Códigos de colores** por fase:

- 🔵 Azul: Document Processing
- 🟣 Morado: Extraction Phase
- 🟡 Amarillo: Measurement Phase
- 🟢 Verde: Rendering Phase




## Floating Object Detection

### isFloatingImageRun()

The `isFloatingImageRun()` function determines whether an `ImageRun` should be rendered as a floating object or inline with text.

```
// From renderPage.ts:275-290
export function isFloatingImageRun(run: ImageRun): boolean {
  const wrapType = run.wrapType;
  const displayMode = run.displayMode;
 
  // Floating images have specific wrap types that allow text to flow around them
  if (wrapType && ['square', 'tight', 'through'].includes(wrapType)) {
    return true;
  }
 
  // Or explicit float display mode (but not topAndBottom — those are block images)
  if (displayMode === 'float') {
    return true;
  }
 
  return false;
}
```

Images with `wrapType` of `'square'`, `'tight'`, or `'through'` are floating. Images with `wrapType: 'topAndBottom'` are rendered as block images (centered, no text beside them). Images with `wrapType: 'none'` (in-front or behind text) render as floating but without creating exclusion zones.

**Sources:** [packages/core/src/layout-painter/renderPage.ts272-290](packages/core/src/layout-painter/renderPage.ts#L272-L290)

## Wrap Types and Wrap Text Modes

### Wrap Types

|Wrap Type|OOXML Element|Behavior|Creates Exclusion Zone|
|---|---|---|---|
|`square`|`<wp:wrapSquare>`|Rectangular wrapping around image bounds|Yes|
|`tight`|`<wp:wrapTight>`|Wrapping follows image outline (simplified to rectangle)|Yes|
|`through`|`<wp:wrapThrough>`|Text wraps through transparent areas (simplified to rectangle)|Yes|
|`topAndBottom`|`<wp:wrapTopAndBottom>`|Image on its own line, text above/below only|No (block image)|
|`none`|`<wp:wrapNone>`|Image floats in-front or behind text, no wrapping|No|

**Sources:** [e2e/tests/float-text-wrapping.spec.ts99-193](e2e/tests/float-text-wrapping.spec.ts#L99-L193) [packages/core/src/layout-painter/renderPage.ts275-290](packages/core/src/layout-painter/renderPage.ts#L275-L290)

### Wrap Text Modes

The `wrapText` attribute on OOXML wrap elements controls which side(s) of the floating object text can flow on:

|Wrap Text Mode|OOXML Value|Text Flows On|Image Blocks|
|---|---|---|---|
|`bothSides`|`wrapText="bothSides"`|Right of left-aligned images, left of right-aligned images|Opposite side from image|
|`left`|`wrapText="left"`|Left side only|Right side (full rightMargin)|
|`right`|`wrapText="right"`|Right side only|Left side (full leftMargin)|
|`largest`|`wrapText="largest"`|Side with most space|Opposite side (simplified to bothSides)|

The system derives `wrapText` from the `cssFloat` property when not explicitly specified:

- `cssFloat="left"` → image floats left → text on right → `wrapText="right"`
- `cssFloat="right"` → image floats right → text on left → `wrapText="left"`

**Sources:** [packages/core/src/layout-painter/renderPage.ts372-381](packages/core/src/layout-painter/renderPage.ts#L372-L381) [packages/core/src/layout-painter/renderPage.ts419-450](packages/core/src/layout-painter/renderPage.ts#L419-L450) [packages/core/src/layout-painter/renderTable.ts143-151](packages/core/src/layout-painter/renderTable.ts#L143-L151)

## Page-Level Floating Objects

### Extraction and Positioning

Page-level floating images are extracted from paragraph blocks during the rendering phase. The `extractFloatingImagesFromParagraph()` function processes each floating image run:

```
// Key data structure from renderPage.ts:40-68
interface PageFloatingImage {
  src: string;
  width: number;
  height: number;
  side: 'left' | 'right';  // Which side: 'left' for left margin, 'right' for right margin
  x: number;  // X position relative to content area (0 = left edge of content)
  y: number;  // Y position relative to content area (0 = top of content)
  distTop: number;
  distBottom: number;
  distLeft: number;
  distRight: number;
  wrapText?: 'bothSides' | 'left' | 'right' | 'largest';
  wrapType?: string;
  pmStart?: number;
  pmEnd?: number;
}
```

**Horizontal positioning** is determined from `position.horizontal`:

- `align: 'left'` → `x = 0`
- `align: 'right'` → `x = contentWidth - imgWidth`
- `align: 'center'` → `x = (contentWidth - imgWidth) / 2`
- `posOffset` → `x = emuToPixels(posOffset)` (explicit EMU offset)

**Vertical positioning** is determined from `position.vertical`:

- `align: 'top'` with `relativeTo: 'margin'` → `y = 0` (top of content area)
- `align: 'bottom'` → `y = fragmentY` (fallback to paragraph position)
- `posOffset` with `relativeTo: 'margin'` → `y = emuToPixels(posOffset)`
- `posOffset` with `relativeTo: 'paragraph'` → `y = fragmentY + emuToPixels(posOffset)`
- Default → `y = fragmentY` (paragraph's Y position)

**Sources:** [packages/core/src/layout-painter/renderPage.ts292-404](packages/core/src/layout-painter/renderPage.ts#L292-L404)

### Floating Image Layer

Extracted floating images are rendered in a dedicated layer positioned absolutely within the page's content area:

```
// renderFloatingImagesLayer() creates a page-level layer
// From renderPage.ts:455-492
const layer = doc.createElement('div');
layer.className = 'layout-floating-images-layer';
layer.style.position = 'absolute';
layer.style.top = '0';
layer.style.left = '0';
layer.style.pointerEvents = 'none';  // Allow clicks to pass through
layer.style.zIndex = '10';  // Above paragraph content
 
// Each image is absolutely positioned within the layer
container.style.position = 'absolute';
container.style.pointerEvents = 'auto';  // Make images clickable
container.style.top = `${floatImg.y}px`;
container.style.left = `${floatImg.x}px`;
```

The layer uses `pointer-events: none` so clicks pass through to underlying text, but individual image containers have `pointer-events: auto` to enable image selection.

**Sources:** [packages/core/src/layout-painter/renderPage.ts455-492](packages/core/src/layout-painter/renderPage.ts#L455-L492)

## Cell-Level Floating Objects

### Extraction Within Cells

Table cells have their own floating object system because page-level extraction doesn't reach into cell paragraphs. The `extractCellFloatingImages()` function mirrors the page-level extraction but uses cell-relative coordinates:

```
// From renderTable.ts:48-66
interface CellFloatingImage {
  src: string;
  width: number;
  height: number;
  x: number;  // X position relative to CELL content area
  y: number;  // Y position relative to CELL content area
  side: 'left' | 'right';
  distTop: number;
  distBottom: number;
  distLeft: number;
  distRight: number;
  wrapText?: 'bothSides' | 'left' | 'right' | 'largest';
  pmStart?: number;
  pmEnd?: number;
}
```

The extraction tracks `paragraphY` cumulatively as it iterates through cell blocks to correctly position images that appear in later paragraphs within the cell.

**Sources:** [packages/core/src/layout-painter/renderTable.ts76-180](packages/core/src/layout-painter/renderTable.ts#L76-L180)

### Cell Floating Layer

Cell floating images are rendered in a cell-scoped layer:

```
// From renderTable.ts:235-267
const floatingLayer = doc.createElement('div');
floatingLayer.className = 'layout-cell-floating-images-layer';
floatingLayer.style.position = 'absolute';
floatingLayer.style.top = '0';
floatingLayer.style.left = '0';
floatingLayer.style.width = '100%';
floatingLayer.style.height = '100%';
floatingLayer.style.pointerEvents = 'none';
floatingLayer.style.zIndex = '10';
floatingLayer.style.overflow = 'hidden';  // Clip to cell bounds
```

The `overflow: hidden` ensures floating images don't visually escape the cell boundaries.

**Sources:** [packages/core/src/layout-painter/renderTable.ts235-267](packages/core/src/layout-painter/renderTable.ts#L235-L267)

## Text Wrapping Mechanism

### Floating Image Zones

The core of text wrapping is the `FloatingImageZone` data structure used during paragraph measurement:

```
// From layout-bridge/measuring.ts
interface FloatingImageZone {
  leftMargin: number;   // Width to reserve on left side of text
  rightMargin: number;  // Width to reserve on right side of text
  topY: number;         // Top of exclusion zone (Y coordinate)
  bottomY: number;      // Bottom of exclusion zone (Y coordinate)
}
```

These zones are computed from floating exclusion rectangles in the `rectsToFloatingZones()` function:

```mermaid
graph LR

subgraph FloatingExclusion["Flaoting Exclusion Rect"]
FloatingExclusionRect["FloatingExclusionRect<br/>{side:left, x:50, y:100, width:120, height:90, distLeft:12, distRight:12, distTop:6, distBottom:6, wrapText:right}"]
end

FloatingExclusionRect-->FloatingImageZone

subgraph ComputedZone
FloatingImageZone["FloatingImageZone<br/>{leftMargin:182 (x+width+distRight), rightMargin:0, topY:94(y-distTop), bottomY:196(y+height+distBottom)}"]
end
```

**Conversion logic (simplified from renderPage.ts:419-450):**

For `wrapText="right"` (text flows on right only):

- `leftMargin = rectRight` where `rectRight = x + width + distRight`
- `rightMargin = 0`

For `wrapText="left"` (text flows on left only):

- `leftMargin = 0`
- `rightMargin = contentWidth - (x - distLeft)`

For `wrapText="bothSides"`:

- If image `side="left"`: `leftMargin = rectRight`, `rightMargin = 0`
- If image `side="right"`: `leftMargin = 0`, `rightMargin = contentWidth - (x - distLeft)`

**Sources:** [packages/core/src/layout-painter/renderPage.ts406-450](packages/core/src/layout-painter/renderPage.ts#L406-L450) [packages/core/src/layout-bridge/measuring.ts](packages/core/src/layout-bridge/measuring.ts)

### Re-measurement with Floating Zones

During rendering, paragraphs are re-measured with floating zones to calculate per-line offsets:

```
// From renderPage.ts:856-861
if (floatingZones.length > 0) {
  paragraphMeasure = measureParagraph(paragraphBlock, contentWidth, {
    floatingZones,
    paragraphYOffset: fragmentContentY,
  });
}
```

The measurement system (`measureParagraph()`) checks each line's Y position against all floating zones and computes `leftOffset` and `rightOffset` for lines that vertically overlap with zones. These offsets are stored in the `MeasuredLine` structure:

```
interface MeasuredLine {
  // ... other properties
  leftOffset?: number;   // Added by floating zone measurement
  rightOffset?: number;  // Added by floating zone measurement
}
```

**Sources:** [packages/core/src/layout-painter/renderPage.ts854-861](packages/core/src/layout-painter/renderPage.ts#L854-L861) [packages/core/src/layout-painter/renderTable.ts280-285](packages/core/src/layout-painter/renderTable.ts#L280-L285)

### Applying Line Margins

When rendering paragraph lines, the computed offsets are applied as CSS margins:

```
// From renderParagraph.ts:1081-1092
// Apply left offset from floating images (lines start after the floating image)
if (lineLeftOffset > 0) {
  lineEl.style.marginLeft = `${lineLeftOffset}px`;
  // Constrain width so text doesn't overflow into the image
  lineEl.style.width = `${lineAvailableWidth - lineLeftOffset - lineRightOffset}px`;
}
 
// Apply right offset from floating images (lines end before the floating image)
if (lineRightOffset > 0) {
  lineEl.style.marginRight = `${lineRightOffset}px`;
}
```

This creates the visual effect of text wrapping around the floating object.

**Sources:** [packages/core/src/layout-painter/renderParagraph.ts1042-1092](packages/core/src/layout-painter/renderParagraph.ts#L1042-L1092)

## Processing Pipeline

```mermaid
graph

subgraph ExtractionPhase["Phase 1: Extraction"]
PageFragmentsArrive["Page fragments arrive"]
-->ForEachParagraphFragment1

subgraph ForEachParagraphFragment1["For each paragraph fragment"]
  extractFloatingImagesFromParagraph["extractFloatingImagesFromParagraph()"]
  -->CollectPageFloatingImagesAndFloatingExclusionRects
end

CollectPageFloatingImagesAndFloatingExclusionRects["Collect PageFloatingImage[] and FloatingExclusionRect[]"]
end

CollectPageFloatingImagesAndFloatingExclusionRects-->renderFloatingImagesLayer
CollectPageFloatingImagesAndFloatingExclusionRects-->convertRectstoZones

subgraph FloatingLayer["Phase 3: Floating Layer Border"]
renderFloatingImagesLayer["renderFloatingImagesLayer()"]
-->AppendtoPageContentArea["Append to page content area<br/>z-index:10"]
end

subgraph ZoneConversion["Phase 2: Zone Conversion"]
convertRectstoZones["Convert rects to zones: rectsToFloatingZones()"]
-->FloatingImageZones["FloatingImageZone[] with leftMargin/rightMargin/topY/bottomY"]
end

FloatingImageZones-->ForEachParagraphFragment2


subgraph ParagraphMeasure["Phase 4: Paragraph Re-Measurement"]
ForEachParagraphFragment2["for each paragraph fragment:<br/>measureParagraph with floatingZones"]
-->CalculatePerLineOffsetsBasedOnYOverlap["Calculate per-line offsets based on Y overlap"]
-->MeasuredLine["MeasuredLine with leftOffset/rightOffset"]
end

MeasuredLine-->renderParagraphFragment

subgraph Paragraph["Phase 5: Paragraph"]
renderParagraphFragment["renderParagraphFragment()"]
-->ForEachLine

subgraph ForEachLine["For each line:"]
applyMarginFromOffsets["Apply marginLeft/marginRight from offsets"]
end
end

```


Aquí está como **flowchart** con las 5 fases bien estructuradas:

```mermaid
flowchart TD
    Start(["Page fragments arrive"])
    
    subgraph Phase1["Phase 1️⃣: Extraction"]
        LoopPara1["For each paragraph fragment"]
        --> Extract["extractFloatingImagesFromParagraph()"]
        --> CollectData["Collect PageFloatingImage[]<br/>and FloatingExclusionRect[]"]
    end
    
    Start --> LoopPara1
    
    CollectData --> Split{Parallel paths}
    
    split -->|Path A| Phase3["Phase 3️⃣: Floating Layer"]
    split -->|Path B| Phase2["Phase 2️⃣: Zone Conversion"]
    
    subgraph Phase3["Phase 3️⃣: Floating Layer"]
        RenderFloat["renderFloatingImagesLayer()"]
        --> AppendFloat["Append to page content area<br/>(z-index: 10)"]
    end
    
    subgraph Phase2["Phase 2️⃣: Zone Conversion"]
        ConvertRects["rectsToFloatingZones()"]
        --> FloatingZones["FloatingImageZone[]<br/>(leftMargin, rightMargin,<br/>topY, bottomY)"]
    end
    
    AppendFloat --> Phase4Start["⏳ Ready for measurement"]
    FloatingZones --> Phase4Start
    
    subgraph Phase4["Phase 4️⃣: Paragraph Re-Measurement"]
        LoopPara2["For each paragraph fragment"]
        --> Measure["measureParagraph()<br/>with floatingZones"]
        --> CalcOffsets["Calculate per-line offsets<br/>based on Y overlap"]
        --> MeasuredLines["MeasuredLine[]<br/>(leftOffset, rightOffset)"]
    end
    
    Phase4Start --> LoopPara2
    
    MeasuredLines --> Phase5["Phase 5️⃣: Paragraph Rendering"]
    
    subgraph Phase5["Phase 5️⃣: Paragraph Rendering"]
        RenderPara["renderParagraphFragment()"]
        --> LoopLines["For each line"]
        --> ApplyMargins["Apply marginLeft/marginRight<br/>from offsets"]
    end
    
    ApplyMargins --> End(["✓ Page rendered<br/>with floating images"])
    
    style Phase1 fill:#e1f5ff
    style Phase2 fill:#f3e5f5
    style Phase3 fill:#fff3e0
    style Phase4 fill:#ffe0b2
    style Phase5 fill:#e8f5e9
    style End fill:#c8e6c9,stroke:#4caf50,stroke-width:2px
    style Split fill:#ffcdd2
```

**Mejoras principales:**

✅ **Flowchart TD** - flujo vertical claro  
✅ **5 fases diferenciadas** - con emojis para identificarlas rápido  
✅ **Paths paralelos explícitos**:

- Phase 1 → Phase 3 (renderiza imágenes)
- Phase 1 → Phase 2 (convierte rects a zones)
- Ambos convergen en Phase 4

✅ **Loops anidados claros**:

- "For each paragraph fragment" en Phase 1 y Phase 4
- "For each line" en Phase 5

✅ **Flujo de datos visible**:

- FloatingImageZone[] → measureParagraph()
- MeasuredLine[] → renderParagraphFragment()

✅ **Punto de sincronización** - "Ready for measurement" muestra donde convergen las paths  
✅ **Códigos de colores** por fase  
✅ **Entrada y salida claras**

**Sources:** [packages/core/src/layout-painter/renderPage.ts707-930](packages/core/src/layout-painter/renderPage.ts#L707-L930)

## Cross-Paragraph Wrapping

Floating images can span multiple paragraphs vertically. When a floating image is taller than a single paragraph, subsequent paragraphs also receive line offsets if their lines overlap with the image's Y range:

```
// The floatingZones are computed once at page level
// and applied to ALL paragraphs on the page during re-measurement
for (let i = 0; i < page.fragments.length; i++) {
  const fragment = page.fragments[i];
  
  if (fragment.kind === 'paragraph') {
    const fragmentContentY = fragment.y - page.margins.top;
    
    // Re-measure with zones - each paragraph gets zones based on its Y position
    paragraphMeasure = measureParagraph(paragraphBlock, contentWidth, {
      floatingZones,
      paragraphYOffset: fragmentContentY,
    });
  }
}
```

The `paragraphYOffset` parameter tells the measurement system where this paragraph starts on the page, allowing it to correctly compute which lines overlap with each floating zone.

**Sources:** [packages/core/src/layout-painter/renderPage.ts827-876](packages/core/src/layout-painter/renderPage.ts#L827-L876) [e2e/tests/float-text-wrapping.spec.ts194-224](e2e/tests/float-text-wrapping.spec.ts#L194-L224)

## Multiple Floating Images

When multiple floating images exist on the same page, their exclusion zones combine:

- **Left-side and right-side images**: A line can have both `leftOffset` and `rightOffset` applied simultaneously, creating a narrow text column between two images
- **Stacked images on same side**: Zones accumulate vertically, each affecting lines in its Y range
- **Overlapping zones**: The measurement system sums all applicable margins for a given line position

```
// From rectsToFloatingZones() - each rect becomes its own zone
// Lines at different Y positions get independently calculated widths
return rects.map((rect) => {
  const rectRight = rect.x + rect.width + rect.distRight;
  const rectTop = rect.y - rect.distTop;
  const rectBottom = rect.y + rect.height + rect.distBottom;
  
  // Each zone has its own Y range
  return { leftMargin, rightMargin, topY: rectTop, bottomY: rectBottom };
});
```

**Sources:** [packages/core/src/layout-painter/renderPage.ts419-450](packages/core/src/layout-painter/renderPage.ts#L419-L450) [e2e/tests/float-text-wrapping.spec.ts226-243](e2e/tests/float-text-wrapping.spec.ts#L226-L243)

## Floating Tables

Floating tables (tables with `floating` property) follow the same exclusion zone pattern as floating images:

```
// From renderPage.ts:771-802
if (options.blockLookup) {
  for (const fragment of page.fragments) {
    if (fragment.kind !== 'table') continue;
    const blockData = options.blockLookup.get(String(fragment.blockId));
    if (blockData?.block.kind !== 'table') continue;
    const tableBlock = blockData.block as TableBlock;
    const floating = tableBlock.floating;
    if (!floating) continue;
    
    // Create exclusion rect from table fragment
    floatingRects.push({
      side,
      x: contentX,
      y: contentY,
      width: fragment.width,
      height: fragment.height,
      distTop: floating.topFromText ?? 0,
      distBottom: floating.bottomFromText ?? 0,
      distLeft: floating.leftFromText ?? 12,
      distRight: floating.rightFromText ?? 12,
    });
  }
}
```

These rects are converted to zones alongside floating image rects, creating unified text wrapping behavior.

**Sources:** [packages/core/src/layout-painter/renderPage.ts771-802](packages/core/src/layout-painter/renderPage.ts#L771-L802)

## Testing

The E2E test suite validates text wrapping behavior using `float-wrap-comprehensive-test.docx`:

|Test Case|Validates|
|---|---|
|`page-level floating images have text wrapping applied`|Floating layers exist and lines have offsets|
|`wrapSquare text wraps to the right of left-aligned image`|Lines overlapping left-side images have `marginLeft > 10`|
|`wrapSquare with right-side image has text on left only`|Lines overlapping right-side images have `marginRight > 10`|
|`wrapNone images do not affect text line widths`|Behind/in-front images render but don't create offsets|
|`cross-paragraph wrapping`|Tall images affect multiple paragraphs|
|`multiple floating images create combined exclusion zones`|Lines can have both left and right offsets|
|`table cell floating images are positioned at anchor offset`|Cell-level layer exists and images are absolutely positioned|
|`table cell text wraps around floating images`|Lines inside cells have offsets from cell floating images|

**Sources:** [e2e/tests/float-text-wrapping.spec.ts99-328](e2e/tests/float-text-wrapping.spec.ts#L99-L328)

## Key Code Entities

|Entity|Type|Location|Purpose|
|---|---|---|---|
|`isFloatingImageRun()`|Function|[renderPage.ts272-290](renderPage.ts#L272-L290)|Determines if an ImageRun should float|
|`PageFloatingImage`|Interface|[renderPage.ts40-68](renderPage.ts#L40-L68)|Floating image extracted from page paragraph|
|`CellFloatingImage`|Interface|[renderTable.ts48-66](renderTable.ts#L48-L66)|Floating image extracted from cell paragraph|
|`FloatingExclusionRect`|Interface|[renderPage.ts70-92](renderPage.ts#L70-L92)|Intermediate rect for zone conversion|
|`FloatingImageZone`|Interface|[measuring.ts](measuring.ts)|Exclusion zone for measurement (leftMargin/rightMargin/topY/bottomY)|
|`extractFloatingImagesFromParagraph()`|Function|[renderPage.ts292-404](renderPage.ts#L292-L404)|Extracts floating images from paragraph and computes positions|
|`extractCellFloatingImages()`|Function|[renderTable.ts76-180](renderTable.ts#L76-L180)|Extracts floating images from cell paragraphs|
|`rectsToFloatingZones()`|Function|[renderPage.ts419-450](renderPage.ts#L419-L450)|Converts exclusion rects to measurement zones|
|`renderFloatingImagesLayer()`|Function|[renderPage.ts455-492](renderPage.ts#L455-L492)|Renders page-level floating image layer|
|`measureParagraph()`|Function|[measuring.ts](measuring.ts)|Re-measures paragraph with floating zones to compute line offsets|
|`MeasuredLine.leftOffset`|Property|[types.ts](types.ts)|Per-line left margin from floating objects|
|`MeasuredLine.rightOffset`|Property|[types.ts](types.ts)|Per-line right margin from floating objects|

**Sources:** [packages/core/src/layout-painter/renderPage.ts1-1000](packages/core/src/layout-painter/renderPage.ts#L1-L1000) [packages/core/src/layout-painter/renderTable.ts1-400](packages/core/src/layout-painter/renderTable.ts#L1-L400) [packages/core/src/layout-bridge/measuring.ts1-100](packages/core/src/layout-bridge/measuring.ts#L1-L100)


### On this page

- [Floating Objects & Text Wrapping](docx-editor/3.3-floating-objects-and-text-wrapping#floating-objects-text-wrapping)
- [Overview](docx-editor/3.3-floating-objects-and-text-wrapping#overview)
- [System Architecture](docx-editor/3.3-floating-objects-and-text-wrapping#system-architecture)
- [Floating Object Detection](docx-editor/3.3-floating-objects-and-text-wrapping#floating-object-detection)
- [isFloatingImageRun()](docx-editor/3.3-floating-objects-and-text-wrapping#isfloatingimagerun)
- [Wrap Types and Wrap Text Modes](docx-editor/3.3-floating-objects-and-text-wrapping#wrap-types-and-wrap-text-modes)
- [Wrap Types](docx-editor/3.3-floating-objects-and-text-wrapping#wrap-types)
- [Wrap Text Modes](docx-editor/3.3-floating-objects-and-text-wrapping#wrap-text-modes)
- [Page-Level Floating Objects](docx-editor/3.3-floating-objects-and-text-wrapping#page-level-floating-objects)
- [Extraction and Positioning](docx-editor/3.3-floating-objects-and-text-wrapping#extraction-and-positioning)
- [Floating Image Layer](docx-editor/3.3-floating-objects-and-text-wrapping#floating-image-layer)
- [Cell-Level Floating Objects](docx-editor/3.3-floating-objects-and-text-wrapping#cell-level-floating-objects)
- [Extraction Within Cells](docx-editor/3.3-floating-objects-and-text-wrapping#extraction-within-cells)
- [Cell Floating Layer](docx-editor/3.3-floating-objects-and-text-wrapping#cell-floating-layer)
- [Text Wrapping Mechanism](docx-editor/3.3-floating-objects-and-text-wrapping#text-wrapping-mechanism)
- [Floating Image Zones](docx-editor/3.3-floating-objects-and-text-wrapping#floating-image-zones)
- [Re-measurement with Floating Zones](docx-editor/3.3-floating-objects-and-text-wrapping#re-measurement-with-floating-zones)
- [Applying Line Margins](docx-editor/3.3-floating-objects-and-text-wrapping#applying-line-margins)
- [Processing Pipeline](docx-editor/3.3-floating-objects-and-text-wrapping#processing-pipeline)
- [Cross-Paragraph Wrapping](docx-editor/3.3-floating-objects-and-text-wrapping#cross-paragraph-wrapping)
- [Multiple Floating Images](docx-editor/3.3-floating-objects-and-text-wrapping#multiple-floating-images)
- [Floating Tables](docx-editor/3.3-floating-objects-and-text-wrapping#floating-tables)
- [Testing](docx-editor/3.3-floating-objects-and-text-wrapping#testing)
- [Key Code Entities](docx-editor/3.3-floating-objects-and-text-wrapping#key-code-entities)



---

# 3.4 Performance And Measurement Caching
# Performance & Measurement Caching

Relevant source files

- [](fixtures/issue-68-large.docx)
- [](tests/performance-large-docs.spec.ts)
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
- [](scripts/generate-large-doc-issue68.ts)

This page documents the performance optimizations in the layout engine, with a focus on the measurement caching system that enables responsive editing of large documents (100+ pages). For information about the layout engine architecture itself, see [Layout Engine](docx-editor/3.1-layout-engine). For details on the rendering pipeline, see [Rendering Pipeline](docx-editor/3.2-rendering-pipeline).

---

## Purpose & Scope

The layout engine must re-measure and re-layout document content on every edit to maintain WYSIWYG fidelity. Without optimization, this becomes prohibitively expensive for large documents—each keystroke would require re-measuring thousands of paragraphs. This page explains the caching strategies that reduce layout overhead from O(n) to O(1) for most edits, where n is the number of document blocks.

---

## Problem Statement

Every ProseMirror transaction triggers a full layout recalculation:

```mermaid
graph LR

Keystroke-->PMT["ProMirror Transaction"]-->tFB["toFlowBlocks()"]-->mB["measureBlocks()"]-->lD["layoutDocument()"]-->DR["DOM Rendering"]
```

**Without caching:** A 300-page document with ~2,000 paragraphs requires measuring all 2,000 blocks on every keystroke (~500-1000ms latency).

**With caching:** Only modified paragraphs are measured (~10-50ms latency for typical edits).

Sources: [packages/react/src/paged-editor/PagedEditor.tsx1-50](packages/react/src/paged-editor/PagedEditor.tsx#L1-L50) [e2e/tests/performance-large-docs.spec.ts1-250](tests/performance-large-docs.spec.ts#L1-L250)

---

## Measurement Caching Architecture

### Cache Location & Scope

The measurement cache is maintained in `measureParagraph()` within the `layout-bridge/measuring` module. It stores `ParagraphMeasure` results keyed by paragraph content and width:

```mermaid
graph

subgraph PagedEditorComponent["PagedEditor Component"]
ProseMirrorDocument["ProseMirror Document"]
-->toFlowBlocks["toFlowBlocks()"]
end
toFlowBlocks-->measureBlocks

subgraph MeasurementLayer["Measurement Layer"]
measureBlocks["measureBlocks()"]
-->measureBlock["measureblock()"]
-->CacheHit{"Cache Hit?"}
--|yes|-->ReturnCacheMeasure["Return Cached Measure"]

CacheHit
--|no|-->measureParagraph["measureParagraph()"]
-->setCachedParagraphMeasure["setCachedParagraphMeasure()"]
-->ReturnNewMeasure["Return New Measure"]
end
setCachedParagraphMeasure-->InMemoryCacheMap

subgraph CacheModule["Cache Module"]
getCachedparagraphMeasure["getCachedparagraphMeasure()"]
clearAllCaches["clearAllCaches()"]
-->InMemoryCacheMap["In-Memory Cache Map"]
end
getCachedparagraphMeasure-->CacheHit
```

Aquí está como **flowchart** con las 3 capas bien estructuradas:

```mermaid
flowchart TD
    Start(["ProseMirror Document"])
    
    subgraph PagedEditor["📄 PagedEditor Component"]
        ConvertBlocks["toFlowBlocks()"]
    end
    
    Start --> ConvertBlocks
    
    ConvertBlocks --> MeasureBlocksStart["measureBlocks()"]
    
    subgraph MeasurementLayer["📐 Measurement Layer"]
        LoopBlocks["For each block"]
        --> MeasureBlock["measureBlock(block)"]
        --> CheckCache{"Cache Hit?"}
        
        CheckCache -->|Yes| GetCached["Return Cached Measure"]
        CheckCache -->|No| CalcNew["measureParagraph()"]
        --> SetCache["setCachedParagraphMeasure()"]
        --> ReturnNew["Return New Measure"]
    end
    
    MeasureBlocksStart --> LoopBlocks
    
    GetCached --> MoreBlocks{More blocks?}
    ReturnNew --> MoreBlocks
    
    MoreBlocks -->|Yes| MeasureBlock
    MoreBlocks -->|No| End(["✓ All blocks measured"])
    
    SetCache -->|Update| CacheStore["Update In-Memory Cache Map"]
    
    CheckCache -->|Get| GetFromCache["getCachedParagraphMeasure()"]
    GetFromCache -->|Lookup| CacheStore
    GetFromCache --> GetCached
    
    subgraph CacheModule["🗄️ Cache Module"]
        GetFromCache
        ClearCache["clearAllCaches()"]
        CacheStore
    end
    
    style PagedEditor fill:#e1f5ff
    style MeasurementLayer fill:#f3e5f5
    style CacheModule fill:#fff3e0
    style CacheStore fill:#ffcdd2,stroke:#d32f2f,stroke-width:2px
    style End fill:#c8e6c9,stroke:#4caf50,stroke-width:2px
```

**Mejoras principales:**

✅ **Flowchart TD** - flujo vertical claro  
✅ **3 capas diferenciadas** - con subgrafos y emojis  
✅ **Ciclo de cache explícito**:

- CheckCache hace lookup a getCachedParagraphMeasure()
- Si miss: calcula, llama a setCachedParagraphMeasure()
- SetCache actualiza CacheStore

✅ **Loop de bloques** - "For each block" con decisión de "¿más bloques?"  
✅ **Paths convergentes**:

- Cache hit y cache miss convergen en "More blocks?"
- Ambos retornan medidas al siguiente bloque

✅ **Cache Module visible** - muestra que es compartido y centralizado  
✅ **CacheStore destacado** - en rojo para mostrar que es el estado compartido  
✅ **clearAllCaches()** - incluido aunque no se use en este flujo  
✅ **Entrada y salida claras**



**Key Functions:**

- `getCachedParagraphMeasure(block, contentWidth)` - Retrieves cached measurement
- `setCachedParagraphMeasure(block, contentWidth, measure)` - Stores measurement
- `clearAllCaches()` - Invalidates all cached measurements

Sources: [packages/react/src/paged-editor/PagedEditor.tsx72-78](packages/react/src/paged-editor/PagedEditor.tsx#L72-L78) [packages/react/src/paged-editor/PagedEditor.tsx730-761](packages/react/src/paged-editor/PagedEditor.tsx#L730-L761)

---

## Cache Key Strategy

The cache key combines paragraph content identity and layout width to ensure correctness:

|Cache Key Component|Reason|
|---|---|
|Block ID|Identifies which paragraph (from `block.id`)|
|Content Width|Measurements change if column/page width changes|
|Block Content Hash|Detects text/formatting changes within paragraph|

**Cache Key Generation:**

```
// Simplified conceptual keycacheKey = `${block.id}-${contentWidth}-${contentHash}`
```

The actual implementation uses object identity and structured keys to optimize lookup performance.

Sources: [packages/react/src/paged-editor/PagedEditor.tsx740-758](packages/react/src/paged-editor/PagedEditor.tsx#L740-L758)

---

## When Caching is Disabled

Caching is **bypassed** when floating images or tables affect text wrapping, because measurement depends on vertical position:

```mermaid
graph

ParagraphBlock["Paragraph Block"]
-->HasFloatingZones{"Has Floating Zones?"}
--|yes|-->FreshMeasurementWitFloatingZones["Fresh Measurement with floatingZones"]

HasFloatingZones
--|no|-->UseCachedMeasureIfAvailable

FreshMeasurementWitFloatingZones & UseCachedMeasureIfAvailable --> ReturnMeasure["Return Measure"]

```


Aquí está como **flowchart** mejorado:

```mermaid
flowchart TD
    Start(["Paragraph Block"])
    
    Start --> CheckZones{"Has Floating<br/>Zones?"}
    
    CheckZones -->|Yes| FreshMeasure["Fresh Measurement<br/>with floatingZones"]
    --> ApplyZones["Apply zone constraints<br/>to line calculations"]
    --> FreshResult["Fresh Measure Result"]
    
    CheckZones -->|No| UseCached["Use Cached Measure<br/>if available"]
    --> CacheValid{"Cache<br/>Valid?"}
    
    CacheValid -->|Yes| ReturnCached["Return Cached Result"]
    CacheValid -->|No| Recalc["Recalculate<br/>without constraints"]
    --> RecalcResult["New Measure Result"]
    
    FreshResult --> Merge["Return Measure"]
    ReturnCached --> Merge
    RecalcResult --> Merge
    
    Merge --> End(["✓ Paragraph measured"])
    
    style Start fill:#e1f5ff
    style CheckZones fill:#fff3e0,stroke:#f57f17,stroke-width:2px
    style FreshMeasure fill:#f3e5f5
    style ApplyZones fill:#f3e5f5
    style FreshResult fill:#f3e5f5
    style UseCached fill:#e8f5e9
    style CacheValid fill:#fff3e0,stroke:#f57f17,stroke-width:2px
    style ReturnCached fill:#e8f5e9
    style Recalc fill:#e8f5e9
    style RecalcResult fill:#e8f5e9
    style Merge fill:#ffcdd2,stroke:#c62828,stroke-width:2px
    style End fill:#c8e6c9,stroke:#4caf50,stroke-width:2px
```

**Mejoras principales:**

✅ **Flowchart TD** - flujo vertical claro  
✅ **Decisiones explícitas**:

- "Has Floating Zones?" (sí/no)
- "Cache Valid?" (sí/no)

✅ **3 paths convergentes** - todos llevan a `Return Measure`  
✅ **Detalles añadidos**:

- "Apply zone constraints to line calculations" - qué hace FreshMeasurement
- "Cache Valid?" - validación adicional del cache
- "Recalculate without constraints" - fallback si cache inválido

✅ **Códigos de colores**:

- 🔵 Azul: entrada
- 🟣 Morado: medición fresca
- 🟢 Verde: medición cached
- 🟡 Amarillo: decisiones
- 🔴 Rojo: convergencia y salida

✅ **Punto de merge destacado** - `Return Measure` es la salida común  
✅ **Entrada y salida claras**


**Why floating zones disable caching:**

Floating images/tables create exclusion zones that reduce available line width at specific Y positions. Since Y positions change as content above is edited, measurements become context-dependent:

```
┌─────────────────────────────────┐
│ Paragraph 1                     │
│                                 │
├─────────────┬───────────────────┤
│ Paragraph 2 │  [Floating Image] │  ← Lines wrap at reduced width
│ wraps here  │                   │
└─────────────┴───────────────────┘
```

Editing Paragraph 1 changes Paragraph 2's Y position, which changes its line breaking, so the cached measurement would be incorrect.

Sources: [packages/react/src/paged-editor/PagedEditor.tsx737-758](packages/react/src/paged-editor/PagedEditor.tsx#L737-L758) [packages/react/src/paged-editor/PagedEditor.tsx590-726](packages/react/src/paged-editor/PagedEditor.tsx#L590-L726)

---

## Cache Invalidation Strategy

### Automatic Invalidation

The cache automatically invalidates when:

1. **Paragraph content changes** - Content hash mismatch
2. **Page width changes** - Window resize, section properties
3. **Explicit clear** - Document reload, major structural changes

### Manual Cache Clearing

`clearAllCaches()` is called when:

|Trigger|Location|
|---|---|
|New document loaded|Document switch|
|Canvas context reset|Font loading or WebGL state change|
|Test cleanup|Between test runs|

Sources: [packages/react/src/paged-editor/PagedEditor.tsx74](packages/react/src/paged-editor/PagedEditor.tsx#L74-L74)

---

## Implementation in measureBlock()

The caching logic is implemented at the block measurement level in `PagedEditor.tsx`:

```mermaid
graph

measureBlock["measureBlock(block, contentWidth, floatingZones)"]
-->BlockKind{"Block Kind?"}

BlockKind--paragraph-->ParagraphPath["Paragraph Path"]
BlockKind--table-->measureTableBlock["measureTableBlock()"]
BlockKind--image-->ReturnImageMeasure["Return ImageMeasure"]
BlockKind--textBox-->MeasureTextBox["Measure TextBox"]

ParagraphPath
-->floatingZonesLength{"flaotingZones.length > 0?"}
--|Yes|-->SkipCacheLookup["Skip cache lookup"]
-->measureParagraph

floatingZonesLength
--|No|-->getCacheParagraphMeasure["getCacheParagraphMeasure()"]
-->CacheHit{"Cache Hit?"}
--|yes|-->ReturnCachedMeasure["Return cached measure"]

CacheHit
--|No|-->measureParagraph

measureParagraph["measureParagraph()"]
-->floatingZonesLength2{"floatingZones.length > 0?"}
--|Yes|-->SkipCacheSave["Skip cache save"]

floatingZonesLength2
--|No|-->setCachedParagraphMeasure["setCachedParagraphMeasure()"]

SkipCacheSave & setCachedParagraphMeasure --> ReturnNewMeasure["Return new measure"]

```


Aquí está como **flowchart** con el flujo condicional bien estructurado:

```mermaid
flowchart TD
    Start(["measureBlock(block, contentWidth,<br/>floatingZones)"])
    
    Start --> CheckKind{"Block Kind?"}
    
    CheckKind -->|Paragraph| ParaPath["Paragraph Path"]
    CheckKind -->|Table| MeasureTable["measureTableBlock()"]
    --> ReturnTable["Return TableMeasure"]
    
    CheckKind -->|Image| ReturnImage["Return ImageMeasure"]
    
    CheckKind -->|TextBox| MeasureBox["Measure TextBox"]
    --> ReturnBox["Return TextBoxMeasure"]
    
    ParaPath --> CheckFloating1{"floatingZones<br/>.length > 0?"}
    
    CheckFloating1 -->|Yes| SkipCache["Skip cache lookup<br/>(zones affect measurement)"]
    --> MeasurePara["measureParagraph()"]
    
    CheckFloating1 -->|No| GetCache["getCachedParagraphMeasure()"]
    --> CacheHit{"Cache Hit?"}
    
    CacheHit -->|Yes| ReturnCached["Return cached measure"]
    
    CacheHit -->|No| MeasurePara
    
    MeasurePara --> CheckFloating2{"floatingZones<br/>.length > 0?"}
    
    CheckFloating2 -->|Yes| SkipSave["Skip cache save<br/>(floating zones present)"]
    --> ReturnNew["Return new measure"]
    
    CheckFloating2 -->|No| SaveCache["setCachedParagraphMeasure()"]
    --> ReturnNew
    
    ReturnTable --> End(["✓ Block measured"])
    ReturnImage --> End
    ReturnBox --> End
    ReturnCached --> End
    ReturnNew --> End
    
    style Start fill:#e1f5ff
    style CheckKind fill:#fff3e0,stroke:#f57f17,stroke-width:2px
    style ParaPath fill:#f3e5f5
    style CheckFloating1 fill:#fff3e0,stroke:#f57f17,stroke-width:2px
    style CheckFloating2 fill:#fff3e0,stroke:#f57f17,stroke-width:2px
    style CacheHit fill:#fff3e0,stroke:#f57f17,stroke-width:2px
    style SkipCache fill:#ffccbc
    style SkipSave fill:#ffccbc
    style MeasurePara fill:#e8f5e9
    style GetCache fill:#e8f5e9
    style SaveCache fill:#e8f5e9
    style ReturnCached fill:#c8e6c9
    style ReturnNew fill:#c8e6c9
    style ReturnTable fill:#c8e6c9
    style ReturnImage fill:#c8e6c9
    style ReturnBox fill:#c8e6c9
    style End fill:#a5d6a7,stroke:#2e7d32,stroke-width:2px
```

**Mejoras principales:**

✅ **Flowchart TD** - flujo vertical claro  
✅ **Dispatcher por tipo** - `CheckKind` distribuye a 4 paths (paragraph, table, image, textbox)  
✅ **Lógica de cache para paragraphs**:

- Si floatingZones → skip cache (zones afectan medición)
- Si no zones → intentar cache hit/miss
- Después de medir, si zones → skip save, si no zones → guardar

✅ **Convergencia final** - los 5 returns convergen en salida única  
✅ **Typos corregidos**: "flaotingZones" → "floatingZones"  
✅ **Comentarios en decisiones** - explican por qué se skippean cache  
✅ **Códigos de colores**:

- 🔵 Azul: entrada
- 🟡 Amarillo: decisiones clave
- 🟣 Morado: paragraph path
- 🟢 Verde: medición y cache
- 🟠 Naranja: skips condicionales
- 🟢 Verde claro: retornos

✅ **Entrada y salida claras**

**Insight visual clave**: El cache se skippea cuando hay floatingZones ANTES y DESPUÉS de medir, protegiendo la integridad de los datos en caché.



**Code Location:** [packages/react/src/paged-editor/PagedEditor.tsx730-808](packages/react/src/paged-editor/PagedEditor.tsx#L730-L808)

**Performance Warning Logic:**

If a single block takes >500ms to measure, a console warning is logged to help diagnose performance issues:

```
const blockTime = performance.now() - blockStart;
if (blockTime > 500) {
  console.warn(
    `[measureBlocks] Block ${blockIndex} (${block.kind}) took ${Math.round(blockTime)}ms`
  );
}
```

Sources: [packages/react/src/paged-editor/PagedEditor.tsx879-889](packages/react/src/paged-editor/PagedEditor.tsx#L879-L889)

---

## Performance Characteristics

### Measurement Complexity

|Scenario|Without Cache|With Cache|Speedup|
|---|---|---|---|
|Typing at start of 300-page doc|O(n) ~800ms|O(1) ~15ms|~50x|
|Typing at end of 300-page doc|O(n) ~800ms|O(1) ~15ms|~50x|
|Editing middle paragraph|O(n) ~800ms|O(1) ~15ms|~50x|
|Page width resize|O(n) ~800ms|O(n) ~800ms|No cache benefit|
|Section with floating images|O(k) ~100ms|O(k) ~100ms|No cache (k = affected paragraphs)|

**n** = total paragraphs in document  
**k** = paragraphs affected by floating zone

### Benchmark Results (127K Word Document)

From E2E performance tests ([e2e/tests/performance-large-docs.spec.ts](tests/performance-large-docs.spec.ts)):

|Operation|Target Latency|Typical Latency|Notes|
|---|---|---|---|
|Initial load|<90s|~10-30s|Depends on hardware|
|Typing at start|<500ms|~50-150ms|Includes Playwright IPC|
|Typing at middle|<500ms|~50-150ms|Cache hit rate >99%|
|Typing at end|<500ms|~50-150ms|Cache hit rate >99%|
|Undo operation|<500ms|~50-150ms|Re-layout with cache|
|Redo operation|<500ms|~50-150ms|Re-layout with cache|

**Test Document Specifications:**

- Size: ~428 KB
- Words: ~127,151
- Characters: ~652,733
- Pages: ~300

Sources: [e2e/tests/performance-large-docs.spec.ts1-250](tests/performance-large-docs.spec.ts#L1-L250) [scripts/generate-large-doc-issue68.ts1-186](scripts/generate-large-doc-issue68.ts#L1-L186)

---

## Large Document Test Infrastructure

### Test Document Generation

The repository includes a script to generate large synthetic documents for performance testing:

**Script:** [scripts/generate-large-doc-issue68.ts](scripts/generate-large-doc-issue68.ts)

**Output:** [e2e/fixtures/issue-68-large.docx](fixtures/issue-68-large.docx)

The generator creates realistic content structure:

- Multiple chapters with Heading1 style
- Subsections with Heading2 style
- Body paragraphs with varied sentence structure
- Realistic word count distribution

### Performance Test Suite

The E2E tests measure typing latency at different document positions:

**Key Test Functions:**

- `loadLargeDoc(page)` - Loads test document with timeout
- `placeCursorOnPage(page, pageNumber)` - Positions cursor via click
- `measureKeystrokeLatency(page, key)` - Times single keystroke
- `measureKeystrokes(page, count)` - Statistical latency analysis

Sources: [e2e/tests/performance-large-docs.spec.ts23-89](tests/performance-large-docs.spec.ts#L23-L89)

---

## Multi-Column Layout Performance

Multi-column sections require per-block width calculation but still benefit from caching:

```mermaid
graph

FlowBlocks["FlowBlock[]"]
-->ScanForSectionBreaks
-->computePerBlockWidths
-->widths["number[] widths"]
-->measureBlocks["measureBlocks(blocks, widths)"]

measureBlocks
-->Block0-->fBlock

measureBlocks
-->Block1-->fBlock
measureBlocks
-->Block2-->fBlock

subgraph fBlock["Block i: width[i]"]
CacheHit{"Cache Hit?"}
--|yes|-->SkipMeasurement
end

```


```mermaid
flowchart TD
    A["FlowBlock[]"] --> B["Scan for section breaks"]
    B --> C["Compute per-block widths"]
    C --> D["widths: number[]"]
    D --> E["measureBlocks(blocks, widths)"]
    E --> F{"For each block i"}
    F --> G["Get width[i]"]
    G --> H{"Cache hit?"}
    H -->|Yes| I["Skip measurement"]
    H -->|No| J["Measure block"]
    I --> K["Next block"]
    J --> K
    K --> L{More blocks?}
    L -->|Yes| F
    L -->|No| M["Return measured blocks"]
    
    style A fill:#b3d9ff,stroke:#333
    style D fill:#b3d9ff,stroke:#333
    style M fill:#b3d9ff,stroke:#333
    style B fill:#80ccff,stroke:#333
    style C fill:#80ccff,stroke:#333
    style E fill:#ffb3b3,stroke:#333
    style H fill:#ffffcc,stroke:#333
    style L fill:#ffffcc,stroke:#333
    style I fill:#b3ffb3,stroke:#333
    style J fill:#ffccb3,stroke:#333
```

## Descripción del flujo

1. **Input**: `FlowBlock[]` - Array de bloques de flujo
2. **Scan**: Detecta saltos de sección en el layout
3. **Compute**: Calcula el ancho que debe tener cada bloque
4. **Widths**: Genera array de números con los anchos calculados
5. **MeasureBlocks**: Función que itera sobre cada bloque
6. **Loop**: Para cada bloque:
    - Obtiene su ancho correspondiente
    - **Decisión caché**: ¿Ya fue medido?
        - **Sí**: Salta la medición (optimización)
        - **No**: Realiza la medición
    - Continúa con el siguiente bloque
7. **Output**: Devuelve los bloques medidos

## Leyenda de colores

- 🔵 **Azul**: Datos (entrada/salida)
- 🟦 **Azul claro**: Procesamiento
- 🔴 **Rojo**: Función principal
- 🟨 **Amarillo**: Decisiones
- 🟩 **Verde**: Cache hit (camino optimizado)
- 🟧 **Naranja**: Medición (trabajo real)

**Per-Block Width Logic:**

When section breaks define different column configurations, `computePerBlockWidths()` assigns the correct width to each block:

1. Scan for section break blocks
2. Extract column config from each break
3. Map blocks to their section's column width
4. Pass array of widths to `measureBlocks()`

**Code:** [packages/react/src/paged-editor/PagedEditor.tsx355-393](packages/react/src/paged-editor/PagedEditor.tsx#L355-L393)

Sources: [packages/react/src/paged-editor/PagedEditor.tsx355-393](packages/react/src/paged-editor/PagedEditor.tsx#L355-L393) [packages/react/src/paged-editor/PagedEditor.tsx817-905](packages/react/src/paged-editor/PagedEditor.tsx#L817-L905)

---

## Canvas Context Management

The measurement cache depends on stable canvas context for text measurement. `resetCanvasContext()` clears the cache when:

- Font face loads complete
- Canvas dimensions change
- WebGL context is lost/restored

This ensures measurements remain accurate after visual context changes.

**Import:** [packages/react/src/paged-editor/PagedEditor.tsx73](packages/react/src/paged-editor/PagedEditor.tsx#L73-L73)

Sources: [packages/react/src/paged-editor/PagedEditor.tsx72-78](packages/react/src/paged-editor/PagedEditor.tsx#L72-L78)

---

## Future Optimization Opportunities

### Incremental Layout

Currently, any edit triggers full document layout. Potential improvements:

1. **Viewport-only layout** - Only layout visible pages
2. **Dirty block tracking** - Skip layout for unchanged blocks
3. **Virtual scrolling** - Lazy-render pages outside viewport

### Persistent Cache

The cache currently resets on document reload. Potential improvements:

1. **IndexedDB storage** - Persist measurements across sessions
2. **Cache versioning** - Invalidate on schema/font changes
3. **Differential updates** - Patch cache on small edits

### Table Measurement Caching

Tables are not currently cached. Complex tables with nested content could benefit from caching at the cell level.

---

## Debugging Performance Issues

### Console Warnings

The system logs warnings for slow measurements:

```
[measureBlocks] Block 1523 (table) took 856ms
```

This indicates a table that's expensive to measure, possibly due to:

- Many rows/columns
- Nested tables
- Complex cell content

### Browser DevTools Profiling

Use Chrome DevTools Performance panel to identify bottlenecks:

1. Start recording
2. Type in the editor
3. Stop recording
4. Look for long tasks in `measureParagraph()` or `measureTableBlock()`

### Cache Hit Rate Analysis

Add logging to track cache effectiveness:

```
let cacheHits = 0;
let cacheMisses = 0;
 
// In measureBlock():
const cached = getCachedParagraphMeasure(pBlock, contentWidth);
if (cached) {
  cacheHits++;
  return cached;
}
cacheMisses++;
```

Target hit rate: >95% for typical editing workloads.

Sources: [packages/react/src/paged-editor/PagedEditor.tsx730-808](packages/react/src/paged-editor/PagedEditor.tsx#L730-L808) [packages/react/src/paged-editor/PagedEditor.tsx879-889](packages/react/src/paged-editor/PagedEditor.tsx#L879-L889)

---

## Summary

The measurement caching system is critical for large document performance:

|Component|Responsibility|
|---|---|
|`getCachedParagraphMeasure()`|Retrieves cached measurement by content + width|
|`setCachedParagraphMeasure()`|Stores measurement result|
|`clearAllCaches()`|Invalidates all cached data|
|`measureBlock()`|Implements cache-first measurement strategy|
|`computePerBlockWidths()`|Handles multi-column width calculation|

**Key Insight:** Caching transforms layout from O(n) to O(1) for most edits, enabling responsive editing of documents with thousands of paragraphs. The cache is automatically invalidated when necessary (content changes, width changes) and intentionally bypassed when context-dependent (floating zones).

Sources: [packages/react/src/paged-editor/PagedEditor.tsx72-905](packages/react/src/paged-editor/PagedEditor.tsx#L72-L905) [e2e/tests/performance-large-docs.spec.ts1-250](tests/performance-large-docs.spec.ts#L1-L250)


### On this page

- [Performance & Measurement Caching](docx-editor/3.4-performance-and-measurement-caching#performance-measurement-caching)
- [Purpose & Scope](docx-editor/3.4-performance-and-measurement-caching#purpose-scope)
- [Problem Statement](docx-editor/3.4-performance-and-measurement-caching#problem-statement)
- [Measurement Caching Architecture](docx-editor/3.4-performance-and-measurement-caching#measurement-caching-architecture)
- [Cache Location & Scope](docx-editor/3.4-performance-and-measurement-caching#cache-location-scope)
- [Cache Key Strategy](docx-editor/3.4-performance-and-measurement-caching#cache-key-strategy)
- [When Caching is Disabled](docx-editor/3.4-performance-and-measurement-caching#when-caching-is-disabled)
- [Cache Invalidation Strategy](docx-editor/3.4-performance-and-measurement-caching#cache-invalidation-strategy)
- [Automatic Invalidation](docx-editor/3.4-performance-and-measurement-caching#automatic-invalidation)
- [Manual Cache Clearing](docx-editor/3.4-performance-and-measurement-caching#manual-cache-clearing)
- [Implementation in measureBlock()](docx-editor/3.4-performance-and-measurement-caching#implementation-in-measureblock)
- [Performance Characteristics](docx-editor/3.4-performance-and-measurement-caching#performance-characteristics)
- [Measurement Complexity](docx-editor/3.4-performance-and-measurement-caching#measurement-complexity)
- [Benchmark Results (127K Word Document)](docx-editor/3.4-performance-and-measurement-caching#benchmark-results-127k-word-document)
- [Large Document Test Infrastructure](docx-editor/3.4-performance-and-measurement-caching#large-document-test-infrastructure)
- [Test Document Generation](docx-editor/3.4-performance-and-measurement-caching#test-document-generation)
- [Performance Test Suite](docx-editor/3.4-performance-and-measurement-caching#performance-test-suite)
- [Multi-Column Layout Performance](docx-editor/3.4-performance-and-measurement-caching#multi-column-layout-performance)
- [Canvas Context Management](docx-editor/3.4-performance-and-measurement-caching#canvas-context-management)
- [Future Optimization Opportunities](docx-editor/3.4-performance-and-measurement-caching#future-optimization-opportunities)
- [Incremental Layout](docx-editor/3.4-performance-and-measurement-caching#incremental-layout)
- [Persistent Cache](docx-editor/3.4-performance-and-measurement-caching#persistent-cache)
- [Table Measurement Caching](docx-editor/3.4-performance-and-measurement-caching#table-measurement-caching)
- [Debugging Performance Issues](docx-editor/3.4-performance-and-measurement-caching#debugging-performance-issues)
- [Console Warnings](docx-editor/3.4-performance-and-measurement-caching#console-warnings)
- [Browser DevTools Profiling](docx-editor/3.4-performance-and-measurement-caching#browser-devtools-profiling)
- [Cache Hit Rate Analysis](docx-editor/3.4-performance-and-measurement-caching#cache-hit-rate-analysis)
- [Summary](docx-editor/3.4-performance-and-measurement-caching#summary)



---

# 3 Layout And Rendering
# Layout & Rendering

Relevant source files

- [](e2e/fixtures/float-wrap-comprehensive-test.docx)
- [](e2e/tests/float-text-wrapping.spec.ts)
- [](examples/vite/public/float-wrap-comprehensive-test.docx)
- [](examples/vite/public/table-float-image-test.docx)
- [](examples/vite/public/two-column-test.docx)
- [](packages/core/src/docx/sectionParser.ts)
- [](packages/core/src/layout-bridge/toFlowBlocks.ts)
- [](packages/core/src/layout-engine/index.ts)
- [](packages/core/src/layout-engine/paginator.ts)
- [](packages/core/src/layout-engine/types.ts)
- [](packages/core/src/layout-painter/renderPage.ts)
- [](packages/core/src/layout-painter/renderParagraph.ts)
- [](packages/core/src/layout-painter/renderTable.ts)
- [](packages/core/src/prosemirror/conversion/fromProseDoc.ts)
- [](packages/core/src/prosemirror/conversion/toProseDoc.ts)
- [](packages/core/src/prosemirror/extensions/core/ParagraphExtension.ts)
- [](packages/core/src/prosemirror/schema/nodes.ts)
- [](packages/react/src/paged-editor/PagedEditor.tsx)
- [](scripts/create-float-wrap-test.mjs)

**Purpose**: This page covers the layout and rendering systems that transform document content into pixel-perfect WYSIWYG output. The layout engine calculates page dimensions, positions fragments across pages and columns, and handles complex features like floating images with text wrapping. The rendering pipeline then paints these positioned fragments to the DOM.

For ProseMirror integration and editing behavior, see [Editing System](docx-editor/4-editing-system). For DOCX file handling, see [DOCX File Handling](docx-editor/7-docx-file-handling).

## Overview

The layout and rendering system consists of two primary subsystems:

1. **Layout Engine** ([detailed in 3.1](docx-editor/3.1-layout-engine)): Converts `FlowBlock[]` + `Measure[]` into positioned `Fragment[]` on `Page[]`, handling pagination, multi-column layout, and complex layout constraints.
    
2. **Rendering Pipeline** ([detailed in 3.2](docx-editor/3.2-rendering-pipeline)): Paints positioned fragments to DOM elements using type-specific renderers for paragraphs, tables, images, and text boxes.
    

The system achieves Word-fidelity rendering through:

- Canvas-based text measurement matching browser rendering
- Per-line layout with floating image exclusion zones
- OOXML-compliant border grouping and spacing rules
- Support for section breaks, multi-column layouts, and footnotes

```mermaid
graph

subgraph Input["Input: ProseMirror State"]
  ProseMirrorDocument["ProseMirror Document<br/>{Node tree}"]
  DocumentModel["Document Model"]
end

ProseMirrorDocument --> toFlowBlocks
DocumentModel --> toFlowBlocks

subgraph ConversionLayer["Conversion Layer"]
  toFlowBlocks["toFlowBlocks()<br/>layout-bridge/toFlowBlocks.ts"]
  measureBlocks["measureBlocks()<br/>paged-editor/PagedEditor.ts"]
end

toFlowBlocks --> measureBlocks

measureBlocks --> layoutDocument

subgraph LayoutEngine["Layout Engine"]
  layoutDocument["layoutDocument()<br/>layout-engine/index.ts"]
  createPaginator["createPaginator()<br/>layout-engine/paginator.ts"]
  LayoutObject["Layout Object<br/>{Page[] + Fragment[]}"]
end

layoutDocument --> createPaginator --> LayoutObject

LayoutObject --> renderPages

subgraph RenderingPipeline["Rendering Pipeline"]
  renderPages["renderPages()<br/>layout-painter/renderPage.ts"]
  renderParagraphFragment["renderParagraphFragment()<br/>layout-painter/renderParagraph.ts"]
  renderTableFragment["renderTableFragment()<br/>layout-painter/renderTable.ts"]
  DOMElements["DOM Elements<br/>{Visible pages}"]
end

renderPages --> renderParagraphFragment
renderPages --> renderTableFragment
renderParagraphFragment --> DOMElements
renderTableFragment --> DOMElements


```

**Sources**: [packages/react/src/paged-editor/PagedEditor.tsx1-127](packages/react/src/paged-editor/PagedEditor.tsx#L1-L127) [packages/core/src/layout-engine/index.ts1-50](packages/core/src/layout-engine/index.ts#L1-L50) [packages/core/src/layout-painter/renderPage.ts1-40](packages/core/src/layout-painter/renderPage.ts#L1-L40)

## Type System Architecture

The layout and rendering system uses a strongly-typed pipeline with three primary type categories defined in [packages/core/src/layout-engine/types.ts](packages/core/src/layout-engine/types.ts):

```mermaid
graph

subgraph InputTypes["Input Types"]
  I1["Run<br/>TextRun<br/>TabRun<br/>ImageRun<br/>LineBreakRun</br>FieldRun"]  
  I2["ParagraphAttrs<br/>alignment<br/>spacing<br/>indent<br/>borders"]
  I3["FlowBlock<br/>ParagraphBlock<br/>TableBlock<br/>ImageBlock<br/>TextBoxBlock<br/>SectionBreakBlock<br/>PageBreakBlock"]
end

I1 --"contained in"--> I3
I2 --"contained in"--> I3

I3 --> MT2

subgraph MeasurementTypes["Measurement Types"]
  MT1["MeasuredLine<br/>fromRun/toRun<br/>width/height<br/>leftOffset/rightOffset"]
  MT2["Measure<br/>ParagraphMeasure<br/>TableMeasure<br/>ImageMeasure"]
end

MT1 --"contained in"--> MT2

MT2 --> OT1

subgraph OutputTypes["Output Types"]
  OT1["Fragment<br/>ParagraphFragment<br/>TableFragment<br/>ImageFragment"]
  OT2["Page<br/>fragments<br/>margins<br/>footnoteIds"]
  OT3["Layout<br/>pages<br/>headers<br/>footers"]
end

OT1 --> OT2 --> OT3
```

**Sources**: [packages/core/src/layout-engine/types.ts1-200](packages/core/src/layout-engine/types.ts#L1-L200) [packages/core/src/layout-engine/types.ts442-572](packages/core/src/layout-engine/types.ts#L442-L572) [packages/core/src/layout-engine/types.ts575-750](packages/core/src/layout-engine/types.ts#L575-L750)

### Key Type Definitions

|Type|Purpose|Key Fields|
|---|---|---|
|`FlowBlock`|Document content blocks (input to layout)|`kind`, `id`, `pmStart`, `pmEnd`|
|`ParagraphBlock`|Paragraph with runs and attributes|`runs: Run[]`, `attrs: ParagraphAttrs`|
|`Measure`|Calculated dimensions for a block|`totalHeight`, `lines`, `rows`|
|`MeasuredLine`|Single line within a paragraph|`fromRun`, `toRun`, `width`, `lineHeight`, `leftOffset`, `rightOffset`|
|`Fragment`|Positioned content on a page|`x`, `y`, `width`, `height`, `blockId`|
|`Page`|Rendered page with positioned fragments|`fragments: Fragment[]`, `margins`, `size`|
|`Layout`|Complete layout output|`pages: Page[]`, `headers`, `footers`|

**Sources**: [packages/core/src/layout-engine/types.ts15-450](packages/core/src/layout-engine/types.ts#L15-L450) [packages/core/src/layout-engine/types.ts451-572](packages/core/src/layout-engine/types.ts#L451-L572) [packages/core/src/layout-engine/types.ts575-750](packages/core/src/layout-engine/types.ts#L575-L750)

## Data Flow: ProseMirror to Rendered DOM

The complete pipeline from ProseMirror state to visible DOM follows this sequence:

```mermaid
graph 
ProseMirrorState["ProseMirror State<br/>EditorState.doc"]
toFlowBlocks["toFlowBlocks()<br/>PM -> FlowBlock[]<br/>layout-bridge<br/>/toFlowBlocks.ts"]
extractFloatingZones["extractFloatingZones()<br/>Find floating images<br/>paged.ts"]
measureBlocks["measureBlocks()<br/>Calculate dimensions<br/>paged.ts"]
measureParagraph["measureParagraph()<br/>Line breaking + floats<br/>layout-bridge<br/>/measuring.ts"]
layoutDocument["layoutDocument()<br/>Pagination logic<br/>layout-engine<br/>/index.ts"]
renderPages["renderPages()<br/>Paint to DOM<br/>layout-painter<br/>/renderPage.ts"]

ProseMirrorState --> toFlowBlocks --> extractFloatingZones --> measureBlocks --> measureParagraph --> layoutDocument --> renderPages
```

**Sources**: [packages/react/src/paged-editor/PagedEditor.tsx38-96](packages/react/src/paged-editor/PagedEditor.tsx#L38-L96) [packages/core/src/layout-bridge/toFlowBlocks.ts1-60](packages/core/src/layout-bridge/toFlowBlocks.ts#L1-L60) [packages/core/src/layout-bridge/measuring.ts](packages/core/src/layout-bridge/measuring.ts) [packages/core/src/layout-engine/index.ts99-164](packages/core/src/layout-engine/index.ts#L99-L164)

### Step 1: Conversion (ProseMirror → FlowBlocks)

The `toFlowBlocks()` function converts ProseMirror nodes to layout-ready `FlowBlock[]`:

**Key conversions**:

- Paragraph nodes → `ParagraphBlock` with `runs: Run[]` and `attrs: ParagraphAttrs`
- Text nodes + marks → `TextRun` with formatting (`bold`, `italic`, `fontSize`, `fontFamily`)
- Image nodes → `ImageRun` (inline) or `ImageBlock` (floating)
- Table nodes → `TableBlock` with nested `TableCell` containing `FlowBlock[]`

**ProseMirror position tracking**: Each `FlowBlock`, `Run`, and `Fragment` carries `pmStart` and `pmEnd` positions for bidirectional mapping between layout and editor state.

**Sources**: [packages/core/src/layout-bridge/toFlowBlocks.ts230-400](packages/core/src/layout-bridge/toFlowBlocks.ts#L230-L400) [packages/core/src/layout-bridge/toFlowBlocks.ts630-800](packages/core/src/layout-bridge/toFlowBlocks.ts#L630-L800)

### Step 2: Measurement (FlowBlocks → Measures)

The `measureBlocks()` function calculates pixel dimensions for each block:

**Measurement process**:

1. Pre-scan for floating images, extract exclusion zones
2. Measure each paragraph using Canvas API for text metrics
3. Apply floating zones to calculate per-line widths
4. Measure tables recursively (cell content → row heights)
5. Cache paragraph measures when no floating zones affect them

**Floating image handling** ([detailed in 3.3](docx-editor/3.3-floating-objects-and-text-wrapping)):

- Images with `wrapType: 'square' | 'tight' | 'through'` create `FloatingImageZone[]`
- Zones define `leftMargin`/`rightMargin` reductions for vertical ranges (`topY`-`bottomY`)
- Paragraph measurement uses zones to reduce available width per line

**Sources**: [packages/react/src/paged-editor/PagedEditor.tsx817-905](packages/react/src/paged-editor/PagedEditor.tsx#L817-L905) [packages/react/src/paged-editor/PagedEditor.tsx590-726](packages/react/src/paged-editor/PagedEditor.tsx#L590-L726) [packages/core/src/layout-bridge/measuring.ts](packages/core/src/layout-bridge/measuring.ts)

### Step 3: Pagination (Measures → Fragments on Pages)

The `layoutDocument()` function positions fragments across pages:

**Pagination algorithm** ([detailed in 3.1](docx-editor/3.1-layout-engine)):

1. Create paginator with page size, margins, column config
2. For each block, attempt to fit on current page/column
3. If doesn't fit, split block into fragments or advance page
4. Handle `keepNext` chains (keep paragraphs together)
5. Apply section breaks, multi-column layouts
6. Position floating images/tables at page level

**Fragment splitting**:

- Paragraphs: split by line ranges (`fromLine`-`toLine`)
- Tables: split by row ranges (`fromRow`-`toRow`), repeat header rows

**Sources**: [packages/core/src/layout-engine/index.ts99-380](packages/core/src/layout-engine/index.ts#L99-L380) [packages/core/src/layout-engine/paginator.ts1-270](packages/core/src/layout-engine/paginator.ts#L1-L270)

### Step 4: Rendering (Fragments → DOM)

The `renderPages()` function paints positioned fragments to DOM elements:

**Rendering process** ([detailed in 3.2](docx-editor/3.2-rendering-pipeline)):

1. Create page container with size, margins, borders
2. Create content area positioned absolutely inside margins
3. Render each fragment using type-specific renderer
4. Render floating images in a separate layer above content
5. Render headers, footers, footnotes

**Type-specific renderers**:

- `renderParagraphFragment()`: Create line divs with run spans, apply formatting
- `renderTableFragment()`: Create table/row/cell structure, render cell content recursively
- `renderImageFragment()`: Create img element with positioning
- `renderTextBoxFragment()`: Create container with paragraphs

**Sources**: [packages/core/src/layout-painter/renderPage.ts180-600](packages/core/src/layout-painter/renderPage.ts#L180-L600) [packages/core/src/layout-painter/renderParagraph.ts836-1050](packages/core/src/layout-painter/renderParagraph.ts#L836-L1050) [packages/core/src/layout-painter/renderTable.ts184-450](packages/core/src/layout-painter/renderTable.ts#L184-L450)

## Coordinate Systems

The layout system uses multiple coordinate systems depending on context:

|Context|Origin|Units|Use Case|
|---|---|---|---|
|Page coordinates|Page top-left|Pixels|Fragment positioning (`fragment.x`, `fragment.y`)|
|Content area coordinates|Content area top-left (after margins)|Pixels|Floating image positioning, line measurements|
|ProseMirror positions|Document start|Character offsets|Click-to-position, selection mapping|
|OOXML units|Varies by property|Twips, EMU, DXA, pct|DOCX parsing/serialization|

**Conversion functions**:

- `twipsToPixels(twips)`: OOXML spacing/indentation → layout pixels
- `emuToPixels(emu)`: Image dimensions (EMU) → layout pixels
- `pointsToPixels(points)`: Font sizes, border widths → layout pixels

**Positioning notes**:

- Fragment `x`/`y` include page margins (absolute page positions)
- When rendering, fragments are positioned inside content area, so margins are subtracted
- Floating images use content-area-relative coordinates (0 = left edge of content)

**Sources**: [packages/react/src/paged-editor/PagedEditor.tsx288-328](packages/react/src/paged-editor/PagedEditor.tsx#L288-L328) [packages/core/src/layout-painter/renderPage.ts243-270](packages/core/src/layout-painter/renderPage.ts#L243-L270) [packages/core/src/layout-bridge/toFlowBlocks.ts78-84](packages/core/src/layout-bridge/toFlowBlocks.ts#L78-L84)

## PagedEditor Component Integration

The `PagedEditor` component orchestrates the layout and rendering pipeline:

```mermaid

graph

subgraph ReactComponent["React Component"]
  PagedEditor["PagedEditor"]
  SelectionOverlay["SelectionOverlay<br/>Caret + selection highlights"]
  HiddenProseMirror["HiddenProseMirror<br/>Off-screen editor"]
end

PagedEditor --> SelectionOverlay
PagedEditor --> HiddenProseMirror

PagedEditor --> renderPages
SelectionOverlay --> PageElements

HiddenProseMirror --> toFlowBlocks

subgraph Rendering
  renderPages["renderPages()"]
  PageElements["Page elements"]
end

renderPages-->PageElements

subgraph LayoutPipeline["Layout Pipeline"]
  toFlowBlocks["toFlowBlocks()"]
  measureBlocks["measureBlocks()"]
  layoutDocument["layoutDocument()"]
end

toFlowBlocks --> measureBlocks --> layoutDocument

layoutDocument --"layout"--> PagedEditor

```

**Key responsibilities**:

- Maintains hidden ProseMirror instance for editing state
- Runs layout pipeline on every ProseMirror transaction
- Paints visible pages using `renderPages()`
- Manages selection overlay (caret, highlights) using `selectionToRects()`
- Handles click-to-position using `hitTestFragment()` + `clickToPosition()`

**Performance**: The component tracks state changes and only re-lays-out/re-renders when document content or dimensions change. Measurement caching ([detailed in 3.4](docx-editor/3.4-performance-and-measurement-caching)) prevents redundant calculations.

**Sources**: [packages/react/src/paged-editor/PagedEditor.tsx1-127](packages/react/src/paged-editor/PagedEditor.tsx#L1-L127) [packages/react/src/paged-editor/PagedEditor.tsx1141-1280](packages/react/src/paged-editor/PagedEditor.tsx#L1141-L1280) [packages/react/src/paged-editor/HiddenProseMirror.tsx](packages/react/src/paged-editor/HiddenProseMirror.tsx)

## Subsystems Overview

The following subsystems are detailed in child pages:

### 3.1 Layout Engine

The pagination algorithm that positions fragments on pages. Covers:

- `createPaginator()` state management
- Fragment splitting across pages
- `keepNext` chains for paragraph grouping
- Multi-column layout with section breaks
- Footnote area reservation

### 3.2 Rendering Pipeline

DOM painting for each fragment type. Covers:

- `renderParagraphFragment()`: lines, runs, borders, shading
- `renderTableFragment()`: row/cell structure, nested content
- `renderImageFragment()`: inline vs floating positioning
- Header/footer rendering
- Field substitution (PAGE, NUMPAGES)

### 3.3 Floating Objects & Text Wrapping

Handling images and tables that text flows around. Covers:

- `extractFloatingZones()`: building exclusion rectangles
- Per-line width calculation with `leftOffset`/`rightOffset`
- OOXML wrap types: square, tight, through, topAndBottom
- `wrapText` modes: bothSides, left, right, largest
- Cell-level floating images

### 3.4 Performance & Measurement Caching

Optimizations for large documents. Covers:

- Paragraph measurement caching (`getCachedParagraphMeasure()`)
- Cache invalidation with floating zones
- Canvas context reuse
- Large document handling strategies

**Sources**: [packages/core/src/layout-engine/index.ts1-50](packages/core/src/layout-engine/index.ts#L1-L50) [packages/core/src/layout-painter/renderPage.ts1-150](packages/core/src/layout-painter/renderPage.ts#L1-L150) [packages/react/src/paged-editor/PagedEditor.tsx590-905](packages/react/src/paged-editor/PagedEditor.tsx#L590-L905)



---

