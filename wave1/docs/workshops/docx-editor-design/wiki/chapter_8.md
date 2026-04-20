# 8.1 Headless Api (Documentagent)
# Headless API (DocumentAgent)

Relevant source files

- [](AGENTS_README.md?plain=1)
- [](examples/astro/src/components/Editor.tsx)
- [](examples/plugins/docxtemplater/src/App.tsx)
- [](examples/remix/app/components/Editor.tsx)
- [](src/main.tsx)

## Purpose and Scope

This document describes the `DocumentAgent` class, which provides a headless, programmatic API for manipulating DOCX documents without requiring a browser or React environment. The `DocumentAgent` API is designed for server-side automation, command-line tools, AI agents, and any scenario where you need to read or modify DOCX files without rendering them in a user interface.

For interactive editing with a visual interface, see [DocxEditor Component](docx-editor/5.1-docxeditor-component). For AI agent-specific document review capabilities, see [Agent API (@eigenpal/docx-editor-agents)](docx-editor/8.2-agent-api-\(@eigenpaldocx-editor-agents\)). For template variable substitution with the standalone functions, see [Template Processing](docx-editor/8.3-template-processing).

**Sources:** [AGENTS_README.md14-53](AGENTS_README.md?plain=1#L14-L53) [AGENTS_README.md249-356](AGENTS_README.md?plain=1#L249-L356)

---

## Package and Import

The headless API is exported from a separate entry point that has no React or browser dependencies, making it suitable for Node.js environments:

```
import { DocumentAgent } from '@eigenpal/docx-js-editor/headless';
```

This import path provides:

- `DocumentAgent` class
- Document model types
- Utility functions for unit conversion and color resolution
- No React or DOM dependencies

**Sources:** [AGENTS_README.md46-52](AGENTS_README.md?plain=1#L46-L52) [AGENTS_README.md253](AGENTS_README.md?plain=1#L253-L253)

---

## DocumentAgent Class Overview

`DocumentAgent` is an immutable, high-level API wrapper around the Document model. All write operations return a **new** `DocumentAgent` instance, leaving the original unchanged. This functional approach enables:

- Safe concurrent operations
- Easy undo/redo implementation through reference chains
- Predictable state management
- Method chaining for composing complex edits

**Architecture: DocumentAgent API Surface**

**Sources:** [AGENTS_README.md249-356](AGENTS_README.md?plain=1#L249-L356)

---

## Creating DocumentAgent Instances

### From DOCX Buffer (Async)

Parse a DOCX file from raw binary data. This is asynchronous because it unzips and parses the XML structure:

```
const buffer = await fetch('/document.docx').then(r => r.arrayBuffer());
const agent = await DocumentAgent.fromBuffer(buffer);

```

The buffer can be `ArrayBuffer`, `Uint8Array`, `Blob`, or `File`.

### From Document Object (Sync)

Create an agent from a pre-parsed Document model object. This is synchronous and useful when you already have a parsed document:

```
import { createEmptyDocument } from '@eigenpal/docx-js-editor/headless';
 
const doc = createEmptyDocument();
const agent = DocumentAgent.fromDocument(doc);
```

**Sources:** [AGENTS_README.md257-265](AGENTS_README.md?plain=1#L257-L265)

---

## Reading Operations

All reading methods are non-mutating and return information about the document's current state.

### Text Extraction

|Method|Return Type|Description|
|---|---|---|
|`getText()`|`string`|Full document plain text with newlines between paragraphs|
|`getFormattedText()`|`FormattedSegment[]`|Text segments with formatting metadata for each run|

The `FormattedSegment` type includes:

```
interface FormattedSegment {
  text: string;
  formatting?: TextFormatting;
}
```

### Template Variables

|Method|Return Type|Description|
|---|---|---|
|`getVariables()`|`string[]`|All template variable names found (e.g., `['name', 'date']`)|

Variables are detected by the docxtemplater syntax: `{variableName}`, `{#loop}`, `{/loop}`, etc.

### Document Statistics

|Method|Return Type|Description|
|---|---|---|
|`getPageCount()`|`number`|Estimated page count (~500 words per page)|
|`getWordCount()`|`number`|Total words in document body|
|`getCharacterCount(includeSpaces?)`|`number`|Total characters, optionally including spaces|
|`getParagraphCount()`|`number`|Total paragraphs in document body|
|`getTableCount()`|`number`|Total tables in document body|

### Styles and Structure

|Method|Return Type|Description|
|---|---|---|
|`getStyles()`|`StyleInfo[]`|Available named styles with id, name, and type|
|`getDocument()`|`Document`|Raw Document model object (see [Document Model](docx-editor/2.2-document-model))|

**Sources:** [AGENTS_README.md268-280](AGENTS_README.md?plain=1#L268-L280)

---

## Writing Operations (Immutability Pattern)

All writing operations return a **new** `DocumentAgent` instance. The original agent is never modified. This enables safe method chaining and functional composition:

```
const original = await DocumentAgent.fromBuffer(buffer);
 
const modified = original
  .insertText({ paragraphIndex: 0, offset: 0 }, 'Hello ')
  .applyFormatting(
    { start: { paragraphIndex: 0, offset: 0 }, end: { paragraphIndex: 0, offset: 5 } },
    { bold: true }
  )
  .insertParagraphBreak({ paragraphIndex: 0, offset: 6 });
 
// original is unchanged
console.log(original.getText()); // Original text
console.log(modified.getText()); // 'Hello ' + original text
```

**Immutability Pattern Diagram**

### Text Operations

|Method|Parameters|Description|
|---|---|---|
|`insertText(position, text, options?)`|`Position, string, InsertOptions?`|Insert text at position|
|`replaceRange(range, text, options?)`|`Range, string, InsertOptions?`|Replace text in range|
|`deleteRange(range)`|`Range`|Delete text in range|

The `options` parameter supports:

```
interface InsertOptions {
  formatting?: TextFormatting;
  preserveFormatting?: boolean;
}
```

### Formatting Operations

|Method|Parameters|Description|
|---|---|---|
|`applyFormatting(range, formatting)`|`Range, TextFormatting`|Apply character formatting to range|
|`applyParagraphFormatting(paragraphIndex, formatting)`|`number, ParagraphFormatting`|Apply paragraph-level formatting|
|`applyStyle(paragraphIndex, styleId)`|`number, string`|Apply named style to paragraph|

Example formatting:

```
const formatted = agent.applyFormatting(
  { start: { paragraphIndex: 0, offset: 0 }, end: { paragraphIndex: 0, offset: 10 } },
  {
    bold: true,
    italic: true,
    fontSize: 24, // 12pt (half-points)
    fontFamily: 'Calibri',
    color: { type: 'rgb', value: 'FF0000' }
  }
);
```

### Structural Operations

|Method|Parameters|Description|
|---|---|---|
|`insertTable(position, rows, cols, options?)`|`Position, number, number, TableOptions?`|Insert table|
|`insertImage(position, src, options?)`|`Position, string, ImageOptions?`|Insert image|
|`insertHyperlink(range, url, options?)`|`Range, string, HyperlinkOptions?`|Convert range to hyperlink|
|`removeHyperlink(range)`|`Range`|Remove hyperlink from range|
|`insertParagraphBreak(position)`|`Position`|Insert paragraph break|
|`mergeParagraphs(startParagraphIndex, count)`|`number, number`|Merge consecutive paragraphs|

**Sources:** [AGENTS_README.md283-334](AGENTS_README.md?plain=1#L283-L334)

---

## Position and Range System

The coordinate system for specifying locations in the document uses zero-indexed paragraph numbers and character offsets within paragraphs.

### Position Type

```
interface Position {
  paragraphIndex: number; // 0-indexed paragraph in document.body.content
  offset: number;         // Character offset within paragraph's text
}

```

Example positions:

- `{ paragraphIndex: 0, offset: 0 }` - Beginning of first paragraph
- `{ paragraphIndex: 2, offset: 10 }` - 11th character of third paragraph

### Range Type

```
interface Range {  start: Position;  end: Position;}
```

Ranges can span multiple paragraphs:

```
const range = {
  start: { paragraphIndex: 1, offset: 5 },
  end: { paragraphIndex: 3, offset: 20 }
};
```

**Position System Diagram**

**Sources:** [AGENTS_README.md343-354](AGENTS_README.md?plain=1#L343-L354)

---

## Template Variable Processing

`DocumentAgent` integrates with docxtemplater for template variable substitution. Variables are accumulated in pending state and applied atomically.

### Setting Variables

```
// Set individual variables
const withVars = agent
  .setVariable('name', 'Jane Doe')
  .setVariable('date', '2025-01-15')
  .setVariable('amount', '1234.56');
 
// Or set multiple at once
const withVars = agent.setVariables({
  name: 'Jane Doe',
  date: '2025-01-15',
  amount: '1234.56'
});
```

### Applying Variables

Variable substitution is asynchronous because it uses docxtemplater internally:

```
const filled = await withVars.applyVariables();
```

This returns a new `DocumentAgent` with all pending variables resolved in the document.

### Detecting Variables

Before filling, you can detect what variables are present:

```
const vars = agent.getVariables();
// Returns: ['name', 'date', 'amount', 'items.name', 'items.price', ...]
```

**Template Variable Flow**

**Sources:** [AGENTS_README.md324-333](AGENTS_README.md?plain=1#L324-L333)

---

## Exporting Documents

After manipulating a document, export it back to DOCX format for saving or transmission.

### Export to ArrayBuffer

```
const buffer: ArrayBuffer = await agent.toBuffer();
```

The buffer can be:

- Written to disk in Node.js: `fs.writeFileSync('output.docx', Buffer.from(buffer))`
- Sent over HTTP
- Stored in a database

### Export to Blob

```
const blob: Blob = await agent.toBlob();
```

Blobs are useful for browser downloads:

```
const url = URL.createObjectURL(blob);
const a = document.createElement('a');
a.href = url;
a.download = 'document.docx';
a.click();
URL.revokeObjectURL(url);
```

Both export methods serialize the Document model to OOXML XML, repack the DOCX ZIP structure, and maintain all relationships (images, hyperlinks, headers/footers). See [Serialization & Repacking](docx-editor/7.3-serialization-and-repacking) for details on the serialization process.

**Sources:** [AGENTS_README.md336-340](AGENTS_README.md?plain=1#L336-L340)

---

## Integration with Editor Components

`DocumentAgent` can be obtained from a `DocxEditor` component instance to bridge UI editing with programmatic manipulation:

```
const editorRef = useRef<DocxEditorRef>(null);
 
// Later, get the agent
const agent = editorRef.current?.getAgent();
if (agent) {
  const text = agent.getText();
  const modified = agent.insertText({ paragraphIndex: 0, offset: 0 }, 'Prefix: ');
  // modified is independent of the editor's state
}
```

The agent returned is a snapshot at the time of the call. Subsequent editor changes do not affect the returned agent instance.

**Integration Points Diagram**

**Sources:** [AGENTS_README.md207-209](AGENTS_README.md?plain=1#L207-L209)

---

## Use Cases

### Server-Side Document Generation

Generate documents from templates in Node.js without a browser:

```
import { DocumentAgent } from '@eigenpal/docx-js-editor/headless';
import fs from 'fs';
 
const templateBuffer = fs.readFileSync('template.docx');
const agent = await DocumentAgent.fromBuffer(templateBuffer);
 
const filled = await agent
  .setVariables({
    customerName: 'Acme Corp',
    invoiceNumber: 'INV-2025-001',
    date: new Date().toLocaleDateString(),
    items: [
      { name: 'Widget A', quantity: 10, price: 25.00 },
      { name: 'Widget B', quantity: 5, price: 50.00 }
    ]
  })
  .applyVariables();
 
const output = await filled.toBuffer();
fs.writeFileSync('invoice.docx', Buffer.from(output));
```

### Document Analysis and Metadata Extraction

Extract statistics and content without rendering:

```
const agent = await DocumentAgent.fromBuffer(buffer);
 
const stats = {
  words: agent.getWordCount(),
  characters: agent.getCharacterCount(true),
  paragraphs: agent.getParagraphCount(),
  pages: agent.getPageCount(),
  tables: agent.getTableCount(),
  variables: agent.getVariables(),
  styles: agent.getStyles()
};
 
const text = agent.getText();
const sentiment = analyzeSentiment(text); // Your analysis function
```

### Automated Document Editing

Batch process documents with consistent transformations:

```
async function addWatermark(buffer: ArrayBuffer): Promise<ArrayBuffer> {
  const agent = await DocumentAgent.fromBuffer(buffer);
  
  const modified = agent.insertText(
    { paragraphIndex: 0, offset: 0 },
    '[DRAFT - CONFIDENTIAL]\n\n',
    {
      formatting: {
        color: { type: 'rgb', value: 'FF0000' },
        bold: true,
        fontSize: 28 // 14pt
      }
    }
  );
  
  return await modified.toBuffer();
}
```

### AI Agent Integration

Provide structured document access for LLM-based agents:

```
async function aiDocumentReview(buffer: ArrayBuffer, prompt: string) {
  const agent = await DocumentAgent.fromBuffer(buffer);
  
  const context = {
    text: agent.getText(),
    formattedSegments: agent.getFormattedText(),
    statistics: {
      words: agent.getWordCount(),
      paragraphs: agent.getParagraphCount()
    },
    variables: agent.getVariables(),
    styles: agent.getStyles()
  };
  
  const response = await callLLM(prompt, context);
  
  // Apply suggested edits
  let modified = agent;
  for (const edit of response.edits) {
    modified = modified.replaceRange(edit.range, edit.newText);
  }
  
  return await modified.toBuffer();
}
```

For specialized AI agent capabilities like document review with inline comments, see [Agent API (@eigenpal/docx-editor-agents)](docx-editor/8.2-agent-api-\(@eigenpaldocx-editor-agents\)).

**Sources:** [AGENTS_README.md249-256](AGENTS_README.md?plain=1#L249-L256)

---

## Error Handling

`DocumentAgent` operations can throw errors in several scenarios:

|Error Scenario|When It Occurs|Handling Strategy|
|---|---|---|
|Invalid buffer|`fromBuffer()` receives corrupted or non-DOCX data|Catch and validate file format before calling|
|Invalid position|Position references non-existent paragraph or offset beyond text length|Validate with `getParagraphCount()` and check paragraph text length|
|Invalid range|Range start > end or spans invalid positions|Ensure `start.paragraphIndex <= end.paragraphIndex` and offsets are valid|
|Template syntax error|`applyVariables()` encounters malformed docxtemplater syntax|Use `getVariables()` to validate before applying|
|Export failure|Serialization fails due to corrupted document state|Ensure document modifications were successful before exporting|

Example error handling:

```
try {
  const agent = await DocumentAgent.fromBuffer(buffer);
  const modified = agent.insertText({ paragraphIndex: 0, offset: 0 }, 'Hello');
  const output = await modified.toBuffer();
} catch (error) {
  if (error.message.includes('invalid position')) {
    console.error('Position out of bounds');
  } else if (error.message.includes('parse')) {
    console.error('Invalid DOCX file');
  } else {
    console.error('Unexpected error:', error);
  }
}
```

**Sources:** [AGENTS_README.md927-929](AGENTS_README.md?plain=1#L927-L929)

---

## Performance Considerations

### Memory Usage

Each `DocumentAgent` instance holds a complete Document model in memory. When chaining operations, intermediate agents can be garbage-collected once no longer referenced:

```
// Each operation creates a new agent, but only 'final' is kept
const final = agent
  .insertText(pos1, 'text1') // Intermediate agent can be GC'd
  .insertText(pos2, 'text2') // Intermediate agent can be GC'd
  .applyFormatting(range, formatting); // Only this result is retained
```

### Parsing and Serialization

- `fromBuffer()` is I/O-bound: unzipping and XML parsing take ~100-500ms for typical documents
- `toBuffer()` / `toBlob()` require serialization and ZIP repacking: ~50-300ms
- Cache parsed agents when processing the same document multiple times

### Large Documents

For documents with thousands of paragraphs:

- Position lookups are O(1) by paragraph index
- Text extraction (`getText()`) is O(n) where n = total characters
- Range operations that span many paragraphs are O(m) where m = paragraphs in range

**Sources:** [AGENTS_README.md272-278](AGENTS_README.md?plain=1#L272-L278)


### On this page

- [Headless API (DocumentAgent)](docx-editor/8.1-headless-api-\(documentagent\)#headless-api-documentagent)
- [Purpose and Scope](docx-editor/8.1-headless-api-\(documentagent\)#purpose-and-scope)
- [Package and Import](docx-editor/8.1-headless-api-\(documentagent\)#package-and-import)
- [DocumentAgent Class Overview](docx-editor/8.1-headless-api-\(documentagent\)#documentagent-class-overview)
- [Creating DocumentAgent Instances](docx-editor/8.1-headless-api-\(documentagent\)#creating-documentagent-instances)
- [From DOCX Buffer (Async)](docx-editor/8.1-headless-api-\(documentagent\)#from-docx-buffer-async)
- [From Document Object (Sync)](docx-editor/8.1-headless-api-\(documentagent\)#from-document-object-sync)
- [Reading Operations](docx-editor/8.1-headless-api-\(documentagent\)#reading-operations)
- [Text Extraction](docx-editor/8.1-headless-api-\(documentagent\)#text-extraction)
- [Template Variables](docx-editor/8.1-headless-api-\(documentagent\)#template-variables)
- [Document Statistics](docx-editor/8.1-headless-api-\(documentagent\)#document-statistics)
- [Styles and Structure](docx-editor/8.1-headless-api-\(documentagent\)#styles-and-structure)
- [Writing Operations (Immutability Pattern)](docx-editor/8.1-headless-api-\(documentagent\)#writing-operations-immutability-pattern)
- [Text Operations](docx-editor/8.1-headless-api-\(documentagent\)#text-operations)
- [Formatting Operations](docx-editor/8.1-headless-api-\(documentagent\)#formatting-operations)
- [Structural Operations](docx-editor/8.1-headless-api-\(documentagent\)#structural-operations)
- [Position and Range System](docx-editor/8.1-headless-api-\(documentagent\)#position-and-range-system)
- [Position Type](docx-editor/8.1-headless-api-\(documentagent\)#position-type)
- [Range Type](docx-editor/8.1-headless-api-\(documentagent\)#range-type)
- [Template Variable Processing](docx-editor/8.1-headless-api-\(documentagent\)#template-variable-processing)
- [Setting Variables](docx-editor/8.1-headless-api-\(documentagent\)#setting-variables)
- [Applying Variables](docx-editor/8.1-headless-api-\(documentagent\)#applying-variables)
- [Detecting Variables](docx-editor/8.1-headless-api-\(documentagent\)#detecting-variables)
- [Exporting Documents](docx-editor/8.1-headless-api-\(documentagent\)#exporting-documents)
- [Export to ArrayBuffer](docx-editor/8.1-headless-api-\(documentagent\)#export-to-arraybuffer)
- [Export to Blob](docx-editor/8.1-headless-api-\(documentagent\)#export-to-blob)
- [Integration with Editor Components](docx-editor/8.1-headless-api-\(documentagent\)#integration-with-editor-components)
- [Use Cases](docx-editor/8.1-headless-api-\(documentagent\)#use-cases)
- [Server-Side Document Generation](docx-editor/8.1-headless-api-\(documentagent\)#server-side-document-generation)
- [Document Analysis and Metadata Extraction](docx-editor/8.1-headless-api-\(documentagent\)#document-analysis-and-metadata-extraction)
- [Automated Document Editing](docx-editor/8.1-headless-api-\(documentagent\)#automated-document-editing)
- [AI Agent Integration](docx-editor/8.1-headless-api-\(documentagent\)#ai-agent-integration)
- [Error Handling](docx-editor/8.1-headless-api-\(documentagent\)#error-handling)
- [Performance Considerations](docx-editor/8.1-headless-api-\(documentagent\)#performance-considerations)
- [Memory Usage](docx-editor/8.1-headless-api-\(documentagent\)#memory-usage)
- [Parsing and Serialization](docx-editor/8.1-headless-api-\(documentagent\)#parsing-and-serialization)
- [Large Documents](docx-editor/8.1-headless-api-\(documentagent\)#large-documents)


---

# 8.2 Agent Api
# Agent API (@eigenpal/docx-editor-agents)

Relevant source files

- [](README.md?plain=1)
- [](config.json)
- [](hAGENTS_README.md?plain=1)
- [](hexamples/astro/src/components/Editor.tsx)
- [](hexamples/plugins/docxtemplater/src/App.tsx)
- [](hexamples/remix/app/components/Editor.tsx)
- [](hpackages/agent-use/CHANGELOG.md?plain=1)
- [](hpackages/agent-use/package.json)
- [](hpackages/agent-use/tsup.config.ts)
- [](hpackages/core/package.json)
- [](hpackages/react/CHANGELOG.md?plain=1)
- [](hpackages/vue/package.json)
- [](hsrc/main.tsx)

## Purpose and Scope

The `@eigenpal/docx-editor-agents` package provides a specialized API designed for AI agents to perform document review tasks on DOCX files. While the headless `DocumentAgent` API (see [Headless API (DocumentAgent)](docx-editor/8.1-headless-api-\(documentagent\))) is optimized for general programmatic document manipulation, this package focuses specifically on review workflows: reading documents, adding comments, proposing tracked changes, and accepting/rejecting modifications. It is particularly suited for legal and contract review automation.

This page documents the architecture, exports, and integration patterns for the agent API. For general document manipulation, see [Headless API (DocumentAgent)](docx-editor/8.1-headless-api-\(documentagent\)). For template variable processing, see [Template Processing](docx-editor/8.3-template-processing).

## Package Architecture

The `@eigenpal/docx-editor-agents` package is structured as a lightweight layer on top of `@eigenpal/docx-core`, providing two distinct entry points for different integration scenarios.

**Diagram: Agent API Package Structure**

Sources: [packages/agent-use/package.json1-59](hpackages/agent-use/package.json#L1-L59)

### Export Structure

The package provides two distinct exports configured in the package manifest:

|Export Path|Module Type|Purpose|
|---|---|---|
|`@eigenpal/docx-editor-agents`|Main API|Standalone agent operations for document review|
|`@eigenpal/docx-editor-agents/bridge`|Bridge module|Integration with live editor instances|

Sources: [packages/agent-use/package.json9-26](hpackages/agent-use/package.json#L9-L26)

### Build Configuration

The package is built using `tsup` with dual format output (CommonJS and ESM), type declarations, and tree-shaking enabled:

**Diagram: Build Pipeline for Agent API**

The build configuration excludes ProseMirror dependencies as externals, indicating that the agent API provides a higher-level abstraction over the editor's internal state management.

Sources: [packages/agent-use/tsup.config.ts1-15](hpackages/agent-use/tsup.config.ts#L1-L15)

## Core Design Principles

The agent API is designed around three key principles that differentiate it from the general-purpose `DocumentAgent`:

### 1. Review-Centric Operations

The API focuses specifically on document review workflows rather than general editing:

- **Reading**: Extract document content for analysis
- **Commenting**: Add threaded comments at specific locations
- **Proposing Changes**: Insert tracked changes (insertions/deletions)
- **Change Management**: Accept or reject tracked changes

### 2. Legal/Contract Focus

Keywords in the package manifest indicate optimization for legal document workflows:

- Contract review automation
- Clause analysis and annotation
- Redlining and change tracking
- Multi-party review coordination

Sources: [packages/agent-use/package.json39-48](hpackages/agent-use/package.json#L39-L48)

### 3. AI Agent Integration

The API is designed to be consumed by AI coding agents (Claude Code, Cursor, Copilot) and LLM-based document review systems, with:

- Simplified method signatures optimized for tool-use patterns
- Natural language-friendly operation semantics
- Structured output formats suitable for LLM context windows

## Integration Patterns

The dual-export structure enables two distinct integration patterns:

**Diagram: Two Integration Patterns for Agent API**

### Standalone Pattern

The main export (`@eigenpal/docx-editor-agents`) is used for batch processing scenarios where an agent analyzes documents independently:

```
import { /* Agent API classes */ } from '@eigenpal/docx-editor-agents';
 
// Agent loads document, performs review, outputs modified document
// No live editor instance required

```

### Bridge Pattern

The bridge module (`@eigenpal/docx-editor-agents/bridge`) enables real-time integration with a live `DocxEditor` instance, allowing agents to interact with documents while users are editing:

```
import { /* Bridge classes */ } from '@eigenpal/docx-editor-agents/bridge';
 
// Bridge connects to live editor
// Agent can observe changes, add comments in real-time
// User sees agent feedback instantly
Sources: 
packages/agent-use/package.json
15-19
```

Sources: [packages/agent-use/package.json15-19](hpackages/agent-use/package.json#L15-L19)

## Relationship to Other APIs

The agent API sits in a specific position within the editor's API ecosystem:

**Diagram: Agent API in the API Ecosystem**

|API|Primary Use Case|Environment|Peer Dependency|
|---|---|---|---|
|`DocxEditor` (React)|Interactive editing UI|Browser|`react`, `react-dom`|
|`@eigenpal/docx-editor-agents`|AI-driven document review|Node.js or Browser|`@eigenpal/docx-core`|
|`DocumentAgent` (headless)|General programmatic manipulation|Node.js or Browser|`@eigenpal/docx-core`|
|`@eigenpal/docx-core`|Low-level parsing/serialization|Any|None|

Sources: [packages/agent-use/package.json36-38](hpackages/agent-use/package.json#L36-L38) [packages/core/package.json1-92](hpackages/core/package.json#L1-L92)

## Versioning and Release Coordination

The agent API package is tightly coupled with the main React editor package in the release process:

**Diagram: Versioning Strategy for Agent API**

The changesets configuration specifies that `@eigenpal/docx-js-editor` and `@eigenpal/docx-editor-agents` maintain synchronized version numbers, ensuring compatibility between the editor and agent review capabilities.

Sources: [.changeset/config.json1-11](config.json#L1-L11)

## Use Cases and Applications

The agent API is optimized for specific document review scenarios:

### Legal Document Review

- **Contract Analysis**: AI agents analyze contracts, flag clauses, suggest modifications
- **Redlining**: Automated generation of tracked changes for proposed edits
- **Multi-party Review**: Coordination of comments from multiple reviewing agents

### Compliance and Quality Assurance

- **Policy Compliance**: Agents verify document adherence to style guides or legal requirements
- **Consistency Checking**: Identify inconsistent terminology or formatting
- **Automated Proofreading**: Suggest corrections via tracked changes

### Workflow Automation

- **Batch Review**: Process multiple documents with standardized review logic
- **Template Validation**: Verify that documents match required templates
- **Change Approval**: Programmatically accept/reject tracked changes based on rules

Sources: [packages/agent-use/package.json39-48](hpackages/agent-use/package.json#L39-L48)

## Comparison with DocumentAgent

While both APIs enable programmatic document manipulation, they serve different purposes:

|Feature|`@eigenpal/docx-editor-agents`|`DocumentAgent` (headless)|
|---|---|---|
|**Primary Focus**|Document review workflows|General document manipulation|
|**Key Operations**|Comment, track changes, accept/reject|Insert, delete, format, restructure|
|**Typical User**|AI review agents, legal automation|Document generation scripts, conversion tools|
|**Integration**|Standalone + editor bridge|Standalone only|
|**API Design**|Review-centric methods|Generic editing methods|
|**Documented In**|This page (8.2)|[Headless API (DocumentAgent)](docx-editor/8.1-headless-api-\(documentagent\))|

Both APIs share the same underlying `@eigenpal/docx-core` dependency and can interoperate on the same document model.

Sources: [packages/agent-use/package.json1-59](hpackages/agent-use/package.json#L1-L59) [packages/core/package.json1-92](hpackages/core/package.json#L1-L92)

## Package Metadata

The agent API package is published to npm with the following configuration:

- **Package Name**: `@eigenpal/docx-editor-agents`
- **Current Version**: `0.0.28`
- **License**: AGPL-3.0-or-later
- **Repository**: `https://github.com/eigenpal/docx-editor`
- **Directory**: `packages/agent-use`
- **Access**: Public

Sources: [packages/agent-use/package.json1-59](hpackages/agent-use/package.json#L1-L59) [packages/agent-use/CHANGELOG.md1-8](hpackages/agent-use/CHANGELOG.md?plain=1#L1-L8)


### On this page

- [Agent API (@eigenpal/docx-editor-agents)](docx-editor/8.2-agent-api-\(@eigenpaldocx-editor-agents\)#agent-api-eigenpaldocx-editor-agents)
- [Purpose and Scope](docx-editor/8.2-agent-api-\(@eigenpaldocx-editor-agents\)#purpose-and-scope)
- [Package Architecture](docx-editor/8.2-agent-api-\(@eigenpaldocx-editor-agents\)#package-architecture)
- [Export Structure](docx-editor/8.2-agent-api-\(@eigenpaldocx-editor-agents\)#export-structure)
- [Build Configuration](docx-editor/8.2-agent-api-\(@eigenpaldocx-editor-agents\)#build-configuration)
- [Core Design Principles](docx-editor/8.2-agent-api-\(@eigenpaldocx-editor-agents\)#core-design-principles)
- [1. Review-Centric Operations](docx-editor/8.2-agent-api-\(@eigenpaldocx-editor-agents\)#1-review-centric-operations)
- [2. Legal/Contract Focus](docx-editor/8.2-agent-api-\(@eigenpaldocx-editor-agents\)#2-legalcontract-focus)
- [3. AI Agent Integration](docx-editor/8.2-agent-api-\(@eigenpaldocx-editor-agents\)#3-ai-agent-integration)
- [Integration Patterns](docx-editor/8.2-agent-api-\(@eigenpaldocx-editor-agents\)#integration-patterns)
- [Standalone Pattern](docx-editor/8.2-agent-api-\(@eigenpaldocx-editor-agents\)#standalone-pattern)
- [Bridge Pattern](docx-editor/8.2-agent-api-\(@eigenpaldocx-editor-agents\)#bridge-pattern)
- [Relationship to Other APIs](docx-editor/8.2-agent-api-\(@eigenpaldocx-editor-agents\)#relationship-to-other-apis)
- [Versioning and Release Coordination](docx-editor/8.2-agent-api-\(@eigenpaldocx-editor-agents\)#versioning-and-release-coordination)
- [Use Cases and Applications](docx-editor/8.2-agent-api-\(@eigenpaldocx-editor-agents\)#use-cases-and-applications)
- [Legal Document Review](docx-editor/8.2-agent-api-\(@eigenpaldocx-editor-agents\)#legal-document-review)
- [Compliance and Quality Assurance](docx-editor/8.2-agent-api-\(@eigenpaldocx-editor-agents\)#compliance-and-quality-assurance)
- [Workflow Automation](docx-editor/8.2-agent-api-\(@eigenpaldocx-editor-agents\)#workflow-automation)
- [Comparison with DocumentAgent](docx-editor/8.2-agent-api-\(@eigenpaldocx-editor-agents\)#comparison-with-documentagent)
- [Package Metadata](docx-editor/8.2-agent-api-\(@eigenpaldocx-editor-agents\)#package-metadata)


---

# 8.3 Template Processing
# Template Processing

Relevant source files

- [](AGENTS_README.md?plain=1)
- [](examples/astro/src/components/Editor.tsx)
- [](examples/plugins/docxtemplater/src/App.tsx)
- [](examples/remix/app/components/Editor.tsx)
- [](src/main.tsx)

## Purpose and Scope

This document covers the template variable substitution system built into the docx-editor. The system uses [docxtemplater](https://docxtemplater.com/) internally to enable dynamic document generation through placeholder variables like `{name}`, `{date}`, and complex constructs like loops and conditionals.

Template processing allows you to:

- Define placeholder variables in DOCX documents using `{variable}` syntax
- Substitute variables programmatically with actual values
- Support loops and conditional sections
- Validate template syntax before processing
- Edit templates with visual feedback using the template plugin

For programmatic document manipulation beyond templates, see [Headless API (DocumentAgent)](docx-editor/8.1-headless-api-\(documentagent\)). For rendering templates in a React UI, see [DocxEditor Component](docx-editor/5.1-docxeditor-component).

**Sources:** [AGENTS_README.md358-391](AGENTS_README.md?plain=1#L358-L391)

---

## Architecture Overview

The template processing system operates at three levels: standalone functions for one-shot processing, DocumentAgent methods for programmatic workflows, and a React plugin for interactive template editing.

### Template Processing Architecture

**Sources:** [AGENTS_README.md358-391](AGENTS_README.md?plain=1#L358-L391) [examples/plugins/docxtemplater/src/App.tsx1-318](examples/plugins/docxtemplater/src/App.tsx#L1-L318)

---

## Template Variable Syntax

Template variables follow docxtemplater syntax conventions. The system recognizes three primary constructs: simple variables, loops, and conditionals.

### Simple Variables

Simple variables use single curly braces:

```
Dear {name},
Thank you for your order on {date}.
Your total is ${total}.
Best regards,
{company.name}
```

Variables support nested object notation using dot syntax (e.g., `{company.name}`, `{user.email}`).

### Loops

Loop syntax iterates over arrays:

```
{#items}
  • {items.name} - ${items.price} x {items.quantity}
{/items}

```

The `{#items}` tag opens the loop, and `{/items}` closes it. Inside the loop, use the array name as a prefix (e.g., `{items.name}`) to access properties of each item.

### Conditionals

Conditional sections display content only when a variable is truthy:

```
{#hasDiscount}
Discount applied: {discountPercent}%
{/hasDiscount}
```

Conditionals use the same `{#variable}...{/variable}` syntax as loops. The distinction is determined by the data type: arrays trigger loops, booleans/truthy values trigger conditionals.

### Supported Data Types

|Data Type|Example Variable|Example Value|Result|
|---|---|---|---|
|String|`{name}`|`"Jane Doe"`|Jane Doe|
|Number|`{total}`|`150.50`|150.50|
|Boolean|`{#hasDiscount}`|`true`|Shows section|
|Array|`{#items}`|`[{name: "A"}]`|Loops over array|
|Object|`{company.name}`|`{company: {name: "Acme"}}`|Acme|
|Null/Undefined|`{missing}`|`undefined`|Empty string|

**Sources:** [examples/plugins/docxtemplater/src/App.tsx11-100](examples/plugins/docxtemplater/src/App.tsx#L11-L100) [AGENTS_README.md358-391](AGENTS_README.md?plain=1#L358-L391)

---

## Standalone Processing Functions

The package exports five functions for template processing without requiring a full editor instance.

### Function Reference

```
import {
  processTemplate,
  processTemplateDetailed,
  processTemplateAsBlob,
  getTemplateTags,
  validateTemplate,
} from '@eigenpal/docx-js-editor';
```

### `processTemplate()`

Performs simple template substitution and returns the processed document as an `ArrayBuffer`.

```
function processTemplate(
  templateBuffer: ArrayBuffer,
  variables: Record<string, any>
): ArrayBuffer
```

**Usage Example:**

```
const templateBuffer = await fetch('/invoice-template.docx')
  .then(r => r.arrayBuffer());
 
const result = processTemplate(templateBuffer, {
  name: 'Jane Doe',
  company: 'Acme Corp',
  date: '2025-01-15',
  total: 1500.00
});
 
// Save to file
const blob = new Blob([result], {
  type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
});
```

### `processTemplateDetailed()`

Returns detailed metadata about the processing operation alongside the result buffer.

```
interface ProcessTemplateResult {
  buffer: ArrayBuffer;
  replacedVariables: string[];
  unreplacedVariables: string[];
  warnings: string[];
}
 
function processTemplateDetailed(
  templateBuffer: ArrayBuffer,
  variables: Record<string, any>
): ProcessTemplateResult
```

**Usage Example:**

```
const result = processTemplateDetailed(templateBuffer, variables);
 
console.log('Replaced:', result.replacedVariables);
// ['name', 'company', 'date', 'total']
 
console.log('Not found:', result.unreplacedVariables);
// ['optional_field']
 
console.log('Warnings:', result.warnings);
// ['Variable "items" is an array with 0 elements']

```

### `processTemplateAsBlob()`

Convenience function that returns a `Blob` directly for immediate download or upload.

```
function processTemplateAsBlob(
  templateBuffer: ArrayBuffer,
  variables: Record<string, any>
): Blob

```

**Usage Example:**

```
const blob = processTemplateAsBlob(templateBuffer, variables);
const url = URL.createObjectURL(blob);
const a = document.createElement('a');
a.href = url;
a.download = 'invoice.docx';
a.click();
URL.revokeObjectURL(url);
```

### `getTemplateTags()`

Extracts all template variable names from a document without processing.

```
function getTemplateTags(
  templateBuffer: ArrayBuffer
): string[]
```

**Usage Example:**

```
const tags = getTemplateTags(templateBuffer);
console.log(tags);
// ['name', 'company', 'date', 'items', 'total']
 
// Use to create a form for variable input
const form = tags.map(tag => ({
  label: tag,
  value: ''
}));
```

### `validateTemplate()`

Validates template syntax and returns detailed error information.

```
interface TemplateValidationResult {
  valid: boolean;
  errors: string[];
  tags: string[];
}
 
function validateTemplate(
  templateBuffer: ArrayBuffer
): TemplateValidationResult
```

**Usage Example:**

```
const validation = validateTemplate(templateBuffer);
 
if (!validation.valid) {
  console.error('Template has errors:');
  validation.errors.forEach(err => console.error(err));
  // ['Unclosed tag at position 42: {name']
  // ['Unknown tag type: {%name}']
}
 
console.log('Found variables:', validation.tags);
```

**Sources:** [AGENTS_README.md358-391](AGENTS_README.md?plain=1#L358-L391)

---

## DocumentAgent Template Methods

The `DocumentAgent` class provides an immutable API for template operations, allowing you to stage variables and apply them as part of a larger document manipulation workflow.

### Template Processing Flow

### Method Reference

#### `getVariables()`

Returns an array of all template variable names found in the document.

```
agent.getVariables(): string[]
```

**Example:**

```
const agent = await DocumentAgent.fromBuffer(templateBuffer);
const vars = agent.getVariables();
console.log(vars);
// ['name', 'date', 'items', 'total']
```

#### `setVariable()`

Stages a single variable for replacement. Returns a new `DocumentAgent` instance with the variable staged. Does not immediately apply the variable.

```
agent.setVariable(key: string, value: any): DocumentAgent
```

**Example:**

```
const agent2 = agent
  .setVariable('name', 'Jane Doe')
  .setVariable('date', '2025-01-15');
```

#### `setVariables()`

Stages multiple variables at once. Returns a new `DocumentAgent` instance.

```
agent.setVariables(variables: Record<string, any>): DocumentAgent
```

**Example:**

```
const agent2 = agent.setVariables({
  name: 'Jane Doe',
  date: '2025-01-15',
  items: [
    { name: 'Widget', price: 10.00, quantity: 2 },
    { name: 'Gadget', price: 15.00, quantity: 1 }
  ],
  total: 35.00
});
```

#### `applyVariables()`

Applies all staged variables using docxtemplater. This is an async operation that returns a new `DocumentAgent` with variables replaced.

```
async agent.applyVariables(): Promise<DocumentAgent>
```

**Example:**

```
const finalAgent = await agent
  .setVariable('name', 'Jane Doe')
  .setVariable('company', 'Acme Corp')
  .applyVariables();
 
const buffer = await finalAgent.toBuffer();
```

### Immutable Workflow Pattern

All `DocumentAgent` methods return new instances, enabling functional composition:

```
const result = await DocumentAgent.fromBuffer(templateBuffer)
  .then(agent => agent.setVariables({
    name: 'Jane Doe',
    company: 'Acme Corp',
    date: new Date().toISOString().split('T')[0]
  }))
  .then(agent => agent.applyVariables())
  .then(agent => agent.toBuffer());
```

**Sources:** [AGENTS_README.md323-335](AGENTS_README.md?plain=1#L323-L335)

---

## Template Plugin

The `templatePlugin` provides interactive template editing capabilities in the React editor component, including syntax highlighting and a variable annotation panel.

### Plugin Architecture

### Usage

Import and register the plugin with `PluginHost`:

```
import {
  DocxEditor,
  PluginHost,
  templatePlugin,
  createEmptyDocument
} from '@eigenpal/docx-js-editor';
 
function App() {
  return (
    <PluginHost plugins={[templatePlugin]}>
      <DocxEditor
        document={createEmptyDocument()}
        showToolbar={true}
      />
    </PluginHost>
  );
}
```

### Plugin Features

|Feature|Description|
|---|---|
|**Syntax Highlighting**|Visual distinction for `{variable}` tags in the editor|
|**Variable Panel**|Right sidebar listing all detected template variables|
|**Variable Count**|Real-time count of unique variables|
|**Click Navigation**|Click variables in panel to scroll to their location|
|**Loop/Conditional Detection**|Identifies `{#loop}` and `{/loop}` blocks|
|**Error Highlighting**|Shows syntax errors (unclosed tags, invalid syntax)|

### Creating a Template Document with the Plugin

The plugin works with any document containing template variables. You can create a template programmatically or load an existing one:

```
function createTemplateDocument(): Document {
  const doc = createEmptyDocument();
  const body = doc.package.document;
 
  if (body.content.length > 0 && body.content[0].type === 'paragraph') {
    body.content[0].content = [{
      type: 'run',
      content: [{ type: 'text', text: 'Dear {name},' }]
    }];
  }
 
  body.content.push(
    { type: 'paragraph', content: [], formatting: {} },
    {
      type: 'paragraph',
      content: [{
        type: 'run',
        content: [{ type: 'text', text: 'Thank you for your order.' }]
      }],
      formatting: {}
    },
    {
      type: 'paragraph',
      content: [{
        type: 'run',
        content: [{ type: 'text', text: 'Total: ${total}' }]
      }],
      formatting: {}
    }
  );
 
  return doc;
}
 
function App() {
  const [document] = useState(() => createTemplateDocument());
  
  return (
    <PluginHost plugins={[templatePlugin]}>
      <DocxEditor document={document} />
    </PluginHost>
  );
}
```

**Sources:** [examples/plugins/docxtemplater/src/App.tsx1-318](examples/plugins/docxtemplater/src/App.tsx#L1-L318) [AGENTS_README.md467-487](AGENTS_README.md?plain=1#L467-L487)

---

## Template Validation and Error Handling

Template processing can fail for several reasons. Understanding common errors enables robust error handling.

### Common Template Errors

|Error Type|Cause|Example|Solution|
|---|---|---|---|
|**Unclosed Tag**|Missing closing brace|`{name`|Add closing `}`|
|**Unmatched Loop**|Loop opened but not closed|`{#items}` without `{/items}`|Add closing tag|
|**Split Variable**|Word splits `{var}` across XML runs|`{n` `ame}`|Use `validateTemplate()` to detect|
|**Invalid Syntax**|Unknown tag format|`{%name}`|Use docxtemplater syntax|
|**Type Mismatch**|Treating array as string|Loop on non-array|Check data types|
|**Missing Variable**|Variable not provided|`{missing}` in template|Provide value or handle empty|

### Validation Workflow

### Error Handling Example

```
async function processTemplateWithValidation(
  templateBuffer: ArrayBuffer,
  variables: Record<string, any>
): Promise<ArrayBuffer> {
  // Step 1: Validate template syntax
  const validation = validateTemplate(templateBuffer);
  
  if (!validation.valid) {
    throw new Error(
      `Template validation failed:\n${validation.errors.join('\n')}`
    );
  }
  
  // Step 2: Check all required variables are provided
  const missing = validation.tags.filter(tag => !(tag in variables));
  if (missing.length > 0) {
    console.warn(`Missing variables: ${missing.join(', ')}`);
  }
  
  // Step 3: Process with detailed result
  const result = processTemplateDetailed(templateBuffer, variables);
  
  // Step 4: Log warnings
  if (result.warnings.length > 0) {
    console.warn('Template processing warnings:');
    result.warnings.forEach(w => console.warn(`  - ${w}`));
  }
  
  // Step 5: Log success metrics
  console.log(`Replaced ${result.replacedVariables.length} variables`);
  if (result.unreplacedVariables.length > 0) {
    console.warn(
      `Unreplaced: ${result.unreplacedVariables.join(', ')}`
    );
  }
  
  return result.buffer;
}
```

### Split Variable Detection

Microsoft Word sometimes splits `{variable}` across multiple XML runs, making it invisible to docxtemplater. Use `getTemplateTags()` to verify:

```
const expectedTags = ['name', 'date', 'total'];
const foundTags = getTemplateTags(templateBuffer);
 
const missing = expectedTags.filter(tag => !foundTags.includes(tag));
if (missing.length > 0) {
  console.error(
    'These variables may be split across XML runs:',
    missing
  );
  console.error(
    'To fix: retype the variable manually in Word without formatting.'
  );
}

```

**Sources:** [AGENTS_README.md924-929](AGENTS_README.md?plain=1#L924-L929)

---

## Integration Examples

### Server-Side Template Processing (Node.js)

Process templates in Node.js without React dependencies:

```
import { DocumentAgent } from '@eigenpal/docx-js-editor/headless';
import { readFileSync, writeFileSync } from 'fs';
 
async function generateInvoice(invoiceData: any) {
  // Load template
  const templateBuffer = readFileSync('./invoice-template.docx');
  
  // Create agent and apply variables
  const agent = await DocumentAgent.fromBuffer(templateBuffer);
  const processed = await agent
    .setVariables({
      invoiceNumber: invoiceData.invoiceNumber,
      date: new Date().toISOString().split('T')[0],
      customerName: invoiceData.customer.name,
      items: invoiceData.items,
      subtotal: invoiceData.subtotal,
      tax: invoiceData.tax,
      total: invoiceData.total
    })
    .applyVariables();
  
  // Save result
  const buffer = await processed.toBuffer();
  writeFileSync('./invoice-output.docx', Buffer.from(buffer));
}
```

### Batch Processing

Process multiple documents with the same template:

```
async function batchProcess(
  templateBuffer: ArrayBuffer,
  dataArray: Array<Record<string, any>>
): Promise<Blob[]> {
  return Promise.all(
    dataArray.map(async (data) => {
      const agent = await DocumentAgent.fromBuffer(templateBuffer);
      const processed = await agent
        .setVariables(data)
        .applyVariables();
      return processed.toBlob();
    })
  );
}
 
// Usage
const results = await batchProcess(templateBuffer, [
  { name: 'Customer A', total: 100 },
  { name: 'Customer B', total: 200 },
  { name: 'Customer C', total: 300 }
]);
```

### Dynamic Template Editor

Build a UI for uploading templates and filling variables:

```
import { useState, useCallback } from 'react';
import { 
  DocxEditor, 
  PluginHost, 
  templatePlugin,
  processTemplate,
  getTemplateTags
} from '@eigenpal/docx-js-editor';
 
function TemplateEditor() {
  const [templateBuffer, setTemplateBuffer] = useState<ArrayBuffer | null>(null);
  const [variables, setVariables] = useState<Record<string, string>>({});
  const [tags, setTags] = useState<string[]>([]);
 
  const handleTemplateUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      
      const buffer = await file.arrayBuffer();
      setTemplateBuffer(buffer);
      
      // Extract variables
      const foundTags = getTemplateTags(buffer);
      setTags(foundTags);
      
      // Initialize variable form
      const initialVars: Record<string, string> = {};
      foundTags.forEach(tag => { initialVars[tag] = ''; });
      setVariables(initialVars);
    },
    []
  );
 
  const handleProcess = useCallback(async () => {
    if (!templateBuffer) return;
    
    const result = processTemplate(templateBuffer, variables);
    
    const blob = new Blob([result], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'processed.docx';
    a.click();
    URL.revokeObjectURL(url);
  }, [templateBuffer, variables]);
 
  return (
    <div style={{ display: 'flex', height: '100vh' }}>
      <div style={{ width: 300, padding: 20, borderRight: '1px solid #ccc' }}>
        <h2>Variables</h2>
        <input type="file" accept=".docx" onChange={handleTemplateUpload} />
        {tags.map(tag => (
          <div key={tag} style={{ marginTop: 10 }}>
            <label>{tag}</label>
            <input
              type="text"
              value={variables[tag] || ''}
              onChange={(e) => 
                setVariables(v => ({ ...v, [tag]: e.target.value }))
              }
              style={{ width: '100%', marginTop: 4 }}
            />
          </div>
        ))}
        <button onClick={handleProcess} style={{ marginTop: 20 }}>
          Process & Download
        </button>
      </div>
      
      <div style={{ flex: 1 }}>
        {templateBuffer && (
          <PluginHost plugins={[templatePlugin]}>
            <DocxEditor
              documentBuffer={templateBuffer}
              showToolbar={true}
            />
          </PluginHost>
        )}
      </div>
    </div>
  );
}
```

### API Endpoint for Template Processing

Express.js endpoint that accepts template and data:

```
import express from 'express';
import { DocumentAgent } from '@eigenpal/docx-js-editor/headless';
import multer from 'multer';
 
const app = express();
const upload = multer({ storage: multer.memoryStorage() });
 
app.post('/api/process-template', 
  upload.single('template'), 
  async (req, res) => {
    try {
      const templateBuffer = req.file?.buffer;
      const variables = JSON.parse(req.body.variables);
      
      if (!templateBuffer) {
        return res.status(400).json({ error: 'No template file' });
      }
      
      const agent = await DocumentAgent.fromBuffer(templateBuffer);
      const processed = await agent
        .setVariables(variables)
        .applyVariables();
      
      const buffer = await processed.toBuffer();
      
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      );
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="processed.docx"'
      );
      res.send(Buffer.from(buffer));
      
    } catch (error) {
      console.error('Template processing error:', error);
      res.status(500).json({ 
        error: 'Template processing failed',
        message: error.message 
      });
    }
  }
);
```

**Sources:** [AGENTS_README.md358-391](AGENTS_README.md?plain=1#L358-L391) [AGENTS_README.md257-355](AGENTS_README.md?plain=1#L257-L355) [examples/plugins/docxtemplater/src/App.tsx1-318](examples/plugins/docxtemplater/src/App.tsx#L1-L318)


### On this page

- [Template Processing](docx-editor/8.3-template-processing#template-processing)
- [Purpose and Scope](docx-editor/8.3-template-processing#purpose-and-scope)
- [Architecture Overview](docx-editor/8.3-template-processing#architecture-overview)
- [Template Processing Architecture](docx-editor/8.3-template-processing#template-processing-architecture)
- [Template Variable Syntax](docx-editor/8.3-template-processing#template-variable-syntax)
- [Simple Variables](docx-editor/8.3-template-processing#simple-variables)
- [Loops](docx-editor/8.3-template-processing#loops)
- [Conditionals](docx-editor/8.3-template-processing#conditionals)
- [Supported Data Types](docx-editor/8.3-template-processing#supported-data-types)
- [Standalone Processing Functions](docx-editor/8.3-template-processing#standalone-processing-functions)
- [Function Reference](docx-editor/8.3-template-processing#function-reference)
- [`processTemplate()`](docx-editor/8.3-template-processing#processtemplate)
- [`processTemplateDetailed()`](docx-editor/8.3-template-processing#processtemplatedetailed)
- [`processTemplateAsBlob()`](docx-editor/8.3-template-processing#processtemplateasblob)
- [`getTemplateTags()`](docx-editor/8.3-template-processing#gettemplatetags)
- [`validateTemplate()`](docx-editor/8.3-template-processing#validatetemplate)
- [DocumentAgent Template Methods](docx-editor/8.3-template-processing#documentagent-template-methods)
- [Template Processing Flow](docx-editor/8.3-template-processing#template-processing-flow)
- [Method Reference](docx-editor/8.3-template-processing#method-reference)
- [`getVariables()`](docx-editor/8.3-template-processing#getvariables)
- [`setVariable()`](docx-editor/8.3-template-processing#setvariable)
- [`setVariables()`](docx-editor/8.3-template-processing#setvariables)
- [`applyVariables()`](docx-editor/8.3-template-processing#applyvariables)
- [Immutable Workflow Pattern](docx-editor/8.3-template-processing#immutable-workflow-pattern)
- [Template Plugin](docx-editor/8.3-template-processing#template-plugin)
- [Plugin Architecture](docx-editor/8.3-template-processing#plugin-architecture)
- [Usage](docx-editor/8.3-template-processing#usage)
- [Plugin Features](docx-editor/8.3-template-processing#plugin-features)
- [Creating a Template Document with the Plugin](docx-editor/8.3-template-processing#creating-a-template-document-with-the-plugin)
- [Template Validation and Error Handling](docx-editor/8.3-template-processing#template-validation-and-error-handling)
- [Common Template Errors](docx-editor/8.3-template-processing#common-template-errors)
- [Validation Workflow](docx-editor/8.3-template-processing#validation-workflow)
- [Error Handling Example](docx-editor/8.3-template-processing#error-handling-example)
- [Split Variable Detection](docx-editor/8.3-template-processing#split-variable-detection)
- [Integration Examples](docx-editor/8.3-template-processing#integration-examples)
- [Server-Side Template Processing (Node.js)](docx-editor/8.3-template-processing#server-side-template-processing-nodejs)
- [Batch Processing](docx-editor/8.3-template-processing#batch-processing)
- [Dynamic Template Editor](docx-editor/8.3-template-processing#dynamic-template-editor)
- [API Endpoint for Template Processing](docx-editor/8.3-template-processing#api-endpoint-for-template-processing)


---

# 8.4 Rendering Api
# Rendering API

Relevant source files

- [](AGENTS_README.md?plain=1)
- [](examples/astro/src/components/Editor.tsx)
- [](examples/plugins/docxtemplater/src/App.tsx)
- [](examples/remix/app/components/Editor.tsx)
- [](src/main.tsx)

## Purpose and Scope

This page documents the imperative rendering API (`renderAsync`) for embedding the DOCX editor in non-React environments or scenarios requiring programmatic lifecycle control. The `renderAsync` function creates and mounts an editor instance to a DOM container without using React components.

For React applications, see [DocxEditor Component](docx-editor/5.1-docxeditor-component). For headless document manipulation without UI, see [Headless API (DocumentAgent)](docx-editor/8.1-headless-api-\(documentagent\)).

---

## Overview

The rendering API provides an imperative interface to the editor that can be used in:

- **Non-React frameworks** — Vue, Angular, Svelte, vanilla JavaScript
- **Dynamic rendering scenarios** — Server-side rendering, lazy loading, conditional mounting
- **Programmatic control** — Fine-grained lifecycle management, multiple editor instances

The API exposes the same dual rendering architecture used by the React component: a hidden ProseMirror instance for editing state and a visible layout painter for WYSIWYG rendering.

**Sources:** [AGENTS_README.md222-246](AGENTS_README.md?plain=1#L222-L246)

---

## API Signature

### renderAsync Function

```
function renderAsync(
  input: ArrayBuffer | Document | null,
  container: HTMLElement,
  options?: RenderOptions
): Promise<EditorHandle>
```

#### Parameters

|Parameter|Type|Description|
|---|---|---|
|`input`|`ArrayBuffer \| Document \| null`|DOCX file buffer, pre-parsed Document object, or `null` for blank document|
|`container`|`HTMLElement`|DOM element to mount the editor into|
|`options`|`RenderOptions`|Configuration options (see below)|

#### RenderOptions

```
interface RenderOptions {
  author?: string;              // Author name for comments/track changes (default: 'User')
  readOnly?: boolean;           // Disable editing (default: false)
  showToolbar?: boolean;        // Show formatting toolbar (default: true)
  showRuler?: boolean;          // Show horizontal/vertical rulers (default: false)
  showZoomControl?: boolean;    // Show zoom controls (default: true)
  showPrintButton?: boolean;    // Show print button (default: true)
  initialZoom?: number;         // Initial zoom level, 1.0 = 100% (default: 1.0)
  onChange?: (doc: Document) => void;          // Called on document change
  onSave?: (buffer: ArrayBuffer) => void;      // Called on save
  onError?: (error: Error) => void;            // Called on error
  onFontsLoaded?: () => void;                  // Called when fonts loaded
}
```

**Sources:** [AGENTS_README.md222-246](AGENTS_README.md?plain=1#L222-L246)

---

## EditorHandle Interface

The `renderAsync` function returns a promise that resolves to an `EditorHandle` object providing methods to control the editor instance.

```
interface EditorHandle {
  save(): Promise<Blob | null>;
  getDocument(): Document | null;
  setZoom(zoom: number): void;
  getZoom(): number;
  focus(): void;
  getCurrentPage(): number;
  getTotalPages(): number;
  scrollToPage(pageNumber: number): void;
  destroy(): void;
}
```

### Methods

|Method|Return Type|Description|
|---|---|---|
|`save()`|`Promise<Blob \| null>`|Serialize current document state to DOCX `Blob`|
|`getDocument()`|`Document \| null`|Get current document model object|
|`setZoom(zoom)`|`void`|Set zoom level (1.0 = 100%, 1.5 = 150%)|
|`getZoom()`|`number`|Get current zoom level|
|`focus()`|`void`|Focus the editor|
|`getCurrentPage()`|`number`|Get current page number (1-indexed)|
|`getTotalPages()`|`number`|Get total page count|
|`scrollToPage(pageNumber)`|`void`|Scroll to specific page (1-indexed)|
|`destroy()`|`void`|Unmount editor and clean up resources|

**Sources:** [AGENTS_README.md239-245](AGENTS_README.md?plain=1#L239-L245)

---

## Architecture

The rendering API creates the same dual-rendering system used by the React component but exposes it through an imperative interface.

### System Architecture

**Rendering API creates and controls editor instance imperatively without React component wrapper**

**Sources:** [AGENTS_README.md222-246](AGENTS_README.md?plain=1#L222-L246)

---

## Lifecycle Management

### Component Lifecycle

**Editor lifecycle from creation through editing to cleanup**

The imperative API requires explicit lifecycle management:

1. **Creation** — Call `renderAsync()` to create and mount editor
2. **Usage** — Interact via `EditorHandle` methods
3. **Cleanup** — Call `destroy()` to prevent memory leaks

**Sources:** [AGENTS_README.md239-245](AGENTS_README.md?plain=1#L239-L245)

---

## Usage Examples

### Basic Usage

```
import { renderAsync } from '@eigenpal/docx-js-editor';
import '@eigenpal/docx-js-editor/styles.css';
 
const container = document.getElementById('editor')!;
const fileBuffer = await fetch('/template.docx').then(r => r.arrayBuffer());
 
const handle = await renderAsync(fileBuffer, container, {
  showToolbar: true,
  initialZoom: 1.0,
  onChange: (doc) => console.log('Document changed'),
});
 
// Later: save the document
const blob = await handle.save();
if (blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'document.docx';
  a.click();
  URL.revokeObjectURL(url);
}
 
// Cleanup when done
handle.destroy();
```

**Sources:** [AGENTS_README.md226-245](AGENTS_README.md?plain=1#L226-L245)

---

### Vue Integration

The rendering API is the recommended approach for Vue applications:

```
<template>
  <div ref="editorContainer" style="height: 100vh" />
</template>
 
<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
 
const editorContainer = ref(null);
let handle = null;
 
onMounted(async () => {
  const { renderAsync } = await import('@eigenpal/docx-js-editor');
  await import('@eigenpal/docx-js-editor/styles.css');
  
  const buffer = await fetch('/template.docx').then(r => r.arrayBuffer());
  
  handle = await renderAsync(buffer, editorContainer.value, {
    showToolbar: true,
    showRuler: true,
    onChange: (doc) => console.log('Changed'),
    onError: (error) => console.error('Error:', error),
  });
});
 
onUnmounted(() => {
  handle?.destroy();
});
</script>
```

**Sources:** [AGENTS_README.md779-799](AGENTS_README.md?plain=1#L779-L799)

---

### Angular Integration

```
import { Component, ElementRef, ViewChild, OnInit, OnDestroy } from '@angular/core';
import { renderAsync, type EditorHandle } from '@eigenpal/docx-js-editor';
import '@eigenpal/docx-js-editor/styles.css';
 
@Component({
  selector: 'app-docx-editor',
  template: '<div #editorContainer style="height: 100vh"></div>',
})
export class DocxEditorComponent implements OnInit, OnDestroy {
  @ViewChild('editorContainer', { static: true }) container!: ElementRef;
  private handle: EditorHandle | null = null;
 
  async ngOnInit() {
    const buffer = await fetch('/template.docx').then(r => r.arrayBuffer());
    this.handle = await renderAsync(buffer, this.container.nativeElement, {
      showToolbar: true,
      onChange: (doc) => this.onDocumentChange(doc),
    });
  }
 
  ngOnDestroy() {
    this.handle?.destroy();
  }
 
  async save() {
    const blob = await this.handle?.save();
    // Handle blob download...
  }
 
  private onDocumentChange(doc: Document) {
    console.log('Document changed');
  }
}
```

**Sources:** [AGENTS_README.md222-246](AGENTS_README.md?plain=1#L222-L246)

---

### Vanilla JavaScript

```
import { renderAsync } from '@eigenpal/docx-js-editor';
import '@eigenpal/docx-js-editor/styles.css';
 
async function initEditor() {
  const container = document.getElementById('editor');
  const buffer = await fetch('/template.docx').then(r => r.arrayBuffer());
  
  const handle = await renderAsync(buffer, container, {
    showToolbar: true,
    showZoomControl: true,
    onChange: (doc) => {
      console.log('Document changed');
    },
  });
  
  // Add save button
  document.getElementById('save-btn').addEventListener('click', async () => {
    const blob = await handle.save();
    if (blob) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'document.docx';
      a.click();
      URL.revokeObjectURL(url);
    }
  });
  
  // Zoom controls
  document.getElementById('zoom-in').addEventListener('click', () => {
    const current = handle.getZoom();
    handle.setZoom(current + 0.1);
  });
  
  document.getElementById('zoom-out').addEventListener('click', () => {
    const current = handle.getZoom();
    handle.setZoom(Math.max(0.1, current - 0.1));
  });
  
  // Cleanup on page unload
  window.addEventListener('beforeunload', () => {
    handle.destroy();
  });
}
 
initEditor();

```

**Sources:** [AGENTS_README.md222-246](AGENTS_README.md?plain=1#L222-L246)

---

### Multiple Editor Instances

```
import { renderAsync } from '@eigenpal/docx-js-editor';
 
const handles: EditorHandle[] = [];
 
async function createEditorInstance(containerId: string, documentUrl: string) {
  const container = document.getElementById(containerId);
  if (!container) return;
  
  const buffer = await fetch(documentUrl).then(r => r.arrayBuffer());
  const handle = await renderAsync(buffer, container, {
    showToolbar: true,
    initialZoom: 0.75,
  });
  
  handles.push(handle);
  return handle;
}
 
// Create multiple instances
await createEditorInstance('editor-1', '/doc1.docx');
await createEditorInstance('editor-2', '/doc2.docx');
await createEditorInstance('editor-3', '/doc3.docx');
 
// Cleanup all instances
function cleanupAll() {
  handles.forEach(handle => handle.destroy());
  handles.length = 0;
}
 
window.addEventListener('beforeunload', cleanupAll);
```

**Sources:** [AGENTS_README.md222-246](AGENTS_README.md?plain=1#L222-L246)

---

## Input Types

The `renderAsync` function accepts multiple input types for flexibility:

### ArrayBuffer Input

```
const buffer = await fetch('/document.docx').then(r => r.arrayBuffer());
const handle = await renderAsync(buffer, container);
```

### File Input

```
const fileInput = document.getElementById('file-input') as HTMLInputElement;
fileInput.addEventListener('change', async (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  
  const buffer = await file.arrayBuffer();
  const handle = await renderAsync(buffer, container);
});
```

### Document Object

```
import { createEmptyDocument } from '@eigenpal/docx-js-editor';
 
const doc = createEmptyDocument();
const handle = await renderAsync(doc, container);
```

### Null for Blank Document

```
const handle = await renderAsync(null, container, {
  showToolbar: true,
});
```

**Sources:** [AGENTS_README.md222-246](AGENTS_README.md?plain=1#L222-L246)

---

## Relationship to React Component

The React `DocxEditor` component is built on top of the same imperative rendering API. The component provides React-specific features like props, ref methods, and lifecycle integration.

### API Mapping

**React component wraps imperative API with React lifecycle and state management**

|React Component|Imperative API|Description|
|---|---|---|
|`<DocxEditor documentBuffer={...} />`|`renderAsync(buffer, container)`|Initialize with document|
|`editorRef.current.save()`|`handle.save()`|Save document|
|`editorRef.current.setZoom(1.5)`|`handle.setZoom(1.5)`|Set zoom level|
|`editorRef.current.focus()`|`handle.focus()`|Focus editor|
|Component unmount|`handle.destroy()`|Cleanup|

**Sources:** [AGENTS_README.md56-221](AGENTS_README.md?plain=1#L56-L221)

---

## CSS Requirements

The rendering API requires the editor's CSS to be imported:

```
import '@eigenpal/docx-js-editor/styles.css';
```

This stylesheet contains:

- Editor layout styles (`.ep-root` scoped)
- Toolbar component styles
- Page rendering styles
- Dialog and modal styles

The CSS is scoped under `.ep-root` to prevent conflicts with application styles. The container element automatically receives this class when the editor is mounted.

**Sources:** [AGENTS_README.md52](AGENTS_README.md?plain=1#L52-L52)

---

## Error Handling

The rendering API provides error handling through the `onError` callback:

```
const handle = await renderAsync(buffer, container, {
  onError: (error) => {
    console.error('Editor error:', error);
    // Show error UI
    showErrorNotification(error.message);
  },
});
```

Common error scenarios:

- Invalid DOCX file format
- Corrupted ZIP structure
- Missing required document parts
- Font loading failures

The `renderAsync` function itself can also reject the promise if initialization fails:

```
try {
  const handle = await renderAsync(buffer, container);
} catch (error) {
  console.error('Failed to initialize editor:', error);
}
```

**Sources:** [AGENTS_README.md222-246](AGENTS_README.md?plain=1#L222-L246)

---

## Performance Considerations

### Lazy Loading

For applications with multiple potential editor instances, lazy load the editor module:

```
async function loadEditor(container: HTMLElement, buffer: ArrayBuffer) {
  const { renderAsync } = await import('@eigenpal/docx-js-editor');
  await import('@eigenpal/docx-js-editor/styles.css');
  return renderAsync(buffer, container);
}

```

### Memory Management

Always call `destroy()` to prevent memory leaks:

```
// Component lifecycle
const handle = await renderAsync(buffer, container);
 
// When done (e.g., route change, modal close)
handle.destroy();

```

### Multiple Instances

Each editor instance maintains its own ProseMirror state and layout cache. For many instances:

```
const handles = new Map<string, EditorHandle>();
 
async function createInstance(id: string, buffer: ArrayBuffer) {
  const container = document.getElementById(`editor-${id}`);
  const handle = await renderAsync(buffer, container);
  handles.set(id, handle);
}
 
function destroyInstance(id: string) {
  const handle = handles.get(id);
  if (handle) {
    handle.destroy();
    handles.delete(id);
  }
}
 
// Cleanup all on page unload
window.addEventListener('beforeunload', () => {
  handles.forEach(handle => handle.destroy());
});
```

**Sources:** [AGENTS_README.md222-246](AGENTS_README.md?plain=1#L222-L246)

---

## Comparison with Alternatives

|Approach|Use Case|Pros|Cons|
|---|---|---|---|
|**Imperative API**|Non-React frameworks, dynamic scenarios|Framework-agnostic, fine-grained control|Manual lifecycle management|
|**React Component**|React applications|Automatic lifecycle, React integration|React dependency required|
|**Headless API**|Server-side, automation, no UI|No DOM dependency, lightweight|No editing UI, read-only rendering|

**Sources:** [AGENTS_README.md14-16](AGENTS_README.md?plain=1#L14-L16) [AGENTS_README.md222-246](AGENTS_README.md?plain=1#L222-L246)

---

## Advanced Usage

### Custom Container Styling

The editor is mounted into the provided container and fills it completely. Style the container to control editor dimensions:

```
const container = document.getElementById('editor');
container.style.height = '600px';
container.style.border = '1px solid #ccc';
container.style.backgroundColor = '#f5f5f5';
 
const handle = await renderAsync(buffer, container);
```

### Dynamic Reconfiguration

To change editor options after initialization, destroy and recreate:

```
let handle = await renderAsync(buffer, container, { showToolbar: true });
 
// Later: switch to read-only mode
handle.destroy();
handle = await renderAsync(buffer, container, { 
  showToolbar: false,
  readOnly: true,
});
```

### Integration with State Management

```
import { renderAsync } from '@eigenpal/docx-js-editor';
import { store } from './store';
 
const handle = await renderAsync(buffer, container, {
  onChange: (doc) => {
    // Update external state
    store.dispatch({
      type: 'DOCUMENT_CHANGED',
      payload: doc,
    });
  },
  onError: (error) => {
    store.dispatch({
      type: 'EDITOR_ERROR',
      payload: error,
    });
  },
});
 
// Subscribe to external state changes
store.subscribe(() => {
  const state = store.getState();
  if (state.zoom !== handle.getZoom()) {
    handle.setZoom(state.zoom);
  }
});
```

**Sources:** [AGENTS_README.md222-246](AGENTS_README.md?plain=1#L222-L246)

### On this page

- [Rendering API](docx-editor/8.4-rendering-api#rendering-api)
- [Purpose and Scope](docx-editor/8.4-rendering-api#purpose-and-scope)
- [Overview](docx-editor/8.4-rendering-api#overview)
- [API Signature](docx-editor/8.4-rendering-api#api-signature)
- [renderAsync Function](docx-editor/8.4-rendering-api#renderasync-function)
- [Parameters](docx-editor/8.4-rendering-api#parameters)
- [RenderOptions](docx-editor/8.4-rendering-api#renderoptions)
- [EditorHandle Interface](docx-editor/8.4-rendering-api#editorhandle-interface)
- [Methods](docx-editor/8.4-rendering-api#methods)
- [Architecture](docx-editor/8.4-rendering-api#architecture)
- [System Architecture](docx-editor/8.4-rendering-api#system-architecture)
- [Lifecycle Management](docx-editor/8.4-rendering-api#lifecycle-management)
- [Component Lifecycle](docx-editor/8.4-rendering-api#component-lifecycle)
- [Usage Examples](docx-editor/8.4-rendering-api#usage-examples)
- [Basic Usage](docx-editor/8.4-rendering-api#basic-usage)
- [Vue Integration](docx-editor/8.4-rendering-api#vue-integration)
- [Angular Integration](docx-editor/8.4-rendering-api#angular-integration)
- [Vanilla JavaScript](docx-editor/8.4-rendering-api#vanilla-javascript)
- [Multiple Editor Instances](docx-editor/8.4-rendering-api#multiple-editor-instances)
- [Input Types](docx-editor/8.4-rendering-api#input-types)
- [ArrayBuffer Input](docx-editor/8.4-rendering-api#arraybuffer-input)
- [File Input](docx-editor/8.4-rendering-api#file-input)
- [Document Object](docx-editor/8.4-rendering-api#document-object)
- [Null for Blank Document](docx-editor/8.4-rendering-api#null-for-blank-document)
- [Relationship to React Component](docx-editor/8.4-rendering-api#relationship-to-react-component)
- [API Mapping](docx-editor/8.4-rendering-api#api-mapping)
- [CSS Requirements](docx-editor/8.4-rendering-api#css-requirements)
- [Error Handling](docx-editor/8.4-rendering-api#error-handling)
- [Performance Considerations](docx-editor/8.4-rendering-api#performance-considerations)
- [Lazy Loading](docx-editor/8.4-rendering-api#lazy-loading)
- [Memory Management](docx-editor/8.4-rendering-api#memory-management)
- [Multiple Instances](docx-editor/8.4-rendering-api#multiple-instances)
- [Comparison with Alternatives](docx-editor/8.4-rendering-api#comparison-with-alternatives)
- [Advanced Usage](docx-editor/8.4-rendering-api#advanced-usage)
- [Custom Container Styling](docx-editor/8.4-rendering-api#custom-container-styling)
- [Dynamic Reconfiguration](docx-editor/8.4-rendering-api#dynamic-reconfiguration)
- [Integration with State Management](docx-editor/8.4-rendering-api#integration-with-state-management)



---

# 8 Api Reference
# API Reference

Relevant source files

- [](README.md?plain=1)
- [](config.json)
- [](AGENTS_README.md?plain=1)
- [](examples/astro/src/components/Editor.tsx)
- [](examples/plugins/docxtemplater/src/App.tsx)
- [](examples/remix/app/components/Editor.tsx)
- [](packages/agent-use/CHANGELOG.md?plain=1)
- [](packages/agent-use/package.json)
- [](packages/agent-use/tsup.config.ts)
- [](packages/core/package.json)
- [](packages/react/CHANGELOG.md?plain=1)
- [](packages/vue/package.json)
- [](src/main.tsx)

This page documents the programmatic APIs for working with DOCX documents in code. These APIs enable document manipulation, template processing, and rendering without requiring the React component system.

For information about the React component API, see [DocxEditor Component](docx-editor/5.1-docxeditor-component). For details about the plugin system, see [Plugin System](docx-editor/6-plugin-system).

## Overview

The editor provides four primary API surfaces for programmatic document manipulation:

|API Surface|Import Path|Environment|Primary Use Case|
|---|---|---|---|
|**DocumentAgent**|`@eigenpal/docx-js-editor/headless` or `@eigenpal/docx-core/headless`|Node.js or Browser|Headless document manipulation with immutable operations|
|**Agent API**|`@eigenpal/docx-editor-agents`|Node.js or Browser|AI agent-friendly API for document review and commenting|
|**Template Processing**|`@eigenpal/docx-js-editor`|Browser|Variable substitution using docxtemplater|
|**Rendering API**|`@eigenpal/docx-js-editor`|Browser|Imperative editor rendering without React|

**Sources:** [AGENTS_README.md1-56](AGENTS_README.md?plain=1#L1-L56) [packages/core/package.json1-92](packages/core/package.json#L1-L92) [packages/agent-use/package.json1-60](packages/agent-use/package.json#L1-L60)

## API Architecture

The APIs are layered, with each building on the core document model and parsing infrastructure:

**Sources:** [AGENTS_README.md248-355](AGENTS_README.md?plain=1#L248-L355) [packages/core/package.json10-48](packages/core/package.json#L10-L48)

## DocumentAgent (Headless API)

The `DocumentAgent` class provides a high-level, immutable API for programmatic document manipulation. Every write operation returns a new `DocumentAgent` instance, preserving functional programming patterns.

### Creating Agents

The `DocumentAgent.fromBuffer()` method asynchronously parses a DOCX file, while `DocumentAgent.fromDocument()` synchronously wraps a pre-parsed `Document` object:

|Method|Signature|Description|
|---|---|---|
|`fromBuffer`|`(buffer: ArrayBuffer \| Uint8Array) => Promise<DocumentAgent>`|Parse DOCX and create agent|
|`fromDocument`|`(document: Document) => DocumentAgent`|Wrap existing Document model|

**Sources:** [AGENTS_README.md256-265](AGENTS_README.md?plain=1#L256-L265)

### Read Operations

|Category|Method|Return Type|Description|
|---|---|---|---|
|**Text**|`getText()`|`string`|Plain text content of entire document|
||`getFormattedText()`|`TextSegment[]`|Array of `{ text, formatting }` segments|
|**Templates**|`getVariables()`|`string[]`|Template variable names found (e.g., `['name', 'date']`)|
|**Styles**|`getStyles()`|`StyleInfo[]`|Available paragraph and character styles|
|**Statistics**|`getPageCount()`|`number`|Estimated page count (~500 words/page)|
||`getWordCount()`|`number`|Total words in document|
||`getCharacterCount(includeSpaces?)`|`number`|Total characters|
||`getParagraphCount()`|`number`|Total paragraphs in body|
||`getTableCount()`|`number`|Total tables in body|
|**Model**|`getDocument()`|`Document`|Raw Document model object|

**Sources:** [AGENTS_README.md268-281](AGENTS_README.md?plain=1#L268-L281)

### Write Operations

All write methods return a new `DocumentAgent` instance. Operations use `Position` and `Range` objects for addressing content:

```
interface Position {
  paragraphIndex: number;  // 0-indexed paragraph in document body
  offset: number;          // Character offset within paragraph text
}
 
interface Range {
  start: Position;
  end: Position;
}
```

|Category|Method|Parameters|Returns|
|---|---|---|---|
|**Text**|`insertText`|`position: Position, text: string, options?: TextOptions`|`DocumentAgent`|
||`replaceRange`|`range: Range, text: string, options?: TextOptions`|`DocumentAgent`|
||`deleteRange`|`range: Range`|`DocumentAgent`|
|**Formatting**|`applyFormatting`|`range: Range, formatting: TextFormatting`|`DocumentAgent`|
||`applyParagraphFormatting`|`paragraphIndex: number, formatting: ParagraphFormatting`|`DocumentAgent`|
||`applyStyle`|`paragraphIndex: number, styleId: string`|`DocumentAgent`|
|**Structure**|`insertTable`|`position: Position, rows: number, cols: number, options?: TableOptions`|`DocumentAgent`|
||`insertImage`|`position: Position, src: string, options?: ImageOptions`|`DocumentAgent`|
||`insertHyperlink`|`range: Range, url: string, options?: HyperlinkOptions`|`DocumentAgent`|
||`removeHyperlink`|`range: Range`|`DocumentAgent`|
||`insertParagraphBreak`|`position: Position`|`DocumentAgent`|
||`mergeParagraphs`|`startParagraphIndex: number, count: number`|`DocumentAgent`|

**Sources:** [AGENTS_README.md283-336](AGENTS_README.md?plain=1#L283-L336)

### Template Variable Operations

Template methods stage variable values and then apply them asynchronously using docxtemplater:

|Method|Signature|Description|
|---|---|---|
|`setVariable`|`(key: string, value: any) => DocumentAgent`|Stage a single variable value|
|`setVariables`|`(vars: Record<string, any>) => DocumentAgent`|Stage multiple variable values|
|`applyVariables`|`() => Promise<DocumentAgent>`|Apply all staged variables using docxtemplater|

**Sources:** [AGENTS_README.md325-334](AGENTS_README.md?plain=1#L325-L334)

### Export Operations

|Method|Return Type|Description|
|---|---|---|
|`toBuffer()`|`Promise<ArrayBuffer>`|Serialize document to DOCX ArrayBuffer|
|`toBlob()`|`Promise<Blob>`|Serialize document to DOCX Blob|

**Sources:** [AGENTS_README.md338-340](AGENTS_README.md?plain=1#L338-L340)

## Agent API (@eigenpal/docx-editor-agents)

The `@eigenpal/docx-editor-agents` package provides a specialized API designed for AI agents to review documents, add comments, and manage tracked changes. This package is separate from the main editor and can be used independently.

### Package Structure

The package exports two entry points:

- Main export (`@eigenpal/docx-editor-agents`): Core agent API for document review
- Bridge export (`@eigenpal/docx-editor-agents/bridge`): Integration layer for connecting agents to the UI

**Sources:** [packages/agent-use/package.json1-60](packages/agent-use/package.json#L1-L60) [packages/agent-use/tsup.config.ts1-16](packages/agent-use/tsup.config.ts#L1-L16)

### Agent Workflow

The Agent API is designed for AI-assisted document review workflows:

The API enables agents to:

1. Read structured document content
2. Add threaded comments to specific text ranges
3. Propose tracked changes with attribution
4. Accept or reject existing tracked changes

**Sources:** [packages/agent-use/package.json2-5](packages/agent-use/package.json#L2-L5) [AGENTS_README.md1-6](AGENTS_README.md?plain=1#L1-L6)

## Template Processing

Template processing enables variable substitution in DOCX documents using the docxtemplater library. Templates use `{variable}` syntax for simple substitution and support loops and conditionals.

### Template Processing Pipeline

**Sources:** [AGENTS_README.md359-391](AGENTS_README.md?plain=1#L359-L391) [packages/core/package.json60-62](packages/core/package.json#L60-L62)

### Template Functions

|Function|Signature|Description|
|---|---|---|
|`processTemplate`|`(buffer: ArrayBuffer, vars: Record<string, any>) => ArrayBuffer`|Simple substitution, returns processed DOCX|
|`processTemplateDetailed`|`(buffer: ArrayBuffer, vars: Record<string, any>) => ProcessingResult`|Returns `{ buffer, replacedVariables, unreplacedVariables, warnings }`|
|`processTemplateAsBlob`|`(buffer: ArrayBuffer, vars: Record<string, any>) => Blob`|Returns Blob for download|
|`getTemplateTags`|`(buffer: ArrayBuffer) => string[]`|Extract all `{variable}` names from template|
|`validateTemplate`|`(buffer: ArrayBuffer) => ValidationResult`|Returns `{ valid, errors, tags }`|

### Template Syntax

Templates support docxtemplater syntax:

|Pattern|Description|Example|
|---|---|---|
|`{variable}`|Simple substitution|`{name}` → `Jane Doe`|
|`{#items}...{/items}`|Loop over array|`{#items}{name}{/items}`|
|`{#condition}...{/condition}`|Conditional section|`{#hasDiscount}Discount: {discount}%{/hasDiscount}`|
|`{items.property}`|Nested property access|`{items.price}`|

**Sources:** [AGENTS_README.md362-391](AGENTS_README.md?plain=1#L362-L391) [examples/plugins/docxtemplater/src/App.tsx11-100](examples/plugins/docxtemplater/src/App.tsx#L11-L100)

### Template Plugin

The `templatePlugin` provides syntax highlighting and UI for template variables:

The plugin highlights `{variable}` syntax in the editor and displays a panel listing all detected variables.

**Sources:** [AGENTS_README.md467-487](AGENTS_README.md?plain=1#L467-L487) [examples/plugins/docxtemplater/src/App.tsx1-319](examples/plugins/docxtemplater/src/App.tsx#L1-L319)

## Rendering API (renderAsync)

The `renderAsync` function provides imperative editor rendering for non-React applications or when programmatic control is needed.

### Rendering Architecture

**Sources:** [AGENTS_README.md223-246](AGENTS_README.md?plain=1#L223-L246)

### RenderHandle Interface

The `renderAsync` function returns a handle object with methods for controlling the rendered editor:

|Method|Signature|Description|
|---|---|---|
|`save`|`(options?: { selective?: boolean }) => Promise<Blob \| null>`|Save document as Blob|
|`getDocument`|`() => Document \| null`|Get current Document model|
|`setZoom`|`(zoom: number) => void`|Set zoom level (1.0 = 100%)|
|`getZoom`|`() => number`|Get current zoom level|
|`focus`|`() => void`|Focus the editor|
|`getCurrentPage`|`() => number`|Get current page number (1-indexed)|
|`getTotalPages`|`() => number`|Get total page count|
|`scrollToPage`|`(pageNumber: number) => void`|Scroll to specific page|
|`destroy`|`() => void`|Unmount editor and clean up|

### RenderOptions

The options object passed to `renderAsync` matches the props of `DocxEditor`:

|Option|Type|Default|Description|
|---|---|---|---|
|`showToolbar`|`boolean`|`true`|Show formatting toolbar|
|`showRuler`|`boolean`|`false`|Show rulers|
|`showZoomControl`|`boolean`|`true`|Show zoom controls|
|`initialZoom`|`number`|`1.0`|Initial zoom level|
|`author`|`string`|`'User'`|Author for comments and track changes|
|`readOnly`|`boolean`|`false`|Disable editing|
|`onChange`|`(doc: Document) => void`|—|Document change callback|
|`onError`|`(error: Error) => void`|—|Error callback|

**Sources:** [AGENTS_README.md225-246](AGENTS_README.md?plain=1#L225-L246)

### Usage Pattern

The typical workflow for imperative rendering:

1. Fetch or load DOCX as `ArrayBuffer`
2. Call `renderAsync()` with buffer, container, and options
3. Use returned handle to control editor
4. Call `handle.destroy()` to clean up

**Sources:** [AGENTS_README.md225-246](AGENTS_README.md?plain=1#L225-L246) [AGENTS_README.md778-800](AGENTS_README.md?plain=1#L778-L800)

Dismiss

Refresh this wiki

Enter email to refresh

### On this page

- [API Reference](docx-editor/8-api-reference#api-reference)
- [Overview](docx-editor/8-api-reference#overview)
- [API Architecture](docx-editor/8-api-reference#api-architecture)
- [DocumentAgent (Headless API)](docx-editor/8-api-reference#documentagent-headless-api)
- [Creating Agents](docx-editor/8-api-reference#creating-agents)
- [Read Operations](docx-editor/8-api-reference#read-operations)
- [Write Operations](docx-editor/8-api-reference#write-operations)
- [Template Variable Operations](docx-editor/8-api-reference#template-variable-operations)
- [Export Operations](docx-editor/8-api-reference#export-operations)
- [Agent API (@eigenpal/docx-editor-agents)](docx-editor/8-api-reference#agent-api-eigenpaldocx-editor-agents)
- [Package Structure](docx-editor/8-api-reference#package-structure)
- [Agent Workflow](docx-editor/8-api-reference#agent-workflow)
- [Template Processing](docx-editor/8-api-reference#template-processing)
- [Template Processing Pipeline](docx-editor/8-api-reference#template-processing-pipeline)
- [Template Functions](docx-editor/8-api-reference#template-functions)
- [Template Syntax](docx-editor/8-api-reference#template-syntax)
- [Template Plugin](docx-editor/8-api-reference#template-plugin)
- [Rendering API (renderAsync)](docx-editor/8-api-reference#rendering-api-renderasync)
- [Rendering Architecture](docx-editor/8-api-reference#rendering-architecture)
- [RenderHandle Interface](docx-editor/8-api-reference#renderhandle-interface)
- [RenderOptions](docx-editor/8-api-reference#renderoptions)
- [Usage Pattern](docx-editor/8-api-reference#usage-pattern)

...Relevant...

Ask Devin about eigenpal/docx-editor

Fast

API Reference | eigenpal/docx-editor | DeepWiki

Syntax error in textmermaid version 11.12.3

Add to ContextPress Q


---

