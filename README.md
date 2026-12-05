# GB Production Board


## Logística de rodaje

Logística reúne las direcciones o enlaces de Google Maps cargados en Equipo → Dirección, las locaciones asignadas a escenas y puntos de encuentro personalizados. El selector compartido permite ver todas las jornadas o una sola. Las personas se calculan desde las citaciones vigentes del reparto y equipo técnico, sin duplicar a quien cumple varios roles; los personajes sin intérprete aparecen como pendientes de asignación.

Cada jornada tiene ida y vuelta independientes: autos compartidos, Uber/taxi, Traffic/combi, bus u otros vehículos; plazas, conductor/proveedor, horario, origen, destino, costo estimado y notas. Se asigna transporte, recogida y horario a cada persona o se marca «Por su cuenta». El filtro «Falta transporte» y los contadores permiten revisar pendientes; no se aceptan asignaciones por encima de la capacidad. Registrar un vehículo no realiza una reserva externa.

La ruedita acerca y aleja el mapa sin desplazar la página. El campo Dirección permite abrir una dirección escrita o un enlace de Google Maps; los enlaces con coordenadas generan una marca revisable, mientras que los abreviados se abren directamente y permiten ubicar el punto manualmente.

El mapa utiliza Leaflet 1.9.4 distribuido localmente y mapas de OpenStreetMap. Photon busca las direcciones en serie (una solicitud por segundo como máximo) y las coordenadas quedan guardadas en el proyecto; un cambio de dirección invalida el resultado. Las sugerencias se muestran como aproximadas, con confirmación y corrección manual. Se pueden crear puntos por dirección o tocando el mapa y abrir ubicaciones o recorridos en Google Maps. Solo se envía la dirección al buscador, sin nombres ni contactos; requiere conexión y la disponibilidad del proveedor. Se puede configurar otro servicio compatible mediante `RODA_GEOCODER_URL` y otra capa mediante `RODA_MAP_TILES`.

En Studio, Logística tiene permiso propio. Los colaboradores reciben las personas y ubicaciones necesarias sin teléfonos, correos ni texto del guion si no tienen esos otros permisos. Publicar el servidor antes que el cliente. Los permisos anteriores no habilitan automáticamente la nueva sección.

## Descarga por jornada, locación o escenas

En GB Studio, **Guion → Descargar guion…** permite elegir un rango de escenas (por ejemplo, 28 hasta la última), una locación de rodaje/espacio del guion o una jornada del Plan de Rodaje. En Jornada se puede elegir «Orden del guion» u «Orden del plan de rodaje»; este último sigue los horarios actuales y conserva el orden del plan cuando coinciden. La vista previa, la portada y el PDF respetan la selección. La jornada usa sus escenas asignadas actuales, sin repetirlas ni incluir bloques de logística; si una escena no está vinculada al guion activo se avisa antes de descargar. Descarga un PDF de la versión de producción con las escenas completas, en el orden elegido, conservando formato y numeración. No cambia la planificación ni la versión activa. El módulo compartido es `js/location-script.mjs`; pruebas: `node --test tests/location-script.test.mjs`.

## Guion por personaje

`js/character-script.mjs` prepara un recorte de la versión de producción usando las asociaciones de Reparto, incluidos personajes sin diálogo y variantes de sus nombres. Conserva las escenas completas, su orden, numeración y formato, y agrega una portada con personaje, intérprete (si está asignado), cantidad y lista de escenas. No modifica el guion, reparto ni planificación. Un vínculo sin resolver impide descargar un recorte incompleto.

La descarga PDF está integrada en GB Studio: **Reparto → personaje → Descargar guion del personaje (PDF)**. Usa el generador local existente, requiere lectura de Guion y Reparto y no envía el archivo a terceros. Pruebas del recorte: `node --test tests/character-script.test.mjs`.

Los parlamentos del personaje llevan la marca `characterDialogue` en sus fragmentos de texto para resaltarlos en amarillo al generar el PDF. Reconoce alias, nombres numéricos, voces en off y diálogos compartidos; conserva sin resaltar las acotaciones, acciones y parlamentos ajenos. El resaltado no modifica el guion original ni el texto o la paginación de la copia.

App web estatica para organizar proyectos de produccion: breakdown, plan de rodaje, equipo, reportes, call sheets y shotlist.

## Backend

La app ya no depende de Jsonbin. Usa una capa `StorageLayer` con:

- Firestore como backend remoto.
- Fallback local con `localStorage` si Firebase no esta configurado o no hay conexion.
- Proyectos dinamicos: se pueden crear nuevos desde la sidebar.

