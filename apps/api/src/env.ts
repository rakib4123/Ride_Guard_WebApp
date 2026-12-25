/** Parses an env var as a number, falling back to `fallback` for missing, empty, or non-numeric values. */
export function parseEnvNumber(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return raw !== undefined && raw !== '' && Number.isFinite(n) ? n : fallback;
}
