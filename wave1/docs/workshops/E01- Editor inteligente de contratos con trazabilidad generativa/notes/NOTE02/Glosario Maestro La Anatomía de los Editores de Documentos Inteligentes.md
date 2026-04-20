# Glosario Maestro: La Anatomía de los Editores de Documentos Inteligentes

Como Arquitecto de Educación Tecnológica, mi misión es desglosar la complejidad de las herramientas que están transformando la práctica legal. No estamos hablando de simples procesadores de texto; estamos ante sistemas de ingeniería de precisión donde el documento deja de ser un archivo estático para convertirse en un grafo de datos inteligente.

--------------------------------------------------------------------------------

### 1. El Motor bajo el Capó: Fundamentos de la Edición Moderna

Para construir una herramienta de _procurement_ o legal, la decisión arquitectónica fundamental no es "comprar o crear", sino **hacer un fork estratégico**. Al utilizar `docx-editor` como un kernel de renderizado y edición, obtenemos un motor "agnóstico de dominio". Esto significa que el kernel entiende de píxeles y flujos de texto, permitiéndonos a nosotros inyectar la "lógica legal" sin contaminar el núcleo técnico.

Existen tres capacidades en este motor que, como diría Grady Booch, garantizan la integridad conceptual y valen oro:

- **Round-trip Lossless DOCX:** La capacidad de entrar y salir de Microsoft Word sin perder un solo `<w:rPr>` (propiedades de formato). **¿Por qué importa?** Si un abogado envía un contrato y el formato se rompe, se pierde la confianza del cliente y se arriesga la validez de la estructura jerárquica del documento.
- **Two-phase ExtensionManager:** Permite definir el esquema (qué es una cláusula) y luego el comportamiento en tiempo real. **¿Por qué importa?** Permite inyectar "cláusulas" como objetos de primera clase sin tocar el código base del editor.
- **Hidden ProseMirror + Layout Painter (Dual Rendering):** Separa el modelo semántico (el significado) del render visual (lo que ves). **¿Por qué importa?** Tu lógica legal jamás tendrá que "pelear" con la paginación o el motor de medidas de la página.

**La Regla de Oro del Arquitecto:** Prohibido tocar `packages/core/src/layout-engine`. Tocar el código de medidas y flujo de página te sumergirá en 18 meses de deuda técnica. El diferencial de tu producto es la inteligencia, no reinventar cómo se mide un carácter en un canvas.

--------------------------------------------------------------------------------

### 2. La Promesa de la Integridad: Round-trip Lossless

En el entorno legal, Word es el estándar de facto. El **Round-trip lossless** no es solo "guardar archivos"; es asegurar que la identidad técnica del documento sobreviva a manos de terceros que no usan tu plataforma.

|   |   |   |
|---|---|---|
|Lo que hace el usuario|Lo que el motor garantiza técnicamente|Riesgo Legal Mitigado|
|Edita una cláusula en la web.|Preserva los identificadores de relación (`rIds`) y etiquetas de estilo.|Evita la corrupción de referencias cruzadas en contratos complejos.|
|Abre el archivo en Word local.|Mantiene los metadatos y la estructura de nodos intacta.|Garantiza que la contraparte vea exactamente lo que tú aprobaste.|
|Re-importa el archivo editado.|Realiza un re-empaquetado selectivo del XML de Word.|Impide la pérdida de trazabilidad de cambios realizados fuera del sistema.|

**Conexión Narrativa:** Para que este viaje de ida y vuelta sea transparente, el editor utiliza "etiquetas" que actúan como puentes entre la visión humana y la lógica de datos.

--------------------------------------------------------------------------------

### 3. El ADN del Documento: SDT y Custom XML

Un documento inteligente debe ser su propia "caja negra". Para lograrlo, utilizamos mecanismos de almacenamiento que Word respeta nativamente:

- **Structured Document Tags (SDT):** También llamados _Content Controls_. Son contenedores que envuelven el texto. **¿So what?** Permiten que una cláusula tenga una identidad (UUID) que Word muestra y protege, permitiendo que el documento sea "inteligente" incluso en el escritorio de un abogado externo.
- **Custom XML Part:** Un archivo XML oculto dentro del .zip del DOCX que almacena el grafo de relaciones y metadata compleja. Es el hogar de la "verdad" del contrato.

