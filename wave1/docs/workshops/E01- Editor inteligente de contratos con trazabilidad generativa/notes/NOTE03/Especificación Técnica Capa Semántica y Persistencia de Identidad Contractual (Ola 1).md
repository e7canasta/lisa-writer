# Especificación Técnica: Capa Semántica y Persistencia de Identidad Contractual (Ola 1)

## 1. Introducción y Visión Estratégica de la Ola 1

La implementación de la "Ola 1" constituye el cimiento arquitectónico de nuestra Capa Semántica. Su objetivo estratégico es elevar las entidades fundamentales del dominio legal —**Artículo (Article), Cláusula (Clause) y Oración (Sentence)**— al rango de "ciudadanos de primera clase" dentro del kernel del editor. Al dotar a estos nodos de una identidad estable y persistente, transformamos un documento de texto plano en una estructura de datos con significado legal que sobrevive a todo su ciclo de vida.

Técnicamente, el éxito de la Ola 1 se define por lograr un **"round-trip" íntegro** entre Microsoft Word y el editor web. El sistema debe garantizar que los metadatos de identidad (IDs) permanezcan inalterados tras múltiples exportaciones y ediciones externas. Es crucial entender que, en esta fase, utilizamos los **Structured Document Tags (SDT)** como anclas de identidad en el archivo `.docx`, preparando el terreno para la Ola 2, donde desplegaremos el "Grafo Rico" de procedencia y justificaciones en una **Custom XML Part** (`contractGraph.xml`).

Esta decisión de diseño asegura que la identidad sea el eje inamovible sobre el cual construiremos la inteligencia contractual posterior.

## 2. Fundamentos de Diseño: Identidad Estable y Modelo de Datos

En un flujo de trabajo legal donde la edición asíncrona en Word de escritorio es la norma, la identidad estable es el único pilar que garantiza la integridad contractual. Sin una referencia inalterable, la edición concurrente y la conciliación de cambios (asíncrona) derivarían en una pérdida masiva de metadatos semánticos.

### Justificación de Structured Document Tags (SDT)

Para la persistencia en Word, hemos descartado el uso de atributos personalizados o marcas de estilo en favor de los **Structured Document Tags (SDT)** o _Content Controls_. Esta decisión se fundamenta en:

- **Preservación Nativa:** Word (2007+) respeta y mantiene los nodos `<w:sdt>` incluso si un tercero edita el documento en aplicaciones externas. El `tag` y el `id` permanecen intactos.
- **Visibilidad Estratégica:** Ofrecen un feedback visual no intrusivo (un borde tenue al entrar en la unidad) que comunica al usuario la existencia de una entidad semántica sin romper la estética del contrato.
- **Transparencia de Renderizado:** Word procesa los SDT de forma fluida, permitiendo una paginación y formateo idénticos a los de un documento estándar.
- **Discriminación de Tipo:** El campo `tag` se utiliza para el tipo de entidad (ej: `clause:123`) mientras que el `id` porta el UUID único que servirá de clave primaria en nuestro grafo.

### Arquitectura de la Oración (Sentence) como Nodo Inline

Modelar oraciones presenta un desafío técnico mayor. Definirlas como nodos de bloque rompería la fluidez de la edición (impidiendo saltos de línea naturales o edición multilineal dentro de una unidad semántica).

La solución adoptada es modelar la **Sentence como un nodo inline con contenido inline** (`group: 'inline', content: 'inline*'`). Reconocemos que esta complejidad es la **"deuda real de la Tensión #1"** (semántica vs. UX): es un compromiso necesario para evitar los problemas de "run coalescing" del kernel y permitir una granularidad de procedencia a nivel de oración.

### Matriz de Entidades Semánticas

|   |   |   |   |
|---|---|---|---|
|Entidad|Tipo de Nodo|Mecanismo de Identidad|Impacto en Word|
|**Article**|Block (Agrupador)|UUID en SDT|Agrupador con numeración dinámica (Render-only)|
|**Clause**|Block|UUID en SDT|Unidad atómica con borde de Content Control|
|**Sentence**|Inline|UUID en Atributos/SDT|Invisible por defecto; borde inferior tenue en hover|

## 3. Arquitectura del Paquete `@tu-org/contract-extensions`

