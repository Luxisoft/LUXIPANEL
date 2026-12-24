import { expect, it, vi } from "vitest";
vi.mock("../../../i18n/native-text", () => ({ nativeText: (text: string, params: Record<string, unknown> = {}) => text.replace(/\{(\w+)\}/g, (_, key) => String(params[key])) }));
import { applyToggle, filterModules, readModules } from "./modules-logic";

const rows = readModules([
  { id: "extra", name: "Extra", description: "Community tool", category: "developer", installed: false },
  { id: "dns", name: "dns", category: "infrastructure", enabled: true, position: 1 },
  { id: "mail", name: "mail", category: "communication", enabled: false, position: 0 },
]);
const all = { tab: "all", query: "", category: "all", status: "all" } as const;
it("orders by position, keeps unsaved orders and uses the panel's own names", () => {
  expect(rows.map(row => row.name)).toEqual(["Correo", "Nginx", "Extra"]);
  expect(readModules(rows, ["extra", "mail", "dns"]).map(row => row.id)).toEqual(["extra", "mail", "dns"]);
});
it("searches in the description and combines tab, category and status", () => {
  expect(filterModules(rows, { ...all, query: "buzones" }).map(row => row.id)).toEqual(["mail"]);
  expect(filterModules(rows, { ...all, tab: "visible" }).map(row => row.id)).toEqual(["dns"]);
  expect(filterModules(rows, { ...all, status: "not-installed", category: "developer" }).map(row => row.id)).toEqual(["extra"]);
});
it("applies the modules the server turned on as well and names them", () => {
  const { next, message } = applyToggle(rows, "extra", true, [{ id: "extra", enabled: true }, { id: "mail", enabled: true }]);
  expect(next.every(row => row.enabled)).toBe(true);
  expect(message).toBe("Extra visible (también activado: Correo)");
  expect(applyToggle(rows, "dns", false).message).toBe("Nginx oculto");
});
