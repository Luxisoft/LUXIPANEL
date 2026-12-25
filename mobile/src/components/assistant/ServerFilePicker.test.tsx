import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ list: vi.fn(), download: vi.fn() }));
vi.mock("react-native", () => ({ View: "View", Text: "Text", TextInput: "TextInput", Pressable: "Pressable", ActivityIndicator: "Spinner",
  FlatList: ({ data, renderItem, ListEmptyComponent }: any) => React.createElement("View", {}, data.length ? data.map((item: any) => <React.Fragment key={item.path}>{renderItem({ item })}</React.Fragment>) : ListEmptyComponent) }));
vi.mock("lucide-react-native", () => ({ ArrowUp: "Icon", FileText: "Icon", Folder: "Icon", Image: "Icon", Square: "Icon", SquareCheckBig: "Icon" }));
vi.mock("../../api/serverApi", () => ({ serverFilesApi: { list: mocks.list }, downloadServerFile: mocks.download, unwrap: (response: any) => response.data }));
vi.mock("../../features/assistant/attachments", () => ({ guessMime: (name: string) => ({ png: "image/png", pdf: "application/pdf" })[name.split(".").pop()!] ?? "application/octet-stream" }));
vi.mock("../../lib/blob-base64", () => ({ blobToBase64: async () => "QUJD" }));
vi.mock("../../lib/server-error-localization", () => ({ localizeServerError: (value: string) => value }));
vi.mock("../ui/Button", () => ({ Button: "Button" }));
vi.mock("../ui/IconButton", () => ({ IconButton: "Button" }));
vi.mock("../ui/ModuleUi", () => ({ moduleInputMetrics: {} }));
vi.mock("../ui/PanelText", () => ({ PanelText: "Text" }));
import { ServerFilePicker } from "./ServerFilePicker";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const FOLDERS: Record<string, unknown[]> = {
  "/": [{ name: "srv", path: "/srv", isDir: true }, { name: "data.bin", path: "/data.bin", type: "file" }, { name: "logo.png", path: "/logo.png", type: "file", size: 10 }],
  "/srv": [{ name: "informe.pdf", path: "/srv/informe.pdf", type: "file", size: 10 }, { name: "enorme.png", path: "/srv/enorme.png", type: "file", size: 7_000_000 }],
};
let tree: ReactTestRenderer;
const attach = vi.fn();
const mount = async (attached = 0) => act(async () => { tree = create(<ServerFilePicker panelId="srv" token="t" types={["image/png", "application/pdf"]} attached={attached} onAttach={attach} tokens={{} as any} language="es" />); });
beforeEach(() => { mocks.list.mockImplementation(async (_id: string, _token: string, path: string) => ({ ok: true, data: FOLDERS[path] ?? [] })); mocks.download.mockResolvedValue({ size: 3 }); attach.mockReturnValue(null); });
afterEach(async () => { await act(async () => tree.unmount()); vi.clearAllMocks(); });
const entry = (label: string) => tree.root.findAllByType("Pressable" as any).find(node => node.props.accessibilityLabel === label);
const press = async (label: string) => act(async () => entry(label)!.props.onPress());
const submit = () => tree.root.findAllByType("Button" as any).at(-1)!;
const alert = () => tree.root.findAll(node => node.props.accessibilityRole === "alert").at(-1)?.props.children;

it("shows only folders and compatible files, and opens folders", async () => {
  await mount();
  expect(tree.root.findAllByType("Pressable" as any).map(node => node.props.accessibilityLabel)).toEqual(["srv", "logo.png"]);
  await act(async () => tree.root.findByType("TextInput" as any).props.onChangeText("SRV"));
  expect(entry("logo.png")).toBeUndefined();
  await press("srv");
  expect(mocks.list).toHaveBeenLastCalledWith("srv", "t", "/srv");
  expect(tree.root.findByType("TextInput" as any).props.value).toBe("");
  await act(async () => tree.root.findAllByType("Button" as any)[0].props.onPress());
  expect(mocks.list).toHaveBeenLastCalledWith("srv", "t", "/");
});

it("attaches files chosen in several folders", async () => {
  await mount();
  expect(submit().props.disabled).toBe(true);
  await press("logo.png"); await press("srv"); await press("informe.pdf");
  await act(async () => submit().props.onPress());
  expect(mocks.download.mock.calls.map(call => call[2])).toEqual(["/api/files/download?path=%2Flogo.png", "/api/files/download?path=%2Fsrv%2Finforme.pdf"]);
  expect(attach).toHaveBeenCalledWith([{ name: "logo.png", mime: "image/png", dataBase64: "QUJD" }, { name: "informe.pdf", mime: "application/pdf", dataBase64: "QUJD" }]);
});

it("respects the size and count limits and reports a failed download", async () => {
  await mount(3);
  await press("srv"); await press("enorme.png");
  expect(alert()).toContain("6 MB");
  expect(submit().props.disabled).toBe(true);
  await press("informe.pdf");
  expect(entry("enorme.png")!.props.disabled).toBe(true);
  mocks.download.mockRejectedValueOnce(new Error("download_http_500"));
  await act(async () => submit().props.onPress());
  expect(attach).not.toHaveBeenCalled();
  expect(alert()).toContain("informe.pdf");
  expect(submit().props.disabled).toBe(false);
});

it("explains a folder that cannot be read", async () => {
  mocks.list.mockResolvedValueOnce({ ok: false, error: "Permiso denegado" });
  await mount();
  expect(alert()).toBe("Permiso denegado");
});
