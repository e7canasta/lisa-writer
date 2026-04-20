# Arquitectura de Editor Inteligente para Contratos de Procurement


El texto propone el desarrollo de un **editor inteligente de contratos de procurement** utilizando como base técnica una librería existente de edición de archivos docx. La arquitectura busca que cada párrafo o sentencia posea un **origen agéntico sustentado**, permitiendo rastrear si el contenido fue redactado por un humano, una inteligencia artificial o extraído de una plantilla. Este sistema integra elementos clave como una **biblioteca de cláusulas validadas**, manuales de reglas dinámicas y la capacidad de evaluar cada fragmento según las precondiciones del negocio. El diseño se aborda desde una perspectiva de **arquitectura de software de alto nivel**, inspirándose en referentes icónicos de la industria para garantizar solidez técnica y una experiencia de usuario fluida. Finalmente, se plantea una **estructura por capas** que separa el motor de renderizado de la lógica semántica y de procedencia para asegurar la integridad de los documentos legales.

#### ¿Cómo se estructuraría la arquitectura de capas para este editor inteligente?

Para estructurar la arquitectura de este editor inteligente de contratos de procurement, se propone un modelo de **arquitectura por capas** que separa el motor de renderizado de la lógica de dominio y la inteligencia de procedencia. Basado en las fuentes, esta sería la organización:


##### 1. Capa de Motor de Edición y Renderizado (Base)

Esta capa es el núcleo técnico, construida a partir de un **fork de la librería `docx-editor`**.

- **Funcionalidad:** Maneja la edición WYSIWYG, la paginación de alta fidelidad y la preservación del formato OOXML para garantizar que el archivo sea compatible con Microsoft Word.
- **Primitivas:** Utiliza las capacidades existentes de control de cambios (tracked changes) y comentarios de la librería como base para las anotaciones más complejas.

##### 2. Capa Semántica de Dominio (Contratos)

Sobre el motor genérico, se construye una capa que "entiende" qué es un contrato de procurement.

- **Entidades:** Introduce conceptos específicos como **cláusulas, artículos, anexos y variables** vinculadas a condiciones comerciales.
- **Identidad Estable:** Implementa nodos con **IDs persistentes** para oraciones o párrafos. Esto es crucial porque, en la librería base, las unidades mínimas pueden fusionarse al guardar, pero para el rastreo inteligente necesitamos que cada sentencia mantenga su identidad única durante todo su ciclo de vida.

##### 3. Capa de Inteligencia y Procedencia (Lógica Agéntica)

Aquí es donde reside el "cerebro" del editor, gestionando el origen agéntico de cada cambio.

- **Rastreo de Procedencia:** Cada párrafo o sentencia lleva un registro de su origen (IA, humano o plantilla), quién lo creó y, lo más importante, su **justificación**.
- **Event Sourcing:** Siguiendo la visión de Martin Fowler, los cambios se registran como un flujo de eventos, permitiendo reconstruir no solo el estado actual, sino el razonamiento detrás de cada evolución del texto.
- **Motor de Reglas (Playbook):** Ejecuta funciones puras que evalúan el modelo semántico contra las reglas del _playbook_ (límites por proveedor, líneas de producto, etc.).

##### 4. Capa de UI y Plugins (Experiencia del Usuario)

Esta capa gestiona la interacción del abogado con la inteligencia del sistema a través de extensiones de ProseMirror y React.

- **Paneles de Justificación:** Superposiciones y paneles laterales que muestran por qué una cláusula está escrita de cierta forma.
- **Indicadores Visuales:** Un "gutters" o margen con puntos de colores o insignias (badges) que indican la validez de una cláusula (verde, amarillo, rojo) según el playbook.
- **Alertas de Conflicto:** Notificaciones automáticas cuando una cláusula en un documento (como un WO) contradice un contrato superior (como un MSA).

##### 5. Capa de Persistencia y Contexto Externo

Finalmente, se define cómo se guarda la información sin romper el estándar DOCX.

- **Almacenamiento Híbrido:** Se utilizan **Structured Document Tags (SDT)** nativos de Word dentro del archivo, vinculados a un **manifiesto "sidecar"** (un archivo de metadatos adjunto) que contiene el grafo de procedencia y las evaluaciones detalladas.
- **Integración de Biblioteca:** Conexión con la biblioteca de cláusulas válidas y el repositorio de contratos activos para realizar validaciones en tiempo real.





#### Explica el sistema de trazabilidad y origen agéntico de cada párrafo.


El sistema de trazabilidad y origen agéntico propuesto para el editor inteligente de contratos se basa en la premisa de que **cada párrafo o sentencia tiene una identidad rastreable**, independientemente de si fue generado por una IA, extraído de una biblioteca de cláusulas, o escrito manualmente por un abogado.

