# Arquitectura del backend LUXIPANEL

Revisión: 2026-10-13. Panel autohospedado Linux con ejecución local y multinodo SSH. Express/TypeScript y Redis; la persistencia de módulos usa estado del sistema y sidecars según su dominio. No es el backend PostgreSQL comercial de LP-LICENSE-SERVER.

## Arranque y registro

`src/server.ts` prepara servicios y módulos; `src/app.ts` aplica middleware y llama a los registradores. Las rutas registradas, no los nombres históricos de carpetas, definen la superficie HTTP. No se requiere activar una licencia ni iniciar heartbeat del antiguo modo managed. El módulo `license` conserva servicios y clientes de cuenta: no asumir que todos sus imports están muertos.

Los WebSockets se centralizan en el router de upgrades correspondiente. Respetar el shutdown ordenado y no añadir listeners competidores. La configuración se valida en `src/config/env.ts`; los comentarios y `.env.example` no sustituyen al schema activo.

## Ejecución y aislamiento

`shared/executor` selecciona ejecución local o SSH directo de la sesión. Controllers pasan el contexto/ejecutor a services y repositories. El estado que pertenece al target debe usar su ejecutor; el vault de targets pertenece al host del panel. No usar un antiguo proxy de LP ni `/api/agents/exec` como transporte de estos módulos.

`modules/servers` mantiene `${LUXIPANEL_CONFIG_DIR}/servers/targets.json`, cifrado con la clave del vault. La autorización por registro, los destinos privados/globales y la verificación de host se aplican tanto al selector como a las herramientas del asistente. `X-Bridge-Session-Id` identifica el contexto SSH; no es una credencial de cuenta LP.

## Autenticación y servicios de cuenta

El login verifica usuarios Linux y aplica roles/permisos del panel. La primera elevación administrativa y las políticas de acceso están en `modules/auth`. No mezclar recuperación 2FA con recuperación de contraseña del sistema por email.

La sincronización de cuentas solo deshabilita usuarios ausentes tras una
enumeración Linux válida. Un error de `getent passwd`, una salida vacía o una
fila malformada abortan antes de modificar cuentas. El preload de ejecución
bajo demanda conserva el contrato promisificado de Node para `exec/execFile`
(`stdout`, `stderr` y `promise.child`). Corrección instalada el 2026-11-03 tras
una lectura vacía falsa que deshabilitó la proyección local de `operator`; se
restauró su estado activo sin cambiar contraseña ni passkeys.

La vinculación obligatoria con GitHub se limita a la identidad local de la instalación. Las identidades SSH directas pueden administrar sus servidores sin vincular GitHub; publicar cambios sigue requiriendo su propia credencial verificada. Los tokens con `githubIdentityDirect` conservan el origen firmado de la identidad al seleccionar otro target: cambiar el ejecutor no comparte credenciales ni elimina el requisito de una identidad local.

`shared/lp-api-key.ts` conserva la integración activa con LP: la clave nombrada se lee del archivo de instancia y, si no existe, de `LP_PANEL_CREDENTIAL`. La validación online contra `/panel-api/server-key` falla cerrada: clave ausente/inválida 403 y servicio no disponible 503. El endpoint de nombre histórico no registra servidores. `modules/license/panel-api.client.ts` tiene consumidores de catálogo y desarrollo; revisar llamadas antes de eliminarlo.

## Módulos y capas

Controllers → services → repositories → acceso al sistema/sidecars. Declarar y comprobar permisos; no inferir autorización de la visibilidad de un botón. Las operaciones de administración para asistentes se descubren por catálogo y revisión y reutilizan guards vigentes. `shared/module-operations/catalog.ts` y el registro de admin son las referencias de capacidades.

Las familias incluyen administración y usuarios, archivos, correo, bases de datos, nginx, firewall/auditoría, tareas y backups, terminal, monitor, hosting, asistente, Obsidian, repositorios, Expo, MCP, webhooks, notificaciones y módulos comunitarios. El índice de documentación por módulo acompaña esta guía; no fijar un número de módulos como contrato permanente.

## Cachés y datos en vivo

Las descargas locales de Files aceptan rangos HTTP simples y HEAD bajo los
mismos guards de acción y ruta. El descriptor abierto fija los bytes y metadatos
de la respuesta; ETag incorpora inode, tamaño y tiempos en nanosegundos, e If-Range
devuelve el archivo completo si cambió la compilación. Los rangos inválidos reciben
416. `no-transform` evita comprimir rangos binarios. Los ZIP generados y el
transporte SFTP conservan su recorrido anterior.

