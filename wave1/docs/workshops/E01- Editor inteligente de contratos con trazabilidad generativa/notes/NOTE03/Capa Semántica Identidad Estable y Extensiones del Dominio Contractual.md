Capa Semántica: Identidad Estable y Extensiones del Dominio Contractual


Este texto detalla la implementación técnica de la **Capa Semántica** de un editor de contratos, centrándose en otorgar **identidad estable** a elementos como artículos, cláusulas y oraciones. El autor propone utilizar etiquetas de documentos estructurados (**SDT**) nativas de Word para asegurar que los identificadores únicos sobrevivan al intercambio de archivos entre plataformas. Se describe una arquitectura basada en **extensiones de TypeScript** y complementos de ProseMirror que automatizan la segmentación de oraciones y la asignación de metadatos. El enfoque prioriza una **cirugía mínima al núcleo** del software, permitiendo que la mayoría de las funcionalidades residan en paquetes externos fáciles de mantener. Finalmente, se establecen criterios de éxito para esta fase de desarrollo, advirtiendo contra la **sobreingeniería** y sugiriendo abstracciones solo cuando la duplicación de código lo justifique.


#### ¿Cómo garantiza el sistema la identidad estable de las cláusulas?


El sistema garantiza la **identidad estable** de las cláusulas mediante una combinación de mecanismos nativos de Microsoft Word (OOXML) y plugins específicos en el editor, asegurando que los identificadores sobrevivan al ciclo de vida del documento (_round-trip_).

Los pilares fundamentales de esta garantía son:

- **Uso de Structured Document Tags (SDT):** El sistema utiliza una funcionalidad nativa de OOXML conocida como _Content Controls_ o nodos `<w:sdt>`. Estos envuelven el contenido de la cláusula y permiten inyectar metadatos que Word respeta y no borra, incluso si un abogado externo edita el documento fuera de la plataforma.
- **Asignación de Metadatos Clave:** Dentro de estos nodos `<w:sdt>`, se almacenan dos datos críticos:
    - **Tag:** Actúa como discriminador de tipo (por ejemplo, `clause:*`).
    - **ID:** Contiene un **UUID** único que identifica la instancia específica de la cláusula.
- **Guardianes de Invariantes (Plugins):**
    - **IdAssignmentPlugin:** Este plugin de ProseMirror se ejecuta en cada transacción para asegurar que **ningún nodo nazca sin ID**. Es el responsable de garantizar que toda cláusula, artículo u oración tenga un identificador no nulo en todo momento.
    - **SdtRoundTripPlugin:** Actúa como un puente en el pipeline de procesamiento. Al abrir un archivo, detecta los `<w:sdt>` y los convierte en nodos semánticos del editor; al guardar, realiza el proceso inverso, envolviendo las cláusulas en etiquetas SDT para que la identidad persista en el archivo físico.
- **Independencia de la Visualización:** A diferencia del formato de texto, estos IDs no se ven afectados por cambios estéticos. En el caso de los artículos, por ejemplo, la numeración (1.1, 1.2) se calcula en tiempo de renderizado y no se almacena, evitando que una renumeración altere la identidad del nodo o ensucie el documento con escrituras innecesarias.

Gracias a este diseño, el sistema permite cargar un documento "plano", promover párrafos a cláusulas asignándoles un ID único, y garantizar que dicho **`clauseId` sobreviva a cualquier transformación** posterior.



#### Explica la diferencia entre manejar oraciones como bloques o nodos inline

La principal diferencia entre manejar las **oraciones** como bloques o como nodos inline radica en la **fluidez de la edición** y la **integridad estructural** del documento. Según las fuentes, se ha optado por el modelo de **nodo inline** por las siguientes razones:

##### 1. Oraciones como Bloques (Enfoque descartado)

Si las oraciones se trataran como nodos de bloque (similar a un párrafo o una cláusula), se presentarían problemas técnicos y de usabilidad:

- **Ruptura de la edición fluida:** Al ser bloques, no podrías presionar "Enter" en medio de una oración sin romper la lógica estructural del nodo.
- **Limitaciones de párrafos:** No permitiría que una oración cruzara o se integrara naturalmente dentro de la estructura de un párrafo sin forzar divisiones artificiales.