A continuación, se detalla el funcionamiento de este sistema según las fuentes:

##### 1. El Concepto de Origen Agéntico y Justificación

Cada unidad de texto (cláusula o sentencia) posee un **registro de procedencia** que responde no solo a quién lo creó, sino a **por qué existe** en el contrato.

- **Fuentes de origen:** El sistema identifica si el texto proviene de una IA generativa, de un editor humano, de una plantilla predefinida o de una biblioteca de cláusulas válidas.
- **Justificación obligatoria:** Todo cambio o generación debe contar con un justificativo que explique su propósito, el cual puede ser evaluado automáticamente frente a las precondiciones del contrato o la solicitud de compra.

##### 2. Estructura Técnica de Trazabilidad

Para implementar esto sobre la arquitectura del editor, se proponen varias capas técnicas:

- **Identidad Estable:** Dado que las unidades mínimas de edición (runs) suelen fusionarse al guardar, el sistema debe introducir **nodos de cláusulas o sentencias como elementos de primera clase** con IDs persistentes que sobrevivan a las rondas de edición.
- **Event Sourcing (Abastecimiento de Eventos):** Siguiendo la visión de Martin Fowler, cada modificación se registra como un evento en un registro de auditoría completo, permitiendo reconstruir no solo el estado actual, sino el razonamiento detrás de cada evolución del texto.
- **Almacenamiento Híbrido:** Para mantener la compatibilidad con Microsoft Word, los metadatos de trazabilidad se almacenan en etiquetas de documentos estructurados (Tags) dentro del archivo .docx, vinculados a un **manifiesto externo (sidecar)** que contiene el grafo de procedencia detallado y las evaluaciones.

##### 3. Evaluación y Validación de Reglas

La trazabilidad no es solo histórica, sino normativa. Cada párrafo es evaluado contra:

- **El Playbook de Reglas:** Se verifica si la cláusula cumple con los límites establecidos según el proveedor, artículo o línea de producto.
- **Jerarquía Documental:** Se valida si las cláusulas contradicen contratos marco existentes, como un Acuerdo Maestro de Servicios (MSA) relacionado con una Orden de Trabajo (WO).

##### 4. Interfaz de Usuario (UX) de la Procedencia

Para que esta información sea útil sin saturar al abogado, se proponen mecanismos visuales sutiles:

- **Indicadores de Margen:** Pequeños puntos de colores en el margen del documento (gutter) que señalan el origen del párrafo a simple vista.
- **Tarjetas de Procedencia:** Al pasar el cursor sobre un párrafo, aparece una tarjeta con los detalles del origen, el autor, la fecha y la racionalidad técnica.
- **Insignias de Validación:** Distintivos visuales (verde, amarillo o rojo) que indican el nivel de cumplimiento de cada párrafo respecto a las reglas del negocio o "playbook".



#### ¿Cómo integrar el playbook de reglas y la biblioteca de cláusulas?

Para integrar eficazmente el **playbook de reglas** y la **biblioteca de cláusulas** en el editor inteligente, se propone una **arquitectura de capas** donde el motor de reglas actúa como un validador sobre un modelo semántico del contrato.

A continuación, se detalla cómo realizar esta integración técnica y funcional:

##### 1. El Modelo Semántico como Puente

La clave no es insertar las reglas en el documento, sino crear una **capa semántica** que mapee los elementos del editor (párrafos y sentencias) con entidades del dominio (cláusulas y artículos).

- **Identidad Estable:** Se deben introducir nodos de "cláusula" con IDs persistentes que sobrevivan a las ediciones.
- **Atributos de Nodo:** Cada cláusula en el editor debe llevar metadatos que la vinculen con su "pariente" en la biblioteca de cláusulas.

##### 2. Ejecución del Playbook mediante Funciones Puras

El playbook no debe ser una lista estática, sino un conjunto de **funciones puras** que operan sobre el modelo semántico.

- **Contexto de Evaluación:** Al evaluar una cláusula, el playbook recibe el contexto completo: tipo de contrato (ej. MSA vs. WO), proveedor, línea de producto y los límites definidos en las reglas.
- **Validación en Tiempo Real:** Las reglas comparan la cláusula redactada (o seleccionada de la biblioteca) contra las precondiciones del contrato o solicitud.

##### 3. Interfaz de Usuario y Feedback (UX)

Para que la integración sea útil para el abogado, se sugiere un diseño inspirado en la simplicidad de Jobs e Ive:

- **Badges de Validación:** Cada cláusula debe mostrar un indicador visual (verde, amarillo o rojo) basado en su nivel de cumplimiento con el playbook.
- **Alertas de Conflicto:** Si una cláusula de una Orden de Trabajo (WO) contradice una regla establecida en el Acuerdo Maestro de Servicios (MSA) activo, el sistema debe disparar una advertencia inmediata.
- **Justificación Agéntica:** Cada vez que se elige una cláusula de la biblioteca, el sistema debe registrar su **procedencia y justificación**, explicando por qué esa opción cumple con las reglas del playbook en ese contexto específico.

##### 4. Persistencia y Almacenamiento

Para que esta integración sea compatible con el formato Word (OOXML):

- **Sidecar Manifest:** Se recomienda almacenar el grafo de procedencia y las evaluaciones del playbook en una **parte personalizada (custom part)** del archivo DOCX o en un manifiesto lateral. Esto permite que el contrato sea legible en Word tradicional mientras mantiene su inteligencia dentro de tu editor.

##### 5. Flujo de Trabajo Integrado

1. El usuario selecciona una **plantilla** según el tipo de contrato.
2. El editor sugiere cláusulas de la **biblioteca** que cumplen con el **playbook** para ese proveedor y artículo específicos.
3. Si el abogado edita la cláusula, el **playbook** re-evalúa la versión modificada.
4. El sistema genera un rastro de **procedencia**, marcando si el texto final es de la biblioteca, generado por IA o escrito manualmente, siempre contrastándolo con las reglas límite.

Esta estructura permite que el editor no solo sea una herramienta de escritura, sino un motor de cumplimiento normativo y estratégico basado en el diseño de dominios y contextos delimitados.


#### ¿Cómo manejarías el almacenamiento sidecar para no perder datos en Word?


Para manejar el almacenamiento **sidecar** sin perder datos ni romper la compatibilidad con Microsoft Word, la estrategia consiste en un **enfoque híbrido** que utiliza las capacidades nativas del formato OOXML (el estándar de Word) para "anclar" los datos inteligentes.

Basado en las fuentes, aquí te detallo cómo se implementaría técnicamente:

##### 1. El Ancla: Structured Document Tags (SDT)

Para que Word no elimine la información, no podemos simplemente "inventar" etiquetas. Debemos usar **Structured Document Tags (también conocidos como Controles de Contenido)**.

- **Función:** Estos tags envuelven las cláusulas o sentencias dentro del cuerpo del documento.
- **ID Persistente:** Cada tag lleva un **ID estable y único** en sus metadatos nativos.
- **Resiliencia:** Word reconoce estos elementos como parte del esquema estándar, por lo que, si un abogado abre el contrato en Word tradicional, los verá como bloques de texto normales o contenedores, pero no los borrará al guardar.

##### 2. El Contenedor: Custom XML Parts

La información pesada (el grafo de procedencia, las justificaciones de la IA y los resultados del playbook) no debe ir en el texto, sino en las **Custom XML Parts** dentro del archivo .docx.

- **Ubicación:** Un archivo .docx es técnicamente un archivo ZIP. Dentro de ese ZIP, se pueden incluir archivos XML personalizados que Word ignora al renderizar, pero que conserva íntegros al guardar.
- **Contenido:** Aquí reside el **manifiesto sidecar**, que actúa como una base de datos interna vinculada a los IDs de los tags mencionados anteriormente.

##### 3. Sincronización y "Round-trip"

El mayor desafío es que el usuario edite el texto en Word y "rompa" la estructura. Para mitigar esto, el sistema utiliza:

- **Identidad No Coalescente:** Al usar un fork de `docx-editor`, se implementan marcas que evitan que Word fusione diferentes fragmentos de texto (runs) que tienen diferentes procedencias, manteniendo la identidad de cada sentencia.
- **Preservación de Formato:** El editor utiliza una propiedad llamada `_originalFormatting` para asegurar que, al realizar el "viaje de ida y vuelta" (round-trip) entre nuestro editor inteligente y Word, no se pierda ni el diseño visual ni los metadatos ocultos.

##### 4. Capa de Aplicación (Fuera del Documento)

Finalmente, los datos más sensibles o dinámicos (como el estado actual de las reglas del playbook frente a un proveedor específico) se mantienen en la **capa semántica del sistema**, fuera del modelo del documento.

- Esto significa que el archivo .docx lleva consigo su "historia" (procedencia y justificación), pero las reglas de negocio más complejas se validan en tiempo real cuando el editor inteligente abre el manifiesto sidecar y lo contrasta con la base de datos centralizada de contratos y proveedores.

De esta manera, el contrato es **"inteligente"** dentro de tu editor (mostrando badges de validación y origen agéntico) pero se comporta como un documento **"normal y seguro"** en el Microsoft Word del cliente o proveedor.




#### ¿Qué eventos de Event Sourcing serían clave para la trazabilidad?