`shared/remote-cache`, `shared/data-store` y la política de colecciones determinan qué lectura puede usar caché. Los motores del target y su Redis dedicado son distintos del Redis del panel. Un fallo de caché no debe confundirse con pérdida de autorización ni habilitar un acceso que el usuario no posee. Operaciones volátiles y sesiones en vivo requieren sus propias rutas. Comprobar el ejecutor activo al leer o actualizar datos; no documentar el gateway LP eliminado como parte de ese recorrido.

## Verificación y despliegue

Pruebas junto a fuentes y suites de integración según package.json. Aislar shell, Redis y servicios externos en tests. Validar cambio de target, errores de permisos, clave inválida/no disponible, expiración y aislamiento de sesiones. Las pruebas unitarias no acreditan QA físico móvil ni disponibilidad de proveedores externos.

Un cambio solo Markdown no necesita build ni restart. Si cambia código, build serializado con límite de memoria y restart del proceso real, seguido de online y HTTP. Frontend Astro siempre con dist limpio y respaldo previo. Reevaluar ecosystem si cambia .env. [Instalación](../SELF-HOSTING.md), [contratos LP](../../LP-LICENSE-SERVER/INFRA_LUXIPANEL.md).


### Voz en tiempo real del asistente (2026-10-15)
El transporte móvil reutiliza el motor PCM del cliente existente: `/api/assistant/ws/realtime-audio` valida autenticación vigente, módulo, usuario y target, y solo acepta muestras de audio, silencio y ajuste del audio reproducido. Nunca reenvía instrucciones, herramientas ni aprobaciones del cliente. El servidor conecta con OpenAI por WebSocket; la API key permanece en el backend. Las colas y el tamaño de audio están limitados y un canal roto libera la sesión de voz sin cancelar trabajos.
La preferencia opt-in `voice.realtimeEnabled` cambia el comportamiento del botón de audio. `realtime.controller/service` negocia WebRTC con OpenAI y mantiene un canal lateral autenticado en el backend; la clave API nunca se entrega al cliente. Las rutas /api/ai/realtime están excluidas del catálogo de herramientas IA. Se validan usuario, target y el contexto persistido de la conversación (proyecto o chat general). Las peticiones no aceptan selección de proyectos/equipos: en un proyecto, los agentes disponibles se resuelven por su asociación al proyecto o a uno de sus padres. Un chat general conserva su agente si tiene uno; en caso contrario delega al asistente predeterminado usando el proveedor de ese chat, sin crear agentes ni proyectos. Las tareas mantienen projectId=null y admiten las mismas aprobaciones por botones. Cada asignación vuelve a verificar el acceso; si cambia el proyecto del chat, la sesión de voz termina.
El coordinador solo asigna, consulta y cancela tareas del motor de equipos. Las aprobaciones usan los botones HTTP/CSRF existentes; las aprobaciones de plan comprueban la pregunta y su timestamp antes de encolar al trabajador con su contexto original. Las preguntas de varios campos se responden en el chat del trabajador. Un cierre de voz no cancela trabajos. El evento de transcripción se publica después de guardar el mensaje, para que la actualización del historial no se adelante a su persistencia. Las transcripciones y tareas se guardan; se retiró la selección independiente voiceScope; el audio no se archiva. El consumo se registra por respuesta/modelo; el ledger no separa aún el precio de audio del texto.
El estado de conexión y la deduplicación de call_id son por proceso. Tras reinicio se crea una nueva conexión sobre la conversación persistida, sin repetir llamadas automáticamente. El cliente consulta la sesión anterior antes de reintentar un inicio de resultado incierto. Web/Electron renuevan a los 58 minutos; móvil PCM a los 14 minutos, antes de caducar la credencial WebSocket; dos sesiones por usuario como máximo. Los límites del motor de trabajadores siguen vigentes (4 por defecto). Las tareas declaradas needsBuild comparten un lease por target; esto no sustituye la regla de serializar compilaciones manuales o realizadas fuera del coordinador.
Los leases incluyen target y ruta. Los workers en espera de una pregunta conservan su aislamiento. El backend rechaza entradas textuales a la conversación de voz y pausa su cola de texto. Las pruebas unitarias usan un proveedor simulado. El 2026-10-15 se verificó además WebRTC y canal lateral reales con la clave contextual del usuario: transcripción de entrada, respuesta de audio y cierre remoto confirmado con gpt-realtime-2.1, sin ejecutar herramientas de administración.