##### 2. Oraciones como Nodos Inline (Enfoque adoptado)

El sistema utiliza el modelo de ProseMirror donde la oración es un **nodo inline con contenido inline** (`inline: true`),. Sus características principales son:

- **Transparencia visual:** Es visualmente invisible durante la escritura para no ser intrusivo, aunque puede mostrar un borde inferior tenue (dotted) al pasar el cursor (hover) para dar feedback de que el sistema reconoce la unidad,.
- **Identidad estable:** Cada oración delimita un rango de texto contiguo y posee un **ID único** que permite mantener la trazabilidad (provenance) sin pelearse con el comportamiento natural del editor.
- **Gestión mediante un Plugin (Tokenizer):** En lugar de depender de la estructura rígida de bloques, un plugin detecta cambios en los delimitadores (como puntos, signos de interrogación o exclamación seguidos de espacio) y **rebalancea los rangos** en tiempo real,.
- **Preservación de IDs:** El sistema está diseñado para que, si escribes en medio de una oración, el `sentenceId` se preserve. Si la divides (split), el ID original se queda con la parte izquierda y nace uno nuevo a la derecha; si las fusionas (merge), se conserva el ID del lado izquierdo.

En resumen, manejar las oraciones como nodos inline permite que el abogado edite el texto de forma natural mientras el sistema mantiene una **capa semántica granular** (a nivel de oración) necesaria para funciones avanzadas de justificación y evaluación,.



#### ¿Qué implica la cirugía al kernel para soportar archivos Word?

La **"cirugía" al kernel** para soportar archivos Word (OOXML) se refiere a una intervención técnica específica y acotada que permite la persistencia de la identidad semántica. Sus implicaciones principales son:

- **Implementación del `SdtRoundTripPlugin.ts`:** Este componente actúa como el "contrato" con OOXML. A diferencia de otros complementos, no es un plugin estándar de ProseMirror, sino un **hook (gancho) directo en el pipeline de parseo y serialización** del kernel forkeado.
- **Intervención en dos puntos críticos:**
    - **En el Parser (`packages/core/src/docx/parser/`):** Se añade un paso posterior al parseo del XML para **detectar las etiquetas `<w:sdt>`** (Structured Document Tags). Estas etiquetas se marcan con un atributo intermedio que las extensiones de dominio (como `ClauseExtension`) consumen para transformar el contenido en nodos con identidad.
    - **En el Serializer (`packages/core/src/docx/serializer/`):** Se realiza el proceso inverso. Cuando una extensión devuelve un bloque que debe persistirse, el serializer **envuelve el contenido en etiquetas `<w:sdt>`** con sus respectivos metadatos (`<w:sdtPr>`), asegurando que el ID de la cláusula o artículo viaje de vuelta al archivo físico.
- **Alcance técnico reducido:** Aunque se denomina "cirugía", es una operación contenida que requiere aproximadamente **200 líneas de código** distribuidas en solo dos archivos del fork.
- **Independencia del resto del sistema:** Esta es la **única modificación necesaria** dentro del código del kernel. El resto de la lógica de negocio y las extensiones de contrato (cláusulas, artículos, oraciones) residen en paquetes externos, manteniendo el núcleo del editor limpio.

Gracias a esta cirugía, el sistema logra el **test de aceptación de la Ola 1**: la capacidad de cargar un documento Word, reconocer bloques semánticos, editarlos y guardarlos produciendo un archivo que conserva sus identificadores estables al abrirse nuevamente en Word.


#### Avanzar con la Ola 2 (Provenance event store)

Para avanzar con la **Ola 2**, el sistema trasciende la identidad visual y estructural de la Ola 1 para enfocarse en la **persistencia del grafo rico del contrato** (provenance, justificaciones y evaluaciones) y su almacenamiento dentro del propio archivo Word.

A continuación se detallan los pilares técnicos de esta fase:

##### 1. El Almacén: Custom XML Part

Mientras que la Ola 1 utiliza etiquetas SDT para "anclar" la identidad en el contenido visible, la Ola 2 utiliza una **Custom XML Part** dentro del paquete `.zip` del archivo `.docx` (específicamente en `customXml/contractGraph.xml`).