Para implementar un sistema de **Event Sourcing** que garantice la trazabilidad y el origen agéntico en este editor de contratos, no solo debemos registrar qué cambió, sino el **razonamiento y la validez** de cada modificación.

Siguiendo la visión de Martin Fowler, los eventos clave para reconstruir la historia y la lógica de un contrato de procurement serían:

##### 1. Eventos de Identidad y Estructura

Dado que el sistema requiere **IDs persistentes** para sentencias y cláusulas, estos eventos marcan el inicio de la vida de un nodo semántico.

- **`SentenceCreated` / `ClauseCreated`:** Registra la creación de una nueva unidad mínima con un ID único que sobrevivirá a futuras ediciones.
- **`NodeMoved`:** Captura el desplazamiento de una cláusula (por ejemplo, mover una cláusula de "Terminación" de la sección 4 a la 5), manteniendo su historial intacto.

##### 2. Eventos de Procedencia Agéntica

Estos son el corazón del sistema, ya que registran quién (IA, abogado o sistema) generó el texto y bajo qué premisas.

- **`OriginAssigned`:** Define si el párrafo proviene de una IA generativa, una biblioteca de cláusulas, una plantilla o redacción manual.
- **`JustificationRecorded`:** Almacena la **racionalidad técnica** o el motivo por el cual se insertó o modificó ese texto específico.
- **`SourceLinked`:** Si el texto viene de la biblioteca de cláusulas, este evento vincula el nodo del editor con el ID de la cláusula original en la biblioteca.

##### 3. Eventos de Mutación y Evolución

Registran los cambios granulares (a nivel de _run_) sin perder la conexión con el autor original.

- **`TextMutated`:** Registra el diferencial (diff) entre la versión anterior y la nueva, incluyendo el autor del cambio y la marca de tiempo.
- **`RefinementApplied`:** Un evento específico para cuando una IA sugiere una mejora sobre un texto escrito por un humano (o viceversa).

##### 4. Eventos de Validación y Playbook

Estos eventos permiten ver cómo cambió el estado de "salud" del contrato a medida que se editaba.

- **`PlaybookEvaluated`:** Registra el resultado de pasar las reglas del playbook (por ejemplo, si una cláusula es ahora "Roja" porque excede el límite de responsabilidad permitido para ese proveedor).
- **`ConflictDetected`:** Se dispara cuando una edición en el documento actual (como un WO) entra en contradicción con un contrato superior vinculado (como un MSA).

##### 5. Eventos de Contexto Externo

Importantes para contratos de procurement que dependen de condiciones comerciales dinámicas.

- **`VariableBound`:** Registra cuando un dato del contrato (como el precio o la fecha de entrega) se vincula a una variable de la solicitud de compra o del sistema externo.
- **`TemplateApplied`:** Captura qué plantilla base se utilizó, lo que define el conjunto inicial de precondiciones del contrato.

Al almacenar estos eventos en un **registro de auditoría (audit trail)**, el sistema puede proyectar en cualquier momento no solo el estado actual del documento, sino una **tarjeta de procedencia** completa que explique al abogado el "porqué" de cada palabra.


#### ¿Cómo se vería la interfaz para mostrar la justificación agéntica?


Para diseñar una interfaz que refleje la **justificación agéntica** sin saturar al abogado (siguiendo la filosofía de simplicidad de Jobs e Ive), la propuesta se centra en que la información sea "invisible hasta que sea necesaria".

Basado en las fuentes, así se vería la experiencia de usuario:

##### 1. El Gutter de Procedencia (Vista de Reojo)

En lugar de llenar el texto con subrayados o iconos, se utiliza un **"gutter" o margen lateral** delgado.

- **Puntos de Origen:** Pequeños puntos de colores junto a cada párrafo o sentencia que indican su procedencia de un vistazo.
    - **Azul:** Generado por IA.
    - **Gris:** Proveniente de la plantilla original.
    - **Verde:** Extraído de la biblioteca de cláusulas aprobadas.
    - **Púrpura:** Redactado manualmente por un abogado.

##### 2. Tarjetas de Procedencia (Interacción Contextual)

Al pasar el cursor (hover) sobre los puntos del margen o sobre una cláusula específica, emerge una **tarjeta de procedencia (Provenance Card)**. Esta tarjeta contiene:

- **El "Quién" y "Cuándo":** Autor (IA o humano) y marca de tiempo.
- **La Justificación:** Un bloque de texto que explica la **racionalidad técnica** de por qué esa cláusula está ahí y qué objetivo de negocio persigue.
- **Vínculo a la Fuente:** Si proviene de la biblioteca, un enlace directo a la cláusula original para comparar cambios.

