const ALGERIAN_PHONE_REGEX = /^(?:\+213|00213|0)([567]\d{8})$/;

/**
 * Validates and normalizes an Algerian mobile phone number to E.164 (+213XXXXXXXXX).
 * Accepts 05/06/07 + 8 digits, or +213/00213 + 5/6/7 + 8 digits (ignoring spaces, dashes, dots).
 */
export function normalizeAlgerianPhone(input: string): string | null {
  const cleaned = input.replace(/[\s\-().]/g, '');
  const match = ALGERIAN_PHONE_REGEX.exec(cleaned);
  if (!match) {
    return null;
  }
  return `+213${match[1]}`;
}

export function isValidAlgerianPhone(input: string): boolean {
  return normalizeAlgerianPhone(input) !== null;
}
