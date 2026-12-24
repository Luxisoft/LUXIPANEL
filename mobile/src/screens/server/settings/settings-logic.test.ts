import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ call: vi.fn() }));
vi.mock("../../../api/serverApi", () => ({ callServerApi: mocks.call, unwrap: (res: any) => res?.data?.data ?? res?.data }));
vi.mock("../../../hooks/useServerApi", () => ({ useServerResource: vi.fn() }));
vi.mock("../../../i18n/native-text", () => ({ nativeText: (text: string) => text }));
vi.mock("../../../components/server/use-server-actions", () => ({ sendToServer: vi.fn() }));
import { credentialOfView, CREDENTIALS, visibleCredentials } from "./credential-catalog";
import { activePaletteId, DEFAULT_LAYOUT_PALETTE_ID, LAYOUT_PALETTES, paletteIntensity, parsePrismaColors, pickPalette, pickPrismaColors } from "./layout-palettes";
import { composeBackdrop, composeShadowLayer, effectKey, EFFECTS, DEFAULT_EFFECT, LAYOUT_DEFAULTS, parseBackdrop, parseShadowString } from "./layout-theme";
import { loadCredentials } from "./use-credential-state";
import { settingCategory } from "./use-panel-settings";

beforeEach(() => mocks.call.mockReset());

it("shows only the credentials of the enabled modules", () => {
  const ids = (list: { id: string }[]) => list.map(card => card.id);
  expect(ids(visibleCredentials(null, true))).toEqual(ids(CREDENTIALS));
  expect(ids(visibleCredentials(new Set(["cloudflare", "files"]), true))).toEqual(["cloudflare", "repository-store", "hcaptcha"]);
  expect(ids(visibleCredentials(new Set(["cloudflare", "assistant"]), false))).toEqual(["assistant"]);
});
it("orders the fields of a storage account like the web", () => {
  const fields = (id: string) => (CREDENTIALS.find(card => card.id === id) as any).fields.map((field: any) => field.key);
  expect(fields("r2")).toEqual(["accountId", "accessKeyId", "secretAccessKey"]);
  expect(fields("s3")).toEqual(["accessKeyId", "secretAccessKey", "endpoint", "region"]);
});
it("finds the card another module asks for", () => {
  expect(credentialOfView("credentials:cloudflare")).toBe("cloudflare");
  expect(credentialOfView("credentials:git")).toBe("repository-store");
  for (const view of [undefined, "credentials", "security", "credentials:unknown"]) expect(credentialOfView(view)).toBeNull();
});
it("reads every credential at once and falls back to one by one on older panels", async () => {
  mocks.call.mockResolvedValueOnce({ ok: true, status: 200, data: { data: { enabledModules: [], statuses: {} } } });
  await loadCredentials("box", "t", true); expect(mocks.call).toHaveBeenCalledTimes(1);
  mocks.call.mockReset().mockImplementation(async (_p, _t, _m, path) => path === "/api/settings/connector-status" ? { ok: false, status: 404 }
    : path === "/api/admin/modules" ? { ok: true, data: { data: [{ id: "cloudflare", enabled: true }, { id: "expo", enabled: false }] } } : { ok: true, data: { data: { tokenSet: true } } });
  expect((await loadCredentials("box", "t", true)).data).toEqual({ ok: true, data: { enabledModules: ["cloudflare"], statuses: { "/api/cloudflare/config": { tokenSet: true } } } });
});
it("does not hide a refusal of the server behind the fallback", async () => {
  mocks.call.mockResolvedValue({ ok: false, status: 403 });
  expect(await loadCredentials("box", "t", true)).toMatchObject({ ok: false, status: 403 }); expect(mocks.call).toHaveBeenCalledTimes(1);
});
it("files each setting in its category", () => {
  expect(["site_name", "layout_radius", "require_2fa", "login_allow_qr", "hcaptcha_sitekey"].map(settingCategory)).toEqual(["general", "layout", "security", "security", "security"]);
});
it("recognises every palette it applies, with its intensity", () => {
  expect(activePaletteId(LAYOUT_DEFAULTS)).toBe(DEFAULT_LAYOUT_PALETTE_ID);
  for (const palette of LAYOUT_PALETTES) expect(activePaletteId(pickPalette(palette.id, 50, "#336699"))).toBe(palette.id);
  const plain = LAYOUT_PALETTES.find(palette => !palette.cyclic && !palette.customizable)!;
  expect(Math.abs(paletteIntensity(plain.id, pickPalette(plain.id, 70)) - 70)).toBeLessThanOrEqual(3);
});
it("keeps the order of the colours of Prisma and ignores what is not a colour", () => {
  expect(parsePrismaColors('["#FF0000","nope","#00ff00"]')).toEqual(["#ff0000", "#00ff00"]);
  const values = pickPrismaColors(["#00ff00", "#ff0000"]);
  expect(JSON.parse(values.layout_tornasol_colors!)).toEqual(["#00ff00", "#ff0000"]); expect(values.layout_tornasol_color).toBe("#00ff00");
});
it("reads back the shadows and the dialog background it writes", () => {
  const layer = { x: 0, y: 4, blur: 12, spread: -2, color: "#102030", alpha: 0.25 };
  expect(parseShadowString([layer, { ...layer, y: 1 }].map(composeShadowLayer).join(", "))).toEqual([layer, { ...layer, y: 1 }]);
  expect(parseBackdrop(composeBackdrop("#102030", 0.4))).toMatchObject({ color: "#102030", alpha: 0.4 });
});
it("has the default background and separate settings for each place", () => {
  const effect = EFFECTS.find(item => item.id === DEFAULT_EFFECT)!;
  expect(effect.props.length).toBeGreaterThan(0);
  expect(effectKey("login", effect.props[0]!)).not.toBe(effectKey("panel", effect.props[0]!));
});
