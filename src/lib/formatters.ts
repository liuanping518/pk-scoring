import { format, formatDistanceToNow, isToday, isYesterday } from 'date-fns'
import { zhCN } from 'date-fns/locale'

export function formatDate(date: string | Date, pattern = 'yyyy-MM-dd'): string {
  return format(new Date(date), pattern, { locale: zhCN })
}

export function formatDateTime(date: string | Date): string {
  return format(new Date(date), 'yyyy-MM-dd HH:mm', { locale: zhCN })
}

export function formatRelativeTime(date: string | Date): string {
  return formatDistanceToNow(new Date(date), { addSuffix: true, locale: zhCN })
}

export function formatDateLabel(date: string | Date): string {
  const d = new Date(date)
  if (isToday(d)) return '今天'
  if (isYesterday(d)) return '昨天'
  return format(d, 'M月d日', { locale: zhCN })
}

export function formatScore(value: number): string {
  if (value > 0) return `+${value.toLocaleString()}`
  return value.toLocaleString()
}

export function formatScoreWithSign(value: number): string {
  if (value > 0) return `+${value.toLocaleString()}`
  if (value === 0) return '0'
  return `-${Math.abs(value).toLocaleString()}`
}

export function formatDaysRange(from: string | Date, to: string | Date): string {
  const fromStr = formatDate(from, 'M月d日')
  const toStr = formatDate(to, 'M月d日')
  if (fromStr === toStr) return fromStr
  return `${fromStr} - ${toStr}`
}
