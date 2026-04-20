# Hoja de Ruta de Producto: Hacia un Sistema de Gestión de Verdades Legales

## 1. Visión Estratégica y Filosofía de Diseño "Invisible"

La evolución de nuestras herramientas legales exige una transición fundamental: debemos dejar de construir "editores de texto" para orquestar un **sistema de gestión de verdades**. En el ejercicio del derecho, el documento no es un conjunto de caracteres con formato; es un grafo complejo de compromisos, riesgos e intenciones. Nuestra visión es que el flujo de trabajo del abogado —la lectura y edición fluida— permanezca intacto, mientras la herramienta opera de forma ambiental, capturando la inteligencia del proceso sin imponer una carga burocrática.

Esta filosofía se materializa a través de tres pilares de diseño que transforman la edición en una **toma de decisiones informada**:

- **Provenance Ambiental:** El origen de cada cambio (IA, biblioteca de cláusulas o abogado) se visualiza mediante una "materialidad honesta" en los márgenes, eliminando el rastreo manual de versiones.
- **Evaluaciones No-Modales:** El cumplimiento del "playbook" se indica mediante señales visuales integradas (badges) que no interrumpen el flujo. Como diría Steve Jobs: "Si el abogado tiene que pedirle ayuda al sistema, ya perdimos". El sistema debe _saber_ lo que el usuario intenta hacer.
- **El "¿Por qué?" Conversacional:** En lugar de formularios rígidos, el sistema utiliza interacciones naturales para capturar la justificación de un cambio. El agente convierte este lenguaje natural en un **Structured JustificationEvent**, integrando la auditoría en el diálogo mismo.

Al minimizar la carga cognitiva, el abogado recupera su capacidad estratégica. Sin embargo, para que esta "capa de verdad" sea posible, necesitamos una base técnica que no confunda el píxel con el propósito.

## 2. Cimientos Técnicos: El Kernel de Documentos Inteligentes

Para la construcción de este sistema, hemos seleccionado `docx-editor` como motor de renderizado y edición. Esta elección es estratégica: su naturaleza **agnóstica de dominio** nos permite inyectar lógica legal específica sobre un kernel robusto, ahorrando un tiempo de desarrollo estimado de **12 a 18 meses**.

El uso de este motor otorga cinco capacidades críticas que garantizan la integridad conceptual propuesta por Booch:

- **Round-trip lossless DOCX:** Garantiza que no se pierda ni un solo `<w:rPr>` al abrir contratos en Microsoft Word, una capacidad no negociable para la interoperabilidad legal.
- **ExtensionManager (Dos fases):** Permite inyectar "cláusulas" como nodos de primera clase y "marcas de procedencia" sin alterar el código base.
- **Dual Rendering (Hidden ProseMirror + Layout Painter):** Separa el modelo editable (donde vive la semántica) del renderizado visual (WYSIWYG), evitando que la lógica del negocio pelee con la paginación.
- **DocumentAgent Headless:** Proporciona el andamiaje para que agentes de IA lean, propongan y justifiquen cambios bajo un modelo de "humano en el bucle".
- **Patrón Subscribable + Manager:** Marco de trabajo listo para desacoplar el `ProvenanceManager` y el `PlaybookEvaluator`.

**LA REGLA DE ORO:** Para evitar desviaciones técnicas costosas, queda estrictamente **prohibido modificar** `**packages/core/src/layout-engine**` **y** `**layout-painter**` **durante los primeros 12 meses**. La paginación de alta fidelidad es "higiene", no producto. Nuestro diferencial es la inteligencia, no el motor de medida de fuentes.

## 3. El Modelo de Dominio: De "Runs" a Cláusulas y Sentencias

Para que el sistema sea inteligente, debemos calibrar la unidad mínima editable para que coincida con la unidad de negocio: la cláusula y la oración.

### Resolución de Tensiones de Diseño

Como advierte Martin Fowler: _"Estás confundiendo el átomo de presentación con el átomo del dominio"_. En un editor estándar, la unidad es el "run", y el proceso de _run coalescing_ (agrupar fragmentos de texto para optimizar el archivo) es el enemigo, pues destruye la identidad estable necesaria para el seguimiento legal. Proponemos formalmente la introducción de nodos estructurales (`Clause` y `Sentence`) con **identidades estables (UUID/Hash)** que sobrevivan al ciclo de vida del documento.

### La Portabilidad de la Verdad