- **Referencia Cruzada:** Este archivo XML no es visible para el usuario en Word, pero contiene los metadatos extendidos vinculados a los mismos `UUID` definidos en los tags de las cláusulas y oraciones.
- **Integridad del Grafo:** Aquí se almacena el historial de procedencia (_provenance_), permitiendo reconstruir por qué una cláusula está ahí o qué parte del _playbook_ la justifica.

##### 2. ProvenanceMark y el ProvenanceStore

Para rastrear cambios a un nivel más granular que la oración, se introduce el **`ProvenanceMark`**:

- **Marca con Identidad:** A diferencia de una marca de formato (como Negrita), esta marca lleva un `refId` que apunta directamente al `ProvenanceStore`.
- **Exclusión de Coalescing:** Es fundamental que esta marca **excluya el "coalescing"** (fusión automática de texto). Si hay dos fragmentos de texto adyacentes con `refId` distintos, el editor no debe fusionarlos, permitiendo mantener trazabilidades diferentes para partes de una misma oración.

##### 3. Captura de Eventos (Event Store)

La Ola 2 funciona consumiendo los eventos publicados por los plugins de la capa semántica:

- **Ciclo de Vida:** Cuando el `SentenceTokenizerPlugin` detecta que una oración nace, se divide (_split_) o se fusiona (_merge_), emite eventos específicos (como `sentence_merged`).
- **Persistencia de la Intención:** El _Event Store_ captura estos cambios en tiempo real. Por ejemplo, en una fusión, el sistema registra qué ID sobrevivió y cuál se descartó, asegurando que la historia del documento no se pierda durante la edición fluida.

##### 4. Conexión con el Esquema

El desarrollo de la Ola 2 requiere definir un **esquema de extensiones** sólido en TypeScript que conecte los nodos del editor con el almacén de eventos y el adaptador de la base de conocimientos (_Knowledge Base_). Esto permite que el editor no solo sepa _qué_ es una cláusula, sino también _de dónde viene_ y _si cumple con las reglas_ del contrato padre o el playbook.

Esta fase transforma el documento de una simple estructura de texto con IDs en un **objeto de datos vivo** que transporta su propio contexto legal y su historial de negociación de forma transparente.



#### Avanzamos con la Ola 2: Provenance y persistencia XML



Para avanzar con la **Ola 2**, el sistema trasciende la simple identidad de los bloques para enfocarse en la persistencia del **grafo rico** del contrato (procedencia, justificaciones y evaluaciones) y su almacenamiento dentro del propio archivo Word.

A continuación se detallan los pilares técnicos para implementar esta fase:

##### 1. El Almacén: Custom XML Part

Mientras que la Ola 1 utiliza etiquetas SDT para "anclar" la identidad en el texto visible, la Ola 2 utiliza una **Custom XML Part** dentro del paquete `.zip` del archivo `.docx`.

- **Ubicación:** Se guarda específicamente en `customXml/contractGraph.xml`.
- **Vinculación por ID:** Este archivo no duplica el texto, sino que contiene los metadatos extendidos vinculados a los mismos **UUID** definidos en los tags de las cláusulas y oraciones de la Ola 1.
- **Contenido:** Aquí reside la información que Word no puede representar nativamente: el historial de origen (_provenance_), por qué se incluyó una cláusula (justificación) y si cumple con las reglas del negocio (evaluación).

##### 2. ProvenanceMark: Rastro a nivel de átomo

Para rastrear cambios a un nivel más granular que la oración, se introduce el **`ProvenanceMark`**:

- **Identidad en el texto:** Es una marca que lleva un `refId` apuntando directamente al almacén de procedencia.
- **Exclusión de Coalescing:** A diferencia de una marca de "Negrita", el sistema debe configurar esta marca para que **no fusione fragmentos de texto adyacentes** si tienen `refId` distintos. Esto permite que una sola oración contenga fragmentos de texto con orígenes diferentes sin que se mezclen técnicamente.

##### 3. Alimentación vía Event Store

La persistencia en el XML no es estática; se alimenta de un flujo de eventos generado por la actividad del usuario en el editor:

- **Captura de intenciones:** Plugins como el `SentenceTokenizerPlugin` emiten eventos específicos cuando una oración nace, se divide (_split_) o se fusiona (_merge_).
- **Ejemplo de flujo:** Cuando ocurre un `sentence_merged`, el sistema decide qué ID sobrevive y emite un evento que la Capa 2 captura para actualizar el grafo en el XML, asegurando que el historial de procedencia de la parte descartada no se pierda, sino que se registre la unión.

##### 4. Hacia el Esquema de Extensiones

El desarrollo de esta ola requiere definir un **esquema de TypeScript robusto** que conecte estas piezas. Este esquema debe permitir que las extensiones (como `ClauseExtension` o `SentenceExtension`) no solo se ocupen de cómo se ven los nodos, sino de cómo reportan sus cambios al almacén de eventos para que la persistencia en el Custom XML sea siempre fiel a la realidad del documento.

Al completar la Ola 2, el documento deja de ser solo texto con IDs para convertirse en un **objeto de datos vivo** que transporta su propia "memoria" legal de forma transparente e invisible para el usuario de Word.

¿Deseas que profundicemos en la estructura del esquema TypeScript para estas nuevas extensiones o prefieres revisar cómo se integra el **Knowledge Base Adapter** para alimentar este grafo con datos externos?

#### Avanzar con la Ola 2 (Provenance event store)


Para avanzar con la **Ola 2**, el sistema trasciende la simple "identidad" de los bloques (asegurada por los SDT en la Ola 1) para enfocarse en la **memoria y el contexto rico** del documento: de dónde viene el texto, por qué está ahí y si cumple con las reglas del negocio.

A continuación se detallan los pilares técnicos que componen esta fase:

##### 1. El Almacén: Custom XML Part

Mientras que la Ola 1 utiliza etiquetas SDT como anclas de identidad en el contenido visible, la Ola 2 necesita un hogar para el "grafo rico" (procedencia, justificaciones y evaluaciones) que Word no puede representar de forma nativa.

- **Persistencia física:** Se utiliza una **Custom XML Part** dentro del paquete `.zip` del archivo `.docx`, específicamente en el archivo `customXml/contractGraph.xml`.
- **Vínculo por ID:** Este XML no duplica el texto del contrato; en su lugar, utiliza los mismos **UUID** inyectados en los SDT para asociar metadatos complejos a cada cláusula u oración.

##### 2. ProvenanceMark: Trazabilidad a nivel de átomo

Para rastrear el origen de fragmentos de texto específicos que son más pequeños que una oración, se introduce el **`ProvenanceMark`**.

- **Referencia al Store:** Esta marca lleva un `refId` que apunta directamente al `ProvenanceStore` dentro del XML.
- **Exclusión de Coalescing:** A diferencia de una marca de "Negrita", esta marca **no debe permitir la fusión automática** (_coalescing_) de fragmentos de texto adyacentes si tienen `refId` distintos. Esto garantiza que, aunque el formato visual sea idéntico, el sistema sepa que una palabra proviene de una cláusula del _playbook_ y la siguiente fue redactada manualmente.

##### 3. Captura de Cambios vía Event Store

La Ola 2 se alimenta de las intenciones detectadas por los plugins de la capa semántica en tiempo real.

- **Eventos de Tokenización:** Cuando el `SentenceTokenizerPlugin` detecta que dos oraciones se fusionan (por ejemplo, al borrar un punto), publica un evento `sentence_merged`.
- **Consumo y Resolución:** La Capa 2 captura este evento y decide qué historial de procedencia debe sobrevivir o cómo se combinan las evaluaciones en el `contractGraph.xml`.
- **Interfaz Estable:** Aunque la lógica para detectar oraciones sea una heurística simple (como detectar `[.!?]` + espacio), la **interfaz de eventos es estable**, lo que permite mejorar el motor de detección en el futuro sin romper el sistema de persistencia.

##### 4. Evolución del Esquema (Refactorización de Fowler)

Al implementar la Ola 2, surge la necesidad de unificar la lógica. Como señalan las fuentes, los artículos, cláusulas y oraciones comparten gran parte de su comportamiento.

- **`IdentifiableNodeExtension`:** Se propone extraer una clase base abstracta que maneje tanto la serialización de los SDT (Ola 1) como la comunicación con el almacén de eventos y el grafo rico (Ola 2).
- **Validación:** El éxito de esta ola se mide mediante el "test de aceptación": la capacidad de cerrar el editor, abrir el archivo en Word, editarlo, y al volver al editor, recuperar no solo los IDs, sino todo el historial de procedencia y las alertas de cumplimiento intactas.

