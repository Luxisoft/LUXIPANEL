export type ScheduleDraft = {
  frequency: "none" | "minutes" | "hourly" | "daily" | "weekly" | "monthly" | "advanced";
  interval: string; fromHour: string; toHour: string; minute: string; hour: number; minuteOfDay: number; weekday: string; day: string; expression: string;
};
export const emptySchedule: ScheduleDraft = { frequency: "daily", interval: "15", fromHour: "", toHour: "", minute: "0", hour: 3, minuteOfDay: 0, weekday: "1", day: "1", expression: "" };

/** Same expressions as the web builder (`cron/schedule-builder.ts`). */
export function scheduleExpression(draft: ScheduleDraft): string {
  const { frequency, hour, minuteOfDay } = draft;
  if (frequency === "none") return "";
  if (frequency === "minutes") {
    let hours = "*";
    if (draft.fromHour.trim()) {
      const from = Math.max(0, Math.min(23, parseInt(draft.fromHour, 10) || 0));
      const parsed = draft.toHour.trim() ? parseInt(draft.toHour, 10) : 23;
      const to = Math.max(from, Math.min(23, Number.isNaN(parsed) ? 23 : parsed));
      hours = from === 0 && to === 23 ? "*" : `${from}-${to}`;
    }
    return `*/${draft.interval || "15"} ${hours} * * *`;
  }
  if (frequency === "hourly") return `${draft.minute || "0"} * * * *`;
  if (frequency === "daily") return `${minuteOfDay} ${hour} * * *`;
  if (frequency === "weekly") return `${minuteOfDay} ${hour} * * ${draft.weekday}`;
  if (frequency === "monthly") return `${minuteOfDay} ${hour} ${draft.day || "1"} * *`;
  return draft.expression.trim();
}

/** Opens a saved expression in the simplest form that writes it back unchanged. */
export function readSchedule(expression: string | null | undefined): ScheduleDraft {
  const text = (expression ?? "").trim();
  if (!text) return { ...emptySchedule, frequency: "none" };
  const [minute = "", hour = "", day = "", month = "", weekday = ""] = text.split(/\s+/);
  const plain = (value: string) => /^\d+$/.test(value);
  const at = { hour: Number(hour), minuteOfDay: Number(minute) };
  const guesses: ScheduleDraft[] = [];
  const range = /^(\d+)-(\d+)$/.exec(hour);
  if (/^\*\/\d+$/.test(minute)) guesses.push({ ...emptySchedule, frequency: "minutes", interval: minute.slice(2), fromHour: range?.[1] ?? "", toHour: range?.[2] ?? "" });
  if (plain(minute)) guesses.push({ ...emptySchedule, frequency: "hourly", minute });
  if (plain(minute) && plain(hour) && month === "*") {
    guesses.push({ ...emptySchedule, ...at, frequency: "daily" });
    if (plain(weekday)) guesses.push({ ...emptySchedule, ...at, frequency: "weekly", weekday });
    if (plain(day)) guesses.push({ ...emptySchedule, ...at, frequency: "monthly", day });
  }
  return guesses.find(guess => scheduleExpression(guess) === text) ?? { ...emptySchedule, frequency: "advanced", expression: text };
}
