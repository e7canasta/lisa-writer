# Plan de Aseguramiento de Calidad: Extensiones de Dominio Contractual

## 1. Marco Estratégico y Objetivos de Validación

El presente Plan de Aseguramiento de Calidad (QA) establece los protocolos para la validación de la "Ola 1" de nuestro editor contractual, centrada en las extensiones de **Article (Artículo), Clause (Cláusula) y Sentence (Oración)**. En el ecosistema LegalTech, la integridad de un contrato no reside únicamente en su prosa, sino en la estabilidad de su estructura subyacente. La validación de esta fase es crítica: si un ID se corrompe o se pierde, se rompe la trazabilidad histórica y la capacidad de auditoría, lo que erosiona la confianza del abogado en la herramienta. La estabilidad técnica no es un fin en sí mismo, sino el pilar de la validez jurídica del documento digital.

**Análisis de Valor y Mitigación de Riesgos** Una falla en la identidad de los IDs desconecta la cláusula de sus evaluaciones previas en el grafo de conocimiento. Este plan mitiga el riesgo de pérdida de trazabilidad mediante la verificación rigurosa de los mecanismos de persistencia, asegurando que la tecnología sea un facilitador invisible pero infalible de la práctica legal.

**Objetivos Centrales de QA:**

- **Estabilidad de Identidad:** Garantizar que cada entidad mantenga un UUID único e invariable durante su ciclo de vida.
- **Integridad Semántica:** Asegurar que la segmentación de oraciones y bloques no interfiera con la edición fluida.
- **Fidelidad en el Round-Trip:** Validar que el documento viaje entre el editor y Microsoft Word sin pérdida de metadatos.

Estos objetivos estratégicos se operativizan mediante mecanismos de persistencia técnica que transforman un documento plano en un grafo de dominio legal robusto.

--------------------------------------------------------------------------------

## 2. Protocolo de Identidad Estable: Validación de Structured Document Tags (SDT)

La persistencia de datos utiliza mecanismos nativos de Word: **Structured Document Tags (SDT)**. La identidad no es una opción estética, sino una invariante del sistema. Aunque el grafo rico (Wave 2) residirá en un `Custom XML Part` (`customXml/contractGraph.xml`), los SDT actúan como el ancla de identidad necesaria para la interoperabilidad.

### Criterios de Validación de Metadatos

El equipo de QA debe verificar que los nodos `<w:sdt>` cumplan con los siguientes criterios:

|   |   |   |
|---|---|---|
|Característica|Comportamiento Esperado (SDT)|Riesgo de Métodos Custom (Atributos)|
|**Persistencia**|Word preserva el Tag y el ID nativamente.|El software externo suele limpiar atributos no estándar.|
|**Integridad Textual**|Protege la unidad semántica.|**Run Coalescing:** Word fusiona runs adyacentes, destruyendo marcadores.|
|**Transparencia**|Word los pagina como si no existieran (_mostly transparent_).|Pueden afectar el flujo visual y el espaciado.|
|**Metadatos**|Tag (tipo) e ID (UUID) protegidos en `<w:sdtPr>`.|Alta probabilidad de borrado accidental en ediciones externas.|

### Validación de Invariantes: IdAssignmentPlugin

Se debe confirmar el rol estricto del `IdAssignmentPlugin`. Bajo el mandato de que **"nada nace sin ID"**, el QA verificará:

1. Que cada transacción de ProseMirror asigne un UUID no nulo a nuevos nodos Clause, Article o Sentence.
2. Que la funcionalidad sea prioritaria sobre la abstracción. Siguiendo a Fowler, validaremos primero la implementación en cada extensión antes de promover la extracción a una clase base `IdentifiableNodeExtension`.

_Transición: Una vez garantizada la identidad del contenedor, validaremos la dinámica de los elementos internos: las oraciones._

--------------------------------------------------------------------------------

## 3. Dinámica del Tokenizador de Oraciones e Integridad Semántica

Modelar oraciones como nodos _inline_ (ProseMirror: `group: 'inline', content: 'inline*', inline: true`) permite delimitar rangos semánticos sin fragmentar la experiencia de escritura. El QA debe asegurar que el usuario perciba una edición natural mientras el sistema gestiona IDs invisibles.