### Aportes del propietario y tareas simultáneas (2026-10-15)
Los nuevos turnos trabajan en el directorio original del proyecto, con el checkout principal de LUXIPANEL en `developer`. El dispatcher no crea `owner-workspaces`, no descarga una copia para cada chat y no sustituye su directorio por una carpeta temporal. La publicación automática utiliza objetos Git e índices privados en el outbox para aplicar únicamente el delta del turno sobre `developer`, sin otra copia de fuentes ni alterar los archivos. Después de confirmar la publicación, solo al quedar el proyecto sin tareas activas, puede avanzar HEAD y el índice de la misma rama si cada archivo del avance coincide con el publicado, no hay cambios preparados por el operador y los bloqueos de instalación y compilación están libres. Los cambios locales de otros archivos permanecen pendientes. También se comprueba antes de capturar el siguiente turno y antes de las consultas de CI. Nunca sobrescribe fuentes ni cambia de rama. Conserva la identidad GitHub verificada, los reintentos y la confirmación remota del commit.
Los worktrees ya existentes se conservan: el seguimiento de un trabajador que recibe uno explícitamente usa ese mismo directorio, y las entregas antiguas mantienen compatibilidad. No se eliminan carpetas de tareas activas, interrumpidas o con cambios pendientes durante esta transición.
El seguimiento en `shared/github/owner-contributions.ts` no reserva el repositorio durante toda la conversación: cada turno tiene su registro y el backend serializa únicamente las capturas y actualizaciones de estado. Se retiró el bloqueo global `active.json`; al arrancar se recuperan todos los CLI cuya identidad firmada se verifica, y los registros no recuperables quedan interrumpidos. Los permisos para editar el núcleo siguen vigentes.
El registro comienza con el directorio efectivo resuelto por el constructor del contexto, antes de ejecutar el proveedor. Incluye trabajadores cuya carpeta procede de `projectPaths` aunque no tengan `projectId` ni un `cwd` explícito, y usa el mismo modo de aprobación que la ejecución. Las tareas de equipo conservan su resultado y su verificación propios: guardar código de desarrollo no las marca como terminadas. Un nuevo turno en un chat de trabajador cuya tarea ya terminó no vuelve a esperar la verificación antigua. No se capturan los turnos de un asistente deshabilitado ni se publican los turnos en modo plan.
Los turnos interrumpidos sin concurrencia conservan una instantánea y un parche privado de revisión separado del parche publicable; nunca se convierten en éxitos ni se publican por reintento. En el arranque solo se captura evidencia de la última tarea interrumpida cuando su revisión sigue siendo la misma y no existen escritores activos. El preflight de instalación consulta el estado vivo del seguimiento: bloquea tareas activas incluso sin archivos modificados y diferencia publicación, revisión pendiente y sincronización; el endpoint y su cliente desactivan la caché.
La verificación terminal de una tarea cierra todos sus turnos pendientes de aporte, también los de continuación o corrección. El arranque recupera registros antiguos que quedaron en captura únicamente si no tienen un CLI recuperable y otro turno de la misma tarea, conversación, grupo e identidad acredita éxito y una entrega confirmada o vacía con el mismo árbol inmutable. No recaptura fuentes actuales ni convierte fallos en éxitos; los trabajos vivos y las pruebas de entrega incompletas conservan sus protecciones.
La misma reconciliación se ejecuta en el barrido periódico del outbox y antes de decidir el bloqueo de una actualización. En caliente exige vínculo CLI y una comprobación de recuperación negativa; un error al observar el proceso mantiene el bloqueo. La persistencia precede a liberar el registro en memoria, y los turnos API o de otras tareas siguen activos. Esta comprobación solo reconcilia metadatos con entregas confirmadas: no publica, reinicia ni descarta fuentes desde el preflight.
Cuando dos turnos usan el mismo checkout, se conserva su vínculo de concurrencia, pero cada cierre correcto puede publicar una instantánea de desarrollo mediante `contribution-checkpoints.ts` sin esperar a todos los chats. El publicador usa el árbol inmutable capturado al cerrar ese turno; no vuelve a leer archivos que otros agentes estén editando. Las instantáneas se encadenan y una espera a que su predecesora esté publicada, para no repetir altas ni perder dependencias. Solo se incluyen registros de la misma identidad; las tareas interrumpidas y los trabajadores pendientes conservan su resultado real. La publicación guarda el estado compartido del código en developer, no acredita una versión instalada ni la verificación de las demás tareas. La instalación y la sincronización del checkout siguen esperando a los escritores activos, y las compilaciones permanecen serializadas. Los grupos históricos conservan sus instantáneas; la activación explícita de su publicación usa únicamente cierres exitosos ya guardados, sin recapturar archivos vivos ni reinterpretar fallos como éxitos.

Los bloqueos por concurrencia anteriores a esta corrección se recuperan únicamente cuando todos los registros acreditan éxito con el error específico del antiguo guard, conservan su vínculo CLI y hay una instantánea posterior que cierre el intervalo antes del siguiente turno. La recuperación usa esos objetos inmutables, nunca el contenido actual del proyecto. Un plan persistido permite continuar tras reinicios; se mantienen la autorización vigente, validación de archivos y secretos, control de conflictos y verificación remota antes de confirmar el envío.


