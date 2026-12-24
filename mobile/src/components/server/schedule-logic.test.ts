import { expect, it } from "vitest";
import { emptySchedule, readSchedule, scheduleExpression } from "./schedule-logic";

it("writes the same expressions as the web builder", () => {
  expect(scheduleExpression(emptySchedule)).toBe("0 3 * * *");
  expect(scheduleExpression({ ...emptySchedule, frequency: "minutes", interval: "5", fromHour: "8", toHour: "18" })).toBe("*/5 8-18 * * *");
  expect(scheduleExpression({ ...emptySchedule, frequency: "minutes", fromHour: "0" })).toBe("*/15 * * * *");
  expect(scheduleExpression({ ...emptySchedule, frequency: "none" })).toBe("");
});
it.each([["*/5 8-18 * * *", "minutes"], ["30 * * * *", "hourly"], ["15 4 * * *", "daily"], ["0 3 * * 0", "weekly"], ["0 3 31 * *", "monthly"], ["0 3 1 1 *", "advanced"], ["0 3 * * 1-5", "advanced"], ["05 3 * * *", "advanced"], ["", "none"]])("opens %s as %s without changing it", (expression, frequency) => {
  const draft = readSchedule(expression);
  expect(draft.frequency).toBe(frequency);
  expect(scheduleExpression(draft)).toBe(expression);
});
