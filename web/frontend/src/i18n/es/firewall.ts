const firewall = {
  "pageTitle": "Firewall",
  "installWarning": {
    "title": "Componentes del firewall no detectados",
    "description": "Se ejecutará el gestor de paquetes (apt/dnf/apk/...) con configuración por defecto y se habilitarán los servicios al terminar.",
    "btnInstall": "Instalar ahora"
  },
  "statusCard": {
    "label": "Estado del Firewall (UFW)",
    "verifying": "Verificando...",
    "btnDisable": "Desactivar",
    "btnEnable": "Activar"
  },
  "securityAudit": {
    "title": "Auditoría de Seguridad (Premium)",
    "btnStartAudit": "Iniciar análisis",
    "scannerChecking": "comprobando…",
    "btnInstallScanner": "Instalar",
    "scanProgress": "Progreso de escaneo",
    "scanAi": "Análisis IA: 0%",
    "noReports": "No hay auditorías completadas. Inicia una nueva para comenzar.",
    "scannerInstalled": "Instalado",
    "scannerMissing": "No instalado",
    "scannerUnknown": "No se pudo comprobar"
  },
  "ufwRules": {
    "title": "Reglas UFW",
    "btnNewRule": "Nueva regla",
    "btnAllowCloudflare": "Permitir Cloudflare",
    "searchPlaceholder": "Buscar puerto, IP o comentario…"
  },
  "fail2ban": {
    "btnBanIp": "Bloquear IP",
    "missingTitle": "Fail2ban no está instalado",
    "missingDescription": "Bloquea las IP que fallan muchas veces al iniciar sesión. Instálalo para proteger este servidor.",
    "stoppedTitle": "Fail2ban está detenido",
    "stoppedDescription": "Mientras no esté en marcha no bloquea ninguna IP.",
    "errorTitle": "No se pudo consultar Fail2ban",
    "btnStart": "Iniciar",
    "starting": "Iniciando Fail2ban…",
    "started": "Fail2ban está en marcha.",
    "installing": "Instalando Fail2ban… puede tardar unos minutos."
  },
  "ruleDialog": {
    "title": "Nueva regla UFW",
    "labelAction": "Acción",
    "optionAllow": "Permitir",
    "optionDeny": "Denegar",
    "optionReject": "Rechazar",
    "labelProtocol": "Protocolo",
    "optionAny": "Cualquiera",
    "labelPort": "Puerto",
    "placeholderPort": "25 o 8080:8090",
    "labelFromIp": "Desde IP",
    "placeholderFromIp": "any o 192.168.0.0/24",
    "labelComment": "Comentario (opcional)",
    "placeholderComment": "SMTP entrante",
    "btnCancel": "Cancelar",
    "btnAdd": "Agregar regla",
    "portHint": "Vacío: todos los puertos de esa IP."
  },
  "banDialog": {
    "title": "Bloquear IP",
    "labelIp": "Dirección IP",
    "placeholderIp": "192.168.1.100",
    "labelJail": "Jaula",
    "btnCancel": "Cancelar",
    "btnBan": "Bloquear"
  },
  "auditReportDialog": {
    "title": "Reporte de auditoría de seguridad",
    "btnClose": "Cerrar"
  },
  "aiAssistant": {
    "btnSuggestRules": "Sugerir reglas (IA)",
    "btnSuggestBans": "Sugerir bloqueos (IA)",
    "btnAnalyze": "Análisis IA",
    "promptUfw": "Analiza el firewall UFW del servidor conectado: revisa su estado y las reglas actuales (usa la herramienta firewall.ufw_status) y sugiéreme reglas UFW inteligentes para mejorar la seguridad sin romper los servicios en uso. Para cada regla propuesta explica el porqué e incluye el comando `ufw` exacto para aplicarla.",
    "promptFail2ban": "Analiza Fail2ban en el servidor conectado: revisa las jails configuradas y las IPs baneadas (usa la herramienta firewall.fail2ban_status) y sugiéreme baneos y mejoras de configuración para protegerlo de ataques de fuerza bruta. Indica jail, IP/rango y motivo, y los comandos para aplicarlo.",
    "promptAnalyze": "Realiza un análisis general de seguridad del firewall del servidor conectado. Revisa el estado de UFW y de Fail2ban (usa las herramientas firewall.ufw_status y firewall.fail2ban_status), identifica riesgos, puertos expuestos y configuraciones débiles, y entrégame recomendaciones priorizadas con los comandos para aplicarlas.",
    "analyzeRule": "Analizar con IA",
    "promptRule": "Analiza esta regla UFW existente del servidor conectado. Explica qué tráfico permite o bloquea, evalúa sus riesgos y sugiere si debe mantenerse, ajustarse o reemplazarse. Si propones cambios, incluye los comandos exactos.\n\nRegla #{number}\nAcción: {action}\nDestino/puerto: {to}\nOrigen: {from}\nProtocolo: {proto}\nComentario: {comment}"
  },
  "labels": {
    "active": "Activo",
    "inactive": "Inactivo",
    "installingText": "Instalando UFW y Fail2ban… puede tardar unos minutos.",
    "installSuccessText": "Firewall instalado correctamente.",
    "cfEdgeBlockQuestion": "¿Bloquear {ip} también en el borde de Cloudflare?",
    "findingsCount": "{n} hallazgos encontrados",
    "completedAt": "Completado en {time}",
    "scanAiProgress": "Análisis IA: {pct}%",
    "scanLynisProgress": "Lynis: {pct}%",
    "scanRkhunterProgress": "Rkhunter: {pct}%",
    "scanChkrootkitProgress": "Chkrootkit: {pct}%",
    "overallRisk": "Riesgo General",
    "unknown": "DESCONOCIDO",
    "keyThreats": "Amenazas clave",
    "recommendations": "Recomendaciones",
    "findingsTitle": "Hallazgos ({n})",
    "moreFindingsCount": "+{n} hallazgos más"
  },
  "empty": {
    "noJails": "Sin jaulas activas"
  },
  "actions": {
    "unban": "Desbloquear",
    "blockInCloudflare": "Bloquear en Cloudflare",
    "dismiss": "Descartar"
  },
  "confirm": {
    "deleteRuleMsg": "¿Eliminar la regla #{number}?",
    "deleteRuleTitle": "Eliminar regla",
    "disableFwMsg": "¿Desactivar el firewall? El servidor quedará sin protección de red.",
    "disableFwTitle": "Desactivar firewall",
    "disableFwBtn": "Sí, desactivar",
    "cfAllowMsg": "Se añadirán reglas UFW para permitir 80/443 desde los rangos oficiales de Cloudflare. ¿Continuar?",
    "cfAllowTitle": "Permitir IPs de Cloudflare",
    "cfAllowBtn": "Continuar",
    "sshWarning": "Incluye el acceso SSH: podrías perder la conexión con el servidor.",
    "unbanMsg": "¿Desbloquear {ip} en {jail}?"
  },
  "toasts": {
    "ruleDeleted": "Regla eliminada",
    "errorDelete": "Error al eliminar",
    "ipUnbanned": "{ip} desbloqueada",
    "errorUnban": "Error al desbloquear",
    "fwEnabled": "Firewall activado",
    "errorEnable": "Error al activar",
    "fwDisabled": "Firewall desactivado",
    "errorDisable": "Error al desactivar",
    "fwInstalled": "Firewall instalado",
    "ruleAdded": "Regla agregada",
    "ipBanned": "{ip} bloqueada en {jail}",
    "errorBan": "Error al bloquear",
    "cfRulesApplied": "Reglas de Cloudflare aplicadas ({applied})",
    "errorCfRules": "Error al aplicar reglas de Cloudflare",
    "errorStartAudit": "Error al iniciar auditoría",
    "auditCompleted": "Auditoría completada",
    "auditFailed": "Auditoría falló",
    "errorLoadReport": "Error al cargar reporte",
    "reportOf": "Reporte de {date}"
  },
  "errors": {
    "addRule": "Error al agregar regla",
    "portOrIp": "Indica un puerto o una IP de origen.",
    "rangeProtocol": "Para un rango de puertos elige TCP o UDP."
  },
  "runtime": {
    "statusError": "No se pudo consultar el estado",
    "rulesLoadError": "No se pudieron cargar las reglas.",
    "loggingSaved": "Nivel de registro guardado.",
    "loggingSaveError": "No se pudo guardar el nivel de registro."
  },
  "settingsUi": {
    "ufwLog": "Registro UFW",
    "related": "Relacionados",
    "title": "Configuración de Firewall",
    "description": "Registro UFW del servidor activo y módulos relacionados.",
    "sectionsLabel": "Secciones de configuración de Firewall",
    "limit": "Limitar",
    "serverSettingHint": "Este ajuste cambia la configuración del servidor activo.",
    "logLevel": "Nivel de registro",
    "off": "Desactivado",
    "low": "Bajo",
    "medium": "Medio",
    "high": "Alto",
    "full": "Completo",
    "saveLevel": "Guardar nivel",
    "relatedModules": "Módulos relacionados"
  },
  "table": {
    "number": "Nº",
    "source": "Origen",
    "direction": "Dirección",
    "comment": "Comentario",
    "in": "Entrada",
    "out": "Salida",
    "forward": "Reenvío",
    "all": "Todos",
    "blockedIps": "IPs bloqueadas",
    "jails": "Jaulas",
    "searchIp": "Buscar IP…",
    "searchJail": "Buscar jaula…",
    "bannedNow": "Bloqueadas ahora",
    "bannedTotal": "Total bloqueadas",
    "failed": "Intentos fallidos"
  }
} as const;

export default firewall;