### Equipo y contexto de proyectos (2026-10-15)
`projectWorkspaceService.create` crea equipo y líder para cada proyecto raíz, con serialización e idempotencia por target, usuario y clave de creación; revierte los registros nuevos si falla el vínculo. Los subproyectos heredan el equipo sin crear agentes adicionales. El líder se vincula al proyecto y su perfil dirige la consulta del contexto vigente (instrucciones, servidores, habilidades, vault, grafo y subproyectos), resuelto por el constructor de contexto en cada turno; no congela copias de esas configuraciones. No se reescriben agentes existentes.
La consulta de conversaciones acepta `summaryScope=filtered` para contar después de aplicar proyecto, agente y búsqueda, antes de paginar. El valor omitido conserva los contadores globales anteriores. La reconciliación de sesiones huérfanas se limita a consultas sin filtros; los desplegables del equipo no disparan ese trabajo repetidamente.

### Ramas y actualizaciones manuales (2026-10-16)
La consulta explícita `/api/ui/releases?fresh=1` renueva las cabeceras de ramas en GitHub y su caché compartida; no usa una respuesta antigua como alternativa si se agota el límite de consultas. La consulta periódica conserva su caché de servidor. Si la revisión solicitada avanzó, la validación devuelve `RELEASE_BRANCH_CHANGED` y renueva también el catálogo para los clientes que ya estaban abiertos. Ninguna de estas consultas inicia una instalación.
El catálogo de versiones añade las ramas oficiales `main`, `developer`, `web`, `desktop`, `mobile` y `modules`, comparadas por SHA con la revisión instalada; si no hay registro de instalación, compara con el SHA guardado en `dist/build-info.json` al compilar. El checkout se expone por separado como código local: avanzar Git no cambia la referencia del proceso en ejecución. Sin una revisión conocida no se afirma que haya cambios nuevos. Consultar o notificar cambios nunca instala. El monitor local registra avisos una vez por revisión en el módulo de notificaciones y conserva la deduplicación en `.releases/notified-updates.json`.
La instalación sigue requiriendo administrador local y CSRF. Una selección de rama envía nombre y SHA; el backend vuelve a consultar GitHub sin caché y el instalador verifica ese mismo SHA al hacer fetch. Solo las ramas con el panel web completo son instalables. Se mantienen el bloqueo de compilación, las configuraciones locales, los módulos ya instalados y la recuperación de la versión anterior. Los cambios locales o commits propios detienen la actualización, también si aparecen durante la preparación. El registro de instalación se actualiza únicamente tras verificar PM2 online y HTTP. Las pruebas del instalador utilizan repositorios de prueba y simulan builds/PM2; no despliegan el servidor.

### Recuperación de procesos CLI (2026-10-16)
Una ejecución recuperada se registra como CLI desde su creación, antes de consultar la tarea de equipo o reproducir el primer evento. Así, otro reinicio durante esa ventana no la clasifica como ejecución API, no la cancela ni elimina su descriptor firmado.
La reconciliación de trabajadores consulta el descriptor persistido antes de declarar una tarea huérfana y trata de recuperar su ejecución con el usuario y target actuales. Un fallo de lectura conserva el estado pendiente; un timeout al comprobar el registro CLI no elimina su descriptor ni genera una interrupción ficticia. Solo una ausencia de artefactos confirmada permite ese cierre.
El seguimiento lee el registro en bloques binarios acotados y decodifica UTF-8 de forma incremental; la recuperación no transfiere el archivo completo en una sola operación. Cada tarea permite una sola consulta en curso. El archivo de salida se lee antes de drenar el registro para incluir la respuesta final. Dos comprobaciones separadas de un proceso ausente o zombi cierran el seguimiento como interrumpido, conservando el registro; los fallos de conexión mantienen un resultado desconocido y no generan una salida 137 ficticia. Los procesos vivos no tienen un límite arbitrario de treinta minutos.
En instalaciones que agrupan varias aplicaciones bajo una unidad systemd de PM2, `OOMPolicy=continue` evita que la muerte de un proceso hijo por presión de memoria provoque la parada de todas las aplicaciones. No impide que el kernel termine un proceso cuando se agota la memoria; siguen siendo necesarios los límites de recursos y las compilaciones serializadas. La política puede aplicarse mediante un drop-in y `daemon-reload`, comprobando después la propiedad efectiva sin reiniciar todas las aplicaciones.

### Recursos del asistente (2026-10-16)
`shared/resource-guard.{ts,py}` ejecuta los nuevos CLI (chat y respuestas puntuales) y las herramientas Chromium dentro de scopes de systemd del usuario del ejecutor, fuera del grupo de PM2. Conserva UID, entorno y directorio; comprueba los límites reales de cgroup v2 antes de lanzar el comando y nunca ejecuta una alternativa sin protección. Requiere Python 3, systemd y el bus del usuario del target; el instalador habilita el gestor persistente de su usuario PM2. En instalaciones existentes/remotas se necesita `loginctl enable-linger <usuario>` y el servicio `user@<uid>.service`; si falta el soporte, la tarea informa que no llegó a iniciarse.

