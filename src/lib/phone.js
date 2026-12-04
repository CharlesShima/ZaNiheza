// Phone numbers in one format (the database does the same): 0788 123 456 -> +250788123456
export function normalizePhone(raw) {
  const t = String(raw || '').trim();
  if (!t) return '';
  const d = t.replace(/\D/g, '');
  if (!d) return '';
  if (t.startsWith('+')) return `+${d}`;
  if (d.startsWith('00')) return `+${d.slice(2)}`;
  if (d.startsWith('250') && d.length === 12) return `+${d}`;
  if (d.startsWith('0') && d.length === 10) return `+250${d.slice(1)}`;
  if (d.startsWith('7') && d.length === 9) return `+250${d}`;
  return `+${d}`;
}

export const phoneLooksRight = (p) => /^\+\d{8,15}$/.test(p);

// Database messages people can act on
export function friendlyError(err) {
  const m = err?.message || String(err || '');
  if (/profiles_phone_unique/.test(m)) return 'This phone number is already used by another ZaNiheza account. Sign in with that account, or contact muraho@zaniheza.com.';
  if (m.startsWith('DUPLICATE_HOST: ')) return m.replace('DUPLICATE_HOST: ', '');
  return m || 'Please try again.';
}
