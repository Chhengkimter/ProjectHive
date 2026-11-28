/**
 * Returns today's date in local time formatted as YYYY-MM-DD,
 * suitable for HTML `<input type="date" min="..." />` and string comparisons.
 */
export function getTodayDateString(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Returns tomorrow's date in local time formatted as YYYY-MM-DD.
 */
export function getTomorrowDateString(): string {
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const year = tomorrow.getFullYear()
  const month = String(tomorrow.getMonth() + 1).padStart(2, '0')
  const day = String(tomorrow.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Checks whether a YYYY-MM-DD date string is strictly before today in local time.
 */
export function isPastDate(dateStr: string): boolean {
  if (!dateStr) return false
  return dateStr < getTodayDateString()
}