Cada usuario Linux comparte una slice en ese target: máximo 70% de RAM, umbral de presión 60%, swap hasta 512 MiB, CPU hasta dos núcleos y 1024 procesos/hilos. Cada CLI admite hasta el menor de 3,5 GiB o 45% de RAM; Chromium hasta 768 MiB, con 512 procesos/hilos por tarea. La memoria se mide en el target, no en el host del panel. Antes de arrancar exige al menos 10% de RAM disponible (mínimo 512 MiB) y margen en la slice; el chat espera hasta cinco minutos y el navegador hasta diez segundos. Un bloqueo compartido impide solapar verificaciones Chromium del mismo usuario. Los límites son por usuario, no una reserva global entre cuentas distintas.

La admisión usa además el umbral de RAM del target configurado en Monitor (85% por defecto, 50–90%). No se serializan todos los CLI en servidores pequeños: cada inicio nuevo se rechaza o espera si la RAM alcanza el umbral, falta la reserva de 10% (mínimo 512 MiB) o la slice está cerca de `memory.high`. El umbral se guarda en `monitor/assistant-admission.json` (solo contiene un número y es legible por los usuarios que ejecutan CLI). La admisión reserva 256 MiB por debajo de `memory.high` del grupo, no solo de su límite máximo: tener RAM libre en el host no evita la ralentización cuando el grupo ya está bajo reclamación de memoria. El adaptador Codex emite fases de arranque con marca temporal y duración acumulada (preparación, historial, solicitud y turno admitido); la consola las distingue del texto del modelo y nunca las usa como respuesta final ni como prueba de éxito.

El supervisor externo conserva el estado de salida aunque el kernel termine el scope. Solo un `Result=oom-kill` observado se explica como falta de memoria; un timeout o una interrupción mantienen resultado no confirmado. No se reintentan comandos que ya pudieron modificar datos. Al terminar o vencer el plazo se detienen los hijos del scope; las respuestas parciales y capturas antiguas no acreditan éxito. Las sesiones CLI ya abiertas, comandos administrativos externos y cargas de otros servicios no quedan reclasificados automáticamente. `admin.bash` y `servers.exec` reservan un lock del target para comandos reconocidos de build, instalación y despliegue; los agentes con shell directo deben tomar ese mismo lock. Esta protección limita sobrecargas accidentales y no es un sandbox de seguridad. Las pruebas portables corren en Vitest; `LXP_RESOURCE_INTEGRATION=1 python3 -B src/shared/resource-guard.test.py` verifica scopes reales, exclusión de navegador, limpieza de hijos y OOM acotado.

### Historial de tareas delegadas (2026-10-16)
Los trabajadores y los turnos generales usan `assistant-message-persistence` para guardar consola CLI, duración, tokens, traducciones, preguntas y resultado. Los errores sin texto también se conservan y su motivo llega al tablero. El bridge reconoce los eventos estructurados de rechazo de autenticación del proveedor y orienta a reconectar la cuenta, sin atribuirlos a MCP ni a una caída del servidor.

### Una sola IA para todo el asistente (2026-12-22)
El proveedor, el modelo y el razonamiento son una única selección por usuario y servidor, guardada en `defaultChatProvider`, `defaultChatModel` y `defaultChatEffort` de la configuración del asistente. Se elige solo en el chat (o con `/provider` y `/model`) y la usan todos los chats, proyectos, agentes, delegaciones, tareas de equipo, mensajes entre agentes y el chat del editor de archivos. `resolveSelectedAi(config)` es el único punto de lectura; sin selección guardada usa `activeProvider`. `assistantConfigRepository` mantiene ambos proveedores iguales y devuelve el modelo a Auto cuando cambia solo el proveedor.

- `agentService.run` ignora el proveedor, modelo y razonamiento de la petición, del chat y del agente. Esos datos se conservan guardados, pero no deciden.
- Un turno en cola usa la selección vigente al empezar. Un turno en curso termina con la que empezó.
- Las tareas programadas y las reparaciones de Logs conservan su propia IA pasando `pinnedAi: true`. La traducción y la voz en tiempo real tienen su configuración aparte.
- Al volver a un proveedor CLI con sesión reanudable, `provider-catch-up.ts` le entrega los turnos que respondió otro proveedor desde su última respuesta.
- En modo CLI, el catálogo de Claude se obtiene del propio CLI (`initialize`), sin enviar mensajes al modelo ni conservar los datos de cuenta de la respuesta.

