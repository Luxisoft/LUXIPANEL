import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const h = vi.hoisted(() => ({ permission: { granted: true, canAskAgain: true } as any, ask: vi.fn(), settings: vi.fn(), inspect: vi.fn(), answer: vi.fn(), camera: {} as object | null }));
vi.mock("react-native", () => ({ View: "View", ScrollView: "ScrollView", ActivityIndicator: "Spinner", Linking: { openSettings: h.settings }, StyleSheet: { create: (s: any) => s, absoluteFill: {} } }));
vi.mock("expo", () => ({ requireOptionalNativeModule: () => h.camera }));
vi.mock("expo-camera", () => ({ CameraView: "Camera", useCameraPermissions: () => [h.permission, h.ask] }));
vi.mock("lucide-react-native", () => ({ QrCode: "Icon" }));
vi.mock("../hooks/useTheme", () => ({ useTheme: () => ({ theme: "light" }) }));
vi.mock("../theme/panel-palette", () => ({ getActivePalette: () => null }));
vi.mock("./ui/Button", () => ({ Button: "Button" }));
vi.mock("./ui/PanelText", () => ({ PanelText: "Text" }));
vi.mock("./ui/ModuleSettingsDrawer", () => ({ ModuleSettingsDrawer: "Drawer" }));
vi.mock("../api/qrLogin", async (original) => ({ ...await original<object>(), inspectQrLogin: h.inspect, answerQrLogin: h.answer }));
import { QrLoginScanner } from "./QrLoginScanner";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const id = "a".repeat(43), code = `https://panel.example/login?qr=${id}`;
const request = { requestId: id, origin: "https://panel.example", username: "ana", match: "47", ip: "203.0.113.9", browser: "Chrome · Windows", expiresAt: 1 };
let tree: ReactTestRenderer;
const open = async () => { await act(async () => { tree = create(<QrLoginScanner visible onClose={() => {}} panelId="box" token="t" language="es" />); await import("./QrCamera"); }); };
const scan = async (data = code) => { const camera = tree.root.findByType("Camera" as any).props; await act(async () => { camera.onBarcodeScanned({ data }); camera.onBarcodeScanned({ data }); }); };
const texts = () => tree.root.findAllByType("Text" as any).flatMap((node) => node.children).join("|");
const button = (label: string) => tree.root.findAllByType("Button" as any).find((node) => node.props.label === label)!;
beforeEach(() => { vi.clearAllMocks(); h.camera = {}; h.permission = { granted: true, canAskAgain: true }; h.inspect.mockResolvedValue({ ok: true, data: request }); h.answer.mockResolvedValue({ ok: true }); });
afterEach(async () => { await act(async () => tree.unmount()); });

it.each([["Autorizar", true, "Ingreso autorizado"], ["Rechazar", false, "Ingreso rechazado"]])("reads once, shows who asks and sends %s", async (label, approve, done) => {
  await open(); await scan();
  expect(h.inspect).toHaveBeenCalledExactlyOnceWith("box", "t", id);
  for (const value of ["47", "panel.example", "ana", "Chrome · Windows", "203.0.113.9"]) expect(texts()).toContain(value);
  expect(tree.root.findAllByType("Camera" as any)).toHaveLength(0);
  expect(h.answer).not.toHaveBeenCalled();
  await act(async () => button(label).props.onPress());
  expect(h.answer).toHaveBeenCalledExactlyOnceWith("box", "t", id, approve);
  expect(texts()).toContain(done);
});
it("rejects another kind of code without asking the server, then scans again", async () => {
  await open(); await scan("https://example.com");
  expect(h.inspect).not.toHaveBeenCalled();
  expect(texts()).toContain("no es de acceso a LUXIPANEL");
  await act(async () => button("Escanear de nuevo").props.onPress());
  expect(tree.root.findAllByType("Camera" as any)).toHaveLength(1);
});
it("explains an expired or foreign code", async () => {
  h.inspect.mockResolvedValue({ ok: false, error: "expired" });
  await open(); await scan();
  expect(texts()).toContain("venció o es de otro servidor");
});
it("drops an answer that arrives after closing", async () => {
  let finish!: (value: any) => void; h.inspect.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  await open(); await scan();
  await act(async () => tree.update(<QrLoginScanner visible={false} onClose={() => {}} panelId="box" token="t" language="es" />));
  await act(async () => { finish({ ok: true, data: request }); });
  await act(async () => tree.update(<QrLoginScanner visible onClose={() => {}} panelId="box" token="t" language="es" />));
  expect(tree.root.findAllByType("Camera" as any)).toHaveLength(1);
});
it("asks for the camera and opens the phone settings once it was refused", async () => {
  h.permission = { granted: false, canAskAgain: true };
  await open(); expect(h.ask).toHaveBeenCalledOnce();
  await act(async () => tree.unmount());
  h.permission = { granted: false, canAskAgain: false };
  await open(); expect(h.ask).toHaveBeenCalledOnce();
  await act(async () => button("Abrir ajustes del teléfono").props.onPress());
  expect(h.settings).toHaveBeenCalledOnce();
});
it("explains that an older build has no camera instead of failing", async () => {
  h.camera = null;
  await open();
  expect(tree.root.findAllByType("Camera" as any)).toHaveLength(0);
  expect(texts()).toContain("no puede usar la cámara");
});