### Análisis de Comportamiento: SentenceTokenizerPlugin

Se validarán tres transacciones críticas:

1. **Nacimiento:** Creación de un nodo `Sentence` con ID al detectar un delimitador.
2. **Split (División):** Al editar una oración e insertar un delimitador, el ID original debe permanecer siempre en el fragmento del lado izquierdo.
3. **Merge (Fusión):** Al borrar un delimitador, las oraciones se fusionan. El ID superviviente debe ser el de la izquierda; el ID derecho se descarta.

### Heurística de Validación (DHH)

Evitaremos el _over-engineering_ aplicando la "heurística más simple": se validarán únicamente los delimitadores **[ . ! ? ] seguidos de un espacio o fin de párrafo**. Para la Ola 1, no se requiere perfección NLP; si abreviaturas como "Sr." rompen el tokenizer, se considera un comportamiento aceptable bajo este protocolo.

### Manejo de Eventos

El QA debe verificar mediante inspección de logs que, ante cada fusión, el sistema dispare el evento `sentence_merged`. Este evento es vital para que la Capa 2 (Event Store) procese la consolidación del grafo.

--------------------------------------------------------------------------------

## 4. Verificación del Round-Trip OOXML (Editor ↔ Word)

El "Round-Trip" es la prueba de fuego de la arquitectura. Requiere una "cirugía" precisa en el kernel del editor, específicamente en los directorios `packages/core/src/docx/parser/` y `packages/core/src/docx/serializer/`.

### Protocolo de Prueba del SdtRoundTripPlugin

1. **Parser:** Verificar que al importar un XML, el sistema detecte `<w:sdt>` y los transforme en atributos intermedios para `ClauseExtension`.
2. **Serializer:** Confirmar que los nodos de ProseMirror se envuelvan correctamente en etiquetas `<w:sdtPr>` al exportar.

**VALIDACIÓN CRÍTICA: Exclusión de Coalescing en ProvenanceMark** El `ProvenanceMark` vincula el texto con el almacén de procedencia. QA debe verificar que la configuración del esquema use **"excludes" y atributos no-default** para impedir que dos runs adyacentes con `refId` distintos se fusionen, incluso si su formato visual es idéntico. **Éxito:** El XML debe mostrar dos etiquetas `<w:r>` separadas.

Esta transparencia es vital para que el documento sea compatible con abogados externos que utilicen versiones estándar de Word, garantizando que nuestra estructura semántica no interfiera con la interoperabilidad universal del archivo.

--------------------------------------------------------------------------------

## 5. Criterios de Aceptación y el "Test de Beck"

Siguiendo la exigencia de Kent Beck, la validación para el paso a producción es binaria.

### Matriz de Aceptación (Checklist Ola 1)

|   |   |   |
|---|---|---|
|Caso de Prueba|Acción / Validación|Criterio de Éxito|
|**Promoción Semántica**|Carga de .docx plano -> Comando `wrapInClause`.|Asignación inmediata de UUID.|
|**Estabilidad UUID**|Edición intensiva de contenido en Cláusula.|El `clauseId` permanece invariable.|
|**Persistencia SDT**|Guardar -> Abrir en Word -> Inspeccionar XML.|Presencia de `<w:sdt>` con metadatos correctos.|
|**Integridad Round-Trip**|Re-importar el .docx editado externamente.|Reconstrucción exacta del grafo semántico original.|
|**Tokenización**|Tipear oraciones con delimitadores `[ . ! ? ]`.|Generación de `sentenceId` y borde dotted (hover) visible.|
|**No-Coalescing**|Dos `ProvenanceMark` adyacentes con distinto `refId`.|El serializador genera dos runs separados en OOXML.|

**MANDATO FINAL:** Si el test de _round-trip_ falla en cualquier aspecto de integridad de IDs durante el Sprint 1, **no se procederá con la Ola 2**. La estabilidad de la persistencia es un pre-requisito no negociable para el despliegue del Event Store.

**Conclusión:** Este plan garantiza que la base del edificio LegalTech sea sólida. Al validar la identidad estable y la fidelidad del round-trip, aseguramos que nuestra arquitectura sea técnicamente elegante y funcionalmente infalible.