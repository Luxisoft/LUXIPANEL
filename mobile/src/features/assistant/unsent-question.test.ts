import { expect, it } from "vitest";
import { unsentQuestion } from "./unsent-question";
it("keeps the question, drops a cut module context and ignores voice chats", () => {
  expect(unsentQuestion("últimos logs (Contexto: estoy en LUXIPANEL, módulo NGINX. Consulta los datos…")).toBe("últimos logs");
  expect(unsentQuestion("¿Hola? (Contexto: LUXIPANEL)")).toBe("¿Hola? (Contexto: LUXIPANEL)");
  expect(unsentQuestion("Conversación por voz")).toBe("");
  expect(unsentQuestion()).toBe("");
});
