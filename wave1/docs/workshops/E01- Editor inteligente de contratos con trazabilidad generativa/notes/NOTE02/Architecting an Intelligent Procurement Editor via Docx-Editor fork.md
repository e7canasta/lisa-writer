  
# Architecting an Intelligent Procurement Editor via Docx-Editor fork

Este texto presenta un análisis técnico y estratégico sobre el uso de la librería **docx-editor** como motor fundamental para desarrollar un editor de contratos inteligente. El autor argumenta a favor de realizar un **fork** de esta herramienta para aprovechar su capacidad de renderizado y compatibilidad con Word, permitiendo añadir capas de **inteligencia artificial** y semántica legal. La propuesta detalla cómo gestionar la **trazabilidad de los cambios** y la estructura de las cláusulas sin comprometer la integridad de los documentos originales. A través de consejos de referentes del software, se define una hoja de ruta dividida en fases que prioriza la **identidad de los datos** y la experiencia del usuario. Finalmente, se identifican riesgos críticos en la integración con sistemas externos y se sugiere una arquitectura que separa la **lógica del dominio** del núcleo técnico del editor.

#### ¿Cómo se estructuran las tres capas del editor de procurement?

La arquitectura propuesta para un editor inteligente de procurement se estructura en **tres capas diferenciadas** que se construyen sobre el kernel de renderizado, permitiendo que el sistema entienda el dominio legal sin comprometer la compatibilidad con Word.

Estas son las tres capas y su funcionamiento:

##### 1. Capa Semántica (Semantic Layer)

Esta capa utiliza el sistema de extensiones nativo de la librería para elevar los elementos del documento a conceptos del dominio.

- **Nodos de primera clase:** En lugar de ver el texto solo como "runs" visuales, define nodos específicos como **Article**, **Clause** y **Sentence**.
- **Marcas de dominio:** Implementa extensiones de marcas (_marks_) como `ProvenanceMark`, `BindingMark` y `ConstraintRefMark`.
- **Identidad estable:** Para que la estructura sobreviva a la edición externa en Word (round-trip), se utilizan **Structured Document Tags (<w:sdt>)** o una **Custom XML Part** dentro del archivo .docx. Esto permite asignar un UUID a cada cláusula y mantener su identidad aunque el contenido cambie.

##### 2. Capa de Procedencia (Provenance Layer)

Es una capa basada en **event-sourcing** que vive de forma paralela al estado del editor.

- **Intercepción de transacciones:** Cada vez que se modifica una cláusula, se intercepta la transacción y se emite un `ProvenanceEvent` que registra quién escribió el cambio, cuándo y por qué.
- **Auditoría y Diff:** Permite reconstruir la historia del documento ("time-travel") y generar comparativas automáticas entre lo redactado por un humano y lo propuesto por una IA.
- **Interfaz ambiente:** Visualmente, se manifiesta como una franja vertical de 4px en el margen, cuyo color indica el origen (violeta para IA, azul para el abogado, ocre para herencia de un contrato padre).

##### 3. Capa de Playbook (Playbook Layer)

Esta capa se encarga de la lógica de negocio y las reglas de cumplimiento mediante **funciones puras**.

- **Evaluación de contexto:** Toma una cláusula y el contexto del contrato (proveedor, tipo de contrato, MSA padre) para devolver una lista de evaluaciones.
- **Badges no-modales:** Los resultados se muestran como indicadores de color (verde, ámbar, rojo) en el margen derecho. Al hacer clic, ofrecen acciones sugeridas como reemplazar el texto por una cláusula de la biblioteca o escalar la excepción.
- **Ejecución asíncrona:** Se recomienda que estas evaluaciones corran en un _Web Worker_ para no bloquear la interfaz del usuario, especialmente en documentos largos con múltiples reglas.

Adicionalmente, estas capas se apoyan en un **Knowledge Base externo**, que es un sistema independiente (base de datos o API) que el editor consulta de forma perezosa (_lazy_) mediante un adaptador. Esto permite que el editor sea integrable en diferentes infraestructuras sin estar acoplado a una base de datos específica.


#### ¿Qué riesgos técnicos y de negocio presenta el uso de Word?

El uso de **Microsoft Word** dentro de un ecosistema de edición inteligente para procurement introduce riesgos significativos, tanto técnicos como de definición de producto, debido a su naturaleza de editor externo y su forma de procesar el texto.

A continuación, se detallan los riesgos identificados en las fuentes:

##### Riesgos Técnicos

