import React, { useRef } from "react";
import { ScrollView, View, type ScrollViewInstance } from "react-native";
import { ServerModuleScreen } from "../../../components/server/ServerModuleScreen";
import { Button } from "../../../components/ui/Button";
import { moduleSection } from "../../../components/ui/ModuleUi";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti } from "../../../features/app/Ti";
import { withAlpha } from "../../../theme/colors";
import { Choices, useModuleText } from "../module-kit";

const COLORS: Record<string, string> = { GET: "#0284c7", PUT: "#d97706", PATCH: "#7c3aed", POST: "#059669", DELETE: "#e11d48" };
const EXAMPLE = `curl -fsS -X PUT "https://panel.example.org/api/hosting/v1/accounts/account-42" \\
  -H "Authorization: Bearer $LUXIPANEL_HOSTING_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"displayName":"Example Ltd","email":"owner@example.com"}'`;
type Anchor = "preparation" | "authentication" | "operations" | "example" | "access" | "limits";

/** Static guide of the providers API, opened from Hosting. */
export function HostingApiDocs({ onBack }: { onBack: () => void }) {
  const { t, tokens } = useModuleText();
  const scroll = useRef<ScrollViewInstance>(null), tops = useRef<Partial<Record<Anchor, number>>>({});
  const endpoints: [string, string, string, string][] = [
    ["GET", "/capabilities", t("Cualquier proveedor"), t("Consulta versión, operaciones, módulos y servidor asignado.")],
    ["PUT", "/accounts/{accountId}", "accounts.write", t("Crea o recupera una cuenta con displayName y email opcionales.")],
    ["GET", "/accounts/{accountId}", "accounts.read", t("Consulta la cuenta sin exponer su contraseña.")],
    ["PATCH", "/accounts/{accountId}", "accounts.status", t("Actualiza nombre, correo o estado active/suspended.")],
    ["DELETE", "/accounts/{accountId}", "accounts.delete", t("Elimina una cuenta sin sitios vinculados. Desactivado por defecto.")],
    ["GET", "/accounts/{accountId}/usage", "usage.read", t("Consulta cupos, consumo disponible y advertencias de medición.")],
    ["PUT", "/accounts/{accountId}/sites/{siteId}", "sites.write", t("Vincula un dominio al motor de sitios configurado en HOSTING.")],
    ["DELETE", "/accounts/{accountId}/sites/{siteId}", "sites.write", t("Retira únicamente el sitio perteneciente al proveedor.")],
    ["POST", "/accounts/{accountId}/access-ticket", "access.issue", t("Emite un acceso al panel de un solo uso, válido 60 segundos.")],
  ];
  const paragraph = (text: string) => <Text style={{ color: tokens.textSecondary, fontSize: 13, lineHeight: 19 }}>{text}</Text>;
  const code = (text: string) => <ScrollView horizontal style={{ borderRadius: 8, backgroundColor: withAlpha(tokens.textMuted, 0.1) }} contentContainerStyle={{ padding: 12 }}><Text selectable style={{ color: tokens.textPrimary, fontSize: 12, lineHeight: 18, fontFamily: "monospace" }}>{text}</Text></ScrollView>;
  const section = (id: Anchor, title: string, children: React.ReactNode) => <View testID={`docs-${id}`} onLayout={event => { tops.current[id] = event.nativeEvent.layout.y; }} style={moduleSection(tokens, 12)}><Text accessibilityRole="header" style={{ color: tokens.textPrimary, fontSize: 16, fontWeight: "700" }}>{title}</Text>{children}</View>;
  const anchors: { value: Anchor; label: string }[] = [{ value: "preparation", label: t("Preparación") }, { value: "authentication", label: t("Autenticación") }, { value: "operations", label: t("Operaciones") }, { value: "example", label: t("Ejemplo") }, { value: "access", label: t("Acceso al panel") }, { value: "limits", label: t("Límites y errores") }];
  const cell = (width: number, text: string, style?: object) => <Text selectable style={[{ width, color: tokens.textSecondary, fontSize: 12, paddingRight: 10 }, style]}>{text}</Text>;
  const head = { color: tokens.textMuted, fontWeight: "600" } as const, mono = { fontFamily: "monospace" } as const;
  return <ServerModuleScreen title={t("API de proveedores de hosting")} onBack={onBack} fill>
    <ScrollView ref={scroll} contentContainerStyle={{ padding: 14, gap: 16, paddingBottom: 104 }}>
      <Button size="sm" variant="ghost" icon={<Ti name="arrow-left" size={16} color={tokens.brand} />} label={t("Volver a HOSTING")} onPress={onBack} style={{ alignSelf: "flex-start" }} />
      <View style={{ gap: 6 }}><Text style={{ color: tokens.textMuted, fontSize: 12 }}>{t("Contrato HTTP · versión 1")}</Text><Text selectable style={{ color: tokens.textPrimary, fontSize: 13, ...mono }}>/api/hosting/v1</Text></View>
      <Choices label={t("Contenido de la guía")} value={"" as Anchor} options={anchors} onChange={id => scroll.current?.scrollTo({ y: tops.current[id] ?? 0, animated: true })} />
      {section("preparation", t("Preparación en HOSTING"), <>
        {[[t("Administrador"), t("Abre HOSTING → Configuración → Proveedores API y crea un proveedor.")], [t("Alcance"), t("Define el servidor, el motor de sitios, los módulos, cupos y operaciones permitidas.")], [t("Clave"), t("Copia la clave lhp_… una sola vez y guárdala únicamente en el backend del gestor.")]].map(([title, text], index) => <View key={title} style={{ gap: 4 }}><Text style={{ color: tokens.brand, fontSize: 12, fontWeight: "700" }}>0{index + 1} · {title}</Text>{paragraph(text)}</View>)}
        {paragraph(t("Cada proveedor pertenece a un servidor. Las cuentas reciben un usuario Linux y carpeta propios; el gestor no elige ni recibe su contraseña."))}</>)}
      {section("authentication", t("Autenticación"), <>
        {paragraph(t("Envía solicitudes al panel por HTTPS. Las cookies de administrador y claves lxp_… no autentican esta API. Nunca expongas la clave lhp_… al navegador."))}
        {code("Authorization: Bearer lhp_YOUR_KEY\nContent-Type: application/json")}
        {paragraph(t("URL base: https://<panel>/api/hosting/v1. Los identificadores externos admiten de 1 a 128 caracteres: letras, números, _ . : -."))}</>)}
      {section("operations", t("Operaciones para el gestor"), <>
        <ScrollView horizontal><View>
          <View style={{ flexDirection: "row", paddingVertical: 8 }}>{cell(70, t("Método"), head)}{cell(270, t("Ruta desde la base"), head)}{cell(140, t("Permiso"), head)}{cell(260, t("Resultado"), head)}</View>
          {endpoints.map(([method, path, permission, result]) => <View key={`${method} ${path}`} testID="docs-endpoint" style={{ flexDirection: "row", paddingVertical: 10, borderTopWidth: 1, borderColor: tokens.border }}>{cell(70, method, { ...mono, fontWeight: "700", color: COLORS[method] })}{cell(270, path, { ...mono, color: tokens.textPrimary })}{cell(140, permission, mono)}{cell(260, result)}</View>)}
        </View></ScrollView>
        {paragraph(t("Las solicitudes PUT de cuenta y sitio son idempotentes con la misma referencia y contenido. Un proveedor no puede acceder a las cuentas de otro."))}</>)}
      {section("example", t("Crear o recuperar una cuenta"), <>{code(EXAMPLE)}
        {paragraph(t("La respuesta contiene { \"ok\": true, \"data\": … } con usuario, directorio, estado y cupos. No incluye el hash de la contraseña."))}
        {paragraph(t("Para un sitio, envía PUT /accounts/account-42/sites/site-1 con { \"domain\": \"example.com\" }. LUXIPANEL crea un proxy NGINX al motor configurado; el gestor publica contenido y dirige el tráfico TLS al servidor."))}</>)}
      {section("access", t("Acceso del cliente a LUXIPANEL"), paragraph(t("El backend del gestor verifica la propiedad de la cuenta y solicita POST /accounts/{accountId}/access-ticket. Envía la URL y el ticket al navegador, que hace POST a /api/auth/sso/handoff. El ticket es de un solo uso y vence en 60 segundos. Si se exige segundo factor, la respuesta es 403 hasta que exista un flujo compatible.")))}
      {section("limits", t("Límites y respuestas de error"), <>
        {paragraph(t("La API solo acepta referencias, datos básicos de cuenta y dominios. El gestor no puede enviar comandos, rutas de archivos, servidor de destino ni configuración NGINX. Un sitio solo apunta al motor y puerto fijados por el administrador."))}
        {paragraph(t("400: entrada inválida · 401: clave ausente o inválida · 403: operación no concedida · 404: referencia inexistente · 409: conflicto o trabajo concurrente · 5xx: fallo del servidor."))}
        {paragraph(t("La medición de ancho de banda aún no es fiable. Consulta warnings en la respuesta de usage."))}</>)}
    </ScrollView>
  </ServerModuleScreen>;
}