##### 3. Insignias de Validación (Semáforo de Cumplimiento)

Junto a la justificación, aparecen **badges o insignias de evaluación** vinculadas al playbook:

- **Verde/Amarillo/Rojo:** Indican si la cláusula actual cumple con los límites del proveedor o las reglas del artículo.
- **Tooltip de Regla:** Al tocar la insignia, se muestra qué regla específica del playbook se está evaluando (ej. "Límite de responsabilidad > 10% del valor del contrato").

##### 4. Paneles de Justificación y Superposiciones (Modo Enfoque)

Para una revisión profunda, el editor contaría con:

- **Overlay de Comparación:** Una capa translúcida que permite ver el "razonamiento derivado", es decir, de qué parte de la solicitud de compra o del contrato superior (como un MSA) se extrajo la lógica para redactar esa sentencia.
- **Alertas de Conflicto:** Notificaciones visuales llamativas que aparecen si el sistema detecta que la justificación de una cláusula en una Orden de Trabajo (WO) contradice directamente lo estipulado en el contrato marco.

##### 5. Atajos de Teclado

Para los "power users" o abogados _drafters_, existiría un **keyboard shortcut** dedicado para "invocar" la justificación de cualquier párrafo de manera instantánea, permitiendo auditar el contrato sin despegar las manos del teclado.

Esta interfaz logra que el contrato se sienta como un documento estándar de Word, pero con una **capa de inteligencia latente** que responde a la pregunta fundamental del abogado: _"¿Por qué está escrito esto así?"_.



#### ¿Cómo se integra el sidecar con el archivo .docx?

La integración del **almacenamiento sidecar** con el archivo `.docx` se realiza mediante un enfoque híbrido que aprovecha las capacidades nativas del estándar OOXML (el formato de Microsoft Word) para incrustar metadatos complejos sin romper la compatibilidad.

De acuerdo con las fuentes, la arquitectura de integración se divide en dos componentes técnicos principales:

##### 1. El Anclaje: Structured Document Tags (SDT)

Para que el editor inteligente pueda identificar qué parte del texto corresponde a qué cláusula o justificación, utiliza **Structured Document Tags** (también conocidos como Controles de Contenido).

- **Función:** Estos tags actúan como contenedores nativos de Word que envuelven las cláusulas o sentencias en el cuerpo del documento.
- **Identidad Estable:** A diferencia del texto plano, estos tags permiten asignar **IDs persistentes** a cada fragmento. Esto es crucial para que, cuando el documento se guarde y se vuelva a abrir (proceso de _round-trip_), el sistema sepa exactamente qué historial de procedencia le corresponde a cada párrafo, evitando que la información se pierda si Word intenta fusionar fragmentos de texto.

##### 2. El Manifiesto Sidecar: Custom XML Parts

La "inteligencia" pesada del contrato (el grafo de procedencia, las evaluaciones del playbook y las justificaciones de la IA) no se guarda directamente en el texto visible, sino en una **Custom XML Part** dentro del archivo `.docx`.

- **Almacenamiento Invisible:** Un archivo `.docx` es técnicamente un contenedor comprimido (ZIP). La arquitectura propuesta inserta un archivo XML personalizado ("sidecar manifest") dentro de este contenedor.
- **Contenido del Manifiesto:** Este archivo contiene la capa semántica rica: el registro de quién escribió qué, el origen agéntico y los resultados de las validaciones.
- **Vinculación:** El manifiesto utiliza los IDs de los **Structured Document Tags** mencionados anteriormente para vincular cada regla o justificación con su ubicación exacta en el documento.

##### Beneficios de este modelo de integración

- **Compatibilidad Total:** El documento sigue siendo un archivo `.docx` estándar que cualquier abogado puede abrir en Microsoft Word tradicional. Word simplemente ignora la "Custom XML Part" y muestra los tags como bloques de texto normales.
- **Preservación sin Pérdidas:** Gracias a la propiedad `_originalFormatting` de la librería base, se garantiza que el formato visual se mantenga "pixel-perfect" mientras los metadatos inteligentes viajan de forma segura dentro del archivo.
- **Separación de Preocupaciones:** La lógica de negocio y la procedencia viven "al lado" del modelo del documento, no mezcladas con el texto, lo que mantiene la arquitectura limpia y permite que el sistema sea impulsado por eventos (event-sourced).


#### ¿Cómo funcionan las reglas del playbook para validar párrafos?

Las reglas del **playbook** funcionan como un motor de validación normativa que opera sobre la capa semántica del contrato, transformando las restricciones de negocio en funciones lógicas. Basado en las fuentes, así es como operan para validar cada párrafo:

##### 1. Reglas como Funciones Puras

