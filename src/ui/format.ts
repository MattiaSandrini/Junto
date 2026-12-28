export function fmt(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return '0'
  const r = Number(value.toFixed(digits))
  return String(r)
}
