# Plan Estratégico de Arquitectura: Implementación del Editor Inteligente de Contratos

## 1. Fundamentación Estratégica y Selección del Kernel

La adopción de `docx-editor` como kernel del sistema responde a una lógica de eficiencia técnica y foco en el negocio. En el dominio de procurement, construir un motor de renderizado desde cero representaría una desviación de entre 12 y 18 meses para alcanzar una paridad funcional básica. Un enfoque "agnóstico de dominio" nos permite heredar un motor de edición robusto, permitiéndonos centrar nuestros recursos en la capa de inteligencia. Para nuestro equipo, el motor de layout es **higiene, no producto**; nuestro valor reside en la semántica del contrato, no en el píxel.

|   |   |   |
|---|---|---|
|Capacidad Heredada|Valor para el Dominio de Procurement|Justificación del Ahorro|
|**Round-trip lossless DOCX**|Preservación absoluta de `<w:rPr>` y estilos originales durante el intercambio con Word.|6-8 meses eliminando errores de corrupción de archivos y pérdida de formato legal.|
|**ExtensionManager**|Punto de entrada para inyectar cláusulas y marcas de procedencia como ciudadanos de primera clase.|Proporciona un desacoplamiento inmediato entre el core y la lógica legal.|
|**Dual rendering**|Separación del modelo semántico editable (ProseMirror) de la visualización final (Painter).|Elimina la necesidad de desarrollar motores de paginación con fidelidad de Word.|
|**DocumentAgent API**|Framework listo para el ciclo de "propuesta de IA y validación humana".|Acelera la implementación de flujos agénticos de revisión de contratos.|
|**Subscribable pattern**|Patrón pub/sub agnóstico para gestores de procedencia y evaluadores de reglas.|Proporciona la infraestructura de eventos necesaria para el Playbook desde el día 1.|

Siguiendo la visión de Grady Booch sobre la integridad conceptual, no estamos "parchando" un editor; estamos extendiendo una arquitectura estable mediante composición. Esta decisión asegura la estabilidad a largo plazo y nos permite resolver las tensiones de diseño específicas del derecho sin comprometer la base técnica.

--------------------------------------------------------------------------------

## 2. Resolución de Tensiones de Diseño: El Átomo Semántico

La arquitectura base del kernel utiliza el **Run** (fragmento de texto con formato idéntico) como su unidad mínima. Sin embargo, existe una tensión crítica: en procurement, el "átomo" es la **Cláusula** o la **Oración**. Permitir que el formato visual dicte la estructura de datos es un error estratégico que fragmenta la inteligencia del documento.

**El Riesgo del "Run Coalescing":** El motor base realiza un proceso de coalescencia de runs para optimizar el archivo (agrupa runs con marcas idénticas). Si nuestra identidad de procedencia depende de estos runs, el motor podría "devorar" identificadores únicos al unificarlos visualmente, destruyendo la trazabilidad.

Siguiendo a Martin Fowler, debemos separar los conceptos de presentación y dominio:

- **Nodos de Dominio:** Definimos `Clause` y `Sentence` como nodos estructurales en el schema con identidad persistente.
- **Nodos de Presentación:** El `Run` queda subordinado a la estructura semántica, operando únicamente como unidad de estilo.

Para mantener esta identidad en el intercambio con Microsoft Word, implementaremos:

- **UUIDs y Hashes de Contenido:** Almacenados como atributos del nodo y persistidos en el documento físico.
- **Identidad en el Round-Trip:** Asegurar que el identificador sobreviva a la edición externa para reconstruir el grafo semántico al re-importar.

Sin esta calibración del átomo de dominio, la inteligencia artificial no puede asignar responsabilidad ni origen a los cambios, convirtiendo la auditoría en una tarea imposible. Un átomo sin un hogar persistente es solo un "fantasma volátil" en la memoria del sistema.

--------------------------------------------------------------------------------

## 3. Estrategia de Persistencia y Portabilidad OOXML

El contrato debe ser la "fuente de verdad portable". La inteligencia no puede quedar cautiva en una base de datos propietaria; debe viajar dentro del archivo .docx para que el sistema pueda reconstruir el grafo semántico incluso si el documento fue editado externamente.

|   |   |   |
|---|---|---|
|Opción de Almacenamiento|Pros|Contras|
|**Structured Document Tags (SDT)**|Nativos de Word (Content Controls). Los respeta y muestra visualmente.|Limitados para grafos de datos extremadamente complejos.|
|**Custom XML Parts**|Estándar OOXML. Permite guardar el grafo completo de procedencia y relaciones.|No son visibles directamente en la interfaz de Word sin extensiones.|
|**Sidecar JSON**|Ideal para auditoría pesada y evaluaciones que no deben salir de la organización.|Se pierde la portabilidad total si el archivo se mueve sin su manifiesto.|

**Definición Estratégica:** Adoptaremos el enfoque **"SDT + Sidecar"** como recomendación inicial (siguiendo la máxima de DHH de no diseñar el palacio antes de saber dónde duerme la gente). Utilizaremos SDT para la identidad y el tipo de cláusula, y migraremos hacia **Custom XML Parts** (la solución más elegante para el grafo completo) cuando la complejidad de las relaciones de procedencia lo exija. Esto previene el _vendor lock-in_ y genera confianza en el usuario legal al trabajar sobre estándares abiertos.

--------------------------------------------------------------------------------

## 4. Arquitectura de Tres Capas (Semantic, Provenance, Playbook)

Hemos diseñado una arquitectura de capas desacopladas que operan como la inteligencia del editor, separando la estructura, el registro y las reglas.