El sistema no trata las reglas como simple texto estático, sino como **funciones puras** que se ejecutan sobre el modelo semántico del documento.

- **Entrada:** La función recibe el contenido del párrafo (o sentencia), sus metadatos (como el ID de la cláusula) y el contexto externo del contrato.
- **Salida:** Un estado de validación que determina si el texto cumple con los límites establecidos.

##### 2. Validación Basada en el Contexto de Procurement

A diferencia de un corrector gramatical, el playbook valida el contenido según variables específicas del negocio de compras:

- **Límites por Proveedor y Artículo:** El sistema evalúa si los términos redactados exceden los límites permitidos para un proveedor específico, un tipo de artículo o una línea de producto determinada.
- **Precondiciones de la Solicitud:** Cada párrafo se contrasta con las precondiciones definidas en la solicitud de compra original para asegurar que el contrato sea un reflejo fiel de la necesidad comercial.

##### 3. Jerarquía y Consistencia Documental

El playbook también valida la relación entre diferentes documentos legales:

- **Jerarquía MSA/WO:** Si se está redactando una Orden de Trabajo (WO), las reglas verifican si alguna cláusula contradice los términos de un contrato superior ya activo, como un Acuerdo Maestro de Servicios (MSA).
- **Alertas de Conflicto:** En caso de contradicción, el sistema dispara advertencias de conflicto inmediatas para evitar riesgos legales.

##### 4. Visualización del Estado de Cumplimiento (Feedback)

El resultado de la validación se comunica al abogado de manera visual a través de un sistema de "semáforo":

- **Insignias de Validación (Badges):** Cada cláusula muestra una insignia de color (**verde, amarillo o rojo**) que indica su nivel de alineación con las reglas del playbook.
- **Justificación Integrada:** El sistema vincula la validación con la **justificación agéntica**, explicando por qué un párrafo es válido o por qué infringe una regla específica (ej. "el límite de responsabilidad excede el máximo permitido para este proveedor").

##### 5. Independencia del Modelo de Documento

Es importante destacar que estas reglas **viven junto al modelo del documento**, no dentro de él. Esto permite que el playbook se actualice centralizadamente sin necesidad de modificar cada contrato individual, asegurando que la validación sea siempre contra las políticas de la empresa más recientes.


#### ¿Qué sucede si un abogado edita un párrafo generado por IA?

Cuando un abogado edita un párrafo que fue originalmente generado por una IA, el sistema no simplemente sobrescribe el texto, sino que activa una serie de mecanismos de **trazabilidad y validación** basados en la arquitectura de eventos y procedencia:

1. **Registro de Mutación (Event Sourcing):** El sistema registra un nuevo evento en el historial del documento (como `TextMutated` o `RefinementApplied`). Esto significa que el estado actual del párrafo es una proyección donde se conserva el rastro de que su "semilla" fue una IA, pero su estado final es producto de una intervención humana.
2. **Actualización del Origen Agéntico:** La identidad del párrafo, que es estable gracias a sus IDs persistentes, actualiza sus metadatos de procedencia. El origen pasaría de ser puramente "Generado por IA" a "Editado por Humano".
3. **Justificación del Cambio:** Según el diseño propuesto, cada intervención debe tener un justificativo. Al editar, el sistema puede solicitar al abogado la **racionalidad técnica** de su cambio o, en su defecto, registrar el contexto de la edición para que pueda ser evaluado posteriormente.
4. **Re-evaluación del Playbook:** El nuevo texto redactado por el abogado es sometido inmediatamente a las reglas del **playbook de procurement**. Si la edición del abogado introduce una cláusula que viola una precondición del contrato o un límite de la línea de producto, la **insignia de validación** (badge) en el margen podría cambiar de verde a amarillo o rojo para alertar sobre el conflicto.
5. **Actualización Visual en la Interfaz:**
    - **Puntos en el Gutter:** El color del punto en el margen podría cambiar para reflejar este origen híbrido.
    - **Tarjeta de Procedencia:** Al pasar el cursor, la tarjeta mostrará el historial completo: quién lo generó originalmente (IA), qué decía la versión inicial, quién lo editó (abogado) y cuál es la justificación actual de ese texto.

En resumen, el sistema trata la edición como una **evolución del nodo semántico**, permitiendo que cualquier auditor o abogado senior entienda no solo qué dice el contrato ahora, sino cómo la intervención humana refinó o modificó la propuesta inicial de la inteligencia artificial.


#### ¿Cómo manejar la persistencia de IDs en los cambios sugeridos?


Para manejar la persistencia de IDs en los cambios sugeridos y evitar que se pierdan durante la edición o el guardado, la arquitectura debe resolver el problema técnico de la "coalescencia" (fusión de fragmentos de texto) que ocurre en la librería base.

