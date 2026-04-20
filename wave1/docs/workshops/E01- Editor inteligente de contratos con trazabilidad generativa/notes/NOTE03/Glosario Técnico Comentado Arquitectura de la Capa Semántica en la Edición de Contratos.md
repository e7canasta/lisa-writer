# Glosario Técnico Comentado: Arquitectura de la Capa Semántica en la Edición de Contratos

La **Capa Semántica** representa el núcleo de inteligencia de nuestro editor. No se trata simplemente de renderizar texto, sino de dotar al documento de una estructura de datos viva donde cada elemento —desde un artículo hasta una oración— posee identidad, historia y propósito. En esta "Ola 1", el objetivo fundamental es establecer la infraestructura necesaria para que estos elementos se conviertan en ciudadanos de primera clase dentro del sistema, garantizando que la información no se pierda en el intercambio con herramientas externas.

## 1. Fundamentos de la Identidad y Persistencia

Para que un sistema de edición sea robusto, la identidad de sus componentes debe ser inmutable y persistente a través de diversos entornos de edición.

### Identidad Estable (Stable Identity)

Se define como la garantía de que un identificador único (UUID) asignado a un nodo del documento sobreviva íntegramente a su ciclo de vida. El mayor desafío técnico reside en el **"round-trip"** (Word ↔ editor ↔ Word): la capacidad de exportar un archivo a formato .docx, permitir que un tercero lo edite en Microsoft Word y volver a importarlo sin que los metadatos se corrompan. La estabilidad de esta identidad es la piedra angular que permite rastrear cambios y auditorías de forma unívoca.

### Structured Document Tags (SDT) / Content Controls

Son etiquetas nativas del estándar OOXML (nodos `<w:sdt>`) que envuelven contenido específico. En nuestra arquitectura, el SDT actúa como un ancla de identidad. El atributo **Tag** del SDT transporta un discriminador de tipo (`clause:*`, `article:*`, o `sentence:*`) y el **ID** porta el UUID correspondiente.

|   |   |   |
|---|---|---|
|Característica|SDT (Content Controls)|Alternativas (Atributos Custom / `_originalFormatting`)|
|**Persistencia**|Word 2007+ los preserva nativamente, incluso tras ediciones externas.|Riesgo crítico de pérdida si el archivo se manipula en editores externos.|
|**Visibilidad**|Aparecen como contenedores tenues; comunican estructura jerárquica al usuario.|Suelen ser invisibles o ensucian el estilo visual del texto base.|
|**Impacto en Render**|Transparentes para el kernel; Word los pagina sin alterar el flujo visual.|Pueden forzar saltos de línea o corromper la lógica de formato del motor.|

### Custom XML Part

Mientras que el SDT guarda la identidad base, la información compleja reside en una **Custom XML Part** dentro del paquete .zip del documento, específicamente en la ruta `customXml/contractGraph.xml`. Este archivo funciona como un **"grafo rico"** que almacena la procedencia (_provenance_), justificaciones y evaluaciones de cada nodo. Es la memoria histórica del contrato que viaja oculta dentro del archivo estándar.

Al consolidar esta identidad estable, los fragmentos de texto dejan de ser cadenas de caracteres aisladas para transformarse en entidades con las que el sistema puede interactuar de forma programática y predecible.

--------------------------------------------------------------------------------

## 2. Modelado de Dominio: Estructuras de Bloque e Inline

La jerarquía del documento se divide según su función lógica y su comportamiento durante la edición manual.

### Nodos de Bloque (Block Nodes) - Article y Clause

Los **Artículos** y las **Cláusulas** se modelan como unidades atómicas de bloque.

- **Jerarquía:** El Artículo actúa como un contenedor lógico de Cláusulas.
- **Numeración Dinámica:** Para evitar escrituras innecesarias en el documento y conflictos de fusión (_merge conflicts_), la numeración (ej. 1.1, 2.1.4) no se almacena en el XML. Se calcula dinámicamente durante el renderizado, permitiendo que el documento se reestructure sin alterar los datos persistidos.

### Nodos Inline (Inline Nodes) - Sentence

La **Oración** es el átomo más fino de nuestra arquitectura. Aunque lógicamente parece una sección, se modela técnicamente como un nodo _inline_ (en línea) para no romper la fluidez de la escritura.

- **Tensión Arquitectónica:** Esta decisión es una solución estratégica para evitar la "deuda técnica" de enfrentarse al _run coalescing_ (fusión de fragmentos) del kernel de Word. Si las oraciones fueran bloques, no se podría presionar "Enter" o cruzar párrafos sin fragmentar la lógica del dominio.
- **Beneficios:** Proporciona un feedback visual no intrusivo (borde inferior punteado en _hover_) y permite delimitar rangos de texto con un ID único para un rastreo de alta precisión.

