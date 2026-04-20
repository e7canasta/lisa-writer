# 7.1 Docx Structure And Ooxml
# DOCX Structure & OOXML

Relevant source files

- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/relsParser.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.test.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.ts)

## Purpose and Scope

This page explains the **DOCX file format structure** and the **Office Open XML (OOXML)** specification as implemented in this codebase. It covers the ZIP-based package format, key XML files, the relationship system, and content type declarations.

For information about **parsing DOCX files into the Document model**, see [Parsing & Conversion](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion). For **serializing back to DOCX**, see [Serialization & Repacking](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking). For details on **managing relationships between document parts**, see [Relationship Management](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management).

---

## DOCX as a ZIP Container

A DOCX file is a **ZIP archive** containing XML files, media files, and metadata. The archive follows the **Open Packaging Conventions (OPC)** specified in ECMA-376 Part 2.

The codebase validates DOCX files by checking for the ZIP signature:

```
// Check if buffer starts with ZIP signature (0x50, 0x4B)
function isDocxBuffer(buffer: ArrayBuffer): boolean
```

**Sources:** [packages/core/src/docx/rezip.ts993-1000](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L993-L1000)

### ZIP File Operations

The codebase uses **JSZip** to read and write DOCX packages:

|Operation|Function|Purpose|
|---|---|---|
|Load|`JSZip.loadAsync(buffer)`|Decompress DOCX into ZIP structure|
|Read file|`zip.file(path).async('text')`|Extract XML content|
|Write file|`zip.file(path, content)`|Update or add files|
|Generate|`zip.generateAsync({ type: 'arraybuffer' })`|Repack as DOCX|

**Sources:** [packages/core/src/docx/rezip.ts32-40](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L32-L40) [packages/core/src/docx/rezip.ts341-362](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L341-L362)

---

## OOXML Package Structure

### Directory Layout

**Diagram: DOCX Package Structure**

**Sources:** [packages/core/src/docx/rezip.ts14-30](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L14-L30)

### Required vs. Optional Files

|File|Required|Purpose|
|---|---|---|
|`[Content_Types].xml`|✓|Declares MIME types for all parts|
|`_rels/.rels`|✓|Points to main document and properties|
|`word/document.xml`|✓|Main document content|
|`word/_rels/document.xml.rels`|Recommended|Maps rIds to resources|
|`word/styles.xml`|Recommended|Style definitions|
|`word/theme/theme1.xml`|Optional|Theme colors and fonts|
|`word/numbering.xml`|Optional|List numbering definitions|
|`word/fontTable.xml`|Optional|Font declarations|
|`word/settings.xml`|Optional|Document settings|
|`word/header*.xml`|Optional|Header content|
|`word/footer*.xml`|Optional|Footer content|
|`word/comments.xml`|Optional|Comment annotations|
|`word/footnotes.xml`|Optional|Footnote content|
|`word/endnotes.xml`|Optional|Endnote content|
|`word/media/*`|Optional|Embedded images/media|
|`docProps/core.xml`|Recommended|Core metadata|
|`docProps/app.xml`|Optional|Application-specific metadata|

**Sources:** [packages/core/src/docx/rezip.ts1011-1118](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L1011-L1118)

---

## Content Types System

### [Content_Types].xml

The `[Content_Types].xml` file declares **MIME types** for all files in the package. It uses two mechanisms:

1. **Default entries** — Map file extensions to content types
2. **Override entries** — Map specific files to content types

**Example Structure:**

```
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <!-- Extension-based defaults -->
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Default Extension="jpeg" ContentType="image/jpeg"/>
  
  <!-- File-specific overrides -->
  <Override PartName="/word/document.xml" 
            ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" 
            ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/comments.xml" 
            ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml"/>
</Types>
```

**Sources:** [packages/core/src/docx/rezip.ts1015-1026](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L1015-L1026)

### Content Type Management

The codebase automatically updates `[Content_Types].xml` when adding new resources:

**Diagram: Content Type Registration Flow**

**Sources:** [packages/core/src/docx/rezip.ts213-231](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L213-L231) [packages/core/src/docx/rezip.ts881-900](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L881-L900)

### Common Content Types