|   |   |   |
|---|---|---|
|Método|Función Principal|Elegancia Técnica|
|**SDT (<w:sdt>)**|Identidad y tipo de cláusula visible en Word.|**Alta:** Es el estándar de interoperabilidad de Microsoft.|
|**Custom XML Part**|Grafo de procedencia y justificaciones técnicas.|**Óptima:** No ensucia el texto pero viaja con el archivo.|
|**Sidecar (JSON)**|Auditoría interna y logs de sistema.|**Práctica:** Ideal para datos que no deben salir de tu nube.|

Como dice DHH: _"No diseñes el palacio antes de saber dónde duerme la gente"_. Empieza con SDTs y escala a Custom XML cuando la complejidad del grafo lo exija.

--------------------------------------------------------------------------------

### 4. Átomos Visuales vs. Átomos de Dominio: El Gran Conflicto

Aquí reside el mayor riesgo de diseño. Los editores web suelen hacer **Run Coalescing**: agrupan fragmentos de texto con formato idéntico para optimizar el rendimiento visual. Esto es un "destructor de identidad" para el derecho.

Si el sistema une dos oraciones porque ambas son negritas, pierdes la capacidad de decir: "esta oración fue aceptada y esta otra fue rechazada".

**Concepto Clave (Martin Fowler):** "Estás confundiendo el átomo de presentación con el átomo del dominio". La solución arquitectónica es asignar un **UUID único por cláusula y un Hash por contenido**, persistidos en los SDTs. La identidad debe ser estable, independientemente de cómo el editor decida renderizar el texto.

**Conexión Narrativa:** Una vez asegurada la identidad atómica de cada cláusula, podemos empezar a construir su historia: su procedencia.

--------------------------------------------------------------------------------

### 5. Inteligencia y Memoria: Provenance y el Ciclo Agéntico

La **Provenance** (Procedencia) en un editor de clase mundial no es un simple historial; es un sistema de **Event-Sourcing**. Cada cambio es un evento en un log inmutable; el estado actual del contrato es solo una "proyección" de ese log.

Kent Beck nos recuerda: _"El log de eventos es tu test suite del dominio"_. Si no puedes reconstruir el contrato desde sus eventos, el modelo es frágil.

**Los Tres Principios de la Experiencia del Abogado:**

1. **Provenance Ambiente (Metáfora de Ive):** Una franja vertical de **4px** en el margen izquierdo indica el origen: violeta (IA), azul (abogado), ocre (heredado). La verdad del documento es visible solo cuando hace falta.
2. **Badges No-Modales (Metáfora de Jobs):** Las alertas de riesgo del _playbook_ aparecen en el medianil. No bloquean el flujo; invitan a la acción sin interrumpir el pensamiento.
3. **Conversación del "¿Por qué?" (Metáfora de DHH):** El sistema no pide llenar formularios de justificación. Ofrece un chat donde el abogado explica su cambio, y el sistema lo convierte en un `JustificationEvent` estructurado.

--------------------------------------------------------------------------------

### 6. Síntesis Final: El Documento como Verdad Portable

La gran lección para el estudiante de derecho y tecnología es esta: **El documento es solo cómo lo serializas; el grafo de provenance es el modelo de dominio real.** El futuro de la industria no es "escribir texto", sino gestionar historias de obligaciones legales.

Para implementar esta visión, seguimos un plan de tres olas:

**Acciones por Ola (Filosofía Beck/Fowler)**

|   |   |   |
|---|---|---|
|Etapa|Enfoque Técnico|Valor para el Usuario|
|**Ola 1: Foundation**|Fork, IDs estables y SDTs.|Los contratos no pierden su identidad al viajar a Word (Mitigación de riesgo de integridad).|
|**Ola 2: Memory**|Event Store y UI de Provenance.|Auditoría completa: el usuario sabe quién, cuándo y por qué se cambió cada coma.|
|**Ola 3: Intelligence**|Rule Engine y Loop Agéntico.|El sistema evalúa riesgos automáticamente contra el _Playbook_ de la empresa.|

Cada ola debe dejar el sistema en un estado mejor y funcional, incluso si la siguiente nunca se construye. Esta es la esencia de la arquitectura honesta: respetar la historia de cada palabra para garantizar la seguridad jurídica del mañana.