Arquitectura_del_editor_de_contratos_inteligente 


Este diálogo técnico analiza la creación de un **editor de contratos inteligente** diseñado para transformar documentos legales de textos estáticos a sistemas dinámicos y transparentes. La arquitectura propuesta utiliza el patrón de **abastecimiento de eventos (event sourcing)** para registrar el **origen agéntico** y la justificación de cada cambio, permitiendo rastrear si una cláusula fue redactada por un humano o una inteligencia artificial. Para resolver el conflicto entre la complejidad técnica y la experiencia del usuario, el sistema emplea una **capa semántica** que valida el contenido contra reglas corporativas, manteniendo una interfaz minimalista mediante **indicadores visuales sutiles** en los márgenes. Finalmente, el texto destaca una solución de ingeniería pragmática al ocultar metadatos avanzados dentro de archivos **.docx estándar**, garantizando así la compatibilidad con el mundo legal tradicional mientras se dota al contrato de una estructura digital autoconsciente.

Imaginen un escenario supercomún eh, que ocurre todos los días en el mundo corporativo.
Ajá.
Hay un contrato, digamos, de 5,000000 sobre la mesa, 100 páginas de lenguaje técnico ilegal, densísimo.
Y las partes involucradas saben exactamente qué dice cada palabra en ese papel. Obvio.
Exacto. Obvio. Pero el detalle es que nadie en la sala tiene la menor idea de dónde salieron esas palabras.
¡Uf! Total.
O sea, nadie sabe si una cláusula específica la escribió el equipo legal. hace un mes o si no sé si fue alterada sutilmente por una inteligencia artificial la noche anterior para optimizar riesgos o si simplemente alguien copió y pegó un párrafo de un acuerdo de hace 10 años que ya ni siquiera tiene relevancia. Es una situación aterradora cuando hay millones de dólares en juego.
Totalmente aterradora.
Y la industria a esto se le llama lidiar con un texto estático y opaco. El documento final nos muestra el qué, pero borra por completo el cómo y el por qué.
Claro, cuando el texto se consolida en un procesador tradicional, pues todo su historial de toma de decisiones desaparece.
Desaparece como si nunca hubiera existido.
Y precisamente por eso la inmersión profunda de hoy es tan reveladora. Bien, vamos a desempacar esto. Tenemos sobre la mesa un documento conceptual fascinante, un verdadero eh ensayo de diseño y arquitectura de software.
Así es.
Nuestra misión hoy será explorar cómo se diseña desde cero algo llamado editor inteligente de contratos de compras o contracts procurement, como le dicen en inglés.
Pero ojo, no estamos hablando de agregarle un corrector ortográfico elegante a un procesador de textos normal.
No, para nada.
Estamos hablando de construir una herramienta que es literalmente consciente de su propio contexto legal y el planteamiento del autor para resolver este inmenso desafío arquitectónico es la verdad brillante.
A mí me encantó.
Para navegar por esta complejidad, el documento nos invita a un ejercicio mental superinesante. Imaginar que el diseño se está debatiendo en una de reuniones ocupada por verdaderas leyendas de la tecnología.
Sí, esa es la mejor premisa posible. Imaginemos la escena por un momento. Tienes a Martin Fowler, el pionero de la arquitectura empresarial.
Claro.
Tienes a Kent Beck, el creador del desarrollo guiado por pruebas. A Grady Bushch, uno de los padres del modelado de software y cruzando la mesa tienes a David Hayem Hanson,
mejor conocido como DH.
Exacto. DHH, junto a Steve Jobs y Johnny Ive defendiendo a Capa y y espada la pureza de la experiencia del usuario.
Poner a estas figuras a debatir cómo debe funcionar un editor de texto legal nos da una hoja de ruta increíble y no es, digamos, un simple recurso literario,
no,
no es una forma de visualizar las fuerzas en conflicto dentro de cualquier proyecto de software masivo. Por un lado, tienes la necesidad de manejar una complejidad lógica brutal, que es el dominio de Fler y Bush.
Ajá.
Pero por otro lado, si esa complejidad se filtra a la pantalla del usuario, El producto fracasa y ahí es donde entran las filosofías de diseño de Apple y de DHH.
Tienen que encontrar ese equilibrio perfecto. Y bueno, el primer concepto radical que sale de esta reunión imaginaria, la verdad es que rompe por completo con lo que entendemos por escribir un documento.
Totalmente.
El sistema que proponen se basa en dos pilares fundamentales, el origen agéntico y la justificación. Básicamente, este editor inteligente requiere saber la identidad exacta del autor de cada párrafo, de cada oración. Incluso
si lo escribió un abogado humano desde cero, el sistema lo registra.
Claro.
Si una IA sugirió una modificación, lo registra. Si el usuario aceptó la sugerencia de la IA, pero le cambió, no sé, dos palabras, el sistema registra esa interacción híbrida.
Y el término origen agéntico me parece clave porque reconoce que en el futuro del trabajo legal la inteligencia artificial no es solo una herramienta pasiva.
Exacto. Es un agente activo que toma decisiones.
Pero el registro de identidad es apenas el primer paso, el salto cualitativo. Y te digo, La parte más difícil de programar es la justificación. Ah, sí, porque no basta con saber que la IA agregó una cláusula de indemnización el martes a las 3 de la tarde. El sistema exige saber el razonamiento detrás de esa acción.
Precisamente el editor evalúa ese razonamiento contra las precondiciones del contrato. Si la IA modifica el texto, tiene que generar metadatos que expliquen algo como eh he añadido esta cláusula porque el proveedor actual tiene una calificación de riesgo alta
y las políticas de la empresa exigen blindaje. Claro, para visualizarlo, para quienes nos escuchan es como si el documento funcionara bajo la lógica de una cadena de bloques o de un blockchain.
Me gusta esa analogía.
O una especie de libro mayor contable super estricto. En un procesador normal las palabras están desnudas, pero en este sistema cada oración viaja con su propio pasaporte repleto de sellos de aduana.
Sí. Sí.
O sea, sabemos de qué país vino la palabra, a qué hora cruzó la frontera, quién autorizó su entrada y cuál es su específica en el texto.
Lo fascinante aquí es que el término arquitectónico para esa lógica de libro mayor es eventouring o abastecimiento de eventos.
Ajá.
Y es aquí donde la voz de Martin Fouler dominaría nuestra sala de reuniones imaginaria. Fowler popularizó este patrón para sistemas financieros complejos y aplicarla a un procesador de textos es francamente una genialidad.
A ver, a ver, espera. Aquí es donde yo tengo que intervenir con un poco de escepticismo práctico, porque como desarrolladora, yo misma Pensé en esto.
Dime, dime.
Al leer esa parte, mi primera reacción fue pensar que esto es una receta para el desastre a nivel de rendimiento.
Sí, es la preocupación habitual.
Es que piénsalo, si el sistema rastrea el origen, el agente y la justificación de cada pulsación de teclado, de cada ajuste menor. No estamos creando un monstruo de datos.
Suena que sí.
Yo imaginaba el archivo colapsando bajo el inmenso peso de su propia metainformación antes de llegar a la segunda página. Imagínate la computadora del abogado sobrecalentándose solo para recordar por qué se escribió un artículo gramatical
y tienes toda la razón en pensarlo. Esa es exactamente la razón por la que un procesador de texto tradicional fallaría estrepitosamente al intentar esto.
Claro,
porque intentaría guardar toda esa información dentro del mismo modelo de texto que el usuario está leyendo. Pero el patrón de eventouring redefine lo que es un documento.
¿En qué sentido?
En el sentido de que para este sistema, el documento que leemos en pantalla en realidad no existe.
Espera, ¿cómo que no existe? Las letras están ahí, se pueden leer. Se pueden imprimir.
Sí, pero lo que vemos es una proyección temporal. Es como una especie de holograma generado en milisegundos. El núcleo del sistema no es una hoja en blanco, es un registro inmutable de eventos.
Ah, ya.
Cada vez que alguien escribe una palabra o borra coma o una IA sugere un cambio, eso genera un evento independiente y eso se guarda en una base de datos secuencial.
¿Okay?
Cuando abrimos el archivo, el motor de renderizado lee ese historial a la velocidad de la luz. y proyecta el estado actual en la pantalla.
Ah, ya entiendo. Entonces, toda esta carga masiva de los pasaportes y los historiales de aduana de los que hablábamos nunca toca la pantalla visual.
Exactamente.
Corren por una especie de autopista subterránea paralela, mientras que la interfaz de usuario viaja superligera, libre de equipaje por la superficie.
Esa separación de estado y memoria es lo que permite que el sistema analice millones de puntos de datos de justificación sin que la experiencia de tecleo se vuelva lenta o torpe. Es una solución superelegante para un problema de rendimiento masivo, la verdad.
Totalmente.
Lo cual nos lleva a un punto de inflexión interesantísimo en el análisis, porque, a ver, la teoría del holograma suena perfecta en papel, pero el documento de diseño nos aterriza rápidamente en la cruda realidad del desarrollo de software.
Así es, la realidad siempre golpea.
Para construir este editor inteligente, los creadores no están reinventando la rueda desde cero. Están usando una biblioteca de código abierto muy conocida llamada Pros Mirror para manejar la semántica del texto
y usan el marco de trabajo React para dibujar la interfaz de usuario como las tarjetas donde vemos las justificaciones y todo eso.
Exacto. Es una elección de componentes muy sólida, ¿no?
Sí. Proce Mirror es famosísimo en la ingeniería web porque permite definir esquemas de documentos muy estrictos, lo cual es ideal para contratos legales.
Claro.
Pero la integración de estas herramientas genera lo que el documento describe como un dolor de cabeza monumental. La batalla de la granularidad.
¡Uf! La granularidad. Sí, resulta que las bibliotecas de edición de texto tienen un comportamiento automático para optimizar la memoria. Manejan el texto en pequeños fragmentos llamados runs.
Ajá. Los famosos runs.
Entonces, si tenemos dos oraciones seguidas que comparten exactamente el mismo formato, digamos, ambas están en fuente área tamaño 12, el sistema en su afán de ser eficiente fusiona esos fragmentos,
los une en un solo bloque continuo en la estructura de deatos. Ese proceso de fusión se llama cowilising.
Coisasing. Exacto.
Al fusionar los nodos de texto en el modelo de objetos del documento o el DOM, el sistema destruye las identificaciones únicas que separaban a una oración de la otra.
Y si perdemos ese identificador persistente de la oración, pues se acabó la magia.
Exacto.
Perdemos el origen agéntico. Yo lo veo como es como derretir velas de colores distintos.
A ver, cuéntame.
Imagina que mientras las velas están sólidas sabemos perfectamente ¿Cuál es roja? ¿Cuál es azul? ¿Y cuál es verd? Si la IA escribió la roja y el abogado humano escribió la verde, todo está claro.
Claro, están separadas.
Pero si el sistema base para ahorrar espacio decide derretirlas todas en un solo charco de cera morada, la identidad se pierde para siempre.
Totalmente.
Ya no podemos auditar qué gota de cera morada fue la que escribió la inteligencia artificial.
Es una analogía muy visual y muy precisa, la verdad. Evitar esa mezcla letal requirió que los textos manipularan directamente las entrañas del motor de texto.
Sí, tuvieron que meterse al código profundo.
El documento debate dos soluciones técnicas. La primera es simplemente rendirse a nivel de oración y rastrear la procedencia solo a nivel de párrafos enteros,
asumiendo que los párrafos son menos propensos a fusionarse.
Exacto. La segunda, que es más compleja, pero mucho más precisa, es inyectar marcas o etiquetas invisibles en el código del texto.
Ah, las marcas.
Estas marcas actúan como muros de contención que le dicen al motor de Prosm algo como prohibido optimizar el espacio aquí. Bajo ninguna circunstancia fusiones este nodo con el siguiente.
Wow. Lograr que el sistema no se devore a sí mismo ya es una hazaña tremenda. Pero justo cuando pensamos que el problema técnico está resuelto, el documento nos presenta al verdadero jefe final de este videojuego arquitectónico.
¡Uf! Sí. El formato de arquivo,
la compatibilidad con Microsoft Word, el infame formato. Dogx.
Es que el ecosistema corporativo ilegal global respira y se comunica en formato doc X, no hay de otra. Los tribunales lo exigen, los bufetes externos lo utilizan, los proveedores confían en él,
todos lo usan.
Entonces, el editor inteligente debe ser capaz de exportar su trabajo a Word, permitir que un tercero lo edite en su computadora y luego importarlo de vuelta
sin perder ni un solo metadato de procedencia ni romper el formato original. A esto lo llaman el problema del round trip o el viaje. de ida y vuelta. Y te confieso que al leer esto sentí la frustración de una ingeniera purista.
Te entiendo perfectamente.
O sea, entiendo que la industria legal es super tradicional, pero sin mantener la compatibilidad con un formato de archivo que tiene décadas de antigüedad, genera una fricción arquitectónica tan masiva, eh, ¿no sería más valiente desecharlo?
Es tentador pensarlo. Digo, ¿por qué no construir todo en un formato web puro cerrado y obligar a los usuarios a adaptarse al futuro? de una vez por todas.
Bueno, porque el diseño de software no ocurre en un laboratorio estéril, no, ocurre en el mercado real.
Claro. Aquí es donde Grady Buch, nuestro experto en sistemas en esa sala de reuniones imaginaria, golpearía la mesa para imponer pragmatismo.
Pragmatismo puro y duro.
Imagínate si diseñas la herramienta de análisis legal más brillante del universo, pero le pides a una firma multinacional que obligue a sus miles de proveedores a abandonar su software habitual solo para poder negociar un contrato, tu innovación muere en la fase piloto.
Nadie la a usar.
Exacto. La adopción requiere reducir la fricción de entrada a cero.
Cero fricción. Claro. Entonces, el desafío es monumental. Porque, ¿cómo metemos un motor cuántico de inteligencia artificial y rastreo de eventos dentro de la carrocería donde un viejo se dan familiar como el formato de Worth sin que explote?
Pues mediante una táctica que recuerda mucho a un caballo de Troya.
A ver,
el formato Dock no es un bloque sólido como mucha gente cree. Bajo el capó, en realidad es un archivo comprimido tipo ZIP que contiene múltiples carpetas y archivos XML.
Ajá. Es como una caja de archivos.
El documento detalla cómo aprovechan una característica nativa de Word llamada etiquetas de documento estructurado para anclar los identificadores de las oraciones.
¿Okay?
Y luego todo ese cerebro masivo de la IA, el grafo de procedencia y las justificaciones se empaqueta en lo que llaman un manifiesto Sidc.
Un manifiesto Sidc, como el compartimento anexo de las motocicletas antiguas donde va el pasajero.
Exactamente. Esconden un archivo de datos personalizado dentro de la estructura ZIP del documento de Word. Wow.
Cuando un abogado tradicional abre el archivo haciendo doble clic en Word normal, el programa lee el texto, ignora el compartimiento secreto porque no sabe qué es y el usuario simplemente ve su contrato sin problemas.
Claro, ni se entera.
Pero cuando ese mismo archivo se carga de vuelta en nuestro editor inteligente, el sistema extrae el sidecar, lee todo el historial oculto y revive el documento con toda su conciencia original intacta.
Es que la verdad eso es ingeniería del más alto nivel. Es brillante.
Sí, lo es. Sin embargo, Sino, eh tener todos estos datos guardados de forma segura es solo la mitad de la ecuación. El sistema ahora tiene una memoria perfecta de quién hizo qué, pero eso no significa que entienda el mundo jurídico
para nada.
Y el texto nos aclara que la biblioteca visual base que están usando prioriza una filosofía llamada Wys
sin lo que ves es lo que obtienes por sus siglas en inglés. Significa que la prioridad del procesador es asegurar que la paginación sea estricta, que los márgenes sean y que las letras en negrita de verdad se impriman en negrita.
Pero ese editor base es completamente ciego a la semántica.
Exacto.
La de confidencialidad de máxima seguridad.
Y precisamente por esa ceguera, la arquitectura exige la creación de una capa superior, la capa semántica.
Ajá.
El procesador de textos se degrada a ser simplemente un motor tonto que dibuja letras en la pantalla. Toda la inteligencia reside en esta capa superior que sí entiende variables jurídicas, plazos, montos financieros
y el texto específico del proveedor con el que se está negociando.
Totalmente.
Para nutrir esa capa semántica, el documento describe como el editor se conecta en tiempo real a una biblioteca de cláusulas aprobadas por la empresa y a algo fundamental llamado Playbook o libro de jugadas.
Sí. Y este libro de jugadas no es un manual en PDF que alguien tiene que leer, es un conjunto de reglas ejecutables por la máquina.
Reglas vivas.
Si conectamos esto con el panorama general, vemos el verdadero valor comercial del software. No es solo un lugar para escribir. es un guardián de reducción de riesgos corporativos.
Claro.
Por ejemplo, el documento subraya la importancia del contexto jerárquico. Un contrato de compras jamás flota solo en el vacío. Si un usuario está redactando una orden de trabajo específica para un proyecto,
el sistema lee lo que está escribiendo y cruza los datos en tiempo real contra el acuerdo maestro de servicios, el contrato padre, para evitar contradicciones.
Exactamente. Previene el error humano más común, que es firmar un anexo que viola las condiciones del acuerdo principal.
¡Uf! Sí.
Lo cual, como sabemos, suele resultar en auditorías fallidas o litigios multimillonarios años después.
Pero a ver, prestando atención a esta mecánica, a mí me surge un riesgo enorme en la usabilidad.
¿Cuál?
Yo lo llamo la ceguera de la información.
Ajá.
O sea, si le damos demasiados datos a un usuario, su cerebro simplemente los ignora. Si el sistema está evaluando febrilmente cada coma escrita contra un libro de jugadas, un contrato maestro y el historial de la IA, eh no corremos el riesgo de crear una interfaz que actúe como un microgestor insufrible.
Entiendo por dónde vas.
Imagínate intentar escribir un documento mientras el sistema lanza alertas intermitentes cada 3 segundos porque una palabra roza el límite de una regla corporativa. Sería absolutamente paralizante.
Y esa preocupación nos lleva directamente a la cuarta sección de nuestra exploración, donde Steve Jobs y DHH toman el control total de nuestra sala de reuniones imaginaria.
Ya era hora de que hablaran.
La premisa arquitectónica aquí es innegociable. La complejidad más del backend jamás debe castigar al usuario final. La simplicidad visual debe ser absoluta.
Hay una frase en el documento que para mí resume esto a la perfección. Dice, "La procedencia debe desvanecerse en el fondo."
Es una gran frase.
Toda esa maquinaria de bases de datos, de eventos, de manifiestos car y validaciones de capas semánticas tiene que volverse completamente invisible hasta el milisegundo exacto en que la mente humana decide que necesita verla. Y para materializar esa invisibilidad, el diseño que proponen utiliza un espacio que históricamente ha estado vacío en los procesadores de texto, que es el margen lateral,
el margin gutter.
Exacto. En lugar de subrayar el texto con colores chillones o usar globos de comentarios intrusivos que tapan o lectura, la interfaz coloca puntos de colores muy muy sutiles en este margen, alineados con cada párrafo.
Claro. Entonces, con un simple escaneo mediante visión periférica, el usuario sabe qué está ocurriendo sin interrumpir su lectura.
Y la interacción es exquisita. por su fluidez. Si un abogado se topa con un punto que indica que la IA alteró el texto, no tiene que abrir ventanas nuevas ni menús complejos,
¿no?
Solo pasa el cursor sobre el punto rojo o azul y el sistema despliega suavemente una tarjeta flotante y ahí te dice, eh, la inteligencia artificial sugirió esto basándose en la regla cuatro del playbook.
Y si el abogado quiere profundizar un atajo de teclado, revela todo el razonamiento filosófico ilegal generado durante el evento de origen. Es brillante.
Además, integra Insignias de evaluación que funcionan con la psicología intuitiva de un semáforo, verde, amarillo, rojo. Super
intuitivo.
El sistema clasifica las cláusulas basándose en qué tanto se desvían del libro de jugadas estándar. Si un gerente legal abre un contrato de 200 páginas y el margen lateral es una línea ininterrumpida de puntos verdes, sabe que puede aprobar el documento en 5 minutos
porque el sistema ya verificó que no hay riesgos anómalos.
Exacto. Las alertas rojas de conflicto severo solo irrumpen en la pantalla principal. si el usuario redacta algo que directamente fractura el acuerdo maestro.
Entonces, ¿qué significa todo esto a nivel de experiencia de usuario? Si usamos una analogía del mundo automotriz, a mí me parece que la interfaz resultante es idéntica al tablero de instrumentos de un vehículo deportivo de ultralujo.
A ver,
a 200 km porh el panel no abruma al conductor mostrando la temperatura exacta de cada engranaje de la transmisión o el flujo de combustible en militros. No,
te volverías loco.
Toda esa telemetría masiva se está calculando en segundo plano. Sí, pero el tablero solo muestra una luz ámbar muy discreta. Si por ejemplo la presión de los neumáticos baja, el conductor mantiene sus ojos en el camino.
Me encanta.
Aquí el abogado mantiene sus ojos en la negociación.
Esa metáfora capta el objetivo final del diseño perfectamente. Y para que esa tranquilidad visual sea posible a nivel de código, los ingenieros tuvieron que resolver lo que en arquitecturs de software se denomina preocupaciones transversales. o crosscutting concerns.
A ver, podemos desempacar un poquito ese término. ¿Qué hace que una preocupación sea transversal?
Claro, en la programación tradicional, cuando intentas agregar funciones de validación constante, actualización de interfaces y registro de historiales, ese código tiende a enredarse en todas partes.
Sí, el famoso código espaguetti.
Exacto. Terminas con un código espaguetti donde el acto de escribir una letra está íntimamente mezclado con el acto de revisar la regla legal. El documento explica que para evitar esto utilizaron un patrón muy específico, un patrón de administrador Suscripts Kíbile.
Ah, entiendo. Esto significa que cuando el texto cambia, el motor central simplemente emite una señal general al sistema informando, "Oigan, el texto acaba de cambiar."
Sí, avisa y ya.
Y luego los paneles visuales laterales que están suscritos a esa señal reaccionan por su cuenta analizando el cambio y cambiando de verde a rojo de forma independiente.
Exactamente. El motor de texto Esto sigue siendo ligero y rápido porque no está calculando las reglas legales el mismo, solo está avisando que algo ocurrió. Los módulos de evaluación semántica corren de forma asíncrona por su lado,
lo cual mantiene el código impecable
y garantiza que el acto de escribir siga sintiéndose natural, sin retrasos o congelamientos raros en la pantalla mientras tecleas.
Es asombroso, de verdad, presenciar cómo se conectan todas las piezas al final.
Lo es.
Hemos analizado un viaje arquitectónico monumental. Comenzamos con la idea de tomar un motor de renderizado de texto genérico y elevarlo hasta convertirlo en un entorno legal plenamente consciente. Vimos como el patrón de eventouring evita que el documento colapse bajo el peso de su propia memoria, proyectando hologramas de texto.
Descubrimos la alquimia técnica de inyectar marcas invisibles para evitar que los párrazos se fusionen y pierdan su identidad.
Y admiramos la audacia de esconder un manifiesto de inteligencia artificial dentro del formato de un archivo Doc X tradicional usando etiquicatas estructuradas,
todo culminando en un una interfaz minimalista regida por insignias de colores sutiles y administradores suscriptibles que protege la cordura del usuario.
En resumen, es un caso de estudio magistral sobre cómo la verdadera innovación no consiste en usar la tecnología de moda a la fuerza.
Exacto.
Consiste en orquestar patrones de diseño maduros para resolver problemas reales del dominio corporativo sin destruir jamás la facilidad de uso.
Lo cual nos deja con un pensamiento final bastante provocativo, creo yo. Algo para masticar mucho después de que termine esta sesión.
A ver, cuéntanos.
Si el ingenio humano ha logrado diseñar un entorno donde cada cláusula tiene un origen agéntico comprobable, una justificación evaluable en tiempo real y una conexión viva con un entramado de acuerdos corporativos superiores, eh la pregunta es obligada.
Ajá.
Estamos acercándonos al momento en que el documento final deje de ser simplemente un registro pasivo de lo que dos partes acordaron en el pasado.
Uy, ese Es una gran pregunta.
O sea, si dotamos a los contratos de memoria, de arraazonamiento y de reglas de validación codificadas en su propia estructura de archivos, podría surgir un contrato autoconsciente,
un contrato que actúe por sí mismo,
un ente digital capaz de auditarse a sí mismo trimestralmente, por ejemplo, o de renegociar sus propias cláusulas menores basándose en las fluctuaciones del mercado global, notificando a los humanos solo cuando de verdad necesite una aprobación estratégica.
Yo te diría que es la evolución natural de este diseño. El documento dejaría de ser la evidencia muerta de una transacción para convertirse en el gestor vivo de la relación comercial.
Es un horizonte fascinante para el cruce entre las leyes y el código. Quizás el lenguaje corporativo siempre mantenga cierto nivel de ambigüedad humana, pero con infraestructuras tecnológicas de esta magnitud, digamos que la niebla se está disipando rápidamente. Muchas gracias a todos los que nos escuchan por acompañarnos en el análisis a fondo de hoy.