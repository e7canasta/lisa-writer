# Arquitectura con Propósito: El Respeto por la Verdad en el Diseño de Herramientas Inteligentes

## 1. El Fundamento: La Integridad Conceptual como Norte

En la ingeniería de producto, la elección de un _kernel_ tecnológico no es una simple transacción de conveniencia; es un acto de respeto profundo hacia el dominio del problema. Al adoptar el motor `docx-editor`, no estamos simplemente "comprando" código, sino aceptando un andamio que ya ha resuelto las leyes físicas del documento (paginación, renderizado fiel a Word, gestión de cambios). La mayor virtud de esta base es su **agnosticismo de dominio**: nos entrega el motor, pero no nos impone el dogma.

"La integridad conceptual ya existe. No la rompas — extendéla." — **Grady Booch**

¿Qué significa esto para nosotros? Significa que no debemos pelear contra la biblioteca para que "entienda" de leyes. Debemos construir nuestro mundo legal sobre su mundo físico. La arquitectura es el puente que transforma un editor de texto genérico en una herramienta con propósito, donde cada decisión técnica protege la utilidad para el abogado.

_Una vez que aceptamos que el kernel es nuestra base física, podemos enfocarnos en resolver las tensiones donde el diseño abstracto choca con la realidad del usuario._

--------------------------------------------------------------------------------

## 2. Las Tres Tensiones: Donde la Técnica se Encuentra con la Realidad

El camino hacia una herramienta inteligente está sembrado de conflictos de diseño. Ignorarlos es garantizar que el sistema colapse bajo su propia complejidad en pocos meses.

|   |   |   |
|---|---|---|
|La Tensión|La Perspectiva del Referente|La Solución Arquitectónica|
|**El Átomo de Identidad:** El editor realiza **Run Coalescing** (fusiona fragmentos de texto con formatos idénticos). Esto es óptimo para la vista, pero destruye la identidad de una cláusula legal.|**Martin Fowler:** "Confundir el átomo de presentación con el de dominio es un error fatal. Modelá la cláusula como concepto, no como artefacto del editor."|Introducir nodos estructurales nuevos en el schema (`NodeExtension` para `Clause` y `Sentence`) con UUIDs estables que resistan la optimización visual del motor.|
|**El Hogar de la Metadata:** La inteligencia (provenance, vínculos al MSA) debe ser portable. Si el dato solo vive en nuestra DB, el documento pierde su "verdad" al salir del sistema.|**DHH:** "No diseñes el palacio antes de saber dónde duerme la gente. Empezá con lo simple: que el documento sea su propio mapa."|Usar _Structured Document Tags_ (SDT) para identidad básica y una **Custom XML Part** (`contractGraph.xml`) para el grafo completo de relaciones que Word preserva nativamente.|
|**El Diferencial de Producto:** El motor gasta energía en la fidelidad del píxel (paginación), pero el valor real está en la "inteligencia" del contenido legal.|**Steve Jobs:** "Si el usuario solo siente 'qué bien pagina', perdiste. Debe sentir que la herramienta sabe lo que él está intentando hacer."|Tratar el motor de _layout_ como "higiene técnica" (no tocar `layout-engine`). Inyectar la inteligencia en capas superiores de semántica y _overlays_ de usuario.|

**Insight para el aprendiz:** El error del novato es permitir que el "Run Coalescing" dicte la estructura de los datos. Si permites que el editor fusione dos oraciones solo porque ambas están en negrita, habrás asesinado la trazabilidad legal del documento.

_Al asegurar la identidad del átomo, podemos construir el teatro donde se registra su historia._

--------------------------------------------------------------------------------

## 3. La Arquitectura en Capas: El Modelo de la Verdad

Para que un sistema sea mantenible, debemos separar la edición pura de la inteligencia documental mediante tres estratos lógicos.

- **Capa Semántica (Identidad)**
    - **Propósito:** Transformar texto plano en objetos con significado legal (Artículos, Cláusulas).
    - **Mecánica:** Se implementa mediante el sistema de extensiones del kernel (`NodeExtension`). Cada nodo legal protege su contenido y mantiene atributos semánticos que no interfieren con el renderizado visual.
    - **La Voz de la Experiencia:** Fowler nos recuerda que esta capa permite que el código hable el idioma del abogado (Derecho) y no el del programador (XML/JSON).
- **Capa de Provenance (Historia)**
    - **Propósito:** Rastrear el origen de cada palabra: ¿Viene de una IA, de un template o de la mano del abogado?
    - **Mecánica:** Basada en **Event-sourcing**. Cada cambio en el editor emite un evento capturado por un `MarkExtension`. El estado actual de la cláusula no es un dato estático, sino una **proyección** (un resultado calculado) de su log de eventos histórico.
    - **La Voz de la Experiencia:** Kent Beck sentencia: "El log de eventos es tu prueba de verdad. Si no podés reconstruir el estado desde los eventos, tu modelo es una ficción".
- **Capa de Playbook (Reglas)**
    - **Propósito:** Evaluar el cumplimiento normativo en tiempo real sin bloquear la creatividad del usuario.
    - **Mecánica:** Utiliza **funciones puras** que reciben el contexto del contrato y devuelven una lista de evaluaciones. Esto permite ejecutar miles de reglas en segundo plano de forma determinista.
    - **La Voz de la Experiencia:** Según Fowler, la pureza de esta capa es lo que garantiza que podamos testear la lógica legal sin siquiera abrir un navegador.

