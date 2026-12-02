export function toTelHref(phone: string): string {
  return `tel:${phone.replace(/\s+/g, '')}`;
}

export function toWhatsAppHref(phone: string, message?: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  const normalized = digits.startsWith('0') ? `213${digits.slice(1)}` : digits;
  const base = `https://wa.me/${normalized}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function isValidAlgerianPhoneInput(input: string): boolean {
  const cleaned = input.replace(/[\s\-().]/g, '');
  return /^(?:\+213|00213|0)([567]\d{8})$/.test(cleaned);
}