- **Destrucción de la identidad semántica (Run Coalescing):** Por defecto, los editores optimizan el formato visual agrupando fragmentos de texto con estilos idénticos (llamados "runs"). Esto es óptimo para la presentación, pero **destruye la identidad** si el sistema necesita rastrear la procedencia (_provenance_) a nivel de oración o cláusula. Si los "marcos" de procedencia se fusionan accidentalmente, se pierde la trazabilidad de quién escribió qué.
- **Pérdida de metadatos en ediciones externas:** Cuando un documento se envía a una contraparte que lo edita directamente en Word, los cambios realizados regresan **sin datos de procedencia**. Esto genera un vacío de información donde el sistema no puede saber si el cambio fue hecho por un humano, una IA externa o si hereda alguna lógica previa.
- **Acoplamiento y mantenimiento del fork:** Para que el editor sea compatible con Word (round-trip lossless), es necesario realizar un _fork_ de la librería base. Esto conlleva el riesgo técnico de alejarse de las actualizaciones originales (_upstream_), lo que requiere una estrategia de mantenimiento estricta para no quedar atrapado en una versión obsoleta.
- **Degradación del rendimiento en documentos extensos:** Un contrato complejo (como un MSA) puede tener más de 80 cláusulas evaluadas contra decenas de reglas, lo que resulta en miles de evaluaciones simultáneas. Si no se gestiona mediante _Web Workers_ e invalidación incremental, el editor puede volverse lento o inestable.

##### Riesgos de Negocio y Producto

- **Incertidumbre en la política de reconciliación:** Existe un riesgo de negocio al no definir tempranamente qué hacer con las ediciones externas. No está claro si el sistema debe bloquear esos cambios hasta que se justifiquen manualmente o si debe marcarlos simplemente como "edición externa", lo cual afecta la confianza en la auditoría del documento.
- **Falla en la adopción por fricción en la interfaz:** Si la herramienta se percibe como **intrusiva o puramente cosmética**, el abogado perderá el interés. El riesgo es que el usuario sienta que tiene que "pedirle ayuda al sistema" en lugar de que el sistema entienda intuitivamente su trabajo.
- **Priorización de la estética sobre la inteligencia:** Un riesgo de diseño es invertir demasiado esfuerzo en que el documento "se vea exacto como en Word" (paginación, píxeles) en lugar de enfocarse en la "inteligencia del documento", que es el verdadero diferencial competitivo.

Para mitigar estos riesgos, las fuentes sugieren utilizar tecnologías como **Structured Document Tags (<w:sdt>)** y **Custom XML Parts** dentro del archivo .docx para asegurar que la identidad de las cláusulas sobreviva al intercambio de archivos con usuarios externos.



#### Explícame el plan de implementación por olas para este proyecto.

El plan de implementación para el editor de procurement se divide en **tres olas estratégicas**. Cada una de estas fases está diseñada para ser funcional y entregar valor por sí misma, asegurando que el sistema mejore incrementalmente incluso si no se completan todas las etapas.

A continuación se detallan las tres olas:

##### **Ola 1 — Foundation (8-10 semanas)**

El objetivo principal es establecer la infraestructura base y validar la persistencia del modelo.

- **Acciones técnicas:** Se realiza el _fork_ del repositorio, se establece el CI/CD propio y se crea el paquete de extensiones de contrato (`Article`, `Clause` y `Sentence`).
- **Persistencia:** Se implementa el uso de **Structured Document Tags (SDT)** y una parte XML personalizada para asegurar que la identidad de las cláusulas sobreviva al intercambio con Word (round-trip).
- **Entregable:** Un sistema donde un abogado puede crear contratos con **IDs estables por cláusula**, permitiendo exportar e importar archivos sin perder la estructura semántica.

##### **Ola 2 — Provenance + Knowledge Base (10-12 semanas)**

En esta fase se introduce la trazabilidad y la conexión con fuentes de información externas.

- **Capa de Procedencia:** Se completa la Capa 2, incluyendo el almacén de eventos (_event store_), el gestor de procedencia y la interfaz de usuario ambiente (la franja lateral que indica el origen del texto).
- **Integración:** Se habilita el acceso de solo lectura al **Knowledge Base** (biblioteca de cláusulas y plantillas), permitiendo funciones como el _drag & drop_ de cláusulas que mantienen automáticamente su etiqueta de procedencia.
- **Visualización:** Se implementa el plugin de React para mostrar tarjetas informativas al pasar el cursor sobre las cláusulas.

##### **Ola 3 — Playbook + Generation (12-16 semanas)**

Es la etapa donde se inyecta la inteligencia avanzada y la automatización.

- **Motor de Reglas:** Se activa la Capa 3 con el `RuleEngine`, ejecutando evaluaciones en segundo plano mediante un _Web Worker_ para no afectar el rendimiento del editor.
- **Loop Agéntico:** Se integra la capacidad de que un agente proponga cambios (como cambios controlados o _tracked changes_) con sus respectivas justificaciones.
- **Generación de Contenido:** Se permite la creación de cláusulas a partir de prompts que consideren el contexto del contrato padre (MSA), el playbook y la solicitud original.

**Filosofía del plan:** Siguiendo los principios de desarrollo ágil, cada ola debe dejar el sistema en un estado mejor del anterior; por ejemplo, si la Ola 1 no fuera útil por sí sola para un abogado (al menos para mantener la identidad de las cláusulas), se consideraría que está mal planteada. El éxito técnico de este plan depende de **no modificar el núcleo de renderizado** (layout-engine) durante los primeros 12 meses, inyectando toda la inteligencia a través de extensiones y capas externas.


