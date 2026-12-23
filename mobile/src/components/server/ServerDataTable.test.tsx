import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ copy: vi.fn(async (_cells: string[][]) => {}), csv: vi.fn(async (_name: string, _cells: string[][]) => {}), cell: vi.fn() }));
vi.mock("react-native", () => {
  const Measured = React.forwardRef(({ children, ...props }: any, ref: any) => {
    React.useImperativeHandle(ref, () => ({ measureInWindow: (done: any) => done(10, 10, 32, 32) }));
    return React.createElement("Pressable", props, children);
  });
  return { View: "View", ScrollView: "ScrollView", TextInput: "TextInput", Pressable: Measured };
});
vi.mock("../ui/PanelText", () => ({ PanelText: "Text", PanelFontsReady: React.createContext(false) }));
vi.mock("./TableSettingsContent", () => ({ TableSettingsContent: "table-settings" }));
vi.mock("./TableColumnDialog", () => ({ TableColumnDialog: "column-dialog" }));
vi.mock("./TableRowMenu", () => ({ TableRowMenu: "menu" }));
vi.mock("../ui/ConfirmationModal", () => ({ ConfirmationModal: "confirm" }));
vi.mock("../ui/ModuleSettingsDrawer", () => ({ ModuleSettingsDrawer: () => null, SettingsColumns: "settings-columns" }));
vi.mock("../ui/FormSheet", () => ({ FormSheet: ({ visible, children }: any) => visible ? React.createElement("sheet", null, children) : null }));
vi.mock("../ui/Select", () => ({ Select: "select" }));
vi.mock("../../hooks/useTheme", () => ({ useTheme: () => ({ theme: "dark" }) }));
vi.mock("../../theme/colors", () => ({ getThemeTokens: () => tokens, withAlpha: (color: string) => color }));
vi.mock("../../lib/session-state", () => ({ loadSessionState: () => ({ language: "es" }) }));
vi.mock("lucide-react-native", () => Object.fromEntries(["Columns3", "Copy", "Download", "ListOrdered", "MoreHorizontal", "MoreVertical", "Wrench"].map(name => [name, "Icon"])));
vi.mock("../../features/app/tabler-icons", () => Object.fromEntries(["TablerSearch", "TablerChevronLeft", "TablerChevronRight", "TablerChevronUp", "TablerChevronDown", "TablerSelector", "TablerCheck", "TablerDotsVertical"].map(name => [name, "Icon"])));
vi.mock("../../screens/main/native-module-visibility", () => ({ NativeModuleContext: React.createContext(null) }));
vi.mock("../../lib/table-export", async (original) => {
  vi.doMock("expo-clipboard", () => ({})); vi.doMock("expo-file-system/legacy", () => ({})); vi.doMock("expo-sharing", () => ({}));
  return { cellText: (await original<typeof import("../../lib/table-export")>()).cellText, copyCells: mocks.copy, shareCsv: mocks.csv };
});
const tokens = vi.hoisted(() => ({ brand: "#1f8b67", danger: "#f00", border: "#333" }));
import { createModuleActionsStore, ModuleActionsContext } from "./module-actions";
import { ServerDataTable, type ServerColumn, type ServerRowAction } from "./ServerDataTable";
import type { ServerBulkAction } from "./server-table-logic";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

type Row = { id: string; name: string; on: boolean };
const rows = (): Row[] => ["a", "b", "c", "d"].map((id, index) => ({ id, name: `name-${id}`, on: index % 2 === 0 }));
const columns: ServerColumn<Row>[] = [
  { id: "name", header: "Nombre", cell: row => { mocks.cell(row.id); return row.name; }, sortable: true, sortValue: row => row.name },
  { id: "on", header: "Estado", cell: row => row.on ? "Activo" : "Pausado" },
];
let tree: ReactTestRenderer;
beforeEach(() => vi.clearAllMocks());
afterEach(async () => { if (tree) await act(async () => tree.unmount()); });
const table = (data: Row[], props: Partial<React.ComponentProps<typeof ServerDataTable<Row>>> = {}) =>
  <ServerDataTable<Row> title="Sitios" columns={columns} rows={data} rowKey={row => row.id} rowName={row => row.name} {...props} />;
const boxes = () => tree.root.findAll(node => node.type === ("Pressable" as any) && node.props.accessibilityRole === "checkbox");
const checked = () => boxes().map(node => node.props.accessibilityState.checked);
const toggle = async (index: number) => act(async () => boxes()[index].props.onPress());
const openMenu = async () => act(async () => tree.root.findAll(node => node.type === ("Pressable" as any) && node.props.testID === "server-table-menu")[0].props.onPress());
const menu = () => tree.root.findByType("menu" as any).props;
const choose = async (id: string) => { await openMenu(); await act(async () => menu().onSelect(id)); };
const notice = () => tree.root.findAll(node => node.type === ("Text" as any) && node.props.accessibilityRole === "alert").map(node => node.props.children)[0];