Para que el documento sea una "verdad portable", adoptamos la estrategia de **SDT (Structured Document Tags) + Sidecar**.

- **Por qué SDT:** Microsoft Word respeta estos tags nativamente (Content Controls), lo que garantiza que la identidad de la cláusula se preserve incluso en ediciones externas.
- **El enfoque DHH:** _"No diseñes el palacio antes de saber dónde duerme la gente"_. Usaremos SDT para la identidad y un archivo JSON externo (sidecar) para los datos pesados de auditoría y evaluaciones, postergando la complejidad de Custom XML Parts hasta que el volumen de datos lo exija.

## 4. Arquitectura de Tres Capas y Contexto Externo

La arquitectura se organiza en capas desacopladas para asegurar que el sistema sea mantenible y evolutivo.

### Desglose Funcional de Capas

1. **Capa 1 (Semántica):** Utiliza el sistema de extensiones para registrar nodos de dominio (`Article`, `Clause`) y marcas (`ProvenanceMark`). Es la base que permite al editor "entender" la estructura legal.
2. **Capa 2 (Provenance):** Implementa un log de eventos (_event-sourced_) paralelo al estado del editor. El estado actual de la procedencia es una **proyección** sobre este log, permitiendo auditoría completa, viajes en el tiempo y comparativas claras entre cambios humanos e IA. Siguiendo a Kent Beck: "El log de eventos es nuestro test suite del dominio".
3. **Capa 3 (Playbook):** Funciones puras que evalúan cláusulas contra el contexto (tipo de contrato, proveedor, reglas). Al ser puras, permiten re-evaluaciones instantáneas en segundo plano si las reglas del negocio cambian.

### El Knowledge Base Externo

Implementaremos un `ContractKnowledgeAdapter` que desacopla al editor de la base de datos de cláusulas y plantillas. Esto permite que el editor sea **embebible** en diferentes infraestructuras de la organización sin acoplarse a una implementación específica de backend.

## 5. Hoja de Ruta: El Plan de Tres Olas

Siguiendo la filosofía de Kent Beck, cada ola debe dejar el sistema en un estado funcional superior, con valor intrínseco aunque nunca se ejecute la siguiente etapa.

1. **Ola 1: Foundation (8-10 semanas):** Foco en el fork del editor y persistencia en SDT. El objetivo es validar que un abogado puede crear contratos con IDs estables que sobreviven al round-trip con Word. Si no logramos identidad estable, no hay producto.
2. **Ola 2: Provenance + Knowledge Base (10-12 semanas):** Implementación del _event store_ (proyección de estados) y la UI ambiental. El abogado comenzará a ver visualmente el origen de cada bloque (biblioteca vs. manual) a través de la franja lateral y tarjetas de hover.
3. **Ola 3: Playbook + Generation (12-16 semanas):** Activación del motor de reglas y la integración agéntica. Se habilita la generación de contenido mediante prompts contextuales y la evaluación automática del playbook.

## 6. Gestión de Riesgos y Reconciliación de Verdad Externa

Anticipar las "banderas rojas" es vital para evitar el choque contra el motor en fases avanzadas.

|   |   |
|---|---|
|Riesgo Clave|Estrategia de Mitigación|
|**Acoplamiento al fork**|Mantener la lógica de negocio en paquetes de dominio separados (`@tu-org/contract-extensions`). No contaminar el core con lógica de procurement.|
|**Rendimiento del Playbook**|Un MSA largo puede implicar **4,000 evaluaciones** (80+ cláusulas vs 50+ reglas). Se ejecutarán obligatoriamente en un **Web Worker** con invalidación incremental para no bloquear la UI.|
|**Ediciones externas en Word**|**Decisión Estratégica de Producto:** Cuando un documento regresa con cambios externos sin provenance, el sistema los marcará como `external_edit`. Se requiere una política de revisión obligatoria para reconciliar la procedencia.|

--------------------------------------------------------------------------------

### Reflexión Final

Como sostiene Jonathan Ive, la "materialidad honesta" de una herramienta reside en su capacidad para respetar la historia de lo que crea. En el ámbito legal, cada palabra tiene una historia y una razón de ser. Esta arquitectura no busca simplemente crear otro editor, sino convertir la **procedencia y la verdad del contrato** en algo visible cuando es necesario e invisible cuando el abogado necesita pensar. El documento ya no es solo texto; es un grafo de verdades hecho visible.