#### Ver el schema de las nuevas extensions en TypeScript

De acuerdo con la arquitectura propuesta para el editor de procurement, el schema se define extendiendo el `ExtensionManager` de la librería base para inyectar conceptos de dominio como nodos y marcas de primera clase.

A continuación se detalla cómo se estructuran estas extensiones en **TypeScript**, siguiendo las recomendaciones de las fuentes sobre identidad estable y procedencia:

Para definir el schema concreto de las extensiones en TypeScript, debemos elevar los elementos del documento a conceptos del dominio de procurement, separando el "átomo de presentación" (el Run visual) del "átomo del dominio" (la Cláusula y la Oración).

De acuerdo con las especificaciones de diseño y requerimientos técnicos de las fuentes, así se estructuran las extensiones:
##### 1. Nodos Semánticos (Structural Nodes)

Estos nodos definen la estructura del contrato. A diferencia de los "runs" visuales, estos poseen una identidad única que persiste en el archivo `.docx` mediante tags `<w:sdt>`.

```
// @tu-org/contract-extensions

import { NodeExtension } from '@eigenpal/docx-editor';

/**
 * Nodo para Cláusulas: El átomo semántico del contrato.
 * Incluye UUID para rastreo y hash de contenido para detectar cambios.
 */
export const ClauseExtension = NodeExtension.create({
  name: 'clause',
  group: 'block',
  content: 'sentence+', // Una cláusula se compone de una o más oraciones

  addAttributes() {
    return {
      id: { default: null }, // UUID estable para round-trip
      hash: { default: null }, // Hash del contenido para validación
      clauseType: { default: 'standard' }, // e.g., 'liability', 'termination'
      status: { default: 'draft' }
    };
  },
  // La librería mapea esto a <w:sdt> en el DOCX final
});

/**
 * Nodo para Oraciones: Permite granularidad fina en la procedencia.
 */
export const SentenceExtension = NodeExtension.create({
  name: 'sentence',
  inline: false,
  content: 'inline*',

  addAttributes() {
    return {
      id: { default: null },
      parentId: { default: null } // Referencia a la Clause contenedora
    };
  }
});
```

##### 1. Nodos Estructurales (NodeExtensions)

Estos nodos definen la jerarquía semántica del contrato. A diferencia de los párrafos estándar, estos nodos poseen **identidad estable** que sobrevive al intercambio con Microsoft Word.

- **`ArticleExtension`**: Se registra como un `NodeExtension` para agrupar bloques lógicos superiores.
- **`ClauseExtension`**: Es el átomo semántico principal. Sus atributos críticos son:
    - **`id` (UUID)**: Identificador único que permite el rastreo de la cláusula durante todo su ciclo de vida.
    - **`hash`**: Un valor calculado sobre el contenido para detectar cambios y validar la integridad en la re-importación.
- **`SentenceExtension`**: Define la unidad mínima de edición para un control de procedencia más granular.

**Persistencia técnica:** Estos atributos se mapean nativamente a **Structured Document Tags (`<w:sdt>`)** o a una **Custom XML Part** dentro del archivo `.docx`, asegurando que la identidad no se pierda si un tercero edita el archivo externamente.


##### 2. Marcas de Dominio (Domain Marks)

Las marcas se utilizan para añadir metadatos sobre el texto sin romper la estructura de bloques. Es crucial evitar el _run coalescing_ (agrupación accidental) mediante IDs únicos.

```
import { MarkExtension } from '@eigenpal/docx-editor';

/**
 * Marca de Procedencia: Rastrea quién originó el texto.
 */
export const ProvenanceMark = MarkExtension.create({
  name: 'provenance',

  addAttributes() {
    return {
      origin: { default: 'lawyer' }, // 'ai', 'template', 'lawyer', 'parent_msa'
      authorId: { default: null },
      timestamp: { default: Date.now() },
      eventId: { default: null } // Referencia al Event Store paralelo
    };
  }
});

/**
 * Marca de Restricción: Vincula el texto con reglas del Playbook.
 */
export const ConstraintRefMark = MarkExtension.create({
  name: 'constraintRef',

  addAttributes() {
    return {
      ruleId: { default: null }, // ID de la regla en el Playbook
      severity: { default: 'info' } // 'critical', 'warning', 'info'
    };
  }
});
```

##### 2. Marcas de Dominio (MarkExtensions)

Las marcas se utilizan para añadir metadatos al texto sin alterar su estructura de bloque.

- **`ProvenanceMark`**: Registra el origen del texto. Para evitar el "run coalescing" (agrupación accidental de fragmentos), cada marca debe mantener su identidad única. Los tipos de origen definidos son:
    - `ai`: Texto propuesto por modelos generativos.
    - `lawyer`: Texto redactado o modificado por el abogado.
    - `template`: Texto proveniente de la biblioteca base.
    - `parent_msa`: Texto heredado de un contrato superior.
