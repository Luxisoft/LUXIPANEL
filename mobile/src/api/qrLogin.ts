import { callServerApi } from "./serverApi";

export interface QrLoginRequest { requestId: string; origin: string; username: string; match: string; ip: string; browser: string; expiresAt: number }
export type QrLoginError = "expired" | "forbidden" | "disabled" | "connection";
type Result<T> = { ok: true; data: T } | { ok: false; error: QrLoginError };

/** Only the request id is taken from the code. Its address is never contacted:
 *  the app asks the server where it is already signed in. */
export function readLoginQr(text: string): string | null {
  const match = /^https?:\/\/[^/?#\s@]+\/login\?qr=([A-Za-z0-9_-]{43})$/.exec(text.trim());
  return match ? match[1]! : null;
}

async function send<T>(panelId: string, token: string, action: "inspect" | "approve" | "reject", requestId: string): Promise<Result<T>> {
  const response = await callServerApi<{ data?: T; code?: string }>(panelId, token, "POST", `/api/auth/qr/${action}`, { requestId }).catch(() => null);
  if (response?.ok) return { ok: true, data: (response.data as { data?: T } | undefined)?.data as T };
  const code = response?.code ?? "";
  if (code === "QR_LOGIN_FORBIDDEN") return { ok: false, error: "forbidden" };
  if (code === "QR_LOGIN_DISABLED") return { ok: false, error: "disabled" };
  return { ok: false, error: response?.status === 404 ? "expired" : "connection" };
}

export async function inspectQrLogin(panelId: string, token: string, requestId: string): Promise<Result<QrLoginRequest>> {
  const result = await send<Omit<QrLoginRequest, "requestId">>(panelId, token, "inspect", requestId);
  if (!result.ok) return result;
  return typeof result.data?.match === "string" ? { ok: true, data: { ...result.data, requestId } } : { ok: false, error: "connection" };
}
export const answerQrLogin = (panelId: string, token: string, requestId: string, approve: boolean) =>
  send<undefined>(panelId, token, approve ? "approve" : "reject", requestId);