La lógica de dominio se encapsula en el paquete `@tu-org/contract-extensions`, diseñado para inyectarse directamente en el componente `<DocxEditor>`.

### Componentes Centrales del Dominio

1. **ClauseExtension:** Define la unidad atómica de negociación. Gestiona el mapeo entre los nodos de ProseMirror y los elementos `<w:sdt>` de Word.
2. **ArticleExtension:** Actúa como agrupador de cláusulas. Crucialmente, **la numeración se calcula dinámicamente en el renderizado**. No almacenamos "Artículo 1" en el XML para evitar que una simple renumeración genere cambios masivos ("noise" o "dirty diffs") en el archivo físico.
3. **SentenceExtension:** El átomo más fino de la estructura. Implementado como un `<span>` con borde inferior `dotted` visible solo en hover. Es la unidad mínima para el rastreo de cambios.
4. **ProvenanceMark:** A diferencia de las extensiones anteriores, esta es una marca de estilo (mark) que porta un `**refId**`. Este ID apunta específicamente a un `ProvenanceStore` externo. Técnicamente, esta marca **debe excluir el "coalescing"**: dos fragmentos de texto adyacentes con `refId` distintos no deben fusionarse nunca, protegiendo así la integridad de la procedencia.

**Nota de Refactorización (Regla de Tres):** Siguiendo el consejo de Fowler, aunque Article, Clause y Sentence comparten lógica de IDs, no crearemos la abstracción `IdentifiableNodeExtension` hasta que la duplicación sea evidente y dolorosa. "Hacer el cambio fácil" primero, abstrayendo solo tras el tercer caso real.

## 4. Mecanismos de Control e Integridad (ProseMirror Plugins)

Los plugins actúan como los "guardianes de invariantes" del documento, asegurando que la estructura semántica se mantenga sin intervención del usuario.

- **IdAssignmentPlugin:** Monitorea cada transacción para asegurar que ningún nodo de tipo artículo, cláusula u oración nazca sin un identificador único no-nulo. Es el garante de la trazabilidad.
- **SentenceTokenizerPlugin:** Implementa la lógica de segmentación. Siguiendo la advertencia de DHH para evitar el _over-engineering_, utilizaremos una **heurística simple** basada en delimitadores `[.!?]` seguidos de espacio.
    - **Lógica de Integridad:** En caso de un "split" de oración, el **ID original se preserva en el lado izquierdo** (denotando continuidad histórica), mientras que el fragmento derecho recibe una nueva identidad.
- **SdtRoundTripPlugin:** Es la única "cirugía" necesaria en el kernel del parser/serializer de OOXML. Consiste en aproximadamente 200 líneas de código que transforman los tags `<w:sdt>` de Word en nodos de ProseMirror durante la carga y viceversa durante la exportación, manteniendo los metadatos intactos.

## 5. Validación de la Ola 1 y Resultados Esperados

La Ola 1 no se considera finalizada por sus características visuales, sino por la **estabilidad de su interfaz de eventos**. Una vez implementada, el sistema podrá cargar documentos, promover párrafos a cláusulas y persistir identidades de forma absoluta.

### Capacidades Finales Obtenidas

- Carga y reconocimiento nativo de estructuras semánticas mediante SDT.
- Persistencia de identidad en el ciclo de vida Word ↔ Web.
- Tokenización automática de oraciones con eventos de creación y fusión.
- Minimización de "ruido" en el archivo mediante numeración dinámica de artículos.

### El Test de Aceptación de Beck (Go/No-Go Gate)

Este test es el criterio único para decidir si avanzamos a la Ola 2. Si este flujo falla, la arquitectura no es válida para producción:

**Procedimiento del Test:**

1. Cargar un DOCX con una cláusula identificada en el editor web.
2. Editar el texto de dicha cláusula en el editor web y guardar.
3. Abrir el archivo en Word de escritorio.
4. Agregar un párrafo extra **dentro** de esa misma cláusula usando Word.
5. Guardar y volver a cargar en el editor web.

**Resultado Exitoso:** Si la cláusula mantiene su ID original y el nuevo párrafo está correctamente integrado dentro del nodo semántico, la apuesta arquitectónica es exitosa.

Con la validación de este test, habremos establecido una base sólida para la gestión de Provenance y la integración con la Base de Conocimientos en las fases sucesivas.