- **`BindingMark`** y **`ConstraintRefMark`**: Extensiones adicionales para vincular fragmentos de texto con reglas específicas del Playbook o niveles de obligatoriedad.

##### 3. Registro en el Editor

Para que el editor reconozca este schema, se registran las extensiones en el componente principal, lo cual ocurre durante la fase de `buildSchema()` del gestor de extensiones.

```
import { DocxEditor } from '@eigenpal/docx-editor';
import { StarterKit } from '@eigenpal/docx-editor-starter-kit';
import {
  ArticleExtension,
  ClauseExtension,
  SentenceExtension,
  ProvenanceMark,
  ConstraintRefMark
} from './contract-extensions';

const ContractEditor = () => {
  return (
    <DocxEditor
      extensions={[
        ...StarterKit,
        ArticleExtension,
        ClauseExtension,
        SentenceExtension,
        ProvenanceMark,
        ConstraintRefMark
      ]}
    />
  );
};
```


##### 3. Implementación en el ExtensionManager

El registro de estas extensiones se realiza mediante el sistema de dos fases de la librería (`buildSchema` e `initializeRuntime`), inyectándolas sin modificar el núcleo del editor.

La estructura en un paquete dedicado (ej. `@tu-org/contract-extensions`) permitiría la siguiente configuración:

```
// Estructura lógica basada en las fuentes
const ContractExtensions = [
  ArticleExtension, // NodeExtension
  ClauseExtension.configure({
    persistAs: 'sdt', // Usa Content Controls de Word
    attributes: ['id', 'hash', 'clauseType'] //
  }),
  SentenceExtension, // NodeExtension
  ProvenanceMark.configure({
    attributes: ['origin', 'authorId', 'timestamp'] //
  }),
  ConstraintRefMark // MarkExtension
];
```

**Nota sobre el riesgo técnico:** Es fundamental que el `ProvenanceMark` utilice IDs únicos para cada fragmento; de lo contrario, el motor de la librería podría agrupar runs idénticos visualmente, destruyendo la trazabilidad del autor original en la Capa de Procedencia.


##### Consideraciones clave del Schema:

- **Identidad sobre Estética:** Los atributos `id` son obligatorios para que, si un abogado edita el documento en Word y luego lo re-importa, el sistema sepa qué cláusula está procesando.
- **Persistencia:** Estos atributos se deben mapear a **Custom XML Parts** o **Structured Document Tags** dentro del paquete `.zip` del DOCX para asegurar que la "verdad" sea portable.
- **Aislamiento:** Esta lógica debe vivir en un paquete separado (ej. `@tu-org/contract-extensions`) y nunca mezclarse con el núcleo del editor forkeado para facilitar futuras actualizaciones.





#### Diseñar el event store para el historial de provenance

Para diseñar el **event store de provenance**, debemos seguir un enfoque de **event-sourcing** donde la verdad del documento no es solo su estado actual, sino la secuencia de eventos que lo originaron. Este sistema vive de forma paralela al estado del editor y se encarga de registrar la "biografía" de cada átomo semántico (cláusulas y oraciones).

A continuación, se detalla el diseño técnico del event store:

##### 1. El Esquema del Evento (`ProvenanceEvent`)

Cada evento debe ser una estructura inmutable que capture el contexto completo del cambio.

```
interface ProvenanceEvent {
  eventId: string;           // UUID único del evento
  entityId: string;          // ID de la Clause o Sentence (mapeado a <w:sdt>)
  timestamp: number;         // Fecha y hora del evento
  actor: {
    id: string;              // ID del usuario o de la IA
    type: 'lawyer' | 'ai' | 'template' | 'external_party' | 'system';
  };
  type: 'creation' | 'modification' | 'replacement' | 'justification_added';
  payload: {
    previousContentHash?: string;
    newContentHash: string;
    diff?: string;           // Opcional: Almacena el delta del cambio
    sourceRef?: string;      // Referencia a la biblioteca de cláusulas o MSA padre
  };
  metadata: {
    justification?: string;  // El "por qué" (puede venir de un JustificationEvent)
    agentId?: string;        // Si fue una propuesta de IA
  };
}
```

##### 2. Captura de Eventos mediante Intercepción

El sistema no espera a que el usuario "guarde" para registrar cambios. Utiliza un **plugin de ProseMirror** que intercepta las transacciones en tiempo real:

1. **Escucha:** El plugin monitorea transacciones que afectan nodos de tipo `Clause`.
2. **Detección:** Si el contenido de una cláusula cambia (verificado mediante el `hash` del nodo), se genera un nuevo `ProvenanceEvent`.
3. **Enriquecimiento:** Si el cambio fue propuesto por un agente de IA, el evento se marca automáticamente con la procedencia `ai` y se vincula a la justificación del agente.

##### 3. Persistencia en el archivo .docx

Para que la historia sea portátil y el documento sea la "verdad única", el event store se serializa dentro del paquete `.zip` del DOCX:

- **Custom XML Part:** Se crea un archivo dedicado (ej. `customXml/provenanceGraph.xml`) que contiene el log completo de eventos en formato XML o JSON embebido.
- **Structured Document Tags (SDT):** Las etiquetas `<w:sdt>` en el documento principal mantienen el `entityId` que vincula el texto visible con su historial en la Custom XML Part.

##### 4. Proyecciones (El Estado Actual)

Dado que el event store es un log, el "estado de procedencia" que el abogado ve en la interfaz es una **proyección**:

- **Proyección de Origen:** Calcula el color de la franja lateral (violeta para IA, azul para abogado, etc.) analizando el último `actor.type` que modificó la entidad.
- **Proyección de Auditoría:** Permite reconstruir versiones anteriores ("time-travel") comparando los hashes de los eventos en orden cronológico.

##### 5. Política de Reconciliación (Ediciones Externas)

Uno de los mayores riesgos es cuando el documento se edita fuera del sistema (en Microsoft Word nativo). El diseño del event store maneja esto mediante una **política de reconciliación**:

- **Detección de "Silencio":** Al re-importar el DOCX, el sistema compara el contenido actual de la `Clause` (vía SDT) con el último hash registrado en el event store.
- **Evento de Edición Externa:** Si los hashes no coinciden y no hay un evento local que lo explique, se inserta automáticamente un evento de tipo `external_edit`.
- **Interfaz de Conflicto:** La franja de procedencia puede mostrar un color de advertencia (ej. ocre o rojo) indicando que el texto fue alterado externamente y requiere una justificación manual para "cerrar" el ciclo de auditoría.

Este diseño asegura que, como decía Beck, una cláusula generada por IA que viaja a Word y regresa, conserve su identidad y su historia intactas.



#### Definir el contrato para el Knowledge Base adapter

El **Knowledge Base Adapter** (o `ContractKnowledgeAdapter`) es una interfaz desacoplada que permite al editor consultar fuentes de datos externas (como bibliotecas de cláusulas, plantillas o contratos previos) de forma perezosa (_lazy_) sin quedar atado a una infraestructura específica.

Su contrato debe definir cómo el editor interactúa con el sistema de gestión de contratos (CLM) o base de datos de la organización para extraer la inteligencia necesaria.

##### 1. Definición del Contrato (Interface)

El adaptador debe exponer métodos asíncronos para satisfacer las necesidades de las tres capas del editor:

```
/**
 * Interfaz que el sistema externo (API/BD) debe implementar
 * para ser consumida por el editor.
 */
interface ContractKnowledgeAdapter {
  // Búsqueda y recuperación para la biblioteca de cláusulas (Ola 2)
  searchClauses(query: string, filters?: ClauseFilters): Promise<ClauseTemplate[]>;
  getClauseById(id: string): Promise<ClauseTemplate>;

  // Contexto para el motor de reglas del Playbook (Ola 3)
  getContractContext(contractId: string): Promise<ContractContext>;

  // Relaciones jerárquicas (MSA <-> WO <-> Amendment)
  getHierarchy(contractId: string): Promise<ContractHierarchy>;
}
```

##### 2. Estructuras de Datos Clave

Para que el editor sea "inteligente" y no solo un procesador de texto, el adaptador debe devolver datos con **semántica de dominio**:

- **`ClauseTemplate`**: No es solo texto; debe incluir el contenido, el tipo de cláusula (ej. responsabilidad, terminación), etiquetas de riesgo y metadatos de procedencia original.
- **`ContractContext`**: Es esencial para la **Capa 3 (Playbook)**. Debe incluir el tipo de contrato, el proveedor involucrado, la línea de producto y las variables del requerimiento original.
- **`ContractHierarchy`**: Define el vínculo entre documentos. Permite que el editor sepa si está editando un _Work Order_ (WO) que debe heredar restricciones de un _Master Service Agreement_ (MSA) padre.

##### 3. Funcionalidades Soportadas

El diseño de este adaptador habilita tres capacidades críticas mencionadas en las fuentes:

1. **Drag & Drop Inteligente:** Permite arrastrar una cláusula desde la biblioteca al editor. Al hacerlo, el adaptador garantiza que la cláusula se inserte con su `provenance` de "biblioteca" y sus referencias de origen intactas.
2. **Evaluación de Contexto:** El motor de reglas (Playbook) utiliza el `ContractContext` provisto por el adaptador para realizar **funciones puras** de evaluación. Por ejemplo: "Si el proveedor es X y el contrato es tipo Y, la cláusula de indemnización no puede ser menor a Z".
3. **Herencia de Procedencia:** Al modelar la relación **MSA ↔ WO ↔ Amendment**, el adaptador permite marcar texto como "heredado del MSA padre" (mostrado visualmente con una franja ocre), asegurando que el abogado sepa qué partes son inamovibles por jerarquía contractual.

##### 4. Consideraciones de Implementación

