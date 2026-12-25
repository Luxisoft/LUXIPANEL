import { expect, it } from "vitest";
import { unsentQuestion } from "./unsent-question";

it("keeps the question and drops only a cut module context", () => {
  expect(unsentQuestion("dam eultimos logs de luxicha (Contexto: estoy en LUXIPANEL, módulo NGINX, sección Logs. Consulta los datos reales con t…")).toBe("dam eultimos logs de luxicha");
  expect(unsentQuestion("ログ （コンテキスト：LUXIPANEL")).toBe("ログ （コンテキスト：LUXIPANEL");
  expect(unsentQuestion("¿Hola? (Contexto: LUXIPANEL)")).toBe("¿Hola? (Contexto: LUXIPANEL)");
  expect(unsentQuestion('Resume "jmarin" (Jose W.) durante los ÚL…')).toBe('Resume "jmarin" (Jose W.) durante los ÚL…');
  expect(unsentQuestion("Conversación por voz")).toBe("");
  expect(unsentQuestion("ログを見せて（コンテキスト：LUXIPANEL の NGINX…")).toBe("ログを見せて");
  expect(unsentQuestion()).toBe("");
});
