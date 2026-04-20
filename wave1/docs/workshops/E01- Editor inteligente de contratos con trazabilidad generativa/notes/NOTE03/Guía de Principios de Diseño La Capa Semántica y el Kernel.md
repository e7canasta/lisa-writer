# Guía de Principios de Diseño: La Capa Semántica y el Kernel

**1. Introducción y Propósito de la Arquitectura**

El objetivo fundamental de la **"Ola 1"** es establecer la base semántica del editor. No estamos construyendo un procesador de texto genérico, sino un entorno de ingeniería legal donde el documento es un grafo de entidades con significado. Para que esto funcione, elementos como `Article`, `Clause` y `Sentence` deben ser tratados como **"ciudadanos de primera clase"**.

El éxito de nuestra implementación se define por la **identidad estable**: la capacidad de que un identificador único (UUID) sobreviva intacto al ciclo de vida completo del dato. Si un abogado edita el documento en Word y luego lo reimporta a nuestro editor, la estructura debe permanecer inalterada. La supervivencia del dato en el flujo bidireccional Word ↔ Editor ↔ Word es nuestro único norte.

**Misión Principal:** Garantizar que cada unidad semántica del contrato mantenga su identidad y metadatos a través de transformaciones complejas, permitiendo un "round-trip" perfecto entre formatos sin degradación de la estructura ni pérdida de procedencia.

Esta visión de identidad persistente nos obliga a tomar decisiones drásticas sobre cómo "anclamos" nuestros metadatos en el formato físico de Microsoft Word.

**2. Decisión de Diseño #1: Identidad Estable mediante SDT**

Para que la identidad de una cláusula persista en el ecosistema de Office, utilizamos los **Structured Document Tags (SDT)** (o _Content Controls_). A diferencia de los atributos personalizados que pueden ser eliminados por Word al limpiar el documento, los SDT son nodos nativos `<w:sdt>` que envuelven el contenido y son respetados por el motor de renderizado de Microsoft.

|   |   |   |
|---|---|---|
|Criterio|Structured Document Tags (SDT)|Atributos Custom / `_originalFormatting`|
|**Soporte Nativo Word**|Excelente (Desde Word 2007+).|Limitado; propenso a pérdida en limpiezas.|
|**Visibilidad Usuario**|Feedback tenue (bordes al seleccionar).|Invisible; falta de contexto de "bloque".|
|**Impacto Render**|Transparente (Word los pagina normalmente).|Nulo.|
|**Persistencia Metadatos**|Robusta (UUID y discriminadores en tags).|Muy frágil ante ediciones externas.|

**Limitaciones y Almacenamiento Extendido:** Los SDT son excelentes anclas, pero tienen un límite de capacidad. Por ello, la arquitectura separa el "ancla" del "grafo":

- **SDT:** Almacena solo el discriminador de tipo (`clause:*`, `article:*`) y el UUID.
- **Custom XML Part:** El grafo rico de procedencia (_provenance_), justificaciones y evaluaciones se almacena en un archivo dedicado dentro del .docx: `customXml/contractGraph.xml`.

La identidad a nivel de bloque (Cláusula) es el primer paso, pero la verdadera "Tensión Arquitectónica" surge cuando bajamos al nivel más granular: la oración.

**3. Decisión de Diseño #2: Gestión de la 'Deuda Real' en Oraciones**

Modelar la **Sentence** (Oración) como un nodo de bloque rompería la fluidez de la edición. Por ello, hemos decidido modelarla como un **inline grouping** (un nodo _inline_ que contiene texto _inline_). Esta es una decisión de "deuda real": asumimos una complejidad técnica elevada en el kernel para no penalizar la experiencia de escritura del usuario.

Enfrentamos tres desafíos críticos derivados de esta tensión:

1. **Límites de Párrafo:** Al ser nodos _inline_, las oraciones no pueden cruzar límites de párrafo por definición de ProseMirror, lo cual protege la estructura pero complica la gestión de párrafos que terminan sin puntuación.
2. **La fragmentación del "Enter":** Si un usuario presiona Enter en medio de una oración, debemos decidir algorítmicamente cómo se divide la identidad y qué sucede con el ID preexistente.
3. **Rebalanceo y Coalescing:** El motor de ProseMirror tiende a fusionar "runs" de texto. Debemos impedir el _run coalescing_ de forma quirúrgica para que dos oraciones adyacentes no se mezclen, manteniendo la integridad de los rangos y sus IDs únicos durante cada transacción.

**4. El Vocabulario del Dominio: Extensiones de Contrato**