- **Desacoplamiento:** El editor no "posee" la base de datos; simplemente la consulta vía el adaptador. Esto permite que el mismo editor sea **embebible** en diferentes productos de la empresa.
- **Performance:** Dado que un contrato puede requerir miles de evaluaciones contra el Playbook, el adaptador debe ser eficiente y permitir la **invalidación incremental** de datos cuando el contexto cambia.
- **Integridad Conceptual:** El adaptador debe tratar el documento como un **grafo de eventos y relaciones**, donde el archivo `.docx` es simplemente el método de serialización final.





#### Ver el schema de las extensiones (Article, Clause, Sentence)



Para definir estas extensiones, se utiliza el sistema de extensiones de la librería (específicamente **`NodeExtension`**) para elevar el contenido del documento desde simples fragmentos visuales (_runs_) a conceptos claros del dominio de procurement.

A continuación se detalla la estructura y el propósito de cada una según las fuentes:

##### 1. ClauseExtension (El Átomo Semántico)

Es la unidad principal de inteligencia y seguimiento del contrato. Se define como un nodo estructural en el schema para separar el concepto de "cláusula" del artefacto visual del editor.

- **Tipo:** `NodeExtension`.
- **Atributos esenciales:**
    - **`id` (UUID):** Una identidad estable por cláusula que permite el rastreo y sobrevive al proceso de edición externa en Word (_round-trip_).
    - **`hash`:** Un identificador basado en el contenido para detectar si el texto ha sido modificado y validar la integridad del documento.
- **Persistencia:** Estos atributos se persisten en el archivo `.docx` utilizando **Structured Document Tags (<w:sdt>)** o una **Custom XML Part**, lo que garantiza que la identidad no se pierda cuando un tercero edita el documento fuera del sistema.

##### 2. SentenceExtension (Granularidad de Procedencia)

Permite un control más fino dentro de las cláusulas, siendo fundamental para la capa de procedencia (_provenance_).

- **Tipo:** `NodeExtension`.
- **Función:** Actúa como el átomo semántico a nivel de oración. Mientras que el "Run" sigue siendo el átomo visual para el formato, la **Sentence** es donde reside la lógica de quién escribió qué.

##### 3. ArticleExtension (Organización de Bloques)

Define secciones lógicas superiores que agrupan cláusulas y otros elementos estructurales del contrato.

- **Tipo:** `NodeExtension`.
- **Implementación:** Se registra junto con las otras extensiones de contrato en el **`ExtensionManager`** del editor durante la fase de `buildSchema()`, integrándose con el `StarterKit` base sin necesidad de modificar el código núcleo (_core_) de la herramienta.

##### Consideraciones del Schema

- **Evitar el "Run Coalescing":** El diseño de estas extensiones debe asegurar que la identidad semántica no sea destruida por el proceso de agrupación de fragmentos visuales idénticos que realiza la librería por defecto.
- **Desacoplamiento:** Se recomienda que estas extensiones vivan en un paquete separado (ej. `@tu-org/contract-extensions`) para mantener la lógica de negocio de procurement aislada del motor de renderizado.

####  Diseñar el event store para la capa de procedencia

El diseño del **event store para la capa de procedencia** (Capa 2) se basa en un enfoque de **event-sourcing**, donde la "verdad" del documento no es solo su estado actual, sino el registro histórico de cada cambio realizado. Este sistema debe vivir de forma paralela al estado del editor y permitir reconstruir la historia de cada cláusula u oración.

A continuación se detallan los componentes clave para su diseño:

##### 1. Mecanismo de Intercepción y Captura

El event store no debe ser un proceso manual, sino una automatización integrada en el flujo de edición:

- **Intercepción nativa:** Se utiliza un **plugin de ProseMirror** que monitorea cada transacción (`Transaction`).
- **Detección de cambios:** Cuando una transacción toca un nodo de tipo `Clause` (cláusula), el plugin la intercepta y emite un `ProvenanceEvent`.
- **Contenido del evento:** Cada evento registra quién realizó el cambio (humano o IA), cuándo ocurrió y la justificación asociada.

##### 2. Proyecciones y Auditoría

El estado visible del editor (como quién es el autor actual de un párrafo) es en realidad una **proyección sobre el log de eventos**.

- **Auditoría completa:** El almacenamiento de eventos permite tener una trazabilidad total de la evolución del contrato.
- **Time-travel y Diff:** Facilita funciones de "viaje en el tiempo" para ver versiones anteriores y generar comparativas automáticas (diffs) entre lo redactado por un humano y lo propuesto por una IA.
- **Integridad del modelo:** El sistema debe ser capaz de reconstruir el estado actual del documento partiendo exclusivamente de la secuencia de eventos guardados.

##### 3. Persistencia en el archivo .docx

Para que la procedencia sea una "verdad portable" y no se pierda al enviar el archivo, el event store debe integrarse en el formato OpenXML:

- **Custom XML Part:** Se recomienda utilizar una parte XML personalizada dentro del paquete `.zip` del documento (ej. `customXml/contractGraph.xml`) para almacenar el grafo completo de procedencia y justificaciones.
- **Structured Document Tags (<w:sdt>):** Se utilizan estos tags nativos de Word para mantener la identidad (UUID) y el tipo de cláusula, asegurando que Word los respete y no los pierda durante ediciones externas.
- **Sidecar opcional:** Se pueden usar manifiestos JSON externos para datos de auditoría interna que no necesiten viajar dentro del archivo.

##### 4. Política de Reconciliación Externa

Uno de los mayores desafíos técnicos es cuando el documento es editado externamente en Microsoft Word:

- **Pérdida de procedencia:** Los cambios realizados por terceros en Word no generan eventos de procedencia en el sistema.
- **Estrategia de reconciliación:** El sistema debe decidir si marca estos cambios automáticamente como `external_edit` o si requiere que el abogado los justifique manualmente al re-importar el documento para "cerrar" el ciclo de auditoría.

##### 5. Interfaz de Usuario "Ambiente"

La información del event store se comunica al usuario de manera no intrusiva:

- **Franja de procedencia:** Se utiliza una franja vertical de 4px en el margen izquierdo de cada cláusula, cuyo color indica el origen (violeta para IA, azul para abogado, ocre para herencia del MSA padre).
- **Eventos de justificación:** El "¿por qué?" de un cambio se captura mediante una interacción conversacional que el sistema transforma en un `JustificationEvent` estructurado, en lugar de obligar al usuario a llenar formularios.



#### Diseñar el sistema de reconciliación para cambios externos en Word

El diseño del sistema de reconciliación para cambios externos en Word es una pieza crítica, ya que debe resolver el "vacío de información" que se produce cuando un documento sale de tu ecosistema controlado y es editado por terceros.

Para lograr una reconciliación efectiva, el sistema debe estructurarse bajo los siguientes pilares técnicos y de producto:

##### 1. El Ancla de Identidad: SDTs y Hashes

Para que la reconciliación sea posible, el documento debe conservar su identidad estructural incluso si el texto cambia drásticamente.

- **Structured Document Tags (<w:sdt>):** Se utilizan para envolver cada cláusula con un ID estable (UUID) que Word respeta y mantiene nativamente.
- **Validación de Integridad:** Al re-importar el archivo, el sistema compara el contenido actual de cada etiqueta `<w:sdt>` con el último **hash de contenido** registrado en el **Event Store** local o en la **Custom XML Part** del archivo.
- **Detección de "Silencio":** Si el ID existe pero el hash del texto no coincide con ningún evento conocido, el sistema identifica automáticamente una **edición externa**.

##### 2. Política de Categorización de Cambios

Dado que Word no registra quién realizó el cambio ni por qué (provenance), el sistema debe aplicar una política predefinida:

- **Marcado Automático:** Los cambios detectados que no tienen un evento de origen asociado se etiquetan como `external_edit`.
- **Estados de Conflicto:** El sistema puede marcar estas secciones para revisión obligatoria, impidiendo que el contrato se considere "finalizado" hasta que un humano valide el cambio.

##### 3. Interfaz de Reconciliación "Ambiente"

La reconciliación no debe ser un proceso tedioso de formularios, sino una extensión de la interfaz del editor:

- **Visualización de Origen:** La franja vertical de 4px en el margen puede cambiar a un color de advertencia (como ocre o un tono específico para externos) para señalar fragmentos cuya procedencia es desconocida.
- **Conversational Justification:** En lugar de un cuadro de texto rígido, se ofrece un input conversacional donde el abogado puede explicar el cambio externo ("El proveedor solicitó este límite de responsabilidad"); el sistema convierte esto en un `JustificationEvent` que "cierra" el ciclo de auditoría para esa cláusula.

##### 4. Flujo de Trabajo del Agente de Reconciliación

El sistema de agentes (Ola 3) puede asistir en este proceso:

- **Análisis de Diferencias:** El agente compara la versión previa al envío con la recibida y genera un resumen de los cambios realizados por la contraparte.
- **Evaluación de Riesgo:** Las funciones puras de la **Capa de Playbook** analizan los nuevos cambios externos y disparan alertas (badges rojos o ámbar) si el abogado externo eliminó una cláusula obligatoria o modificó términos protegidos.

##### 5. El Test de Integridad (Criterio de Éxito)

El diseño se considera exitoso si supera la prueba fundamental: una cláusula generada por IA que viaja a Word, es editada por un humano externo, regresa al sistema y **conserva su identidad original** (vía SDT) mientras registra correctamente el nuevo estado en el log de eventos. La clave es que el archivo `.docx` actúe como la "verdad portable" del grafo semántico.


#### Ver ejemplos de evaluaciones del Playbook con funciones puras



En la **Capa 3 (Playbook)**, las evaluaciones se implementan como **funciones puras** que procesan la información sin alterar el estado del editor. Estas funciones reciben dos entradas principales: la **cláusula** (el átomo semántico) y el **contexto del contrato**.

A continuación se presentan ejemplos lógicos de cómo se estructuran estas evaluaciones y qué resultados devuelven:

##### 1. Estructura de la Función de Evaluación

Siguiendo la lógica de las fuentes, una evaluación típica tiene la siguiente firma técnica: `f(Clause, ContractContext) -> Evaluation[]`.

El **`ContractContext`** incluye datos críticos como el tipo de contrato, el proveedor, la línea de producto y los contratos padre activos (como un MSA).

##### 2. Ejemplos de Reglas del Playbook

Basándose en la funcionalidad descrita para el motor de reglas (`RuleEngine`), estos serían ejemplos de evaluaciones concretas:

- **Validación de Límite de Responsabilidad (Liability):**
    - **Lógica:** Si el contrato es un _Work Order_ (WO), el límite de responsabilidad no puede ser superior al definido en el MSA padre.
    - **Resultado:** Si la cláusula excede el límite, devuelve un **badge rojo** con la acción sugerida: "Ajustar al límite del MSA: $1M".
- **Verificación de Plazos de Pago:**
    - **Lógica:** Para proveedores de "Línea de Producto X", el plazo de pago estándar debe ser de 60 días.
    - **Resultado:** Si el abogado escribe "30 días", el sistema muestra un **badge ámbar** indicando una desviación de la política corporativa y ofrece la opción de "Escalar excepción".
- **Cumplimiento de Cláusulas Obligatorias:**
    - **Lógica:** Todo contrato con el "Proveedor Y" debe incluir una cláusula específica de protección de datos (DPA).
    - **Resultado:** Si la cláusula no coincide con la versión aprobada en el **Knowledge Base**, devuelve una evaluación con evidencia de la discrepancia y el botón para "Reemplazar por cláusula de la biblioteca".

##### 3. Ventajas de la Pureza en las Evaluaciones

El uso de funciones puras permite capacidades avanzadas en el flujo de trabajo del abogado:

- **Pruebas Triviales:** Se pueden testear las reglas del negocio sin necesidad de levantar el editor completo.
- **Evaluación en Background:** El sistema puede re-evaluar 4,000 reglas simultáneamente (80 cláusulas x 50 reglas) en un **Web Worker** sin bloquear la interfaz de usuario.
- **Versionado del Playbook:** Permite comparar el contrato contra diferentes versiones del manual de normas. Por ejemplo, mostrar que "esta cláusula era válida bajo el Playbook v3.1, pero ya no lo es en la v3.2".
- **Acciones No-Modales:** Los resultados se presentan como indicadores visuales (verde, ámbar, rojo) en el margen derecho, permitiendo que el abogado decida cuándo atender la sugerencia sin interrumpir su lectura.

Esta arquitectura asegura que el editor no sea solo una herramienta de escritura, sino un sistema que **"sabe"** lo que el abogado está intentando hacer en relación con las políticas de la empresa.



#### Explicar cómo funciona el dual rendering para la semántica



El **dual rendering** es una capacidad central del kernel del editor que permite separar completamente el **modelo editable** (donde reside la lógica semántica) del **renderizado visual** (donde se gestiona la fidelidad con Word y la paginación).

Esta arquitectura funciona a través de dos componentes que operan en paralelo:

##### 1. El Modelo Semántico (Hidden ProseMirror)

Es un editor de **ProseMirror que corre de forma oculta**. En esta capa vive toda la "inteligencia" y la estructura del documento.

- Aquí es donde se inyectan las extensiones de dominio (como `Article`, `Clause` y `Sentence`) y las marcas de procedencia (`ProvenanceMark`).
- **Ventaja para la semántica:** La capa semántica **nunca tiene que pelear con la paginación** ni con los cálculos complejos de diseño. Esto permite tratar al contrato como un modelo de datos puro (un grafo semántico) en lugar de una simple serie de píxeles o caracteres.

##### 2. El Renderizado Visible (Layout Painter)

Es el motor encargado de que el documento se vea **exactamente igual a Microsoft Word**,.

- Gestiona la medición de canvas, el motor de layout y el "pintado" de los bloques en pantalla.
- Se encarga de la "higiene" del documento (que la paginación sea correcta), permitiendo que el desarrollador se enfoque en el "producto" (la inteligencia del documento).

##### ¿Cómo beneficia esto al editor de procurement?

Esta separación permite aplicar la **regla de oro** del proyecto: **no tocar el motor de diseño ni el motor de layout**. Al estar desacoplados, se puede inyectar toda la inteligencia del negocio de dos maneras seguras:

- **Antes del render:** Definiendo el schema y las marcas en el modelo de ProseMirror (Capa 1 y 2),.
- **Después del render:** Utilizando un **PluginHost** para inyectar componentes de React (como las franjas de procedencia o los badges del playbook) como "overlays" sobre la capa visual, sin alterar el flujo de datos del documento original,,.

En resumen, el dual rendering garantiza que el editor "sepa lo que el abogado está haciendo" (a través del modelo semántico oculto) mientras mantiene una experiencia visual impecable y compatible con Word (a través del layout painter visible),.