¿Deseas que profundicemos ahora en la estructura técnica de este **Custom XML** o prefieres conectar estas piezas con el **Knowledge Base Adapter** para ver cómo se traen los datos de los contratos padre?


#### Explorar el esquema de extensiones para la Ola 2

Explorar el esquema de extensiones para la **Ola 2** implica transitar de la simple "identidad" (asegurada por los SDT en la Ola 1) hacia la **"memoria y contexto"** del documento. Mientras que la Ola 1 se ocupa de qué es una cláusula, la Ola 2 se ocupa de **de dónde viene y por qué está ahí**.

A continuación se detalla la propuesta técnica para el esquema de extensiones y los tipos que habilitan el grafo rico en la Ola 2:

##### 1. El Esquema de Datos del Grafo (types.ts)

El corazón de la Ola 2 es el archivo `customXml/contractGraph.xml`. El esquema TypeScript debe reflejar la estructura de este grafo, vinculando los `UUID` de los nodos con su procedencia y evaluación:

```
// Estructura del customXml/contractGraph.xml
interface ContractGraph {
  nodes: Record<string, NodeMetadata>; // Key es el UUID del SDT
  provenanceStore: Record<string, ProvenanceEntry>;
}

interface NodeMetadata {
  provenanceRef?: string; // ID al provenanceStore
  justification?: string;
  evaluations: Evaluation[];
}

interface ProvenanceEntry {
  sourceId: string;   // Referencia al Knowledge Base (ej. ID de un contrato padre)
  author: string;
  timestamp: string;
  originalText?: string;
}
```

##### 2. La Extensión `ProvenanceMark`

Esta es la pieza más granular de la Ola 2. A diferencia de un nodo de bloque, es una **marca (Mark)** que permite rastrear la procedencia incluso si el texto se mueve o se edita parcialmente.

- **Identidad portadora:** Lleva un `refId` que apunta directamente al `ProvenanceStore` definido en el grafo.
- **Exclusión de coalescing:** Es vital configurar la marca para que **no fusione fragmentos de texto (runs)** automáticamente si tienen `refId` distintos, permitiendo que una misma oración tenga múltiples fuentes de procedencia.

##### 3. Evolución de las Extensiones de Nodo (Ola 1 → Ola 2)

En la Ola 2, extensiones como `ClauseExtension` y `SentenceExtension` dejan de ser meros contenedores de texto para convertirse en **emisores de eventos semánticos**:

- **Vínculo con el Almacén:** Los nodos ya no solo portan su `id`. Al ser renderizados o modificados, consultan el `ContractGraph` para mostrar información visual (como un "badge" de cumplimiento o riesgo) basada en las evaluaciones almacenadas.
- **Consumo de Eventos de Tokenización:** El esquema de extensiones debe estar preparado para capturar eventos como `sentence_merged`. Si el `SentenceTokenizerPlugin` fusiona dos oraciones, la extensión debe notificar al almacén de la Ola 2 para que este decida qué historial de procedencia prevalece o si se crea una entrada de "fusión" en el XML.

##### 4. La Abstracción de Fowler: `IdentifiableNodeExtension`

Siguiendo la recomendación de Fowler, al llegar a la Ola 2 surge la necesidad de una clase base abstracta para evitar duplicidad. El esquema propuesto para esta base sería:

```
abstract class IdentifiableNodeExtension extends NodeExtension {
  // Maneja la serialización común a SDT (Ola 1)
  abstract get sdtTag(): string;

  // Interfaz para interactuar con la Capa 2
  getMetadata(id: string): NodeMetadata {
    return this.context.graphStore.get(id);
  }

  // Hook para publicar cambios al Event Store
  onNodeUpdate(node: ProseMirrorNode) {
    this.context.eventStore.emit('node_modified', { id: node.attrs.id, ... });
  }
}
```

##### 5. Integración con el Knowledge Base Adapter

