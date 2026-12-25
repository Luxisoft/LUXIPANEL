import React from "react";
import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ copy: vi.fn(async () => true), write: vi.fn(async () => {}), share: vi.fn(async () => {}), available: true }));
vi.mock("expo-clipboard", () => ({ setStringAsync: mocks.copy }));
vi.mock("expo-file-system/legacy", () => ({ cacheDirectory: "file:///cache/", writeAsStringAsync: mocks.write }));
vi.mock("expo-sharing", () => ({ isAvailableAsync: async () => mocks.available, shareAsync: mocks.share }));
import { cellText, copyCells, shareCsv, toCsv } from "./table-export";

beforeEach(() => { vi.clearAllMocks(); mocks.available = true; });

it("reads the visible text of a cell, including badges", () => {
  expect(cellText(React.createElement("View", null, React.createElement("Text", null, "Activo"), 3))).toBe("Activo 3");
  expect(cellText(React.createElement("Pill", { label: "Pausado" } as object))).toBe("Pausado");
  expect(cellText(null)).toBe("");
});

it("quotes separators and neutralises formulas without touching numbers", () => {
  expect(toCsv([["Nombre", "Valor"], ['a "b", c', "=HYPERLINK()"], ["-12.5", "+x"]])).toBe('\uFEFFNombre,Valor\r\n"a ""b"", c",\'=HYPERLINK()\r\n-12.5,\'+x');
});

it("copies tab separated rows and shares a named file", async () => {
  await copyCells([["a", "b\nc"], ["1", "2"]]);
  expect(mocks.copy).toHaveBeenCalledWith("a\tb c\n1\t2");
  await shareCsv("Cuentas de correo", [["a"]]);
  expect(mocks.write).toHaveBeenCalledWith(expect.stringMatching(/^file:\/\/\/cache\/cuentas-de-correo-\d{4}-\d\d-\d\d\.csv$/), "\uFEFFa");
  mocks.available = false;
  await expect(shareCsv("x", [["a"]])).rejects.toThrow();
  expect(mocks.share).toHaveBeenCalledOnce();
});