## Configuracion Firebase

1. Crear un proyecto en Firebase.
2. Crear una Web App y copiar la config en `js/firebase-config.js`.
3. Crear Firestore Database.
4. Activar Firebase Authentication > Sign-in method > Anonymous, o ajustar las reglas.
5. Publicar reglas similares a `firebase.rules`.

Ver detalles en `docs/firebase.md`.

## Plan General

Arrastrar el encabezado de un dia sobre otro intercambia su locación, escenas y horarios
relativos al call, duraciones, colores y planos marcados. Las fechas mantienen su
orden cronologico; el call, las notas, el equipo y los bloques propios de cada
fecha permanecen en ese dia. Tambien funciona con dias vacios.

`js/day-swap.js` contiene el intercambio compartido con la integración de GB
Studio. Su controlador permite arrastrar un encabezado a otro día o elegir
origen y destino con Enter o Espacio; Escape cancela la selección. Comprueba
el permiso de edición al iniciar y al soltar, y no cambia la lista de fechas.

## Trabajo simultaneo

Los proyectos de Firebase reciben cambios en vivo, sin recargar la pagina.
Los cambios en campos distintos se combinan, incluso dentro de una misma escena.
Si dos personas cambian el mismo campo, prevalece el ultimo guardado confirmado;
si una elimina una fila mientras otra la edita, se mantiene la eliminacion.

Sin conexion, los cambios quedan guardados en este navegador y se combinan al
reconectar. El indicador muestra `Guardando…`, `En vivo` o el estado de conexion.
La pantalla espera a que termines de editar un campo o cierres un dialogo antes
de volver a dibujarse; la sincronizacion de datos sigue funcionando mientras tanto.
El modo lector recibe actualizaciones sin enviar cambios.

Al instalar esta actualizacion, todas las personas deben recargar sus pestanas
una vez. Las pestanas con el codigo anterior todavia usan el guardado completo.

## Verificacion

Con Node.js, sin instalar dependencias:

```sh
node --test tests/*.test.cjs
```

Las pruebas cubren intercambios, edicion simultanea, conflictos, guardados lentos,
reconexion y escrituras atomicas con reintentos usando un backend simulado.


### Producción compartida en GB Studio

La versión alojada de Roda comparte su guion y sus jornadas con Croki y el PDR por escenas del mismo proyecto de GB Studio. El adaptador `js/studio-live-sync.js` protege las lecturas asíncronas: no aplica respuestas durante una edición ni después de que comenzó una edición nueva. La integración del editor, los permisos por sección y el almacenamiento atómico se mantienen en `GB-Films/GB-Studio` (`roda/js/studio-entry.js`, `studio-storage.js` y `app.js`). El Roda independiente conserva su sincronización propia con `collaboration.js`.

Pruebas del adaptador: `node --test tests/studio-live-sync.test.cjs`.

La integración de GB Studio utiliza `js/script-revisions.js` para conservar las identidades de producción al insertar, renumerar o mover escenas entre versiones. La importación permite crear una versión o reemplazar la seleccionada; las jornadas y los ajustes de las escenas existentes se conservan y las nuevas quedan sin asignar. Las coincidencias ambiguas mantienen las escenas anteriores para revisión manual. `js/google-docs.mjs` lee la revisión actual del documento vinculado sin caché, con progreso, cancelación y tiempos límite; solo solicita seleccionar el archivo cuando falta permiso. La interfaz y el guardado se integran en `GB-Films/GB-Studio`.

Pruebas de revisiones e importación: `node --test tests/script-revisions.test.cjs tests/google-docs.test.mjs`.

El selector abre el documento vinculado por su ID exacto y ofrece búsqueda, carpetas, archivos compartidos y unidades compartidas en vistas separadas. Usa una lista para no depender de permisos sobre miniaturas. La integración permite importar desde otra cuenta de Google mediante una sesión temporal independiente; la sesión y los permisos de GB Studio se conservan. Los tokens permanecen en memoria y cada importación comprueba que el usuario del proyecto siga siendo el mismo.

`js/script-history.js` define el presupuesto del historial para la integración de GB Studio: valida las escenas actuales y el índice de versiones por separado de los textos y formatos históricos. El servidor de Studio guarda cada versión comprimida en registros independientes, verifica su integridad al leer y migra el historial anterior en el siguiente guardado válido. Las revisiones, los permisos, la duplicación y el guardado atómico se implementan en `GB-Films/GB-Studio`; la app independiente conserva su almacenamiento propio.

## Páginas del guion