### Reconciliación de aportes (2026-10-16)
La entrega intenta aplicar el parche directamente y, si la base remota avanzó, combina tres vías con los blobs capturados dentro de su índice privado. Los conflictos o bases ausentes siguen bloqueando el envío; una combinación limpia pasa las mismas comprobaciones de formato, rutas, secretos y JSON. Si no quedan diferencias, se registra la revisión remota como integración existente sin crear un commit vacío. Los errores de espacios o líneas vacías finales se explican sin revelar la salida original de Git.

### Revisión de tareas interrumpidas (2026-10-16)
`GET /api/auth/github/contributions/:id/recovery` muestra la instantánea privada al mantenedor propietario. `POST /api/auth/github/contributions/recover`, con CSRF y el hash revisado, prepara un aporte separado; no cambia el resultado de la tarea fallida ni inicia una instalación. Verifica integridad, rutas publicables y correspondencia con los archivos actuales. Una edición posterior exige continuar la revisión en el asistente. Un bloqueo compartido con el publicador y la relación `recoveryOf` hacen idempotente la recuperación incluso si se pierde la respuesta. El historial original queda conservado; el preflight sigue el nuevo aporte hasta confirmar publicación y sincronización, y mantiene el bloqueo durante tareas activas o conflictos.
La continuación explícita por el asistente usa `shared/github/contribution-continuation.ts`: el mantenedor revisa y valida una instantánea completa del código público pendiente antes de asociarla al turno de reparación. Incluye dependencias que ya existían al comenzar ese turno, conserva la base y la instantánea originales y no publica al registrar la revisión. Solo un turno sin otros escritores registrados, de la misma identidad, que termine correctamente con el contenido exacto revisado puede preparar el envío automático. Una edición posterior, fallo o cambio de identidad mantiene el bloqueo. No se ejecuta esta recuperación automáticamente al abrir otro chat.
Si parte del trabajo ya se publicó mientras el checkout local seguía pendiente de sincronizar, la revisión puede elegir explícitamente ese aporte publicado como base. Debe pertenecer a la misma identidad y continuar el historial local; su árbol y revisión quedan vinculados a la instantánea. Así el parche conserva las reparaciones posteriores sin volver a añadir archivos publicados ni modificar HEAD o el índice de trabajo.

`shared/github/contribution-resumption.ts` recupera automáticamente las dependencias de turnos consecutivos del mismo chat al cerrar una continuación con cambios y resultado correcto. Exige identidad, repositorio y HEAD iguales, un solo escritor, continuidad exacta entre instantáneas y una base inicial igual al código público de HEAD. Comprueba los hashes y aplica cada parche privado sobre su propia base para acreditar el árbol guardado; incluye también continuaciones antiguas bloqueadas y puede atravesar consultas intermedias sin cambios. No salta chats, escritores, huecos de seguimiento ni trabajo preexistente desconocido. Una consulta sin cambios nunca inicia esta recuperación.
El aporte combinado conserva referencias a las instantáneas originales y las tareas interrumpidas mantienen su resultado real. El publicador y los reintentos omiten aportes cubiertos por esa continuación; una reversión completa queda vacía y tampoco reenvía los cambios descartados. Reinicios y reintentos utilizan el parche inmutable, sin recapturar ediciones posteriores. La entrega mantiene autorización vigente, validación de contenido, resolución de conflictos y confirmación remota; no acredita un despliegue.

### Resúmenes visibles y coordinación TOON (2026-10-17)

El contenido canónico y las evidencias conservan su almacenamiento; `displaySummary` es una proyección opcional de dos frases y 240 caracteres, enviada en el cierre SSE y guardada junto a la respuesta traducida. Los turnos pendientes no reciben un resumen final. Los clientes antiguos pueden ignorar el campo y los nuevos calculan una vista breve para el historial anterior sin migrarlo.

`models/agent-envelope.ts` utiliza `@toon-format/toon` con decodificación estricta. Los mensajes nuevos de `agents.send_message`, las instrucciones delegadas, las respuestas síncronas, los avisos de equipo y `team.collect` usan contenido TOON. Los argumentos de herramientas, SSE y repositorios mantienen sus contratos JSON; el texto o paquete JSON anterior se acepta y se normaliza al entregarlo. El paquete valida kind/summary/data/refs y limita su tamaño antes de codificar, sin cortar sintaxis. Los informes que superan el presupuesto conservan estado y referencia durable con `detail.required`; el destinatario debe leer la evidencia antes de actuar. `agents.read_message` comprueba usuario, proyecto, agente participante y target, tanto en API como en MCP. La caché de este canal incluye servidor y principal; la cola usa agentMessageId para no marcar como leído un mensaje todavía pendiente. No se añaden llamadas IA de resumen ni se promete una reducción fija de tokens o latencia.

### Validación de coordinación completa (2026-10-18)