Nuestro paquete `@tu-org/contract-extensions` define el lenguaje del editor. Aquí el "cómo" implementamos cada pieza refleja nuestra filosofía de diseño:

### 1. Article (Artículo)

Es el agrupador de nivel superior.

- **Insight de diseño:** La numeración (ej. 1.1, 1.2) se calcula exclusivamente en **tiempo de renderizado**. No se almacena en el documento para evitar escrituras masivas y conflictos de sincronización cada vez que se reordena un artículo.

### 2. Clause (Cláusula)

Es la unidad atómica de bloque y el punto de anclaje principal para el SDT. Es el contenedor donde reside la lógica legal fundamental.

### 3. Sentence (Oración)

El átomo más fino. Se implementa como un nodo con `inline: true`.

- **Insight de diseño:** Para no distraer al abogado, el feedback visual es un **borde inferior dotted tenue** que solo aparece al hacer _hover_. Es un recordatorio sutil de que el sistema está trackeando esa unidad.

### 4. ProvenanceMark (Marca de Procedencia)

A diferencia de un estilo (como negrita), esta marca vincula el texto con el `ProvenanceStore`.

- **Insight de diseño:** Esta marca tiene prohibido el _coalescing_. Si dos fragmentos de texto tienen IDs de procedencia distintos, **nunca** deben fusionarse, incluso si su formato visual es idéntico.

**5. Los Guardianes del Invariante: Plugins y Hooks**

La integridad del sistema se apoya en mecanismos de control automáticos. Es vital distinguir entre los plugins del estado del editor y las intervenciones en el motor.

**Garantías de Integridad (ProseMirror Plugins):**

- [ ] **IdAssignmentPlugin:** Garantiza que ningún `Article`, `Clause` o `Sentence` nazca sin un UUID. Si un nodo es creado, este plugin le asigna su identidad inmediatamente.
- [ ] **SentenceTokenizerPlugin:** El más delicado. Detecta puntos, exclamaciones o interrogaciones para gestionar el nacimiento, división o fusión de oraciones, decidiendo qué ID sobrevive en cada operación.

**Intervención en el Kernel (Kernel Hooks):**

- [ ] **SdtRoundTripPlugin:** **No es un plugin estándar de ProseMirror.** Es una "cirugía" en el pipeline de parse/serialize del kernel forkeado. Es el responsable de transformar los `<w:sdt>` de Word en nodos semánticos durante la carga y realizar el proceso inverso al exportar.

**6. Filosofía de Desarrollo y Validación (Ola 1)**

Como mentores, adoptamos principios pragmáticos para evitar que la ingeniería nos bloquee:

- **Abstracción Temprana (Fowler):** Aplicamos la regla de tres. No intentamos crear una clase `IdentifiableNodeExtension` genérica hasta que Article, Clause y Sentence estén funcionando y el dolor de la duplicación sea real.
- **Validación de Salida (Beck):** Este es nuestro test de estrés. **"Si no puedes pasar el test de round-trip (ID entra → ID sale igual), no shipees nada más."** La integridad del UUID es la máxima prioridad del Sprint 1.
- **Simplicidad Heurística (DHH):** No construyas un motor de NLP para detectar oraciones. Usa una heurística simple: `[.!?]` seguido de espacio. Si una abreviatura en español como **"Sr."** rompe la oración, se soluciona con un caso de borde específico, no con sobre-ingeniería de inteligencia artificial.

**7. Conclusión: El Test de Aceptación**

Al completar la Ola 1, el desarrollador debe verificar estos 5 resultados tangibles:

1. **Carga Estructurada:** Un `.docx` con etiquetas SDT se carga reconociendo automáticamente las Cláusulas.
2. **Promoción Semántica:** Un párrafo plano puede "promoverse" a Cláusula (wrap) asignándole un ID persistente.
3. **Persistencia de Identidad:** Los IDs de las cláusulas sobreviven a ediciones intensas del contenido interno.
4. **Tokenización en Tiempo Real:** El sistema genera eventos de creación/fusión de oraciones mientras el usuario escribe.
5. **Exportación Certificada:** El archivo generado abre en Word sin errores de estructura y conserva los metadatos semánticos.

Tras validar estos puntos, nos enfrentamos a la siguiente gran decisión arquitectónica: ¿Avanzamos hacia la **Ola 2** para gestionar el almacenamiento persistente del grafo en el `customXml/contractGraph.xml`, o priorizamos el **Knowledge Base** para conectar el editor con nuestra biblioteca de cláusulas preexistentes?