- **Capa 1 (Semántica):** Implementada en el paquete `@tu-org/contract-extensions`. Define `NodeExtension` (Article, Clause, Sentence) y `MarkExtension` (ProvenanceMark, BindingMark). Es el cimiento que otorga significado legal al texto.
- **Capa 2 (Procedencia):** Sistema _event-sourced_ que intercepta transacciones de ProseMirror. El estado actual es una **proyección** sobre este log de eventos, permitiendo auditoría total y "time-travel".
    - _Ejemplo de ProvenanceEvent:_ `{ "nodeId": "uuid-987", "author": "AI-Agent-v2", "action": "modify", "timestamp": "2023-10-27T14:20Z", "justification": "Ajuste por desviación en límite de responsabilidad según política regional" }`
- **Capa 3 (Playbook):** Conjunto de funciones puras que evalúan el `ContractContext` (Proveedor, Línea de Producto, MSA padre activo). Permite re-evaluar reglas en background sin afectar el performance del editor.

Esta estructura permite que el editor sea "embebible" y desacoplado de la infraestructura de base de datos, facilitando su integración en diversos productos del ecosistema legal.

--------------------------------------------------------------------------------

## 5. Filosofía de Interfaz y Experiencia del Abogado

Inspirados en la estética funcional de Jobs e Ive, la inteligencia debe ser "ambiente" y no intrusiva. La interfaz debe respetar la historia del documento sin gritarla.

1. **Visualización de Procedencia:** Franja de margen de 4px con códigos de color específicos: **Violeta** (IA), **Azul** (Humano), **Ocre** (Heredado de MSA) y **Gris Cálido** (Template). El hover revela la tarjeta de justificación.
2. **Evaluaciones No-Modales:** Uso de badges (verde, ámbar, rojo) en el medianil y paneles laterales para sugerencias de cambio. Se prohíbe el uso de modales que bloqueen el flujo de redacción.
3. **Conversación Conceptual:** Aplicando la "Compresión Conceptual" de DHH, sustituimos formularios por diálogos contextuales. Si un abogado altera una cláusula crítica, el sistema captura la razón mediante una interacción natural, estructurándola automáticamente como un evento de procedencia.

Este diseño reduce la carga cognitiva, transformando la edición en una curaduría de la historia y el propósito del contrato.

--------------------------------------------------------------------------------

## 6. Hoja de Ruta de Implementación (Las Tres Olas)

Cada ola de entrega incremental está diseñada para proporcionar valor independiente y mitigar riesgos técnicos de forma temprana.

- **Ola 1 (Foundation - 8-10 semanas):** Fork del repositorio, implementación de extensiones core y persistencia SDT. **Objetivo crítico:** Validar las tensiones de "Átomo" y "Persistencia" (identidad estable en round-trip) antes de invertir en IA.
- **Ola 2 (Provenance & Knowledge Base - 10-12 semanas):** Implementación del event store y la UI de procedencia. Integración en modo lectura con la biblioteca de cláusulas y templates.
- **Ola 3 (Playbook & Generation - 12-16 semanas):** Motor de reglas, agentes de IA para generación dinámica y revisiones automáticas basadas en el contexto del contrato.

La Ola 1 resuelve el mayor riesgo técnico: la portabilidad. Sin una base que sobreviva a Microsoft Word, cualquier inversión en IA carece de fundamento.

--------------------------------------------------------------------------------

## 7. Gestión de Riesgos y Mitigación Estratégica

Mantener un fork y convivir con el ecosistema Word presenta desafíos que requieren una política estricta de ingeniería:

- **Acoplamiento al Fork:** Se mitigará mediante "composición sobre modificación". La lógica de procurement residirá en paquetes externos; nunca inyectaremos lógica de negocio dentro del core forkeado.
- **Performance del Playbook:** Las evaluaciones se ejecutarán en _Web Workers_ con invalidación incremental para asegurar que documentos de más de 100 cláusulas no degraden la experiencia de usuario.
- **Ediciones Externas en Word:** Se establecerá una política de "external_edit". Los cambios que regresen de Word sin metadatos de procedencia serán identificados y marcados para justificación obligatoria.
- **La Prueba de Fuego (Red Flag):** Test obligatorio en Wave 1 para verificar que el **run coalescing** no consuma los Marks con IDs únicos. Si este test falla, la arquitectura de procedencia colapsa.

**Regla de Oro:** Se prohíbe tocar los paquetes `layout-engine` y `layout-painter` durante los primeros 12 meses. La supervivencia del proyecto depende de no comprometer la estabilidad del motor de renderizado mientras construimos la capa de inteligencia.

--------------------------------------------------------------------------------

_"La integridad conceptual de la librería original es su mayor valor. Honrála: extendé por composición, no por modificación."_ — **Booch**

_"El grafo de provenance es tu modelo de dominio real. El documento es solo cómo lo serializás."_ — **Fowler**

_"Empezá por el test que demuestra que una cláusula generada por IA, editada por un humano, guardada en Word, y reabierta, conserva su provenance. Si ese test pasa, todo lo demás es trabajo. Si no pasa, no hay producto."_ — **Beck**

_"No construyas siete servicios. Construí un editor con tres capas claras. Si te cabe en la cabeza, te cabe en producción."_ — **DHH**

_"El abogado tiene que sentir que el documento sabe lo que él está intentando hacer. Si tiene que pedirle ayuda al sistema, ya perdiste."_ — **Jobs**

_"La provenance no es una feature. Es la verdad del documento hecha visible cuando hace falta, e invisible cuando no."_ — **Ive**