Los envíos nuevos se validan antes de persistir o despachar: `compactAgentInput` rechaza paquetes inválidos y mensajes de más de 2000 caracteres, incluida la compatibilidad de texto libre. `prepareCoordinationTask` incluye tarea y notas compartidas dentro de ese mismo límite, sin prefijos Markdown ni recortes de restricciones. Los caminos inmediato, diferido, `chats.create` y `agents.delegate` entregan TOON; el historial inmediato guarda el mismo paquete automático que recibe el trabajador. Las notas del plan se validan también al crearlas o sustituirlas. Un plan antiguo con notas demasiado extensas debe resumirse explícitamente antes de asignar trabajo nuevo; su contenido guardado no se migra ni se pierde.

Los resultados síncronos extensos se guardan completos en una conversación antes de devolver una referencia, conservando `kind=blocked` cuando corresponde. Los reintentos de verificación usan TOON y referencian la evidencia ya guardada en la tarea: `agents.read_message({taskId})` permite leerla únicamente al participante de esa conversación, con el mismo usuario, proyecto y target. La lectura de evidencia sigue disponible al alcanzar el límite de delegación; ese límite continúa bloqueando nuevos envíos. La lectura explícita de evidencia y los planes para aprobación conservan el detalle íntegro. Las instrucciones de respuesta al usuario piden un párrafo de hasta 250 caracteres; la proyección visible conserva su límite compatible de 240. Validación mediante pruebas con proveedores y repositorios simulados, sin ejecutar tareas reales de otros agentes.

### Datos permanentes del proyecto (2026-10-18)
Los documentos y ajustes del proveedor pertenecen a `${LUXIPANEL_CONFIG_DIR}/assistant/projects/<id>/` en el target activo. `project.path` sigue siendo el directorio de ejecución y de código. El registro de proyectos conserva equipos, servidores, preferencias y referencias; los módulos de código generados por Estructura permanecen en el workspace.
Las lecturas de proyectos antiguos no escriben: muestran el documento original con el contexto legado. Crear un proyecto, guardar Contexto/Estructura o cambiar su ruta/proveedor prepara una migración privada, verifica copias y publica la carpeta mediante rename bajo flock por proyecto. Se conservan originales y un manifiesto de procedencia. Fallos de transporte, enlaces externos, archivos demasiado grandes o fuentes inaccesibles bloquean la migración; nunca se interpretan como un proyecto vacío. El contexto se guarda por revisión y comparación del hash en el target; cambiar cwd no selecciona otro documento.
Los prompts nuevos y reanudados apuntan al archivo permanente. El alcance de archivos añade solo carpetas de datos de los proyectos autorizados; nunca toda la configuración del panel. Los adaptadores cargan los ajustes nativos guardados para Claude, Codex y Gemini sin cambiar cwd, las políticas de aprobación ni los canales protegidos. Las instrucciones propias del repositorio siguen existiendo.
Obsidian conecta la misma carpeta del proyecto. Las notas históricas se copian a `notes/`, se verifican y se reasocia el contenedor; los archivos originales se conservan y los vaults compartidos no se redirigen. El propietario, permisos de archivos, rutas físicas y target siguen validándose. La interfaz distingue directorio de trabajo y datos del proyecto. `expectedPath` es una precondición opcional de PATCH para detectar cambios de ruta desde otro editor; GET context-document añade `storagePath`, `documentPath` y `managed`.

### Carpetas de cuarentena del correo

Cuarentena es el destino canónico de la IA. La normalización autenticada por
cuenta se realiza mediante POST, en pasos reanudables de hasta 500 UIDs, usando
MOVE nativo y un bloqueo por target/cuenta. Los GET no modifican carpetas. No se
purgan carpetas antiguas: solo se retiran después de una nueva consulta vacía.
Un servidor sin MOVE conserva las fuentes y devuelve un error de compatibilidad.
La protección de INBOX/Sent/Trash se amplía a Junk/Spam, Cuarentena y sus alias
heredados; los padres que contienen carpetas protegidas tampoco se renombran ni
eliminan. La lista expone `protected`; los servicios revalidan antes de mutar.

### Migración de publicaciones suspendidas (2026-11-18)

HOSTING distingue preparar una interfaz (`frontendPublicationService.stage`) de
publicarla. La preparación valida y conserva el ZIP inmutable en el destino
frontend fijado, registra `active:false` y no escribe ni recarga nginx ni cambia
el enlace `current`. No permite reemplazar una publicación activa. La suspensión
comercial sigue siendo responsabilidad de Luxisoft y no debe modificarse para
migrar archivos. Al reactivar formularios heredados con estático y API separada,
se reconstruyen ambas rutas; las versiones HTTP sin rol deben separarse antes de
reactivarse en BACKEND. La eliminación de enlaces nginx utiliza el destino y la
propiedad persistidos junto con el marcador exacto del archivo, aun después de
eliminar la cuenta; una configuración ajena o modificada sigue bloqueada.

