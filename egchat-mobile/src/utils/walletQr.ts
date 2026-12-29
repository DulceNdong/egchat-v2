/** Payloads QR de monedero — paridad con App.tsx (web) */

export function buildReceiveQr(userId: string): string {
  return `egchat://pay/${encodeURIComponent(userId)}`;
}

export function buildPayQr(userId: string, amount?: string, concept?: string): string {
  const params = new URLSearchParams();
  if (amount?.trim()) params.set('amount', amount.trim());
  if (concept?.trim()) params.set('concept', concept.trim());
  const qs = params.toString();
  return qs ? `egchat://pay?to=${encodeURIComponent(userId)}&${qs}` : buildReceiveQr(userId);
}

export interface ParsedPayQr {
  userId: string;
  amount?: string;
  concept?: string;
}

export function parseQrAmount(amount: string): number | null {
  if (typeof amount !== 'string' || !/^[0-9]+(?:\.[0-9]{1,2})?$/.test(amount)) return null;
  const value = Number(amount);
  return Number.isFinite(value) && value > 0 && value <= Number.MAX_SAFE_INTEGER / 100 ? value : null;
}

export function parseEgchatPayQr(raw: string): ParsedPayQr | null {
  if (typeof raw !== 'string' || raw.length > 8192) return null;
  const text = raw.trim();
  if (/[\s\\]/.test(text)) return null;
  try {
    const receive = text.match(/^egchat:\/\/pay\/([^/?#]+)$/);
    if (receive) {
      const userId = decodeURIComponent(receive[1]);
      return /^[a-zA-Z0-9_-]{1,128}$/.test(userId) ? { userId } : null;
    }
    const pay = text.match(/^egchat:\/\/pay\?([^#]+)$/);
    if (!pay) return null;
    decodeURIComponent(pay[1].replace(/\+/g, ' '));
    const params = new URLSearchParams(pay[1]);
    const seen = new Set<string>();
    let valid = true;
    params.forEach((_, key) => {
      if (!['to', 'amount', 'concept'].includes(key) || seen.has(key)) valid = false;
      seen.add(key);
    });
    const userId = params.get('to');
    const amount = params.get('amount') ?? undefined;
    const concept = params.get('concept') ?? undefined;
    if (!valid || !userId || !/^[a-zA-Z0-9_-]{1,128}$/.test(userId)) return null;
    if (amount === undefined && concept === undefined) return null;
    if (amount !== undefined && parseQrAmount(amount) === null) return null;
    if (concept !== undefined && (!concept.trim() || concept.length > 500 || /[\u0000-\u001f\u007f]/.test(concept))) return null;
    return { userId, amount, concept };
  } catch {
    return null;
  }
}