A continuación se detallan las estrategias clave para asegurar que cada sentencia mantenga su identidad única:

##### 1. Nodos de Primera Clase (Clauses/Sentences)

En lugar de tratar las cláusulas como simple texto o marcas decorativas, se deben introducir en el esquema de ProseMirror como **nodos estructurales de primera clase**.

- **Identidad Estable:** Al ser un nodo (como un párrafo o un bloque de lista) y no solo un estilo (mark), se le puede asignar un atributo de **ID persistente** que el editor respete como una unidad atómica.
- **Prevención de Fusión:** Esto evita que, al editar dos sentencias contiguas, el motor las fusione en una sola, lo cual destruiría la trazabilidad individual de cada una.

##### 2. Marcas No Coalescentes (Non-coalescing Marks)

Para cambios más granulares dentro de una cláusula, se propone el uso de **marcas de procedencia que no se fusionan**.

- A diferencia de una marca de "negrita" que se une con la siguiente si tienen el mismo estilo, estas marcas llevarían un ID único.
- El editor debe ser extendido para que, incluso si dos fragmentos de texto tienen el mismo autor o tipo de origen, mantengan sus límites y sus IDs de procedencia separados si fueron generados en momentos distintos.

##### 3. Persistencia vía Structured Document Tags (SDT)

Para que estos IDs sobrevivan cuando el documento sale de nuestro editor y es abierto en Microsoft Word, se utilizan los **Structured Document Tags (Tags de Word nativos)**.

- **Anclaje en OOXML:** Los IDs se inyectan en los metadatos de estos tags dentro del XML del archivo `.docx`.
- **Resiliencia en el Round-trip:** Microsoft Word conserva estos tags y sus IDs aunque un usuario externo realice ediciones menores, permitiendo que, al re-importar el archivo, el sistema reconozca qué párrafo corresponde a qué registro de procedencia.

##### 4. Trazabilidad por Event Sourcing

La persistencia del ID no solo se refiere al "ahora", sino a la evolución del cambio sugerido. Bajo un modelo de **Event Sourcing**, el sistema no solo guarda el ID actual, sino una secuencia de eventos:

- **Eventos de Mutación:** Cuando un abogado edita una sugerencia de la IA, el sistema registra un evento (ej. `TextMutated`) vinculado al ID original.
- **Proyección de Estado:** El ID se mantiene constante como un "hilo conductor" (thread) de la conversación entre el humano y la máquina, permitiendo reconstruir la justificación y el origen incluso después de múltiples iteraciones.

##### 5. Manifiesto Sidecar

Los metadatos pesados vinculados a cada ID (como la justificación completa o la evaluación del playbook) se almacenan en un **manifiesto lateral (sidecar)** dentro de una parte personalizada del archivo `.docx`. De esta forma, el cuerpo del documento solo lleva el ID liviano, mientras que la "inteligencia" reside en este manifiesto indexado por dichos identificadores.


#### ¿Cómo se vería el 'Sidecar Manifest' para guardar la procedencia?

El **Sidecar Manifest** es el componente técnico donde reside la "inteligencia" y la memoria del contrato, almacenado de forma invisible para Microsoft Word pero accesible para tu editor. Técnicamente, se implementa como una **Custom XML Part** dentro del archivo `.docx`, vinculada al texto mediante **Structured Document Tags (SDT)** con IDs persistentes.

A continuación, se detalla cómo se estructuraría este manifiesto, integrando el origen agéntico, la justificación y la validación del playbook:

##### 1. Estructura General del Manifiesto

El manifiesto actuaría como un grafo semántico que mapea los identificadores del documento con su historia y lógica de negocio.

```
{
  "contract_metadata": {
    "document_id": "uuid-12345",
    "parent_msa_id": "msa-9876", // Vínculo con contrato maestro
    "template_id": "standard-wo-v2",
    "status": "drafting"
  },
  "nodes": {
    "node_id_001": { // ID persistente vinculado al SDT en Word
      "type": "clause",
      "provenance": {
        "origin": "generative_ai", // IA, Abogado, Biblioteca o Plantilla
        "author": "GPT-4o-Procurement-Agent",
        "timestamp": "2024-05-20T10:00:00Z",
        "derivation": "clause_library_v4.2", // De dónde se derivó
        "justification": "Se incluyó esta cláusula de limitación de responsabilidad para cumplir con el umbral del 10% definido en el playbook para proveedores de Nivel 1."
      },
      "validation": {
        "status": "green", // Verde, amarillo o rojo
        "playbook_rule_id": "rule_liability_cap_01",
        "last_evaluated": "2024-05-20T10:05:00Z"
      }
    }
  },
  "event_log": [ // Registro de Event Sourcing
    {
      "event_type": "ClauseCreated",
      "timestamp": "2024-05-20T10:00:00Z",
      "node_id": "node_id_001",
      "data": { "initial_text": "..." }
    }
  ]
}
```

