const time = (date: Date) => date.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })
const weekday = (date: Date) => date.toLocaleDateString('ja-JP', { weekday: 'short' })

/**
 * When a usage window resets. Today: 「18:59」. Otherwise 「11/18(火) 13:59」, or in the sidebar 「火 13:59」
 * within the coming 7 days (so a weekly window always shows its day and time) and 「11/18」 beyond that.
 */
export function formatReset(iso: string, compact = false, now = new Date()): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  if (date.toDateString() === now.toDateString()) return time(date)
  if (!compact) return `${date.getMonth() + 1}/${date.getDate()}(${weekday(date)}) ${time(date)}`
  return date.getTime() - now.getTime() <= 7 * 86_400_000 ? `${weekday(date)} ${time(date)}` : `${date.getMonth() + 1}/${date.getDate()}`
}
