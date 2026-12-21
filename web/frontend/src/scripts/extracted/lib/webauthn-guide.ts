import { openConfirm } from "/scripts/extracted/lib/confirm.js";

export interface PlatformGuideStrings {
  title: string;
  body: string;
  /** OK button: proceed to the browser's native WebAuthn prompt. */
  continueText: string;
  /** Cancel button: abort registration. */
  cancelText: string;
}

/**
 * Decides whether passkey registration should proceed, guiding the user first
 * when this device has no built-in (platform) authenticator.
 *
 * On Windows (Windows Hello), macOS/iOS (Touch/Face ID) and Android the browser
 * has a platform authenticator, so `navigator.credentials.create()` can create
 * a passkey directly — we return `true` immediately and never interrupt.
 *
 * On Linux (e.g. Kali) there is no platform authenticator, so the browser can
 * only offer roaming authenticators and shows a bare "insert your security key"
 * prompt. We detect that case and show a guidance dialog explaining the real
 * options (use a phone over Bluetooth/QR, a password manager with passkeys, or
 * a hardware security key) before the raw prompt appears. The returned boolean
 * is the user's choice: `true` to continue to the browser prompt, `false` to
 * abort.
 *
 * Detection is best-effort: if `PublicKeyCredential` or the availability check
 * is missing or throws, we proceed without interrupting the existing flow.
 */
export async function ensurePlatformAuthenticatorOrGuide(
  strings: PlatformGuideStrings,
): Promise<boolean> {
  let hasPlatformAuthenticator = true;
  try {
    const pk = (globalThis as unknown as { PublicKeyCredential?: any }).PublicKeyCredential;
    if (pk && typeof pk.isUserVerifyingPlatformAuthenticatorAvailable === "function") {
      hasPlatformAuthenticator = await pk.isUserVerifyingPlatformAuthenticatorAvailable();
    }
  } catch {
    // Be tolerant: never block the existing registration flow on a detection error.
    return true;
  }

  if (hasPlatformAuthenticator) return true;

  return openConfirm(strings.body, {
    title: strings.title,
    confirmText: strings.continueText,
    cancelText: strings.cancelText,
  });
}