`js/script-pages.js` conserva una copia PDF acotada dentro de la versión del guion y la presenta con PDF.js, búsqueda y texto seleccionable. El importador de Google Docs usa el permiso existente del archivo y verifica que la revisión no cambie entre texto y PDF. Si no puede obtener la copia original, conserva el texto para lectura. El lector de producción de GB Studio y su integración están en `GB-Films/GB-Studio`, dentro de `roda/`.

Los números repetidos del documento reciben sufijos disponibles como `1A`, sin fusionar escenas ni ocupar sufijos explícitos. `sourceNumber` conserva la identificación original y el emparejamiento de revisiones mantiene los datos de rodaje de las escenas existentes.

El lector dibuja una página PDF por vez, prioriza la vista actual y conserva una caché de hasta ocho páginas y 18 millones de píxeles fuera del margen de precarga. Volver a una hoja cercana no vuelve a rasterizarla. Las páginas de lectura registran su altura antes de permitir que el navegador omita el contenido fuera de vista; esto mantiene estable el recorrido y los saltos a escena. La integración y las pruebas de navegador de 60 hojas están en GB Studio.

## Gestión de jornadas

En **Plan General → Días**, el calendario incluye las fechas de rodaje y una lista de **Jornadas sin fecha**. Cada selección define qué columnas se muestran en este navegador; ocultar una jornada conserva su contenido y no cambia el plan compartido. Varias jornadas en la misma fecha se seleccionan juntas.

En **Plan de Rodaje**, elegí una jornada y usá **Eliminar día**, junto a **+ Día**. La confirmación identifica la jornada y avisa si tiene escenas o bloques. Las escenas se conservan en el guion y quedan disponibles para reprogramar; los bloques de esa jornada se eliminan con ella. Se requiere permiso de edición de Planificación. Un plan puede quedar vacío: no se crea una jornada automáticamente al abrirlo o recargarlo.

Validación: `node --test tests/*.test.cjs tests/*.test.mjs`. La prueba de navegador `tests/shoot-days-browser.cjs` requiere Playwright, `STUDIO_ROOT` y `RODA_ROOT` apuntando a la distribución integrada (`<Studio>/roda`); `RODA_QA_DIR` permite elegir dónde guardar las capturas.

## Diálogos de la aplicación

`js/dialogs.js` y `css/dialogs.css` definen las confirmaciones, avisos y pedidos de datos de Roda. Las acciones esperan la respuesta antes de modificar el proyecto. Las eliminaciones muestran un botón con el nombre de la acción y empiezan con Cancelar seleccionado; Escape y cerrar equivalen a cancelar. Los campos de contraseña permanecen ocultos y los errores se muestran dentro del diálogo. Los textos se insertan como texto, sin interpretar HTML.

Las nuevas confirmaciones deben usar `await RodaDialogs.confirm({title, message, confirmLabel, danger})`; para pedir datos se usa `await RodaDialogs.prompt({title, label, value, inputType})` y para avisos `await RodaDialogs.alert({title, message})`. No agregar llamadas nativas a `confirm`, `prompt` o `alert`. Las advertencias del navegador al cerrar una pestaña con cambios pendientes conservan su protección original. La prueba de navegador `tests/dialogs.browser.cjs` comprueba confirmación, cancelación, teclado, foco, contraseñas, texto literal y diálogos consecutivos y anidados.

## Teléfonos y iPad · distribución de GB Studio 1.40.0

`css/responsive.css` y `js/responsive.js` contienen la presentación adaptada del editor integrado: navegación móvil, lista/detalle, herramientas plegables, fichas de Equipo y accesos del Call Diario. `day-swap.js` admite `touchHandleOnly` para reservar el arrastre al agarrador sin impedir el scroll. La opción es explícita y conserva el comportamiento del editor independiente. La carga y los eventos específicos del editor integrado se mantienen en `GB-Films/GB-Studio/roda`; no se reemplaza la aplicación anterior ni su almacenamiento.

La prueba `tests/responsive.browser.cjs` usa `STUDIO_ROOT` apuntando a una copia de GB Studio. Recorre 13 secciones, nueve tamaños de teléfono/iPad/escritorio y proyectos vacíos en Chromium y WebKit; comprueba edición, gestos, historial, permisos y conservación del plan con datos de prueba. Requiere Playwright y ambos motores instalados. `RODA_SIZE`, `RODA_ENGINE` y `RODA_MOBILE_QA_DIR` filtran los casos y definen las capturas. La emulación no equivale a una comprobación física en iPadOS.

