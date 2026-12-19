/**
 * Phone comparison normalisation for application tracking:
 * "+20 100 000 0000", "00201000000000" and "01000000000" all become "01000000000".
 */
export function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith("0020")) return `0${digits.slice(4)}`;
  if (digits.startsWith("20") && digits.length === 12) return `0${digits.slice(2)}`;
  return digits;
}

export function phonesMatch(a: string, b: string): boolean {
  const left = normalizePhone(a);
  return left.length > 0 && left === normalizePhone(b);
}

/** Variants worth trying when looking up a Guardian by a freshly entered phone. */
export function phoneVariants(value: string): string[] {
  return Array.from(new Set([value.trim(), value.replace(/\s+/g, ""), normalizePhone(value)]));
}