**El Knowledge Base Externo:** El editor es un consumidor de conocimiento, no su dueño. Se comunica mediante un adaptador (`ContractKnowledgeAdapter`), permitiendo que el sistema sea ligero y conectable a cualquier base de datos legal.

_Con la estructura interna definida, la verdad técnica debe manifestarse con elegancia ante el usuario._

--------------------------------------------------------------------------------

## 4. La Experiencia del Usuario: La Verdad Hecha Visible

Siguiendo la estética de Jobs e Ive, la inteligencia no debe ser ruidosa; debe ser ambiente. La "Materialidad Honesta" implica que la interfaz refleje la naturaleza real de los datos sin saturar los sentidos.

1. **La Procedencia como Ambiente:** En lugar de diálogos disruptivos, cada cláusula cuenta con una **franja vertical de 4px en el margen izquierdo**. El color indica su origen: violeta tenue para IA, gris cálido para templates, azul para el abogado y ocre para herencia de contratos padre. La historia está ahí, presente pero silenciosa.
2. **Evaluaciones No-Modales:** El cumplimiento del playbook se muestra mediante _badges_ (indicadores) laterales. El sistema no detiene al usuario; ofrece "acciones sugeridas" (reemplazar, escalar, justificar) en un panel lateral, manteniendo el estado de _flow_.
3. **Conversación en lugar de Formularios:** Aplicando la **Compresión Conceptual** de DHH, eliminamos los formularios de justificación. Si un abogado altera una cláusula crítica, el sistema abre un espacio de chat natural. El esfuerzo de documentar se comprime en una charla, que el agente transforma en un `JustificationEvent` estructurado.

_Esta visión se ejecuta mediante un plan de despliegue disciplinado que garantiza valor constante._

--------------------------------------------------------------------------------

## 5. Estrategia de Entrega: El Camino hacia la Maestría (Las Tres Olas)

No construimos catedrales de una sola vez. Dividimos el esfuerzo en tres olas de entrega, asegurando que cada una deje el sistema en un estado funcional superior.

**Ola 1: Foundation (8-10 semanas)**

- **Entregable de Valor:** Un editor con identidad estable por cláusula. Los contratos conservan sus IDs y tipos al guardarse y reabrirse desde Word usando SDTs y Custom XML.
- **Riesgo Mitigado:** Valida que la persistencia bidireccional es perfecta. Si el proyecto se detiene aquí, ya tenemos un editor legal superior a cualquier herramienta genérica.

**Ola 2: Provenance + Knowledge Base (10-12 semanas)**

- **Entregable de Valor:** Interfaz de "procedencia ambiente" (la franja de 4px) y conexión a la biblioteca de cláusulas. El usuario puede ver visualmente de dónde viene cada párrafo.
- **Riesgo Mitigado:** Reduce la incertidumbre sobre la carga cognitiva del abogado antes de introducir automatizaciones.

**Ola 3: Playbook + Generation (12-16 semanas)**

- **Entregable de Valor:** Motor de reglas activo y agentes de IA que proponen cambios justificados basados en el contexto del negocio.
- **Riesgo Mitigado:** La complejidad de la IA se apoya sobre una base de datos ya probada y una estructura semántica sólida.

_Fowler insiste: cada ola debe ser un éxito independiente. No trabajamos para un futuro milagro, sino para el valor presente._

--------------------------------------------------------------------------------

## 6. Advertencias del Consejo de Expertos

Para el arquitecto vigilante, estos son los puntos de control obligatorios:

- [ ] **Aislamiento del Fork:** Nunca mezcles lógica de procurement en el core del editor. Mantén tu inteligencia en paquetes `@tu-org/contract-extensions`.
- [ ] **Vigilancia del Coalescing:** Implementa tests unitarios que verifiquen que el editor no fusiona `ProvenanceMarks` con IDs distintos.
- [ ] **Rendimiento Escalable:** Un documento de 80+ cláusulas puede generar 4,000 evaluaciones. Ejecuta el Playbook en un **Web Worker** con **invalidación incremental por** `**clauseId**` para no congelar la UI.
- [ ] **Reconciliación de Edición Externa:** Cuando un documento vuelve de Word con cambios externos, marca esos fragmentos con un flag de `external_edit` y requiere una justificación manual para restaurar la "verdad" del grafo.

--------------------------------------------------------------------------------

## 7. Conclusión: El Manifiesto de la Verdad del Documento

La arquitectura no es una colección de diagramas, sino un compromiso con la integridad de la información y el respeto por el usuario. Los maestros nos recuerdan:

- **Fowler:** "El documento es solo el formato de guardado; el valor real es el grafo semántico de relaciones."
- **Beck:** "Empezá por el test que demuestre que la identidad sobrevive al viaje a Word. Sin eso, no tenés nada."
- **DHH:** "Si el diseño te cabe en la cabeza, te cabe en producción. Tres capas son suficientes."
- **Booch:** "Honra la base: construye por composición, no por mutilación del núcleo."
- **Jobs:** "Si el usuario tiene que pedir ayuda para entender qué hizo la IA, el diseño ha fallado."
- **Ive:** "La procedencia no es una función; es la historia honesta de cada palabra hecha visible."

Diseñar con propósito es revelar la estructura profunda que permite que una herramienta sea, a la vez, inmensamente poderosa y hermosamente invisible.