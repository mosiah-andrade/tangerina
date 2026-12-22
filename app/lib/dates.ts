/**
 * Returns a local calendar date in the ISO format expected by date inputs.
 * Avoids relying on locale-specific output from Intl.DateTimeFormat.
 */
export function formatLocalDateISO(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}