El esquema de la Ola 2 actúa como el **consumidor principal del Adapter**. Cuando una extensión detecta un cambio, el sistema utiliza el `refId` para que el adapter "resuelva" la información externa (por ejemplo, trayendo el texto original de la cláusula del playbook para compararlo con la versión editada).

En resumen, el esquema de la Ola 2 transforma el editor en un sistema de **"redline semántico"**, donde cada átomo de texto conoce su historia y su nivel de cumplimiento, persistiendo esta inteligencia dentro del propio archivo `.docx`.


#### ¿Cómo funciona el ProvenanceMark para evitar el coalescing?



El **ProvenanceMark** es una marca semántica diseñada para rastrear el origen (procedencia) de fragmentos de texto específicos dentro del editor. A diferencia de las marcas tradicionales de formato (como la negrita), su función principal es actuar como un **vínculo de referencia** hacia un almacén de datos externo denominado `ProvenanceStore`.

Para evitar el **coalescing** (la fusión automática de fragmentos de texto adyacentes), el sistema opera de la siguiente manera:

- **Atributo Identificador Único:** Cada marca lleva un atributo llamado `refId`. Aunque dos fragmentos de texto tengan el mismo formato visual, si sus `refId` son distintos, el sistema los trata como entidades separadas.
- **Configuración de Exclusión:** En la implementación técnica (basada en ProseMirror), la marca se define utilizando la propiedad `excludes` y atributos que no son por defecto. Esto le indica explícitamente al editor que **no debe fusionar** (coalesce) dos "runs" o secuencias de texto si sus identificadores de referencia no coinciden.
- **Granularidad Atómica:** Este mecanismo permite que, incluso dentro de una misma oración, puedan existir fragmentos con procedencias distintas sin que el editor "limpie" el documento uniendo las marcas, preservando así la trazabilidad exacta de cada palabra.
- **Propósito Legal:** Esta restricción es fundamental para mantener la integridad del **grafo de procedencia**, asegurando que el sistema sepa exactamente de qué cláusula del "playbook" o de qué contrato padre proviene cada parte del texto, evitando que se pierda la información de origen durante la edición fluida.

En resumen, el **ProvenanceMark** rompe deliberadamente el comportamiento estándar de los editores de texto de agrupar formatos idénticos para garantizar que la identidad semántica de cada fragmento permanezca intacta y distinguible.









#### Aterrizar el adapter del Knowledge Base





Aterrizar el **adapter del Knowledge Base (KB)** es el paso crítico para que el editor deje de ser una herramienta de procesamiento de texto y se convierta en una interfaz de inteligencia legal. Mientras que la Ola 1 se encarga de la estructura física y la Ola 2 de la historia del documento, el KB Adapter define el **vínculo con la "verdad" externa** (contratos padre, bibliotecas de cláusulas y playbooks).

Aquí te presento los pilares para aterrizar esta integración:

##### 1. El Propósito: El Puente de Contexto

El adapter actúa como una interfaz abstracta que desacopla el editor de la base de datos legal. Su función es responder a la pregunta: _"¿De dónde viene este contenido y bajo qué reglas se evalúa?"_. Permite que el editor se entere de:

- **Contratos Padre:** Para realizar comparaciones granulares (redlines semánticos) basadas en IDs y no solo en texto.
- **Biblioteca de Cláusulas:** Para sugerir reemplazos o "cláusulas estándar" que el abogado puede arrastrar al documento.
- **El Playbook:** Las reglas de negocio que disparan las evaluaciones (ej. "si la cláusula de indemnización no tiene ID del playbook, marcar como riesgo").

##### 2. Estructura del Adapter (TypeScript)

Siguiendo la filosofía de "hacer el cambio fácil" y evitar el over-engineering inicial, el adapter debe definirse como una interfaz que las extensiones de contrato consumen:

```
interface KnowledgeBaseAdapter {
  // Búsqueda de la fuente de verdad
  getClauseTemplate(templateId: string): Promise<ClauseTemplate>;

  // Obtención de reglas de evaluación para una cláusula o artículo
  getPlaybookRules(nodeId: string, context: ContractContext): Promise<Rule[]>;

  // Vinculación de procedencia (Provenance)
  resolveProvenance(refId: string): Promise<ProvenanceSource>;
}
```

##### 3. Conexión con la Capa Semántica

