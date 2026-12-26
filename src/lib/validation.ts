const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

export function isValidEmail(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.trim().length <= 254 &&
    EMAIL_REGEX.test(value.trim())
  );
}

export function isValidTotpCode(value: unknown): value is string {
  return typeof value === "string" && /^\d{6}$/.test(value.trim());
}

export function isValidEmailOtpCode(value: unknown): value is string {
  return typeof value === "string" && /^\d{6,8}$/.test(value.trim());
}

export function isSafeCssValueNoGradients(value: unknown): boolean {
  if (value === undefined || value === null || value === "") return true;
  if (typeof value !== "string") return false;
  if (value.length > 240) return false;

  const lower = value.toLowerCase();
  if (
    lower.includes("url(") ||
    lower.includes("expression(") ||
    lower.includes("linear-gradient(") ||
    lower.includes("radial-gradient(") ||
    lower.includes("conic-gradient(") ||
    /[;{}<>\\]/.test(value)
  ) {
    return false;
  }
  return true;
}

export function parseClickPayload(
  raw: unknown
): { ok: true; linkId: string } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Invalid JSON payload." };
  }
  const candidate = (raw as { linkId?: unknown }).linkId;
  if (!isValidUuid(candidate)) {
    return { ok: false, error: "Invalid linkId." };
  }
  return { ok: true, linkId: candidate.trim() };
}