Las aplicaciones Node heredadas que mezclan interfaz y API se separan con el
operador publicado `scripts/hosting/migrate-legacy-http.py`: exporta únicamente
raíces públicas permitidas y páginas GET enumeradas, sin copiar volúmenes ni
entorno al frontend. La operación `api-only` instala una imagen derivada con
`backend-only.mjs`, mantiene puertos/configuración/API y bloquea tráfico de
páginas/recursos en el servidor HTTP. Conserva imagen y Quadlet originales y
restaura la unidad ante fallo de arranque o salud. Ejecutar bajo el bloqueo de
build compartido; no pasar solicitudes de clientes a esta herramienta de root.
Los estáticos localizados pueden conservar redirección por idioma de navegador,
cookie validada y ruta mediante `localeRouting`, sin un servidor SSR en BACKEND.
El cambio de una versión HTTP antigua a una nueva publicación requiere un
manifiesto separado; el reintento de versiones sin clasificar se bloquea.
La confirmación interna `confirmBackendSplit`, sin ruta HTTP y posterior a los
recibos de salud del operador, fija qué componentes de esa versión quedaron
como API. La reactivación de esa misma versión conserva su estático en FRONTEND
y restaura solo sus rutas `/api` en BACKEND. La confirmación se conserva al cambiar
dominios, nunca se acepta en datos HTTP y se descarta al cambiar de versión.

### Artefactos de interfaz fuera de BACKEND (2026-11-18)

Los ZIP de publicaciones y previews se conservan en el target FRONTEND fijado,
fuera de `public/`, con modo 0600 para el transporte administrativo. El panel
conserva solamente los metadatos de propiedad y versión. `reconfigure` obtiene
el ZIP del servidor fijado y valida nuevamente su hash; no crea copias locales.
El helper `frontend-publication retain` migra archivos de publicaciones existentes
sin modificar nginx ni activar/desactivar proyectos. Migrar y verificar todos los
registros antes de retirar los ZIP antiguos del panel. Los archivos sin registro
se conservan en el archivo privado de FRONTEND. Eliminar un proyecto conserva
releases y respaldos retirados, sin dejarlos publicados.

### Hosting: compilación temporal y publicación remota (2026-11-18)

`frontendArtifactsVersion=2`: las interfaces estáticas/Expo web requieren un
frontendTargetId distinto al target de datos y al machine-id local, con helper
remoto disponible. No existe fallback nginx local. Cada build frontend usa un
almacenamiento Podman vfs propio bajo scratch/<requestId>; ninguna imagen
frontend entra al registro de imágenes de versión. El resultado estático tiene
image=null y hash/tamaño del ZIP. El supervisor entrega ese ZIP a FRONTEND con
frontend-handoff.mjs antes de terminar el job y retira todos los temporales.
Frontend conserva artifacts/<version>/<component>-<sha>.zip fuera de public/;
la promoción y el rollback verifican y reutilizan esos bytes. Las descargas del
proveedor leen FRONTEND con codificación base64 explícita, sin cache ZIP local.

Instalar scripts nativos con deployments/install-frontend-policy.sh y actualizar
hosting/frontend-publication.py en FRONTEND desde el mismo commit publicado.
El recuperador cada minuto elimina scratch y staging huérfanos tras tres minutos,
protegiendo procesos vivos mediante PID/startTicks. No toca repositorios, fuentes
archivadas, imágenes backend, volúmenes ni respaldos. El gateway devuelve JSON
410 para rutas estáticas heredadas. Los HTTP nuevos requieren role=backend;
los previews Expo heredados que persistían preview.json rechazan la validación
hasta disponer de publicación remota. EAS nativo mantiene su contrato.
Los jobs encolados refrescan las referencias de artefactos al adquirir el candado
de compilación, por lo que dos previews de la misma versión no reconstruyen su
frontend. Ante fallo de transferencia se descarta solo el candidato nuevo; el
preview previo no se finaliza hasta confirmar la entrega remota.

Las publicaciones privadas estáticas Luxisoft añaden chrome de suscripción servido
por FRONTEND (:3100). Metadata conserva ticket firmado y ámbito fijo desde nginx;
los recursos del cliente siguen con auth_request y el archivo publicado permanece
inmutable. El helper de publicación debe instalarse desde la revisión publicada;
no agrega un servidor frontend ni vhosts de proyectos en BACKEND.

## Registro de invocaciones del asistente: páginas

`GET /api/ai/audit` acepta `limit` (1–500, 100 por defecto), `offset` y `provider`.
Devuelve `entries`, el `total` del filtro y los `providers` con registros. Sin
parámetros nuevos conserva la respuesta que consume la app móvil. El repositorio
ordena, limpia los datos sensibles y lee siempre a través del Executor del destino.