El adapter interactúa principalmente con dos elementos ya definidos en las fuentes:

- **Vínculo vía UUID:** El adapter utiliza los IDs estables generados por el `IdAssignmentPlugin`. Cuando el sistema detecta un `clauseId`, el adapter consulta en la KB si ese ID corresponde a una cláusula del playbook o si es una "desviación" negociada.
- **Alimentación del ProvenanceMark:** El `ProvenanceMark` (que lleva un `refId`) es el consumidor principal del adapter. Mientras el editor muestra el texto, el adapter "resuelve" ese `refId` para mostrarle al usuario, por ejemplo, que esa oración específica fue extraída de un contrato de servicios de 2023.

##### 4. Flujo de Trabajo: El "Círculo Virtuoso"

1. **Ingesta:** El `SdtRoundTripPlugin` carga el documento y el adapter busca coincidencias de los IDs en la base de conocimientos.
2. **Enriquecimiento:** Si un párrafo no tiene ID (es texto plano), el adapter puede sugerir "promoverlo" a una cláusula estándar si el texto es similar a uno de la biblioteca.
3. **Evaluación:** En cada transacción, el sistema puede enviar el estado del documento al adapter para que este devuelva "alertas de playbook" basadas en la estructura semántica actual.

##### 5. Recomendación de Diseño (Inspirada en Fowler y DHH)

Para evitar la **deuda real** mencionada en las fuentes:

- **No sintonices el adapter con un backend específico aún:** Mantén la interfaz genérica.
- **Implementa un "MockAdapter" primero:** Que devuelva datos estáticos de un JSON para probar la Ola 1 y 2 sin depender de que la API de la base de conocimientos esté terminada.
- **Uso de Eventos:** El adapter no debe "tirar" del editor; debe suscribirse a los eventos del **Event Store** (Ola 2). Por ejemplo, cuando se emite un evento `sentence_merged`, el adapter puede decidir si la nueva oración fusionada aún cumple con la regla de procedencia original.

Aterrizar el adapter permite que la **Ola 2** no sea solo una base de datos de eventos, sino un sistema con **conciencia legal**.



#### ¿Cómo se almacena el grafo rico en la Custom XML Part?


El almacenamiento del **grafo rico** (que incluye procedencia, justificaciones y evaluaciones) se realiza mediante un componente específico de la **Ola 2** denominado **Custom XML Part**.

A continuación se detalla su funcionamiento técnico según las fuentes:

- **Ubicación física:** El grafo se guarda en un archivo XML dentro de la estructura comprimida del documento `.docx` (que es, técnicamente, un archivo .zip). La ruta específica dentro de este paquete es **`customXml/contractGraph.xml`**.
- **Mecanismo de vinculación:** Este archivo no almacena el texto del contrato directamente, sino metadatos que están **referenciados por los mismos IDs** (UUIDs) que el sistema inyecta en los nodos visibles del documento (cláusulas y oraciones) mediante las etiquetas SDT.
- **Contenido del grafo:** Mientras que las etiquetas SDT actúan como "anclas" de identidad en el contenido visible, la Custom XML Part es el hogar de la información pesada que Word no puede representar de forma nativa:
    - **Provenance (Procedencia):** El historial de origen de cada fragmento de texto.
    - **Justificaciones:** Los fundamentos legales o de negocio asociados a una cláusula.
    - **Evaluaciones:** El resultado de reglas de cumplimiento o análisis del _playbook_.
- **Captura de cambios:** El sistema alimenta este grafo a través de un **Event Store** que captura eventos publicados por plugins como el `SentenceTokenizerPlugin`. Por ejemplo, si dos oraciones se fusionan, se emite un evento `sentence_merged` que la Capa 2 consume para actualizar el grafo en la Custom XML Part, decidiendo qué historial de procedencia debe prevalecer.
- **Ventaja del diseño:** Al estar separado del contenido principal (`document.xml`), el grafo rico es **invisible para el usuario en Word** y no interfiere con el renderizado o la paginación del documento, pero permanece "pegado" al archivo durante todo su ciclo de vida.

Este enfoque garantiza que, cuando el editor vuelve a cargar el `.docx`, pueda reconstruir no solo la estructura del contrato, sino también todo su **contexto inteligente y legal** intacto.



