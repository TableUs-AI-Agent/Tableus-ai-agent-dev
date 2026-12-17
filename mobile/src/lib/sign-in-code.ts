const COOLDOWN = 30_000;

// Keep short-lived deadlines across Change email, Back and changes of address.
const deadlines = new Map<string, number>();

export function startCooldown(email: string, sentAt = Date.now()) {
  for (const [address, until] of deadlines) {
    if (until <= sentAt) deadlines.delete(address);
  }
  deadlines.set(email, sentAt + COOLDOWN);
}

export function cooldownSeconds(email: string, sentAt = 0) {
  const until = Math.max(deadlines.get(email) ?? 0, sentAt + COOLDOWN);
  return Math.max(0, Math.ceil((until - Date.now()) / 1000));
}

export function validCode(code: string) {
  return /^\d{6}$/.test(code);
}

export function sendError(failure: unknown) {
  const cause = failure as { code?: string; status?: number } | null;
  if (cause?.status === 429 || cause?.code === "over_email_send_rate_limit") {
    return "Too many code requests. Use your latest code or wait a minute before trying again.";
  }
  if (cause?.code === "email_address_invalid" || cause?.code === "validation_failed") {
    return "We couldn’t send a code to this address. Choose Change email to check it.";
  }
  return "We couldn’t send a new code. Enter a code you already have or check your connection and try again.";
}