### Provenance Mark

Es una marca técnica (similar a un formato de negrita, pero con carga semántica) que vincula un fragmento de texto con su origen mediante un `refId`.

**Regla de Integridad:** Se debe **"excluir el coalescing"**. Dos marcas de procedencia adyacentes NO deben fusionarse bajo ninguna circunstancia si tienen `refId` distintos, incluso si su formato visual (fuente, color) es idéntico. Cada una debe mantener su frontera de datos independiente.

Establecer estos nodos es solo el cimiento; la integridad del sistema depende de la implementación de "guardianes" lógicos que supervisen las transacciones de edición en tiempo real.

--------------------------------------------------------------------------------

## 3. Mecánica de Plugins y Lógica del Sistema

Los plugins de ProseMirror actúan como los motores de cumplimiento de las reglas del dominio durante la interacción del usuario.

### IdAssignmentPlugin y el Invariante

Este plugin es el **ejecutor de integridad** del documento. Su misión es garantizar el **invariante**: la regla absoluta de que ningún nodo de tipo `article`, `clause` o `sentence` nazca sin un ID no-nulo. Supervisa cada transacción y asigna UUIDs automáticamente a los nuevos nodos, asegurando que el sistema nunca entre en un estado inválido.

### SentenceTokenizerPlugin (Heurística de Tokenización)

Gestiona el ciclo de vida de las oraciones basándose en delimitadores (puntos, signos de interrogación, etc.) y publica eventos para que las capas superiores reaccionen.

1. **Nacimiento (Split):** Al tipear un punto y espacio, el sistema detecta el fin de una oración. El ID original se mantiene en el lado izquierdo y nace un nuevo ID para la derecha.
2. **Fusión (Merge):** Al borrar un delimitador, el plugin fusiona dos oraciones. El ID superviviente es el de la izquierda y el de la derecha se descarta, publicando un evento `sentence_merged` que la Capa 2 captura para actualizar el grafo de conocimiento.
3. **Edición Interna:** Si se escribe dentro de la oración, el ID se preserva, reconociendo la continuidad de la entidad.

### SdtRoundTripPlugin (La "Cirugía" del Kernel)

Es el puente crítico entre el modelo de datos del editor y el formato OOXML de Word. Es el único componente que requiere intervenir el núcleo (_kernel_) mediante hooks:

- **Parse (Lectura):** Detecta las etiquetas `<w:sdt>`, identifica el discriminador en el tag (`clause:*`, etc.) y las transforma en nodos semánticos.
- **Serialize (Escritura):** Realiza la operación inversa, envolviendo los nodos del editor en estructuras `<w:sdt>` con su correspondiente metadata para que Word los reconozca.

La orquestación de estos componentes transforma un documento plano en un sistema semántico vivo donde cada cambio es validado por la arquitectura.

--------------------------------------------------------------------------------

## 4. Síntesis para el Desarrollador: El "So What?" de la Ola 1

El éxito de la implementación de la Ola 1 se mide mediante la capacidad del sistema para mantener la coherencia de los datos bajo estrés de edición.

### Test de Aceptación de la Arquitectura

- [ ] **Carga Semántica:** ¿Se importan los `<w:sdt>` como bloques editables con discriminadores correctos?
- [ ] **Promoción de Contenido:** ¿Puede un párrafo plano convertirse en "Cláusula" asignándole un ID en tiempo real?
- [ ] **Persistencia de Identidad:** ¿El `clauseId` sobrevive tras múltiples ediciones, guardados y aperturas?
- [ ] **Tokenización Automática:** ¿Se generan eventos de creación y fusión de oraciones al escribir?
- [ ] **Reconstrucción del Grafo:** ¿Al reabrir el archivo, el `customXml/contractGraph.xml` se vincula perfectamente con los IDs del documento?

### Advertencias de Expertos

- **Martin Fowler (Refactorización Pragmática):** No intentes crear una jerarquía de clases compleja al inicio. Aplica la "Regla de Tres": cuando los nodos `Article`, `Clause` y `Sentence` compartan suficiente lógica de serialización SDT, refactoriza hacia una clase base abstracta tipo `IdentifiableNodeExtension`. No antes.
- **Kent Beck (Testing de Ciclo):** Tu prioridad absoluta es el test de "ida y vuelta". Si un ID se pierde al guardar y abrir, el resto de las funcionalidades (IA, auditoría) carecen de base sólida.
- **DHH (Simplicidad Heurística):** Evita el _over-engineering_ en la detección de oraciones. No construyas un motor de Procesamiento de Lenguaje Natural (NLP) complejo para el `SentenceTokenizer`. Empieza con una lógica simple de delimitadores y espacio; escala la complejidad solo cuando los casos de borde generen fricción real en el usuario.**