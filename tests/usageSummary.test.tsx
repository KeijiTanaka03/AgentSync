import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { UsageSummaryAgent } from '../src/renderer/src/components/UsageSummary'
import { formatReset } from '../src/renderer/src/resetTime'

describe('sidebar usage', () => {
  it('shows both zero usage and the weekly window with accessible meters', () => {
    const html = renderToStaticMarkup(<UsageSummaryAgent id="claude" report={{ error: null, windows: [
      { label: '5時間', usedPercent: 0, resetsAt: null },
      { label: '週間', usedPercent: 92, resetsAt: new Date(2026, 10, 18, 13, 59).toISOString() },
    ] }} />)
    expect(html).toContain('aria-label="Claude 5時間"')
    expect(html).toContain('aria-valuenow="0"')
    expect(html).toContain('aria-valuenow="92"')
    expect(html).toContain('usage-high')
    expect(html).toContain('リセット: 11/18(')
    expect(html).toContain('13:59')
  })
  it('distinguishes unavailable data from zero and marks stale values', () => {
    const html = renderToStaticMarkup(<UsageSummaryAgent id="gpt" report={{ error: 'ログインが必要', windows: [] }} />)
    expect(html).toContain('取得できません')
    expect(html).toContain('ログインが必要')
    expect(html).not.toContain('0%')
    const stale = renderToStaticMarkup(<UsageSummaryAgent id="gpt" stale report={{ error: null, windows: [{ label: '5時間', usedPercent: 34, resetsAt: null }] }} />)
    expect(stale).toContain('34% *')
  })

  it('shows a reset time briefly: the time today, the weekday this week, the date after that', () => {
    const now = new Date(2026, 10, 17, 9, 0) // a Tuesday
    expect(formatReset(new Date(2026, 10, 17, 18, 59).toISOString(), true, now)).toBe('18:59')
    expect(formatReset(new Date(2026, 10, 19, 14, 0).toISOString(), true, now)).toBe('木 14:00')
    expect(formatReset(new Date(2026, 10, 23, 22, 29).toISOString(), true, now)).toBe('月 22:29')
    expect(formatReset(new Date(2026, 10, 30, 14, 0).toISOString(), true, now)).toBe('11/30')
    expect(formatReset(new Date(2026, 10, 19, 14, 0).toISOString(), false, now)).toBe('11/19(木) 14:00')
  })
})
