/** Mobile menu order/subviews from the published LUXIPANEL workspace. */
export type WorkspaceModuleView = { id: string; es: string; en: string; tab?: string };
const v = (id: string, es: string, en: string, tab = id): WorkspaceModuleView => ({
  id,
  es,
  en,
  tab,
});
export const workspaceModuleViews: Record<string, WorkspaceModuleView[]> = {
  users: [v("users", "Usuarios", "Users"), v("roles", "Grupos", "Groups", "groups")],
  files: [v("browser", "Explorador", "Browser"), v("editor", "Editor", "Editor")],
  firewall: [
    v("audit", "Auditoría", "Audit"),
    v("rules", "Reglas UFW", "UFW rules"),
    v("fail2ban", "Fail2ban", "Fail2ban"),
  ],
  mail: [
    v("emails", "Correos", "Mail", "accounts"),
    v("spam-filters", "Antispam", "Spam filters", "settings"),
    v("track-delivery", "Entrega", "Delivery", "settings"),
    v("global-filters", "Filtros", "Filters", "settings"),
  ],
  dns: [
    v("overview", "Resumen", "Overview"),
    v("sites", "Sitios", "Sites"),
    v("proxy", "Tráfico", "Traffic"),
    v("logs", "Registros", "Logs"),
  ],
  backups: [
    v("overview", "Estado", "Overview"),
    v("schedules", "Programaciones", "Schedules"),
    v("history", "Historial", "History"),
  ],
  cron: [v("jobs", "Tareas", "Jobs"), v("agents", "Agentes IA", "AI agents")],
  monitor: [
    v("overview", "Monitor del Sistema", "System Monitor"),
    v("history", "Historial", "History"),
    v("processes", "Procesos", "Processes"),
    v("services", "Estado de servicios", "Service status"),
  ],
  cloudflare: [
    v("dns", "DNS", "DNS"),
    v("cache", "Caché", "Cache"),
    v("security", "Seguridad", "Security"),
    v("access", "Acceso", "Access"),
    v("config", "Configuración", "Settings"),
  ],
  "server-alerts": [
    v("prefs", "Resumen", "Overview"),
    v("send", "Enviar ahora", "Send now"),
    v("scheduled", "Programadas", "Scheduled"),
    v("rules", "Reglas", "Rules"),
    v("history", "Historial", "History"),
  ],
  "module-dev": [
    v("my-modules", "Mis módulos", "My modules"),
    v("project-map", "Mapa proyecto", "Project map"),
    v("logs", "LOG", "LOG"),
  ],
  webhooks: [
    v("receive", "Recibir datos", "Receive data"),
    v("webhooks", "Salientes", "Outbound"),
    v("keys", "Clave APIs", "API keys"),
    v("discovered", "Detectados", "Discovered"),
  ],
  "codebase-graph": [
    v("graph", "Grafo visual", "Visual graph"),
    v("symbols", "Símbolos", "Symbols"),
  ],
  preferences: [
    v("profile", "Perfil", "Profile"),
    v("security", "Seguridad", "Security"),
    v("audit", "Actividad", "Activity"),
  ],
};