## Arte y utilería · GB Studio 1.49.0

La sección de producción reúne los elementos de Arte y Props del desglose, agrupados por categoría y nombre normalizado. Cada ficha admite estado (Por conseguir, En gestión, Conseguido, En set), responsable, cantidad, precio unitario en ARS o USD y notas. Los totales mantienen las monedas separadas y distinguen precios sin cargar de precios cero. Se pueden agregar elementos manuales, vincularlos a escenas y archivarlos de forma reversible. La jornada compartida filtra las necesidades del día.

El inventario persiste en `artItems`, independiente de las versiones del guion y del calendario. Las fichas preparadas que dejan de figurar en el desglose se conservan para revisión; leer el inventario nunca modifica las escenas. `js/art.js` contiene el modelo y su validación; `js/art-view.js` y `css/art.css` contienen la interfaz. La integración, el permiso independiente de Arte, el servidor y las pruebas de navegador viven en `GB-Films/GB-Studio/roda`. El editor independiente anterior conserva su carga y almacenamiento.

Validación del modelo: `node --test tests/art.test.cjs`. En GB Studio, `node tests/roda-art.browser.cjs` prueba guardado, archivo/restauración, edición por permisos y scroll en teléfono, iPad y escritorio con Chromium y WebKit.

### Inventario compacto · GB Studio 1.49.1

Búsqueda y resumen en una barra superior; filtros desplegables con contador y limpieza, sin reducir la altura del inventario. Fichas compactas y scroll independiente del detalle. La integración y las pruebas de navegador se mantienen en GB-Films/GB-Studio.

### GB Studio 1.50.0 · Responsables y elementos en el guion

Arte y utilería permite elegir responsables con búsqueda por nombre, área y rol entre Equipo (técnicos y elenco) y colaboradores de este proyecto. La lista se actualiza al abrirla; los nombres libres siguen disponibles. El directorio `/people` exige acceso a Arte y devuelve sólo nombres y roles, sin contactos ni reglas de acceso.

Desde Arte y desde los props/arte de Elementos, cada escena abre la versión de producción del guion y resalta brevemente su mención dentro de esa escena. Prioriza el nombre completo y luego términos del elemento, tolera acentos y fragmentos con distinto formato. Si no hay mención, abre la escena con un aviso. Respeta el acceso al guion y no cambia textos, actores ni horarios.

Validado con pruebas de inventario, permisos, lectura del guion y navegación Reparto/Arte/Elementos; selector y guardado en Chromium/WebKit (teléfono, iPad y escritorio). Publicar servidor y Hosting juntos.

La integración y el servidor se mantienen en GB-Films/GB-Studio; el editor independiente conserva su carga y almacenamiento.

GB Studio 1.50.1 conserva el destino del elemento al reacomodar páginas en la primera apertura del lector. La lectura manual, otra búsqueda o salir del guion liberan el destino. Prueba de regresión con guiones largos en GB-Studio.

GB Studio 1.51.0 permite volver del guion a Arte y utilería conservando elemento, jornada, filtros y scroll. Se sincronizan el estado local del inventario y la reanudación del lector; la integración de navegación y sus pruebas están en GB-Studio. El editor independiente conserva su carga y almacenamiento.


### Eliminar elementos de Arte y utilería

Roda 1.52.0 incluye **Eliminar elemento** arriba en la ficha, para elementos manuales y detectados. La confirmación afecta el inventario de todas las jornadas y conserva guion, desglose, planos y horarios. La eliminación queda guardada en `artItems.deleted`, por lo que una nueva importación no vuelve a mostrar la detección. Agregar el mismo nombre y categoría recupera su preparación. Requiere edición de Arte; los lectores no pueden eliminar.


### Corregir escenas de Arte y utilería

Roda 1.53.0 permite quitar asociaciones detectadas o manuales con **Quitar** y recuperarlas en **Gestionar escenas**. `artItems.excludedSceneIds` conserva las exclusiones al recargar o actualizar el guion; las jornadas usan las asociaciones corregidas. Para objetos distintos con un nombre genérico, se puede crear otro elemento con un nombre específico y asignarlo a la escena correspondiente. Se conservan el guion, el desglose, los planos y la preparación del elemento; requiere edición de Arte. Publicar servidor y Hosting juntos.


### Editar nombres del inventario