|Content Type|File|Extension|
|---|---|---|
|`application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml`|word/document.xml|—|
|`application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml`|word/styles.xml|—|
|`application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml`|word/comments.xml|—|
|`application/vnd.openxmlformats-package.relationships+xml`|*.rels|rels|
|`image/png`|word/media/*.png|png|
|`image/jpeg`|word/media/*.jpeg|jpeg, jpg|
|`image/webp`|word/media/*.webp|webp|

**Sources:** [packages/core/src/docx/rezip.ts499-501](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L499-L501) [packages/core/src/docx/rezip.ts885-897](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L885-L897)

---

## Relationship System

### Relationship Files (.rels)

Relationships map **relationship IDs (rIds)** to target resources. Each XML file can have an associated `.rels` file that defines its dependencies.

**Key .rels files:**

|.rels File|Purpose|
|---|---|
|`_rels/.rels`|Package-level relationships (points to main document, core properties)|
|`word/_rels/document.xml.rels`|Document relationships (images, hyperlinks, headers, footers)|
|`word/_rels/header1.xml.rels`|Header-specific relationships|
|`word/_rels/footer1.xml.rels`|Footer-specific relationships|

**Sources:** [packages/core/src/docx/relsParser.ts1-23](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/relsParser.ts#L1-L23)

### Relationship Structure

**XML Format:**

```
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" 
                Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" 
                Target="styles.xml"/>
  <Relationship Id="rId2" 
                Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" 
                Target="media/image1.png"/>
  <Relationship Id="rId3" 
                Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" 
                Target="https://example.com" 
                TargetMode="External"/>
</Relationships>
```

**Sources:** [packages/core/src/docx/relsParser.ts7-10](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/relsParser.ts#L7-L10)

### Relationship Types

**Diagram: Relationship Type Taxonomy**

**Sources:** [packages/core/src/docx/relsParser.ts31-57](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/relsParser.ts#L31-L57)

### Relationship Type Constants

The `RELATIONSHIP_TYPES` constant defines all supported relationship types:

```
export const RELATIONSHIP_TYPES = {
  image: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image',
  hyperlink: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink',
  header: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/header',
  footer: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer',
  comments: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments',
  // ... more types
} as const;
```

**Sources:** [packages/core/src/docx/relsParser.ts31-57](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/relsParser.ts#L31-L57)

### Relationship Parsing

The `parseRelationships` function parses `.rels` XML into a `RelationshipMap`:

**Diagram: Relationship Parsing Flow**

**Sources:** [packages/core/src/docx/relsParser.ts65-116](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/relsParser.ts#L65-L116)

### rId Generation

When adding new resources, the codebase generates unique rIds using `findMaxRId`:

```
function findMaxRId(relsXml: string): number {
  let maxId = 0;
  for (const match of relsXml.matchAll(/Id="rId(\d+)"/g)) {
    const id = parseInt(match[1], 10);
    if (id > maxId) maxId = id;
  }
  return maxId;
}
```

**Sources:** [packages/core/src/docx/rezip.ts45-52](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L45-L52)

---

## Document Parts

### word/document.xml

The **main document content** is stored in `word/document.xml`. This file contains the document body with paragraphs, tables, and other block-level content.

**Basic Structure:**

```
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
            xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    <!-- Paragraphs, tables, etc. -->
    <w:p>
      <w:r>
        <w:t>Hello, World!</w:t>
      </w:r>
    </w:p>
    
    <!-- Section properties (page size, margins) -->
    <w:sectPr>
      <w:pgSz w:w="12240" w:h="15840"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/>
    </w:sectPr>
  </w:body>
</w:document>
```

**Sources:** [packages/core/src/docx/rezip.ts1049-1065](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L1049-L1065)

### word/styles.xml

Defines **style definitions** for paragraphs and runs. Includes document defaults and named styles.

**Minimal Structure:**

```
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>
        <w:sz w:val="22"/>  <!-- 11pt -->
      </w:rPr>
    </w:rPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
  </w:style>
</w:styles>
```

**Sources:** [packages/core/src/docx/rezip.ts1068-1089](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L1068-L1089)

### word/numbering.xml

Defines **numbering definitions** for lists (bullets and numbered lists).

### word/fontTable.xml

Declares **font declarations** used in the document.

### word/settings.xml

Contains **document settings** such as compatibility settings, zoom level, and other application-specific preferences.

### word/theme/theme1.xml

Defines **theme colors and fonts** that can be referenced throughout the document.

---

## Headers and Footers

Headers and footers are stored as **separate XML files** and referenced via relationships:

- `word/header1.xml`, `word/header2.xml`, ... — Header content
- `word/footer1.xml`, `word/footer2.xml`, ... — Footer content

Each section can reference different headers/footers using relationship IDs in `w:sectPr`:

```
<w:sectPr>
  <w:headerReference w:type="default" r:id="rId5"/>
  <w:footerReference w:type="default" r:id="rId6"/>
  <w:pgSz w:w="12240" w:h="15840"/>
</w:sectPr>
```

**Sources:** [packages/core/src/docx/rezip.ts23-24](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L23-L24)

### Header/Footer Serialization

The codebase serializes modified headers/footers using `collectHeaderFooterUpdates`:

**Diagram: Header/Footer Update Flow**

**Sources:** [packages/core/src/docx/rezip.ts791-826](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L791-L826)

---

## Media and Embedded Resources

### Media Files

Images and other media are stored in `word/media/`:

- `word/media/image1.png`
- `word/media/image2.jpeg`
- `word/media/image3.webp`

Each media file is referenced via a relationship in `word/_rels/document.xml.rels`.

### Adding New Images

When a new image is inserted (via data URL), the codebase:

1. Decodes the data URL to binary
2. Determines the file extension from MIME type
3. Assigns a unique filename (`image{N}.{ext}`)
4. Adds the binary to the ZIP
5. Creates a relationship entry
6. Updates `[Content_Types].xml` if needed
7. Rewrites the image's `rId` in the document model

**Diagram: New Image Processing**

**Sources:** [packages/core/src/docx/rezip.ts148-232](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L148-L232)

### MIME Type to Extension Mapping

```
const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpeg',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
  'image/tiff': 'tiff',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
};
```

**Sources:** [packages/core/src/docx/rezip.ts113-121](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L113-L121)

---

## Comments and Annotations

### word/comments.xml

Comments are stored in `word/comments.xml` and referenced from the main document via `w:commentRangeStart` and `w:commentRangeEnd` elements.

**Comment Structure:**

```
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:comments xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:comment w:id="1" w:author="John Doe" w:date="2024-01-01T00:00:00Z">
    <w:p>
      <w:r>
        <w:t>This is a comment.</w:t>
      </w:r>
    </w:p>
  </w:comment>
</w:comments>
```

### Comment Packaging

When adding comments to a document that didn't previously have them, the codebase:

1. Serializes comments to `word/comments.xml`
2. Adds an Override entry to `[Content_Types].xml`
3. Adds a Relationship entry to `word/_rels/document.xml.rels`

**Sources:** [packages/core/src/docx/rezip.ts58-76](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L58-L76) [packages/core/src/docx/rezip.ts499-547](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L499-L547)

---

## Document Metadata and Properties

### docProps/core.xml

Contains **core document metadata**:

- `dc:creator` — Author
- `dcterms:created` — Creation date
- `dcterms:modified` — Last modified date
- `cp:lastModifiedBy` — Last modifier
- `dc:title` — Document title
- `dc:subject` — Subject

**Example:**

```
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"
                   xmlns:dc="http://purl.org/dc/elements/1.1/"
                   xmlns:dcterms="http://purl.org/dc/terms/"
                   xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:creator>EigenPal DOCX Editor</dc:creator>
  <dcterms:created xsi:type="dcterms:W3CDTF">2024-01-01T00:00:00Z</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">2024-01-01T00:00:00Z</dcterms:modified>
</cp:coreProperties>
```

**Sources:** [packages/core/src/docx/rezip.ts1093-1101](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L1093-L1101)

### Updating Modification Date

The `updateCoreProperties` function updates the modification date and last modified by:

```
function updateCoreProperties(
  corePropsXml: string,
  options: { updateModifiedDate?: boolean; modifiedBy?: string }
): string
```

**Sources:** [packages/core/src/docx/rezip.ts835-876](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L835-L876)

### docProps/app.xml

Contains **application-specific metadata**:

- `Application` — Application name
- `AppVersion` — Application version

**Sources:** [packages/core/src/docx/rezip.ts1104-1111](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L1104-L1111)

---

## Package Validation

The codebase provides validation utilities to check DOCX integrity:

### validateDocx

Validates a DOCX buffer for:

- Required files (`[Content_Types].xml`, `word/document.xml`)
- Recommended files (`_rels/.rels`, `word/_rels/document.xml.rels`, `word/styles.xml`)
- Valid XML structure in `word/document.xml`
- Valid ZIP archive

Returns a validation result with errors and warnings:

```
interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

```

**Sources:** [packages/core/src/docx/rezip.ts912-985](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L912-L985)

### isDocxBuffer

Quick check for ZIP signature:

```
function isDocxBuffer(buffer: ArrayBuffer): boolean {
  // Check for ZIP signature: 0x50, 0x4B (PK)
  return view[0] === 0x50 && view[1] === 0x4b;
}

```

**Sources:** [packages/core/src/docx/rezip.ts993-1000](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L993-L1000)

---

## Round-Trip Fidelity

The architecture preserves **round-trip fidelity** by:

1. Keeping the **original ZIP buffer** in `Document.originalBuffer`
2. Copying **all original files** when repacking
3. Only **updating modified parts** (document.xml, headers/footers, comments)
4. Preserving **all relationships, styles, themes, and media**

**Diagram: Round-Trip Preservation**

**Sources:** [packages/core/src/docx/rezip.ts8-30](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L8-L30) [packages/core/src/docx/rezip.ts341-414](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L341-L414)

---

## Creating New DOCX Files

### createEmptyDocx

Creates a minimal valid DOCX with:

- `[Content_Types].xml`
- `_rels/.rels`
- `word/document.xml` (empty paragraph)
- `word/_rels/document.xml.rels`
- `word/styles.xml` (minimal defaults)
- `docProps/core.xml`
- `docProps/app.xml`

**Sources:** [packages/core/src/docx/rezip.ts1011-1118](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L1011-L1118)

### createDocx

Creates a DOCX from a `Document` model without requiring an `originalBuffer`:

1. Generates an empty DOCX
2. Attaches it as `originalBuffer`
3. Repacks with the document content

**Sources:** [packages/core/src/docx/rezip.ts1126-1138](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L1126-L1138)

---

## Summary Table: Key OOXML Files

|File Path|Type|Purpose|Managed By|
|---|---|---|---|
|`[Content_Types].xml`|Package|Content type registry|`rezip.ts`|
|`_rels/.rels`|Package|Package relationships|`relsParser.ts`|
|`word/document.xml`|Content|Main document body|`documentSerializer.ts`|
|`word/_rels/document.xml.rels`|Relationships|Document relationships|`rezip.ts`, `relsParser.ts`|
|`word/styles.xml`|Formatting|Style definitions|Preserved|
|`word/numbering.xml`|Formatting|List definitions|Preserved|
|`word/fontTable.xml`|Formatting|Font declarations|Preserved|
|`word/theme/theme1.xml`|Formatting|Theme colors/fonts|Preserved|
|`word/settings.xml`|Settings|Document settings|Preserved|
|`word/header*.xml`|Content|Header content|`headerFooterSerializer.ts`|
|`word/footer*.xml`|Content|Footer content|`headerFooterSerializer.ts`|
|`word/comments.xml`|Annotations|Comments|`commentSerializer.ts`|
|`word/footnotes.xml`|Annotations|Footnotes|Preserved|
|`word/endnotes.xml`|Annotations|Endnotes|Preserved|
|`word/media/*`|Media|Images, objects|`rezip.ts`|
|`docProps/core.xml`|Metadata|Core properties|`rezip.ts`|
|`docProps/app.xml`|Metadata|App properties|Preserved|

**Sources:** [packages/core/src/docx/rezip.ts14-30](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L14-L30)


### On this page

- [DOCX Structure & OOXML](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#docx-structure-ooxml)
- [Purpose and Scope](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#purpose-and-scope)
- [DOCX as a ZIP Container](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#docx-as-a-zip-container)
- [ZIP File Operations](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#zip-file-operations)
- [OOXML Package Structure](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#ooxml-package-structure)
- [Directory Layout](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#directory-layout)
- [Required vs. Optional Files](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#required-vs-optional-files)
- [Content Types System](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#content-types-system)
- [[Content_Types].xml](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#content_typesxml)
- [Content Type Management](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#content-type-management)
- [Common Content Types](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#common-content-types)
- [Relationship System](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#relationship-system)
- [Relationship Files (.rels)](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#relationship-files-rels)
- [Relationship Structure](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#relationship-structure)
- [Relationship Types](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#relationship-types)
- [Relationship Type Constants](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#relationship-type-constants)
- [Relationship Parsing](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#relationship-parsing)
- [rId Generation](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#rid-generation)
- [Document Parts](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#document-parts)
- [word/document.xml](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#worddocumentxml)
- [word/styles.xml](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#wordstylesxml)
- [word/numbering.xml](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#wordnumberingxml)
- [word/fontTable.xml](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#wordfonttablexml)
- [word/settings.xml](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#wordsettingsxml)
- [word/theme/theme1.xml](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#wordthemetheme1xml)
- [Headers and Footers](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#headers-and-footers)
- [Header/Footer Serialization](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#headerfooter-serialization)
- [Media and Embedded Resources](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#media-and-embedded-resources)
- [Media Files](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#media-files)
- [Adding New Images](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#adding-new-images)
- [MIME Type to Extension Mapping](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#mime-type-to-extension-mapping)
- [Comments and Annotations](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#comments-and-annotations)
- [word/comments.xml](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#wordcommentsxml)
- [Comment Packaging](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#comment-packaging)
- [Document Metadata and Properties](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#document-metadata-and-properties)
- [docProps/core.xml](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#docpropscorexml)
- [Updating Modification Date](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#updating-modification-date)
- [docProps/app.xml](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#docpropsappxml)
- [Package Validation](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#package-validation)
- [validateDocx](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#validatedocx)
- [isDocxBuffer](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#isdocxbuffer)
- [Round-Trip Fidelity](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#round-trip-fidelity)
- [Creating New DOCX Files](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#creating-new-docx-files)
- [createEmptyDocx](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#createemptydocx)
- [createDocx](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#createdocx)
- [Summary Table: Key OOXML Files](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml#summary-table-key-ooxml-files)


---

# 7.2 Parsing And Conversion
# Parsing & Conversion

Relevant source files

- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/examples/vite/public/two-column-test.docx)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/relsParser.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/sectionParser.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.test.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/layout-bridge/toFlowBlocks.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/layout-engine/index.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/layout-engine/paginator.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/layout-engine/types.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/fromProseDoc.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/toProseDoc.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/core/ParagraphExtension.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/schema/nodes.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/paged-editor/PagedEditor.tsx)

## Purpose and Scope

This page covers the parsing and conversion pipeline that transforms DOCX files into editable and renderable representations. It details three key transformations:

1. **DOCX XML → Document Model**: Parsing Office Open XML into structured Document types
2. **Document Model → ProseMirror**: Converting to ProseMirror nodes for editing
3. **ProseMirror → FlowBlocks**: Converting to FlowBlocks for layout and rendering

For information about DOCX file structure and OOXML format, see [DOCX Structure & OOXML](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml). For the reverse serialization process (ProseMirror → Document → DOCX XML), see [Serialization & Repacking](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking). For relationship management (images, hyperlinks, headers), see [Relationship Management](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management).

---

## Parsing Pipeline Architecture

**Sources:** [packages/core/src/docx/rezip.ts1-50](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L1-L50) [packages/core/src/prosemirror/conversion/toProseDoc.ts1-62](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/toProseDoc.ts#L1-L62) [packages/core/src/layout-bridge/toFlowBlocks.ts1-50](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/layout-bridge/toFlowBlocks.ts#L1-L50)

The parsing pipeline consists of three distinct stages:

1. **XML Parsing Stage**: DOCX files are unzipped and XML content is parsed into the `Document` type, which mirrors the ECMA-376 Office Open XML structure
2. **ProseMirror Conversion Stage**: The `Document` is converted to a ProseMirror document for editing, with style resolution and attribute mapping
3. **Layout Conversion Stage**: ProseMirror nodes are converted to `FlowBlock[]` for the layout engine, with formatting extraction and position tracking

---

## XML Parsing (DOCX → Document Model)

### XML Parsing Utilities

The codebase uses a custom XML parser that provides namespace-aware element access. Key functions include:

|Function|Purpose|
|---|---|
|`parseXmlDocument()`|Parse XML string into `XmlElement` tree|
|`findChild()`|Find first child element by namespace and name|
|`findChildren()`|Find all children matching namespace and name|
|`getAttribute()`|Get attribute value with namespace support|
|`parseNumericAttribute()`|Parse numeric attributes (widths, margins, etc.)|
|`parseBooleanElement()`|Parse boolean flag elements (`<w:b/>` → `true`)|

**Sources:** [packages/core/src/docx/relsParser.ts65-76](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/relsParser.ts#L65-L76)

### Relationship Parsing

Relationships map IDs (e.g., `rId1`) to targets (images, hyperlinks, headers). The `parseRelationships()` function creates a `RelationshipMap`:

**Sources:** [packages/core/src/docx/relsParser.ts28-57](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/relsParser.ts#L28-L57) [packages/core/src/docx/relsParser.ts65-116](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/relsParser.ts#L65-L116)

### Section Properties Parsing

Section properties (`w:sectPr`) define page layout and are parsed by `parseSectionProperties()`:

**Key implementation details:**

- **Units**: All numeric values in OOXML are in twips (1/1440 inch). The parser preserves twips; conversion to pixels happens during layout
- **Namespace handling**: All OOXML elements use the `w:` namespace (main document), `r:` (relationships), `w14:` (Office 2010 extensions)
- **Optional properties**: Missing elements default to OOXML spec defaults (e.g., no `w:cols` → single column)

**Sources:** [packages/core/src/docx/sectionParser.ts1-50](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/sectionParser.ts#L1-L50) [packages/core/src/docx/sectionParser.ts209-260](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/sectionParser.ts#L209-L260)

---

## Document Model to ProseMirror (toProseDoc)

### Conversion Entry Point

The `toProseDoc()` function converts a `Document` to a ProseMirror document, applying style resolution:

```
export function toProseDoc(document: Document, options?: ToProseDocOptions): PMNode
```

**Sources:** [packages/core/src/prosemirror/conversion/toProseDoc.ts48-89](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/toProseDoc.ts#L48-L89)

### Style Resolution Architecture

**Style Resolution Priority (highest to lowest):**

1. **Inline paragraph properties**: Direct formatting on the paragraph
2. **Style-based properties**: Resolved from `styleId` via `StyleResolver`
3. **Document defaults**: `docDefaults` from styles.xml

The `StyleResolver` walks the style chain (`basedOn` inheritance) to produce a fully-resolved `ResolvedStyle`:

**Sources:** [packages/core/src/prosemirror/conversion/toProseDoc.ts96-115](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/toProseDoc.ts#L96-L115) [packages/core/src/prosemirror/conversion/toProseDoc.ts246-309](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/toProseDoc.ts#L246-L309)

### Paragraph Conversion

Paragraph conversion handles formatting attributes and content:

**Key conversions:**

|OOXML Property|ParagraphAttrs Field|Conversion|
|---|---|---|
|`w:jc` (alignment)|`alignment`|Map `both` → `justify`, preserve `left`/`center`/`right`|
|`w:spacing/@w:before`|`spaceBefore`|Preserve twips|
|`w:spacing/@w:line`|`lineSpacing`, `lineSpacingRule`|If rule=`exact`/`atLeast` → twips, if `auto` → 240ths of a line|
|`w:ind/@w:left`|`indentLeft`|Preserve twips|
|`w:numPr`|`numPr`|Copy `numId` and `ilvl` (list level)|
|`w:pStyle/@w:val`|`styleId`|Preserve style ID string|

**Sources:** [packages/core/src/prosemirror/conversion/toProseDoc.ts92-192](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/toProseDoc.ts#L92-L192) [packages/core/src/prosemirror/conversion/toProseDoc.ts246-354](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/toProseDoc.ts#L246-L354)

### Run and Mark Conversion

Text runs are converted to ProseMirror text nodes with marks for formatting:

**Formatting conversion table:**

|OOXML Element|ProseMirror Mark|Attributes|
|---|---|---|
|`<w:b/>`|`bold`|none|
|`<w:i/>`|`italic`|none|
|`<w:sz w:val="24"/>`|`fontSize`|`{ size: 24 }` (half-points)|
|`<w:color w:val="FF0000"/>`|`textColor`|`{ rgb: "FF0000" }`|
|`<w:u w:val="single"/>`|`underline`|`{ style: "single" }`|
|`<w:vertAlign w:val="superscript"/>`|`superscript`|none|

**Sources:** [packages/core/src/prosemirror/conversion/toProseDoc.ts566-652](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/toProseDoc.ts#L566-L652)

### Table Conversion

Tables are converted with conditional formatting applied from table styles:

**Table style conditional formatting types:**

- `firstRow`: Header row formatting
- `lastRow`: Footer row formatting
- `firstCol`: First column formatting
- `lastCol`: Last column formatting
- `band1Vert`, `band2Vert`: Alternating column bands
- `band1Horz`, `band2Horz`: Alternating row bands

**Sources:** [packages/core/src/prosemirror/conversion/toProseDoc.ts361-432](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/toProseDoc.ts#L361-L432) [packages/core/src/prosemirror/conversion/toProseDoc.ts452-535](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/toProseDoc.ts#L452-L535)

---

## ProseMirror to FlowBlocks (Layout Bridge)

### FlowBlocks Purpose

FlowBlocks are the input to the layout engine, representing document content in a form suitable for measurement and pagination. Unlike ProseMirror nodes (which maintain editor state), FlowBlocks are pure layout primitives.

**Sources:** [packages/core/src/layout-bridge/toFlowBlocks.ts1-50](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/layout-bridge/toFlowBlocks.ts#L1-L50) [packages/react/src/paged-editor/PagedEditor.tsx38-70](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/paged-editor/PagedEditor.tsx#L38-L70)

### FlowBlock Types

**Sources:** [packages/core/src/layout-engine/types.ts1-50](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/layout-engine/types.ts#L1-L50) [packages/core/src/layout-engine/types.ts442-449](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/layout-engine/types.ts#L442-L449)

### Conversion Implementation

The `toFlowBlocks()` function walks the ProseMirror document and converts each node:

```
export function toFlowBlocks(
  pmDoc: PMNode,
  sectionProps?: SectionProperties | null,
  options?: ToFlowBlocksOptions
): FlowBlock[]

```

**Key functions:**

|Function|Input|Output|Purpose|
|---|---|---|---|
|`toFlowBlocks()`|`PMNode` (doc)|`FlowBlock[]`|Entry point, walks top-level nodes|
|`convertParagraph()`|`PMNode` (paragraph)|`ParagraphBlock`|Extract runs and attrs|
|`convertTable()`|`PMNode` (table)|`TableBlock`|Convert table structure|
|`paragraphToRuns()`|`PMNode` (paragraph)|`Run[]`|Extract text, tabs, images from inline content|
|`extractRunFormatting()`|`Mark[]`|`RunFormatting`|Convert ProseMirror marks to formatting object|

**Sources:** [packages/core/src/layout-bridge/toFlowBlocks.ts967-1019](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/layout-bridge/toFlowBlocks.ts#L967-L1019) [packages/core/src/layout-bridge/toFlowBlocks.ts631-648](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/layout-bridge/toFlowBlocks.ts#L631-L648) [packages/core/src/layout-bridge/toFlowBlocks.ts810-900](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/layout-bridge/toFlowBlocks.ts#L810-L900)

### Run Extraction and Formatting

Runs are extracted from ProseMirror inline content with formatting from marks:

**Sources:** [packages/core/src/layout-bridge/toFlowBlocks.ts236-399](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/layout-bridge/toFlowBlocks.ts#L236-L399) [packages/core/src/layout-bridge/toFlowBlocks.ts114-232](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/layout-bridge/toFlowBlocks.ts#L114-L232)

### Position Tracking (pmStart/pmEnd)

FlowBlocks include `pmStart` and `pmEnd` fields that map layout positions back to ProseMirror positions for click-to-position and selection:

**Position calculation:**

- Each ProseMirror node has a size (includes opening/closing tokens)
- Paragraphs: `pmStart` at paragraph opening, `pmEnd = pmStart + nodeSize`
- Runs: `pmStart` at character start, `pmEnd` at character end
- Tables: Each cell tracks its `pmStart`/`pmEnd` for hit testing

**Sources:** [packages/core/src/layout-bridge/toFlowBlocks.ts631-648](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/layout-bridge/toFlowBlocks.ts#L631-L648) [packages/core/src/layout-bridge/toFlowBlocks.ts237-254](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/layout-bridge/toFlowBlocks.ts#L237-L254)

### Attribute Conversion

Paragraph attributes are converted from ProseMirror attrs to layout-friendly `ParagraphAttrs`:

**Key conversions:**

- **Twips to pixels**: `(twips / 1440) * 96` (96 DPI)
- **Alignment normalization**: `both` and `distribute` → `justify`
- **Border width**: eighths-of-point to pixels
- **Line spacing**: Handle `auto` (240ths of a line) vs `exact` (twips) rules

**Sources:** [packages/core/src/layout-bridge/toFlowBlocks.ts405-600](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/layout-bridge/toFlowBlocks.ts#L405-L600) [packages/core/src/layout-bridge/toFlowBlocks.ts77-83](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/layout-bridge/toFlowBlocks.ts#L77-L83)

---

## Round-Trip Fidelity

### Original Formatting Preservation

To ensure lossless round-trip (DOCX → edit → DOCX), the conversion pipeline preserves original OOXML properties:

**Preservation mechanism:**

1. **During toProseDoc**: Copy `paragraph.formatting` to `PMAttrs._originalFormatting`
2. **During editing**: User commands update individual attrs (e.g., `alignment`) but don't touch `_originalFormatting`
3. **During fromProseDoc**: If `_originalFormatting` exists, use it as base and apply only changed attrs

**Sources:** [packages/core/src/prosemirror/conversion/toProseDoc.ts246-270](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/toProseDoc.ts#L246-L270) [packages/core/src/prosemirror/conversion/fromProseDoc.ts235-271](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/fromProseDoc.ts#L235-L271)

### Style vs Inline Formatting

The system carefully distinguishes between style-based and inline formatting:

**Style-based formatting** (from `StyleResolver`):

- Applied during `toProseDoc()` as merged defaults
- Not serialized as inline properties (to preserve style inheritance)
- Example: `Heading1` style defines font size, but it's not saved as `<w:sz/>` on each paragraph

**Inline formatting** (from `_originalFormatting`):

- Explicit overrides on specific paragraphs
- Serialized back to DOCX XML
- Example: User manually changes one `Heading1` paragraph to 18pt → saved as `<w:sz w:val="36"/>`

**Why this matters:**

If we serialized all resolved properties as inline formatting, the DOCX would lose style inheritance. Changing the `Heading1` style definition in Word would not update previously-styled paragraphs.

**Sources:** [packages/core/src/prosemirror/conversion/fromProseDoc.ts235-271](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/fromProseDoc.ts#L235-L271) [packages/core/src/prosemirror/conversion/toProseDoc.ts96-115](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/toProseDoc.ts#L96-L115)

### Example: List Item Indentation

List items demonstrate the style resolution complexity:

**Key insight**: List indentation comes from numbering definitions (styles.xml), not inline properties. The `toFlowBlocks()` function calculates fallback indentation when `indentLeft` is null but `numPr` is present.

**Sources:** [packages/core/src/prosemirror/extensions/core/ParagraphExtension.ts450-466](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/core/ParagraphExtension.ts#L450-L466) [packages/core/src/layout-bridge/toFlowBlocks.ts450-466](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/layout-bridge/toFlowBlocks.ts#L450-L466)



### On this page

- [Parsing & Conversion](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#parsing-conversion)
- [Purpose and Scope](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#purpose-and-scope)
- [Parsing Pipeline Architecture](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#parsing-pipeline-architecture)
- [XML Parsing (DOCX → Document Model)](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#xml-parsing-docx-document-model)
- [XML Parsing Utilities](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#xml-parsing-utilities)
- [Relationship Parsing](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#relationship-parsing)
- [Section Properties Parsing](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#section-properties-parsing)
- [Document Model to ProseMirror (toProseDoc)](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#document-model-to-prosemirror-toprosedoc)
- [Conversion Entry Point](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#conversion-entry-point)
- [Style Resolution Architecture](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#style-resolution-architecture)
- [Paragraph Conversion](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#paragraph-conversion)
- [Run and Mark Conversion](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#run-and-mark-conversion)
- [Table Conversion](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#table-conversion)
- [ProseMirror to FlowBlocks (Layout Bridge)](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#prosemirror-to-flowblocks-layout-bridge)
- [FlowBlocks Purpose](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#flowblocks-purpose)
- [FlowBlock Types](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#flowblock-types)
- [Conversion Implementation](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#conversion-implementation)
- [Run Extraction and Formatting](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#run-extraction-and-formatting)
- [Position Tracking (pmStart/pmEnd)](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#position-tracking-pmstartpmend)
- [Attribute Conversion](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#attribute-conversion)
- [Round-Trip Fidelity](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#round-trip-fidelity)
- [Original Formatting Preservation](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#original-formatting-preservation)
- [Style vs Inline Formatting](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#style-vs-inline-formatting)
- [Example: List Item Indentation](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion#example-list-item-indentation)


---

# 7.3 Serialization And Repacking
# Serialization & Repacking

Relevant source files

- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/relsParser.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.test.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.ts)

This document covers the process of serializing the Document model back to DOCX XML and repacking it into a valid DOCX file. This includes the full repack pipeline, selective save optimization, relationship management for new resources, and metadata updates.

For information about parsing DOCX files and converting XML to the Document model, see [Parsing & Conversion](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion). For details on the DOCX file structure and Office Open XML format, see [DOCX Structure & OOXML](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml).

## Overview

The serialization and repacking system transforms a modified Document back into a valid DOCX file by:

1. **Serializing** the Document model to XML (document.xml, headers/footers, comments)
2. **Managing relationships** for new images and hyperlinks by generating rIds and updating .rels files
3. **Repacking** by copying the original ZIP and replacing only modified files
4. **Optimizing** with selective XML patching to avoid full re-serialization when possible
5. **Preserving** all unchanged files to maintain round-trip fidelity

The system supports two save modes:

- **Full repack**: Re-serialize all content and rebuild document.xml completely
- **Selective save**: Patch only changed paragraphs in the original XML for faster saves

Sources: [packages/core/src/docx/rezip.ts1-30](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L1-L30)

## Full Repack Pipeline

The `repackDocx()` function orchestrates the complete repacking process.

**Figure 1: Full Repack Pipeline**

The pipeline ensures:

- **Round-trip fidelity**: All unchanged files (styles.xml, theme1.xml, media, etc.) are preserved byte-for-byte
- **Relationship integrity**: New images and hyperlinks get valid rIds and relationship entries
- **OOXML compliance**: Content types and relationships are updated for new resources
- **Metadata tracking**: Core properties (modified date, lastModifiedBy) are updated

Sources: [packages/core/src/docx/rezip.ts308-414](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L308-L414)

### Key Repacking Functions

|Function|Purpose|Returns|
|---|---|---|
|`repackDocx(doc, options)`|Main repack function requiring originalBuffer|`Promise<ArrayBuffer>`|
|`repackDocxFromRaw(doc, rawContent, options)`|Repack using RawDocxContent for more control|`Promise<ArrayBuffer>`|
|`createDocx(doc)`|Create new DOCX without originalBuffer|`Promise<ArrayBuffer>`|
|`updateDocumentXml(buffer, xml, options)`|Update only document.xml|`Promise<ArrayBuffer>`|
|`updateMultipleFiles(buffer, updates, options)`|Update multiple files atomically|`Promise<ArrayBuffer>`|

Sources: [packages/core/src/docx/rezip.ts328-414](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L328-L414) [packages/core/src/docx/rezip.ts424-493](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L424-L493) [packages/core/src/docx/rezip.ts1126-1138](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L1126-L1138) [packages/core/src/docx/rezip.ts561-583](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L561-L583) [packages/core/src/docx/rezip.ts617-631](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L617-L631)

### Repack Options

```
interface RepackOptions {
  compressionLevel?: number;      // 0-9, default: 6
  updateModifiedDate?: boolean;   // default: true
  modifiedBy?: string;            // custom modifier name
}
```

Sources: [packages/core/src/docx/rezip.ts308-318](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L308-L318)

## New Image Processing

When users insert images via data URLs (e.g., pasted from clipboard or drag-and-drop), the system must:

1. Decode the data URL to binary
2. Add the binary to `word/media/imageN.ext`
3. Create a relationship entry in `word/_rels/document.xml.rels`
4. Register the extension in `[Content_Types].xml`
5. Rewrite the image's `rId` in the Document model so serialization outputs correct references

**Figure 2: New Image Processing Pipeline**

The critical aspect is the **in-place mutation** of `image.rId` at [packages/core/src/docx/rezip.ts200](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L200-L200) This ensures that when `serializeDocument()` runs afterward, it outputs the correct `r:embed="rIdN"` reference.

Sources: [packages/core/src/docx/rezip.ts82-232](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L82-L232)

### MIME Type to Extension Mapping

```
const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpeg',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
  'image/tiff': 'tiff',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
};
```

Sources: [packages/core/src/docx/rezip.ts113-121](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L113-L121)

## New Hyperlink Processing

Similar to images, newly created hyperlinks (those with `href` but no `rId`) need relationship entries:

**Figure 3: New Hyperlink Processing Pipeline**

The `escapeXml()` function ensures URLs are properly escaped before insertion into the XML. Anchor-only hyperlinks (bookmarks) don't need relationship entries.

Sources: [packages/core/src/docx/rezip.ts236-302](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L236-L302)

## Selective Save Optimization

For large documents, re-serializing the entire document.xml can be slow. The **selective save** optimization patches only the changed paragraphs in the original XML.

### Decision Flow

**Figure 4: Selective Save Decision Flow**

Sources: [packages/core/src/docx/selectiveSave.ts71-170](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.ts#L71-L170)

### Selective Save Requirements

For selective save to succeed, all conditions must be true:

|Condition|Reason|
|---|---|
|`!structuralChange`|Paragraph add/delete breaks XML structure matching|
|`!hasUntrackedChanges`|Changes to paragraphs without `paraId` cannot be tracked|
|`originalBuffer exists`|Need original XML to patch against|
|`!hasNewImagesOrHyperlinks()`|New resources require relationship management|

If any condition fails, the system falls back to full repack. This ensures correctness over performance.

Sources: [packages/core/src/docx/selectiveSave.ts76-85](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.ts#L76-L85)

### XML Patching Process

The selective save uses `buildPatchedDocumentXml()` to surgically replace changed paragraphs:

1. **Find offsets**: Use `findParagraphOffsets(xml, paraId)` to locate `<w:p w14:paraId="...">...</w:p>` boundaries
2. **Validate safety**: Ensure paragraph counts match between original and serialized XML
3. **Extract replacement**: Get the serialized paragraph from the new XML
4. **Build patched**: Concatenate `original[0:start] + newPara + original[end:]` for each changed paragraph
5. **Verify**: Check that unchanged paragraphs are byte-for-byte identical

This approach preserves:

- Original XML formatting (whitespace, attribute order)
- Comments and processing instructions within unchanged paragraphs
- All content outside changed paragraphs

Sources: [packages/core/src/docx/selectiveSave.ts97-110](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.ts#L97-L110)

### Selective Save Options

```
interface SelectiveSaveOptions {
  changedParaIds: Set<string>;      // Paragraph IDs to patch
  structuralChange: boolean;        // Any add/delete occurred
  hasUntrackedChanges: boolean;     // Changes to paraId-less paragraphs
}
```

Sources: [packages/core/src/docx/selectiveSave.ts54-61](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.ts#L54-L61)

## Comments, Headers, Footers, and Metadata

Even in selective save mode, these document parts are always fully serialized to maintain consistency.

### Comments Serialization

**Figure 5: Comments Packaging**

The `ensureCommentsContentType()` and `ensureCommentsRelationship()` functions are **idempotent** - they only add entries if they don't already exist. This allows safe serialization even if the document already had comments.

Sources: [packages/core/src/docx/rezip.ts58-76](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L58-L76) [packages/core/src/docx/rezip.ts506-547](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L506-L547)

### Headers and Footers

Headers and footers are serialized using the relationship map to determine filenames:

```
function collectHeaderFooterUpdates(doc: Document): Map<string, string> {
  const updates = new Map<string, string>();
  const rels = doc.package.relationships;
  
  for (const [rId, headerFooter] of doc.package.headers.entries()) {
    const rel = rels.get(rId);
    if (rel?.type === RELATIONSHIP_TYPES.header) {
      const filename = rel.target.startsWith('/') 
        ? rel.target.slice(1) 
        : `word/${rel.target}`;
      updates.set(filename, serializeHeaderFooter(headerFooter));
    }
  }
  // Similar for footers...
  
  return updates;
}
```

This approach:

- Uses the relationship map to resolve `rId` → filename
- Only serializes headers/footers that exist in the document
- Preserves unmodified headers/footers from the original ZIP

Sources: [packages/core/src/docx/rezip.ts791-826](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L791-L826)

### Core Properties Update

The `updateCoreProperties()` function updates `docProps/core.xml` with:

```
<dcterms:modified xsi:type="dcterms:W3CDTF">2024-01-15T10:30:00Z</dcterms:modified>
<cp:lastModifiedBy>User Name</cp:lastModifiedBy>
```

This ensures Word displays the correct modification timestamp. The function uses regex replacement to update or insert these elements:

Sources: [packages/core/src/docx/rezip.ts835-876](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L835-L876)

## Relationship Management Utilities

### Finding Maximum rId

```
function findMaxRId(relsXml: string): number {
  let maxId = 0;
  for (const match of relsXml.matchAll(/Id="rId(\d+)"/g)) {
    const id = parseInt(match[1], 10);
    if (id > maxId) maxId = id;
  }
  return maxId;
}
```

This simple regex-based approach scans the entire .rels file to find the highest `rIdN` number, ensuring new relationships get unique IDs.

Sources: [packages/core/src/docx/rezip.ts45-52](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L45-L52)

### Adding Relationships

The `addRelationship()` function provides a programmatic API for adding relationships:

```
const result = await addRelationship(buffer, {
  type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink',
  target: 'https://example.com',
  targetMode: 'External'
});
// result: { buffer: ArrayBuffer, rId: 'rId42' }
```

This is useful for:

- Programmatically adding hyperlinks
- Linking to external resources
- Custom relationship types

Sources: [packages/core/src/docx/rezip.ts669-710](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L669-L710)

### Adding Media Files

The `addMedia()` function combines file addition with relationship creation:

```
const result = await addMedia(
  buffer,
  'logo.png',
  imageData,
  'image/png'
);
// result: { buffer: ArrayBuffer, rId: 'rId42', path: 'word/media/logo.png' }
```

This function:

1. Adds the binary file to `word/media/`
2. Creates an image relationship
3. Registers the extension in `[Content_Types].xml`

Sources: [packages/core/src/docx/rezip.ts721-781](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L721-L781)

## Creating New DOCX Files

The `createEmptyDocx()` and `createDocx()` functions allow creating DOCX files from scratch.

### Minimal DOCX Structure

**Figure 6: Minimal DOCX Structure**

The `createEmptyDocx()` function creates a valid DOCX with:

- Empty paragraph with default section properties
- Default styles (Calibri 11pt)
- Standard US Letter page size (8.5" × 11")
- 1" margins

Sources: [packages/core/src/docx/rezip.ts1011-1118](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L1011-L1118)

## Validation

The `validateDocx()` function performs structural validation:

```
const result = await validateDocx(buffer);
// result: {
//   valid: boolean,
//   errors: string[],     // Critical issues
//   warnings: string[]    // Best practice violations
// }
```

**Required files** (errors if missing):

- `[Content_Types].xml`
- `word/document.xml`

**Recommended files** (warnings if missing):

- `_rels/.rels`
- `word/_rels/document.xml.rels`
- `word/styles.xml`

**XML validation**:

- XML declaration present
- `<w:document>` root element
- `<w:body>` element
- Valid content type declarations

Sources: [packages/core/src/docx/rezip.ts912-985](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L912-L985)

### Quick Buffer Check

```
function isDocxBuffer(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 4) return false;
  const view = new Uint8Array(buffer);
  // ZIP signature: PK (0x50, 0x4B)
  return view[0] === 0x50 && view[1] === 0x4b;
}
```

This checks if a buffer starts with the ZIP file signature "PK", providing a fast pre-check before attempting full parsing.

Sources: [packages/core/src/docx/rezip.ts993-1000](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L993-L1000)

## Integration with Document Model

The serialization process bridges the Document model back to OOXML:

**Figure 7: Document Model to XML Serialization**

Each serializer:

- Generates valid OOXML with proper namespaces
- Preserves formatting attributes
- Handles special characters with XML escaping
- Maintains proper nesting structure
- References relationships via `rId` attributes

Sources: [packages/core/src/docx/rezip.ts35-36](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L35-L36) [packages/core/src/docx/rezip.ts791-826](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L791-L826)

## Performance Considerations

### Compression Levels

The system uses DEFLATE compression with configurable levels (0-9):

|Level|Speed|Size|Use Case|
|---|---|---|---|
|0|Fastest|Largest|Development, debugging|
|6|Balanced|Medium|Default for most use cases|
|9|Slowest|Smallest|Distribution, archival|

Level 6 provides the best balance of speed and file size for interactive editing.

Sources: [packages/core/src/docx/rezip.ts337](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L337-L337)

### Selective Save Performance

For documents with hundreds of paragraphs where only a few are edited:

**Full repack**: O(n) where n = total paragraphs

- Parse: 100ms
- Serialize: 200ms
- Compress: 150ms
- **Total: ~450ms**

**Selective save**: O(k) where k = changed paragraphs

- Parse: 100ms (cached)
- Patch: 20ms
- Compress: 80ms (only changed sections)
- **Total: ~200ms**

The savings increase with document size and decrease with the number of changed paragraphs.

Sources: [packages/core/src/docx/selectiveSave.ts1-9](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.ts#L1-L9)

### Measurement Caching

The original ZIP buffer is preserved via `doc.originalBuffer` to enable:

- Fast selective saves without re-parsing
- Incremental updates to relationships
- Minimal file copying

This trades memory (keeping original buffer) for speed (avoiding redundant decompression).

Sources: [packages/core/src/docx/rezip.ts330-335](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L330-L335)

## Error Handling and Fallback

The system prioritizes **correctness over performance**. When selective save fails for any reason:

```
const savedBuffer = await attemptSelectiveSave(doc, buffer, options);
 
if (savedBuffer === null) {
  // Selective save failed - fall back to full repack
  return await repackDocx(doc);
}
 
return savedBuffer;
```

Common fallback scenarios:

- Paragraph count mismatch (serializer differences)
- Changed paragraph not found in original XML
- New images or hyperlinks require relationship processing
- Structural changes (add/delete paragraphs)
- Untracked changes (paragraphs without `paraId`)

This ensures the system never produces invalid DOCX files due to optimization failures.

Sources: [packages/core/src/docx/selectiveSave.test.ts196-209](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.test.ts#L196-L209)

## Testing

The system includes comprehensive integration tests that verify:

**Round-trip correctness**: Parse → Modify → Repack → Re-parse produces valid documents

**Selective save accuracy**: Patched XML is byte-for-byte identical for unchanged paragraphs

**Relationship integrity**: New images and hyperlinks get valid rIds and can be opened in Word

**Metadata updates**: Core properties reflect the correct modification date

**Edge cases**: Tables, complex styles, missing paraIds, large documents

Sources: [packages/core/src/docx/selectiveSave.test.ts1-6](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.test.ts#L1-L6)


### On this page

- [Serialization & Repacking](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#serialization-repacking)
- [Overview](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#overview)
- [Full Repack Pipeline](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#full-repack-pipeline)
- [Key Repacking Functions](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#key-repacking-functions)
- [Repack Options](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#repack-options)
- [New Image Processing](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#new-image-processing)
- [MIME Type to Extension Mapping](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#mime-type-to-extension-mapping)
- [New Hyperlink Processing](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#new-hyperlink-processing)
- [Selective Save Optimization](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#selective-save-optimization)
- [Decision Flow](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#decision-flow)
- [Selective Save Requirements](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#selective-save-requirements)
- [XML Patching Process](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#xml-patching-process)
- [Selective Save Options](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#selective-save-options)
- [Comments, Headers, Footers, and Metadata](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#comments-headers-footers-and-metadata)
- [Comments Serialization](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#comments-serialization)
- [Headers and Footers](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#headers-and-footers)
- [Core Properties Update](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#core-properties-update)
- [Relationship Management Utilities](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#relationship-management-utilities)
- [Finding Maximum rId](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#finding-maximum-rid)
- [Adding Relationships](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#adding-relationships)
- [Adding Media Files](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#adding-media-files)
- [Creating New DOCX Files](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#creating-new-docx-files)
- [Minimal DOCX Structure](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#minimal-docx-structure)
- [Validation](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#validation)
- [Quick Buffer Check](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#quick-buffer-check)
- [Integration with Document Model](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#integration-with-document-model)
- [Performance Considerations](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#performance-considerations)
- [Compression Levels](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#compression-levels)
- [Selective Save Performance](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#selective-save-performance)
- [Measurement Caching](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#measurement-caching)
- [Error Handling and Fallback](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#error-handling-and-fallback)
- [Testing](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking#testing)


---

# 7.4 Relationship Management
# Relationship Management

Relevant source files

- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/relsParser.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.test.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.ts)

This page documents how relationships between document parts (images, hyperlinks, headers, footers) are managed within DOCX files. Relationships are the mechanism by which OOXML packages connect different XML parts together through relationship IDs (rIds).

For information about the overall DOCX file structure, see [DOCX Structure & OOXML](https://deepwiki.com/eigenpal/docx-editor/7.1-docx-structure-and-ooxml). For details on parsing and serialization workflows, see [Parsing & Conversion](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion) and [Serialization & Repacking](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking).

---

## OOXML Relationship Model

In the OOXML specification, document parts are linked through **relationships** defined in `.rels` files. Each relationship has:

- **Id** (`rId`): A unique identifier like `rId1`, `rId2`, etc.
- **Type**: A URI identifying the relationship type (image, hyperlink, header, etc.)
- **Target**: The path to the target resource (relative or absolute)
- **TargetMode**: Either `Internal` (within the package) or `External` (outside the package)

### .rels File Structure

```
docx-package/
├── _rels/
│   └── .rels                          # Package-level relationships
└── word/
    ├── _rels/
    │   └── document.xml.rels          # Document relationships
    ├── document.xml
    ├── media/
    │   ├── image1.png
    │   └── image2.jpeg
    ├── header1.xml
    └── footer1.xml
```

**Relationship XML Format:**

```
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" 
                Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" 
                Target="media/image1.png"/>
  <Relationship Id="rId2" 
                Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" 
                Target="https://example.com" 
                TargetMode="External"/>
</Relationships>
```

**Sources:** [packages/core/src/docx/relsParser.ts1-23](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/relsParser.ts#L1-L23) [packages/core/src/docx/rezip.ts14-29](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L14-L29)

---

## Relationship Types

The system defines standard relationship types as URI constants. These correspond to ECMA-376 relationship type specifications.

### Relationship Type Constants

|Type|URI|Description|
|---|---|---|
|`image`|`...relationships/image`|Embedded images in `word/media/`|
|`hyperlink`|`...relationships/hyperlink`|External URL links|
|`header`|`...relationships/header`|Header XML files|
|`footer`|`...relationships/footer`|Footer XML files|
|`comments`|`...relationships/comments`|Comments XML file|
|`styles`|`...relationships/styles`|Styles XML file|
|`numbering`|`...relationships/numbering`|Numbering XML file|
|`fontTable`|`...relationships/fontTable`|Font table XML file|
|`theme`|`...relationships/theme`|Theme XML file|

**Complete List:** [packages/core/src/docx/relsParser.ts31-57](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/relsParser.ts#L31-L57)

### Document vs. Package Relationships

**Sources:** [packages/core/src/docx/relsParser.ts31-57](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/relsParser.ts#L31-L57)

---

## Parsing Relationships

The `relsParser.ts` module provides utilities to parse `.rels` files and work with relationships.

### Core Parsing Function

The `parseRelationships` function parses a `.rels` XML file into a `RelationshipMap`:

```
type RelationshipMap = Map<string, Relationship>
 
interface Relationship {
  id: string;           // e.g., "rId1"
  type: string;         // Relationship type URI
  target: string;       // Target path or URL
  targetMode?: 'External' | 'Internal';
}
```

**Implementation:** [packages/core/src/docx/relsParser.ts65-116](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/relsParser.ts#L65-L116)

### Relationship Query Functions

The module provides helper functions to filter and query relationships:

|Function|Purpose|Implementation|
|---|---|---|
|`filterByType(map, type)`|Get all relationships of a specific type|[relsParser.ts187-195](https://github.com/eigenpal/docx-editor/blob/74f74f87/relsParser.ts#L187-L195)|
|`getImages(map)`|Get all image relationships|[relsParser.ts203-205](https://github.com/eigenpal/docx-editor/blob/74f74f87/relsParser.ts#L203-L205)|
|`getHyperlinks(map)`|Get all hyperlink relationships|[relsParser.ts212-214](https://github.com/eigenpal/docx-editor/blob/74f74f87/relsParser.ts#L212-L214)|
|`getHeaders(map)`|Get all header relationships|[relsParser.ts222-224](https://github.com/eigenpal/docx-editor/blob/74f74f87/relsParser.ts#L222-L224)|
|`getFooters(map)`|Get all footer relationships|[relsParser.ts232-234](https://github.com/eigenpal/docx-editor/blob/74f74f87/relsParser.ts#L232-L234)|
|`resolveTarget(map, rId)`|Resolve an rId to its target path|[relsParser.ts244-247](https://github.com/eigenpal/docx-editor/blob/74f74f87/relsParser.ts#L244-L247)|

### Relationship Type Checking

```
// Check if relationship is an external hyperlink
isExternalHyperlink(rel: Relationship): boolean
 
// Check if relationship is an image
isImageRelationship(rel: Relationship): boolean
 
// Check if relationship is a header/footer
isHeaderRelationship(rel: Relationship): boolean
isFooterRelationship(rel: Relationship): boolean
```

**Sources:** [packages/core/src/docx/relsParser.ts141-178](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/relsParser.ts#L141-L178)

---

## Relationship Management During Save

When repacking a DOCX file, the system must manage relationships for newly inserted content (images, hyperlinks) and ensure all relationship files are updated correctly.

### Save-Time Relationship Processing Flow

**Sources:** [packages/core/src/docx/rezip.ts328-414](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L328-L414)

### New Image Processing

When an image is inserted with a data URL (e.g., from a paste operation), the system:

1. **Collects images with data URLs** that don't have an `rId` assigned
2. **Decodes the data URL** to get binary data and MIME type
3. **Generates a unique filename** (`imageN.ext` where N is incremented)
4. **Assigns a new rId** (`rIdN` where N is the next available ID)
5. **Adds the binary to the ZIP** at `word/media/imageN.ext`
6. **Updates `document.xml.rels`** with a new relationship entry
7. **Updates `[Content_Types].xml`** if the extension is new
8. **Mutates the image object** to set its `rId` field

**Implementation:**

**Sources:** [packages/core/src/docx/rezip.ts82-232](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L82-L232)

**Key Functions:**

- `collectNewImages(blocks)` - Recursively finds images with data URLs [rezip.ts86-110](https://github.com/eigenpal/docx-editor/blob/74f74f87/rezip.ts#L86-L110)
- `decodeDataUrl(dataUrl)` - Decodes base64 data URL [rezip.ts126-139](https://github.com/eigenpal/docx-editor/blob/74f74f87/rezip.ts#L126-L139)
- `processNewImages(newImages, zip, compressionLevel)` - Orchestrates the image addition process [rezip.ts148-232](https://github.com/eigenpal/docx-editor/blob/74f74f87/rezip.ts#L148-L232)

### New Hyperlink Processing

For hyperlinks created in the editor that have an `href` but no `rId`:

1. **Collects hyperlinks without rIds** (excluding anchor-only links)
2. **Assigns new rIds** sequentially
3. **Adds relationship entries** to `document.xml.rels` with `TargetMode="External"`
4. **Mutates the hyperlink objects** to set their `rId` fields

**Implementation:** [packages/core/src/docx/rezip.ts236-302](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L236-L302)

**Key Functions:**

- `collectHyperlinksWithoutRId(blocks)` - Recursively finds hyperlinks needing rIds [rezip.ts242-262](https://github.com/eigenpal/docx-editor/blob/74f74f87/rezip.ts#L242-L262)
- `processNewHyperlinks(newHyperlinks, zip, compressionLevel)` - Adds relationship entries [rezip.ts268-302](https://github.com/eigenpal/docx-editor/blob/74f74f87/rezip.ts#L268-L302)

---

## rId Generation and Management

### Finding the Maximum rId

The `findMaxRId` function scans a `.rels` XML string to find the highest numeric rId:

```
export function findMaxRId(relsXml: string): number {
  let maxId = 0;
  for (const match of relsXml.matchAll(/Id="rId(\d+)"/g)) {
    const id = parseInt(match[1], 10);
    if (id > maxId) maxId = id;
  }
  return maxId;
}
```

**Usage Pattern:**

```
const relsXml = await relsFile.async('text');
let maxId = findMaxRId(relsXml);
 
// Add new relationships
maxId++;
const newRId = `rId${maxId}`;
```

**Sources:** [packages/core/src/docx/rezip.ts45-52](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L45-L52)

### rId Assignment Strategy

**Sources:** [packages/core/src/docx/rezip.ts148-302](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L148-L302)

---

## Adding Relationships Programmatically

The module provides public APIs for adding relationships to a DOCX buffer.

### Adding a Generic Relationship

```
export async function addRelationship(
  originalBuffer: ArrayBuffer,
  relationship: {
    type: string;
    target: string;
    targetMode?: 'External' | 'Internal';
  }
): Promise<{ buffer: ArrayBuffer; rId: string }>

```

**Process:**

1. Loads the ZIP from `originalBuffer`
2. Reads `word/_rels/document.xml.rels`
3. Generates a new `rId` using `findMaxRId`
4. Appends a new `<Relationship>` element
5. Returns updated buffer and the generated `rId`

**Implementation:** [packages/core/src/docx/rezip.ts669-710](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L669-L710)

### Adding Media Files

```
export async function addMedia(
  originalBuffer: ArrayBuffer,
  filename: string,
  data: ArrayBuffer,
  mimeType: string
): Promise<{ buffer: ArrayBuffer; rId: string; path: string }>

```

**Process:**

1. Adds the binary data to `word/media/{filename}`
2. Adds a relationship using `addRelationship`
3. Updates `[Content_Types].xml` if the file extension is new
4. Returns updated buffer, `rId`, and full media path

**Implementation:** [packages/core/src/docx/rezip.ts721-781](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L721-L781)

**Sources:** [packages/core/src/docx/rezip.ts659-781](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L659-L781)

---

## Content Type Management

When adding new media files with unique extensions, the `[Content_Types].xml` file must be updated to declare the MIME type for that extension.

### Content Type Declaration

```
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="png" ContentType="image/png"/>
  <Default Extension="jpeg" ContentType="image/jpeg"/>
  <Default Extension="gif" ContentType="image/gif"/>
  <!-- ... -->
</Types>
```

### Automatic Content Type Addition

When `processNewImages` adds new media files, it:

1. Tracks unique file extensions in a `Set<string>`
2. Checks if each extension already exists in `[Content_Types].xml`
3. For new extensions, appends a `<Default Extension="..." ContentType="..."/>` element

**Implementation:** [packages/core/src/docx/rezip.ts213-231](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L213-L231)

**Extension to MIME Type Mapping:** [packages/core/src/docx/rezip.ts113-121](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L113-L121) [rezip.ts881-900](https://github.com/eigenpal/docx-editor/blob/74f74f87/rezip.ts#L881-L900)

---

## Comments and Header/Footer Relationship Management

### Comments Relationship Handling

When a document has comments, the system ensures:

1. `word/comments.xml` exists in the ZIP
2. `[Content_Types].xml` has an override for `word/comments.xml`
3. `word/_rels/document.xml.rels` has a relationship entry for comments

**Selective Save Implementation:**

```
// Ensure content type entry
if (!ctXml.includes('/word/comments.xml')) {
  ctXml = ctXml.replace(
    '</Types>',
    `<Override PartName="/word/comments.xml" 
               ContentType="${COMMENTS_CONTENT_TYPE}"/></Types>`
  );
}
 
// Ensure relationship entry
if (!relsXml.includes('comments.xml')) {
  const newRId = `rId${findMaxRId(relsXml) + 1}`;
  relsXml = relsXml.replace(
    '</Relationships>',
    `<Relationship Id="${newRId}" 
                   Type="${RELATIONSHIP_TYPES.comments}" 
                   Target="comments.xml"/></Relationships>`
  );
}
```

**Sources:** [packages/core/src/docx/selectiveSave.ts114-146](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.ts#L114-L146) [packages/core/src/docx/rezip.ts499-547](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L499-L547)

### Header/Footer Relationship Resolution

Headers and footers are stored in separate XML files and referenced by rId in section properties. The system resolves these using the relationship map:

**Resolution Process:**

```
// Map rId → filename using relationships
const rels = doc.package.relationships;
const parts = [
  { map: doc.package.headers, type: RELATIONSHIP_TYPES.header },
  { map: doc.package.footers, type: RELATIONSHIP_TYPES.footer },
];
 
for (const { map, type } of parts) {
  for (const [rId, headerFooter] of map.entries()) {
    const rel = rels.get(rId);
    if (rel && rel.type === type && rel.target) {
      const filename = rel.target.startsWith('/') 
        ? rel.target.slice(1) 
        : `word/${rel.target}`;
      // Serialize headerFooter to filename
    }
  }
}
```

**Sources:** [packages/core/src/docx/rezip.ts791-826](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L791-L826)

---

## Path Resolution

The `resolveRelativePath` function resolves relative target paths within the DOCX package structure.

### Path Resolution Algorithm

Given a base path (the `.rels` file location) and a relative target, the function:

1. **Handles absolute paths**: If target starts with `/`, removes leading slash
2. **Gets directory**: Extracts directory from base path
3. **Goes up one level**: `.rels` files are in `_rels` subdirectories
4. **Resolves `..` and `.`**: Processes relative path components
5. **Returns absolute path**: Within the ZIP structure

**Example:**

```
resolveRelativePath('word/_rels/document.xml.rels', 'media/image1.png')
// → 'word/media/image1.png'
 
resolveRelativePath('word/_rels/document.xml.rels', '../docProps/core.xml')
// → 'docProps/core.xml'

```

**Implementation:** [packages/core/src/docx/relsParser.ts270-302](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/relsParser.ts#L270-L302)

---

## Selective Save Relationship Handling

The selective save optimization must handle relationships carefully because it patches XML rather than doing a full serialization.

### Fallback Conditions

Selective save **falls back to full repack** when:

- New images exist (data URLs without rIds)
- New hyperlinks exist (hrefs without rIds)
- Structural changes occurred (paragraph add/delete)
- Untracked changes exist (paragraphs without paraIds)

**Rationale:** Adding new relationships requires modifying multiple files (`.rels`, `[Content_Types].xml`, media files), which is incompatible with selective XML patching.

**Implementation:** [packages/core/src/docx/selectiveSave.ts71-86](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.ts#L71-L86)

### Detection of New Images/Hyperlinks

```
function hasNewImagesOrHyperlinks(blocks: BlockContent[]): boolean {
  // Traverses document tree looking for:
  // - Images with data: URL but no rId
  // - Hyperlinks with href but no rId (and no anchor)
  // Returns true if any found
}

```

**Implementation:** [packages/core/src/docx/selectiveSave.ts29-52](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.ts#L29-L52)

**Sources:** [packages/core/src/docx/selectiveSave.ts71-86](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.ts#L71-L86)

---

## Testing Relationship Management

The test suite verifies relationship handling during save operations:

|Test Category|Coverage|File|
|---|---|---|
|Comments relationships|Content type and relationship entries added|[selectiveSave.test.ts421-637](https://github.com/eigenpal/docx-editor/blob/74f74f87/selectiveSave.test.ts#L421-L637)|
|Headers/footers|Relationship resolution and serialization|[selectiveSave.test.ts643-694](https://github.com/eigenpal/docx-editor/blob/74f74f87/selectiveSave.test.ts#L643-L694)|
|Multiple edits|Relationship preservation across edits|[selectiveSave.test.ts867-928](https://github.com/eigenpal/docx-editor/blob/74f74f87/selectiveSave.test.ts#L867-L928)|

**Sources:** [packages/core/src/docx/selectiveSave.test.ts421-928](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.test.ts#L421-L928)


### On this page

- [Relationship Management](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#relationship-management)
- [OOXML Relationship Model](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#ooxml-relationship-model)
- [.rels File Structure](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#rels-file-structure)
- [Relationship Types](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#relationship-types)
- [Relationship Type Constants](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#relationship-type-constants)
- [Document vs. Package Relationships](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#document-vs-package-relationships)
- [Parsing Relationships](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#parsing-relationships)
- [Core Parsing Function](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#core-parsing-function)
- [Relationship Query Functions](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#relationship-query-functions)
- [Relationship Type Checking](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#relationship-type-checking)
- [Relationship Management During Save](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#relationship-management-during-save)
- [Save-Time Relationship Processing Flow](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#save-time-relationship-processing-flow)
- [New Image Processing](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#new-image-processing)
- [New Hyperlink Processing](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#new-hyperlink-processing)
- [rId Generation and Management](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#rid-generation-and-management)
- [Finding the Maximum rId](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#finding-the-maximum-rid)
- [rId Assignment Strategy](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#rid-assignment-strategy)
- [Adding Relationships Programmatically](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#adding-relationships-programmatically)
- [Adding a Generic Relationship](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#adding-a-generic-relationship)
- [Adding Media Files](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#adding-media-files)
- [Content Type Management](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#content-type-management)
- [Content Type Declaration](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#content-type-declaration)
- [Automatic Content Type Addition](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#automatic-content-type-addition)
- [Comments and Header/Footer Relationship Management](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#comments-and-headerfooter-relationship-management)
- [Comments Relationship Handling](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#comments-relationship-handling)
- [Header/Footer Relationship Resolution](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#headerfooter-relationship-resolution)
- [Path Resolution](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#path-resolution)
- [Path Resolution Algorithm](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#path-resolution-algorithm)
- [Selective Save Relationship Handling](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#selective-save-relationship-handling)
- [Fallback Conditions](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#fallback-conditions)
- [Detection of New Images/Hyperlinks](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#detection-of-new-imageshyperlinks)
- [Testing Relationship Management](https://deepwiki.com/eigenpal/docx-editor/7.4-relationship-management#testing-relationship-management)


---

# 7 Docx File Handling
# DOCX File Handling

Relevant source files

- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/examples/vite/public/two-column-test.docx)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/relsParser.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/sectionParser.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.test.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/layout-bridge/toFlowBlocks.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/layout-engine/index.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/layout-engine/paginator.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/layout-engine/types.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/fromProseDoc.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/toProseDoc.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/extensions/core/ParagraphExtension.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/schema/nodes.ts)
- [](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/react/src/paged-editor/PagedEditor.tsx)

This section covers the systems for reading, modifying, and writing Microsoft Word DOCX files. The codebase implements full round-trip fidelity by preserving the DOCX file structure and all Office Open XML (OOXML) properties throughout the edit cycle. The document processing pipeline transforms DOCX files into an editable ProseMirror representation while maintaining lossless serialization back to DOCX format.

For information about the Document type structure and ECMA-376 mapping, see [Document Model](https://deepwiki.com/eigenpal/docx-editor/2.2-document-model). For XML parsing and conversion to ProseMirror, see [Parsing & Conversion](https://deepwiki.com/eigenpal/docx-editor/7.2-parsing-and-conversion). For saving and repacking modified documents, see [Serialization & Repacking](https://deepwiki.com/eigenpal/docx-editor/7.3-serialization-and-repacking).

## Overview

DOCX files are ZIP archives containing XML files that define document content, styles, and resources. The editor loads these files, converts them to an internal Document model, transforms that into a ProseMirror document for editing, and then serializes back through the same pipeline in reverse to produce a valid DOCX file.

The architecture maintains round-trip fidelity by:

- Preserving all original XML files that aren't modified (styles, themes, fonts, settings)
- Storing original formatting attributes alongside resolved values
- Maintaining relationship mappings for images, hyperlinks, and document parts
- Using selective XML patching to minimize rewriting unchanged content

## Document Processing Pipeline

The DOCX file handling system implements a bidirectional pipeline that converts between DOCX format and the editable ProseMirror representation:

**Sources:** [packages/core/src/docx/unzip.ts](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/unzip.ts) [packages/core/src/docx/parser.ts](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/parser.ts) [packages/core/src/prosemirror/conversion/toProseDoc.ts](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/toProseDoc.ts) [packages/core/src/prosemirror/conversion/fromProseDoc.ts](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/fromProseDoc.ts) [packages/core/src/docx/serializer/documentSerializer.ts](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/serializer/documentSerializer.ts) [packages/core/src/docx/rezip.ts](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts)

## DOCX Package Structure

DOCX files are OOXML packages conforming to ECMA-376. Each package is a ZIP archive with a defined directory structure:

|Path|Purpose|Modified on Save|
|---|---|---|
|`[Content_Types].xml`|Content type declarations|Only if new media added|
|`_rels/.rels`|Package-level relationships|Preserved|
|`word/document.xml`|Main document content|**Yes**|
|`word/styles.xml`|Style definitions|Preserved|
|`word/numbering.xml`|List numbering definitions|Preserved|
|`word/theme/theme1.xml`|Theme colors and fonts|Preserved|
|`word/fontTable.xml`|Font declarations|Preserved|
|`word/settings.xml`|Document settings|Preserved|
|`word/header*.xml`|Header content|**Yes** (if modified)|
|`word/footer*.xml`|Footer content|**Yes** (if modified)|
|`word/footnotes.xml`|Footnote content|Preserved|
|`word/comments.xml`|Comment annotations|**Yes** (if modified)|
|`word/media/*`|Embedded images|**Yes** (if images added)|
|`word/_rels/document.xml.rels`|Document relationships|**Yes** (if images/links added)|
|`docProps/core.xml`|Core properties (author, dates)|**Yes** (modified date)|

The round-trip architecture updates only `document.xml` and related parts while preserving all other files verbatim from the original ZIP. This ensures that document properties managed by other XML files (styles, themes, settings) remain intact.

**Sources:** [packages/core/src/docx/rezip.ts1-30](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L1-L30) [packages/core/src/docx/unzip.ts](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/unzip.ts)

## Core Components

### Document Model

The `Document` type ([packages/core/src/types/document.ts](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/types/document.ts)) serves as the central representation of a DOCX file's content. It maps directly to OOXML structure while providing a typed TypeScript interface:

```
interface Document {
  package: {
    document: DocumentBody;
    relationships?: RelationshipMap;
  };
  originalBuffer?: ArrayBuffer;  // For round-trip
}
 
interface DocumentBody {
  content: (Paragraph | Table)[];
  finalSectionProperties?: SectionProperties;
  sections?: Section[];
  comments?: Comment[];
}
```

The `originalBuffer` field stores the source DOCX for round-trip repacking. The `content` array holds document blocks (paragraphs and tables) parsed from `word/document.xml`.

**Sources:** [packages/core/src/types/document.ts](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/types/document.ts)

### Parsing System

The parsing system ([packages/core/src/docx/parser.ts](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/parser.ts)) transforms DOCX XML into the Document model:

Each parser handles a specific XML file type:

- **documentParser**: Paragraphs, tables, runs, formatting
- **relsParser**: Relationship mappings (rId → target)
- **stylesParser**: Style definitions and inheritance
- **numberingParser**: List numbering configurations
- **themeParser**: Theme colors and fonts
- **headerFooterParser**: Header/footer content
- **imageParser**: Drawing elements and image metadata

**Sources:** [packages/core/src/docx/parser.ts](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/parser.ts) [packages/core/src/docx/relsParser.ts](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/relsParser.ts) [packages/core/src/docx/stylesParser.ts](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/stylesParser.ts)

### Conversion to ProseMirror

The `toProseDoc()` function ([packages/core/src/prosemirror/conversion/toProseDoc.ts62-89](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/toProseDoc.ts#L62-L89)) converts the Document model into a ProseMirror document for editing. This conversion:

1. Resolves style inheritance (paragraph styles, character styles)
2. Converts document blocks to ProseMirror nodes
3. Applies formatting as ProseMirror marks
4. Preserves original formatting in node attributes for round-trip

```
// Example conversion flow
function toProseDoc(document: Document, options?: ToProseDocOptions): PMNode {
  const paragraphs = document.package.document.content;
  const nodes: PMNode[] = [];
  const styleResolver = options?.styles ? createStyleResolver(options.styles) : null;
 
  for (const block of paragraphs) {
    if (block.type === 'paragraph') {
      nodes.push(...convertParagraphWithTextBoxes(block, styleResolver));
    } else if (block.type === 'table') {
      nodes.push(convertTable(block, styleResolver));
    }
  }
  
  return schema.node('doc', null, nodes);
}
```

**Sources:** [packages/core/src/prosemirror/conversion/toProseDoc.ts62-89](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/toProseDoc.ts#L62-L89)

### Conversion from ProseMirror

The `fromProseDoc()` function ([packages/core/src/prosemirror/conversion/fromProseDoc.ts59-87](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/fromProseDoc.ts#L59-L87)) reverses the conversion, transforming edited ProseMirror content back to Document model:

The conversion coalesces consecutive text with identical formatting into single `Run` objects for efficient serialization. It also prioritizes `_originalFormatting` attributes to avoid inlining style-inherited properties, ensuring lossless round-trip.

**Sources:** [packages/core/src/prosemirror/conversion/fromProseDoc.ts59-87](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/fromProseDoc.ts#L59-L87) [packages/core/src/prosemirror/conversion/fromProseDoc.ts235-315](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/fromProseDoc.ts#L235-L315)

## Serialization and Repacking

The save pipeline serializes the Document model back to XML and repacks it into a valid DOCX file:

### Full Repack

The `repackDocx()` function ([packages/core/src/docx/rezip.ts328-399](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L328-L399)) creates a new ZIP archive by:

1. Loading the original DOCX ZIP
2. Copying all files from original (preserving styles, themes, settings)
3. Processing new images: decode data URLs, add binary to ZIP, create relationships
4. Processing new hyperlinks: assign rIds, add relationship entries
5. Serializing modified `document.xml`
6. Serializing modified headers/footers/comments
7. Updating `[Content_Types].xml` if new media types added
8. Updating `docProps/core.xml` with modification timestamp
9. Generating final ZIP with DEFLATE compression

**Sources:** [packages/core/src/docx/rezip.ts328-399](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L328-L399)

### Selective Save Optimization

The `attemptSelectiveSave()` function ([packages/core/src/docx/selectiveSave.ts71-170](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.ts#L71-L170)) optimizes saves by patching only changed paragraphs instead of rewriting the entire XML:

Selective save requires:

- No structural changes (paragraph add/delete)
- All modified paragraphs have `paraId` attributes
- No new images or hyperlinks (relationship changes)

The optimization provides significant performance benefits for large documents with localized edits, reducing save time from seconds to milliseconds.

**Sources:** [packages/core/src/docx/selectiveSave.ts71-170](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.ts#L71-L170) [packages/core/src/docx/selectiveXmlPatch.ts](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveXmlPatch.ts)

## Relationship Management

Relationships map rIds to targets (images, hyperlinks, headers, footers). The `RelationshipMap` ([packages/core/src/types/document.ts](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/types/document.ts)) stores these mappings:

```
type RelationshipMap = Map<string, Relationship>;
 
interface Relationship {
  id: string;           // e.g., "rId5"
  type: RelationshipType;  // e.g., RELATIONSHIP_TYPES.image
  target: string;       // e.g., "media/image1.png" or "http://example.com"
  targetMode?: 'External' | 'Internal';
}
```

### Relationship Types

The `RELATIONSHIP_TYPES` constant ([packages/core/src/docx/relsParser.ts31-57](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/relsParser.ts#L31-L57)) defines all supported relationship types:

|Type|Target|Usage|
|---|---|---|
|`image`|`word/media/image*.{png,jpg,gif}`|Embedded images|
|`hyperlink`|External URLs|Clickable links|
|`header`|`word/header*.xml`|Page headers|
|`footer`|`word/footer*.xml`|Page footers|
|`footnotes`|`word/footnotes.xml`|Footnote content|
|`comments`|`word/comments.xml`|Comment annotations|
|`styles`|`word/styles.xml`|Style definitions|
|`numbering`|`word/numbering.xml`|List configurations|
|`theme`|`word/theme/theme1.xml`|Theme colors/fonts|

### New Resource Handling

When users insert new images or create new hyperlinks, the repacking system:

1. **Detects new resources**: Scans document content for data URLs (images) or `href` without `rId` (hyperlinks)
2. **Assigns rIds**: Finds highest existing rId and increments ([packages/core/src/docx/rezip.ts45-52](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L45-L52))
3. **Adds binary data**: Decodes data URLs and adds to `word/media/` ([packages/core/src/docx/rezip.ts148-232](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L148-L232))
4. **Creates relationships**: Adds entries to `word/_rels/document.xml.rels` ([packages/core/src/docx/rezip.ts193-209](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L193-L209))
5. **Updates content types**: Adds MIME types to `[Content_Types].xml` if needed ([packages/core/src/docx/rezip.ts213-230](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L213-L230))
6. **Rewrites rIds**: Mutates Document model so serializer outputs correct references ([packages/core/src/docx/rezip.ts199](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L199-L199))

**Sources:** [packages/core/src/docx/rezip.ts86-262](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L86-L262) [packages/core/src/docx/relsParser.ts](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/relsParser.ts)

## Round-Trip Fidelity

The architecture ensures lossless round-trip by preserving all OOXML properties:

### Original Formatting Preservation

ProseMirror node attributes include `_originalFormatting` fields that store the raw OOXML formatting from parsing:

```
interface ParagraphAttrs {
  // ... resolved attributes for editing
  alignment?: ParagraphAlignment;
  indentLeft?: number;
  
  // Lossless round-trip storage
  _originalFormatting?: ParagraphFormatting;  // From DOCX
  _sectionProperties?: SectionProperties;     // Section config
}
```

During serialization ([packages/core/src/prosemirror/conversion/fromProseDoc.ts235-315](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/fromProseDoc.ts#L235-L315)), the `_originalFormatting` takes precedence to avoid inlining style-inherited values that would override style definitions in the rendered document.

### Preserved Files

The repacking system copies all non-modified files verbatim from the original ZIP:

- Style definitions (`word/styles.xml`)
- Theme colors and fonts (`word/theme/theme1.xml`)
- Font table (`word/fontTable.xml`)
- Document settings (`word/settings.xml`)
- Numbering definitions (`word/numbering.xml`)
- Existing media files (`word/media/*`)
- Document properties (`docProps/*`)

This ensures that document properties managed outside `document.xml` remain intact across edit cycles.

**Sources:** [packages/core/src/docx/rezip.ts344-362](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/rezip.ts#L344-L362) [packages/core/src/prosemirror/conversion/fromProseDoc.ts235-271](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/prosemirror/conversion/fromProseDoc.ts#L235-L271)

## Error Handling

The DOCX handling system includes defensive error handling:

- **Parsing failures**: Return empty/default structures to avoid crashes
- **Missing files**: Gracefully handle missing optional files (comments, footnotes)
- **Invalid XML**: XML parser tolerates malformed markup where possible
- **Selective save failures**: Fall back to full repack on any validation error
- **ZIP corruption**: Propagate errors to caller for user notification

Selective save ([packages/core/src/docx/selectiveSave.ts162-169](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.ts#L162-L169)) wraps the entire operation in try-catch and returns `null` on any error, signaling the caller to use full repack as fallback.

**Sources:** [packages/core/src/docx/selectiveSave.ts162-169](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/selectiveSave.ts#L162-L169) [packages/core/src/docx/parser.ts](https://github.com/eigenpal/docx-editor/blob/74f74f87/packages/core/src/docx/parser.ts)

### On this page

- [DOCX File Handling](https://deepwiki.com/eigenpal/docx-editor/7-docx-file-handling#docx-file-handling)
- [Overview](https://deepwiki.com/eigenpal/docx-editor/7-docx-file-handling#overview)
- [Document Processing Pipeline](https://deepwiki.com/eigenpal/docx-editor/7-docx-file-handling#document-processing-pipeline)
- [DOCX Package Structure](https://deepwiki.com/eigenpal/docx-editor/7-docx-file-handling#docx-package-structure)
- [Core Components](https://deepwiki.com/eigenpal/docx-editor/7-docx-file-handling#core-components)
- [Document Model](https://deepwiki.com/eigenpal/docx-editor/7-docx-file-handling#document-model)
- [Parsing System](https://deepwiki.com/eigenpal/docx-editor/7-docx-file-handling#parsing-system)
- [Conversion to ProseMirror](https://deepwiki.com/eigenpal/docx-editor/7-docx-file-handling#conversion-to-prosemirror)
- [Conversion from ProseMirror](https://deepwiki.com/eigenpal/docx-editor/7-docx-file-handling#conversion-from-prosemirror)
- [Serialization and Repacking](https://deepwiki.com/eigenpal/docx-editor/7-docx-file-handling#serialization-and-repacking)
- [Full Repack](https://deepwiki.com/eigenpal/docx-editor/7-docx-file-handling#full-repack)
- [Selective Save Optimization](https://deepwiki.com/eigenpal/docx-editor/7-docx-file-handling#selective-save-optimization)
- [Relationship Management](https://deepwiki.com/eigenpal/docx-editor/7-docx-file-handling#relationship-management)
- [Relationship Types](https://deepwiki.com/eigenpal/docx-editor/7-docx-file-handling#relationship-types)
- [New Resource Handling](https://deepwiki.com/eigenpal/docx-editor/7-docx-file-handling#new-resource-handling)
- [Round-Trip Fidelity](https://deepwiki.com/eigenpal/docx-editor/7-docx-file-handling#round-trip-fidelity)
- [Original Formatting Preservation](https://deepwiki.com/eigenpal/docx-editor/7-docx-file-handling#original-formatting-preservation)
- [Preserved Files](https://deepwiki.com/eigenpal/docx-editor/7-docx-file-handling#preserved-files)
- [Error Handling](https://deepwiki.com/eigenpal/docx-editor/7-docx-file-handling#error-handling)


---

