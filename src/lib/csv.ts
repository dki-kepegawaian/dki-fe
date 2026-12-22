/** Satu sel CSV: dikutip, dan nilai berawalan = + - @ dinetralkan agar tidak dijalankan sebagai formula. */
export function selCsv(v: unknown): string {
  const s = String(v ?? '');
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
}