it("confirms a bulk action once, summarises it and leaves only the failed rows selected", async () => {
  const run = vi.fn(async (row: Row) => row.id === "b" ? { ok: false, error: "Denegado" } : { ok: true });
  const done = vi.fn();
  const remove: ServerBulkAction<Row> = { id: "delete", label: "Eliminar", danger: true, run };
  await act(async () => { tree = create(table(rows(), { bulkActions: [remove], onBulkDone: done })); });
  await openMenu();
  expect(menu().actions.filter((action: ServerRowAction) => action.disabled).map((action: ServerRowAction) => action.id)).toEqual(["bulk:delete", "copy", "csv"]);
  await toggle(1); await toggle(2); await toggle(3);
  await choose("bulk:delete");
  const confirm = tree.root.findByType("confirm" as any);
  expect(confirm.props.visible).toBe(true);
  expect(confirm.props.message).toContain("name-a, name-b, name-c");
  expect(run).not.toHaveBeenCalled();
  await act(async () => { await confirm.props.onConfirm(); });
  expect(run.mock.calls.map(([row]) => row.id)).toEqual(["a", "b", "c"]);
  expect(notice()).toMatch(/^Eliminar: 2 de 3 completado\(s\)\. name-b: ./);
  expect(checked()).toEqual([false, false, true, false, false]);
  expect(done).toHaveBeenCalledOnce();
  await choose("bulk:delete");
  await act(async () => { await tree.root.findByType("confirm" as any).props.onConfirm(); });
  expect(run.mock.calls.slice(3).map(([row]) => row.id)).toEqual(["b"]);
});

it("skips the rows an action does not apply to and says so when none is left", async () => {
  const run = vi.fn(async () => ({ ok: true }));
  await act(async () => { tree = create(table(rows(), { bulkActions: [{ id: "enable", label: "Activar", applies: row => !row.on, run }] })); });
  await toggle(1);
  await choose("bulk:enable");
  expect(tree.root.findByType("confirm" as any).props.visible).toBe(false);
  expect(notice()).toBe("Esta acción no se aplica a las filas seleccionadas.");
  await toggle(2);
  await choose("bulk:enable");
  await act(async () => { await tree.root.findByType("confirm" as any).props.onConfirm(); });
  expect(run).toHaveBeenCalledOnce();
});

it("keeps page, selection and unchanged rows through a refresh", async () => {
  await act(async () => { tree = create(table(rows(), { pageSizeOptions: [2], pageSizeOverride: 2 })); });
  await act(async () => tree.root.findAll(node => node.type === ("Pressable" as any) && node.findAllByType("Text" as any).some(text => text.props.children === "Siguiente"))[0].props.onPress());
  await toggle(1);
  mocks.cell.mockClear();
  await act(async () => tree.update(table(rows().map(row => row.id === "d" ? { ...row, name: "nuevo" } : row), { pageSizeOptions: [2], pageSizeOverride: 2, loading: true })));
  expect(new Set(mocks.cell.mock.calls.map(([id]) => id))).toEqual(new Set(["d"]));
  expect(checked()).toEqual([false, true, false]);
  expect(tree.root.findAll(node => node.type === ("Text" as any) && node.props.children === "nuevo")).toHaveLength(1);
});

it("copies and exports only the selected rows and visible columns", async () => {
  await act(async () => { tree = create(table(rows())); });
  await toggle(2);
  await choose("copy"); await choose("csv");
  const cells = [["Nombre", "Estado"], ["name-b", "Pausado"]];
  expect(mocks.copy).toHaveBeenCalledWith(cells);
  expect(mocks.csv).toHaveBeenCalledWith("Sitios", cells);
});

it("lists the module actions in its menu while it is the main table", async () => {
  const store = createModuleActionsStore(), add = vi.fn();
  store.setActions([{ label: "Nuevo sitio", onPress: add }]);
  await act(async () => { tree = create(<ModuleActionsContext.Provider value={store}>{table(rows())}</ModuleActionsContext.Provider>); });
  await openMenu();
  expect(menu().actions.map((action: ServerRowAction) => action.label)).toContain("Nuevo sitio");
  await act(async () => menu().onSelect("module:0"));
  expect(add).toHaveBeenCalledOnce();
});

it("offers in each row only the actions that apply to it", async () => {
  await act(async () => { tree = create(table(rows().slice(0, 2), { rowActions: [{ id: "cancel", label: "Cancelar compilación", applies: (row: Row) => row.on }] })); });
  const triggers = tree.root.findAll(node => node.type === ("Pressable" as any) && String(node.props.accessibilityLabel).startsWith("Acciones: "));
  expect(triggers.map(node => node.props.accessibilityLabel)).toEqual(["Acciones: a"]);
});