Roda 1.54.0 agrega **Editar nombre** en la ficha. El nombre visible se guarda en `artItems.displayName` sobre la misma identidad, conservando escenas, exclusiones, responsable, estado, costos y notas. El guion y el desglose conservan su texto; abrir una escena sigue buscando el nombre de origen. El nuevo nombre persiste al actualizar el guion y permite recuperar un elemento eliminado. Se evita duplicar un nombre visible dentro de la misma categoría. Las asociaciones se editan exclusivamente con las casillas de **Gestionar escenas**: se quitaron los botones Quitar de las escenas vinculadas. Publicar servidor y Hosting juntos.

Si un elemento sigue asociado a una escena donde ya no aparece su nombre, el lector abre esa escena y mantiene un aviso visible para revisar la asociación. No salta a una escena distinta ni inventa una coincidencia. La navegación a menciones existentes sigue resaltando el nombre de origen, incluso tras renombrarlo en Arte.


### Orden del inventario y recuperación del lector

Roda 1.55.0 permite ordenar Arte y utilería por nombre (A–Z) o por estado: Por conseguir, En gestión, Conseguido y En set; dentro de cada estado se ordena por nombre. La preferencia se guarda en este navegador, funciona en modo lectura y se conserva al volver desde el guion. No modifica los datos del proyecto. El lector verifica el texto completo y los destinos de escena antes de buscar o navegar; si la vista está incompleta, vuelve a construirla desde la versión cargada. Las búsquedas durante esa recuperación esperan a que termine.

Roda 1.55.1 corrige la espera indefinida al buscar o saltar a una escena después de ocultar el lector durante la preparación de las páginas. Cancela los trabajos pendientes al ocultarse y reanuda la lectura al volver, incluso con el mismo ancho. Conserva la consulta pendiente y, si falla la paginación, ofrece el texto completo en lectura continua. No modifica datos del guion ni de producción. La prueba `node tests/script-reader-resume.browser.cjs` cubre la interrupción antes y durante la paginación, la búsqueda y el salto a la escena 31, en escritorio y móvil.

Roda 1.55.2 separa la búsqueda y los enlaces de escenas de la preparación de páginas. El lector conserva el texto completo disponible desde el inicio; las páginas se preparan en una copia fuera de pantalla y se muestran únicamente cuando están completas. Una preparación interrumpida, fallida o que nunca termina no bloquea los props ni la búsqueda, ni reemplaza el texto con un resultado parcial. La copia se descarta al cambiar de versión o tras cinco segundos sin terminar. La regresión de navegador ahora impide expresamente que termine la primera paginación y exige que la búsqueda y el enlace a la escena 31 funcionen igualmente.

### Volver a Reparto desde el guion

La integración de GB Studio 1.56.0 agrega la flecha Reparto al abrir una mención de personaje: recupera búsqueda, filtro, tarjetas abiertas, foco en el personaje y scroll. Funciona con acceso de lectura y no modifica actores ni planificación. El cambio de navegación vive en la aplicación integrada `GB-Films/GB-Studio/roda/js/app.js`; el editor legado conserva su navegación independiente.

### Roda 1.57.0 · Realización del personaje

La integración de Studio permite Con intérprete, Interpretado por alguien del equipo y Personaje digital (VFX / IA). El modelo compartido conserva la asignación previa al pasar a digital, excluye personajes digitales de citaciones y permite vincular personas de cualquier área sin duplicar ni cambiar su función técnica. La interfaz se publica desde GB-Studio.

### Roda 1.58.0 · Selector de intérprete

La integración de Studio usa un selector único con búsqueda, Cast primero y Equipo técnico después. Dos casillas reemplazan Realización: VFX / IA y Producción / equipo. El modelo conserva a la persona asignada al desmarcar Producción, permite elegir cualquier persona activa desde assignPerformer y mantiene las citaciones. La interfaz del editor legado continúa independiente.

## Traspaso desde Trama

`js/trama-transfer.mjs` comparte el contrato de recepción con GB Studio: paquete de sesión de un solo uso, origen/pestaña compartidos, cuenta y proyecto exactos, vencimiento de 30 minutos y máximo de 250 KB. La URL sólo lleva una identidad aleatoria. `createTramaImporter` llama al adaptador `RODA_TRAMA_ADAPTER` del importador real, conserva escenas y reparto, exige edición de guion y desglose, rechaza un proyecto con otro guion y elimina el paquete sólo después de confirmar el guardado. Si falla la sincronización, el reintento reconoce la versión por `source.tramaTransfer`, sin volver a importarla.

La integración y creación de proyectos de Studio viven en GB-Films/GB-Studio; el editor independiente no abre por sí solo sesiones de Studio ni recibe paquetes de otras cuentas. Pruebas: `node --test tests/trama-transfer.test.mjs`.
