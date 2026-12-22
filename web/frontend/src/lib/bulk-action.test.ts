import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ confirm: vi.fn(), toast: vi.fn(), scope: "A" }));
vi.mock("./confirm", () => ({ openConfirm: mocks.confirm }));
vi.mock("./toast", () => ({ showToast: mocks.toast }));
vi.mock("./api-client", () => ({ resolveTargetScope: () => mocks.scope, scopeHeaders: () => ({}) }));
import { runBulkAction } from "./bulk-action";
import components from "@/i18n/es/components";

const rows = [{ id: 1 }, { id: 2 }, { id: 3 }];
const detail = (extra = {}) => ({ tableId: "t", actionId: "delete", rows, label: "Eliminar", danger: true, messages: components.dataTable, keepSelected: vi.fn(), ...extra });
beforeEach(() => { vi.clearAllMocks(); mocks.scope = "A"; mocks.confirm.mockResolvedValue(true); });

it("confirms once, runs in series and refreshes once", async () => {
  let active = 0, peak = 0;
  const request = vi.fn(async () => { peak = Math.max(peak, ++active); await Promise.resolve(); active--; return { ok: true }; });
  const reload = vi.fn(), d = detail();
  await runBulkAction(d, { name: (row) => `#${row.id}`, request, reload });
  expect(mocks.confirm).toHaveBeenCalledOnce();
  expect(mocks.confirm.mock.calls[0]![0]).toContain("#1, #2, #3");
  expect([request.mock.calls.length, peak, reload.mock.calls.length]).toEqual([3, 1, 1]);
  expect(d.keepSelected).toHaveBeenCalledWith([]);
  expect(mocks.toast).toHaveBeenCalledWith("Eliminar: 3 de 3 completado(s).", true);
});

it("keeps failed rows selected, reports the reason and continues", async () => {
  const d = detail(), reload = vi.fn();
  await runBulkAction(d, { name: (row) => `#${row.id}`, reload, request: async (row) => {
    if (row.id === 2) throw new Error("ocupado");
    return { ok: true };
  } });
  expect(d.keepSelected).toHaveBeenCalledWith([rows[1]]);
  expect(mocks.toast).toHaveBeenCalledWith("Eliminar: 2 de 3 completado(s). #2: ocupado", false);
  expect(reload).toHaveBeenCalledOnce();
});

it("does nothing when cancelled or when no row applies", async () => {
  const request = vi.fn(), reload = vi.fn();
  mocks.confirm.mockResolvedValue(false);
  await runBulkAction(detail(), { name: String, request, reload });
  await runBulkAction(detail(), { name: String, request, reload, applies: () => false });
  expect(mocks.confirm).toHaveBeenCalledOnce();
  expect(request).not.toHaveBeenCalled();
  expect(reload).not.toHaveBeenCalled();
});

it("stops when the user switches server", async () => {
  const request = vi.fn(async () => { mocks.scope = "B"; return { ok: true }; }), reload = vi.fn();
  await runBulkAction(detail(), { name: String, request, reload });
  expect(request).toHaveBeenCalledOnce();
  expect(reload).not.toHaveBeenCalled();
});

it("ignores a second run of the same table", async () => {
  let release!: (value: boolean) => void;
  mocks.confirm.mockReturnValueOnce(new Promise((resolve) => { release = resolve; }));
  const request = vi.fn(async () => ({ ok: true }));
  const first = runBulkAction(detail(), { name: String, request, reload: () => {} });
  await runBulkAction(detail(), { name: String, request, reload: () => {} });
  release(true); await first;
  expect(request).toHaveBeenCalledTimes(3);
});