##### 2. Componentes Clave del Manifiesto

- **Identidad Estable de Nodos:** El manifiesto utiliza una lista de `nodes` donde cada `node_id` corresponde exactamente a un **ID persistente** en el esquema del editor. Esto asegura que, aunque el texto cambie, su "alma" (metadatos) permanezca vinculada.
- **Esquema de Procedencia (Provenance):** Para cada párrafo o sentencia, se guarda el registro de quién lo creó y, lo más importante, su **racionalidad técnica**. Esto permite que el sistema responda al "porqué" de cada palabra.
- **Capa de Validación del Playbook:** Aquí se guarda el resultado de las **funciones puras de validación**. No solo almacena el color del badge (verde/amarillo/rojo), sino también qué regla específica del playbook se aplicó y si existe algún conflicto con contratos superiores, como un MSA.
- **Registro de Eventos (Audit Trail):** Siguiendo la visión de Martin Fowler, el manifiesto incluye un flujo de eventos que permite reconstruir la evolución de cada cláusula, capturando no solo el estado final, sino el razonamiento detrás de cada cambio.

##### 3. Sincronización con el DOCX

Para que esta estructura sea resiliente en el "viaje de ida y vuelta" (round-trip) con Word:

- **Vinculación:** El editor utiliza los **Structured Document Tags** nativos de Word para marcar los límites de cada nodo en el XML del documento.
- **Persistencia:** Al guardar, el editor inyecta este archivo JSON/XML dentro del paquete ZIP del `.docx`. Si un abogado abre el archivo en Word, los metadatos no estorban; si lo abre en tu editor inteligente, el sistema lee el manifiesto y reconstruye los indicadores visuales como los **badges de validación** y los **puntos de origen en el margen**.


#### ¿Cómo validar conflictos entre un MSA y una WO automáticamente?

Para validar automáticamente conflictos entre un **Acuerdo Maestro de Servicios (MSA)** y una **Orden de Trabajo (WO)**, el sistema utiliza su **capa de inteligencia y el modelo semántico** para contrastar las reglas del contrato superior con las cláusulas del documento derivado.

Basado en las fuentes, el proceso se estructuraría de la siguiente manera:

##### 1. Establecimiento del Vínculo de Dominio

El editor no trata a la WO como un documento aislado. Gracias a la **capa de dominio**, el sistema reconoce que existe un **contrato activo relacionado** (el MSA) que actúa como el marco normativo para la WO. Esta relación se establece desde la creación del documento a través de plantillas específicas que ya vienen vinculadas al contexto del proveedor y del contrato maestro.

##### 2. El Playbook como Motor de Reglas Transversales

La validación se realiza mediante un **playbook** que contiene un conjunto de reglas, límites y precondiciones.

- **Funciones Puras:** El sistema ejecuta el playbook como una serie de funciones puras sobre el modelo semántico del contrato.
- **Variables de Contexto:** Estas funciones toman como entrada las variables de la WO (como precios, plazos o límites de responsabilidad) y las comparan con las restricciones heredadas del MSA.

##### 3. Detección Automática de Conflictos

Cuando el abogado redacta o la IA genera una cláusula en la WO, el sistema realiza una evaluación en tiempo real:

- **Evaluación de Precondiciones:** Cada sentencia se evalúa contra las precondiciones del contrato maestro o de la solicitud original.
- **Disparo de Advertencias:** Si una cláusula de la WO contradice una disposición del MSA, el sistema **dispara automáticamente una advertencia de conflicto** para alertar sobre el problema de forma inmediata.

##### 4. Interfaz de Usuario para el Manejo de Conflictos

Para que el abogado pueda gestionar estos conflictos de forma sencilla, la interfaz proporciona feedback visual directo:

- **Insignias de Validación (Badges):** Las cláusulas en conflicto se marcan con **badges de color rojo o amarillo**.
- **Justificación Agéntica:** Al interactuar con la advertencia, el sistema muestra una "tarjeta de procedencia" que explica la **racionalidad técnica** del conflicto, indicando qué regla del MSA se está violando y por qué la redacción actual de la WO es inválida.

##### 5. Consistencia mediante Event Sourcing

Debido a que el sistema utiliza **Event Sourcing**, cada intento de edición que genere un conflicto queda registrado en el historial. Esto permite que, en una auditoría posterior, se pueda ver no solo que hubo un conflicto, sino cómo el sistema lo detectó y qué decisiones se tomaron para resolverlo, manteniendo la **trazabilidad y la integridad** entre ambos documentos.


