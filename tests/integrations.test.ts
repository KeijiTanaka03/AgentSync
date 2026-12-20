import { describe, expect, it } from 'vitest'
import { codexUsageWindows, parseClaudeConnections, parseClaudeReset, parseClaudeUsage, parseCodexConnections } from '../src/main/integrations'

describe('parseClaudeUsage', () => {
  it('reads the limit lines of /usage and skips the advice under them', () => {
    const text = `You are currently using your subscription to power your Claude Code usage

Current session: 85% used · resets Nov 17 at 6:59pm (Asia/Tokyo)
Current week (all models): 80% used · resets Nov 18 at 1:59pm (Asia/Tokyo)
Current week (Fable): 0% used · resets Nov 18 at 2pm (Asia/Tokyo)

Last 24h · 626 requests · 35 sessions
  99%  Stop sessions you no longer need · some ran 8 hours or more
`
    expect(parseClaudeUsage(text, new Date('2026-11-17T05:00:00Z'))).toEqual([
      { label: '5 時間枠', usedPercent: 85, resetsAt: '2026-11-17T09:59:00.000Z' },
      { label: '1 週間', usedPercent: 80, resetsAt: '2026-11-18T04:59:00.000Z' },
      { label: '1 週間（Fable）', usedPercent: 0, resetsAt: '2026-11-18T05:00:00.000Z' },
    ])
  })

  it('reads the newer lines that also tell how far into the window it is', () => {
    const text = `Current session: 12% used · 30m of 5h · resets Dec 20 at 7pm (Asia/Tokyo)
Current week (all models): 24% used · day 5 of 7 · resets Dec 23 at 2pm (Asia/Tokyo)
`
    expect(parseClaudeUsage(text, new Date('2026-12-20T05:00:00Z'))).toEqual([
      { label: '5 時間枠', usedPercent: 12, resetsAt: '2026-12-20T10:00:00.000Z' },
      { label: '1 週間', usedPercent: 24, resetsAt: '2026-12-23T05:00:00.000Z' },
    ])
  })

  it('reads the Windows output, with CRLF line ends and a comma before the time', () => {
    const text = 'Current session: 12% used · resets 7pm (Asia/Tokyo)\r\nCurrent week (all models): 24% used · resets Dec 23, 2pm (Asia/Tokyo)\r\n'
    expect(parseClaudeUsage(text, new Date('2026-12-20T05:00:00Z'))).toEqual([
      { label: '5 時間枠', usedPercent: 12, resetsAt: '2026-12-20T10:00:00.000Z' },
      { label: '1 週間', usedPercent: 24, resetsAt: '2026-12-23T05:00:00.000Z' },
    ])
  })

  it('reads a reset time given without a date as the next one, and a January date in December as next year', () => {
    const now = new Date('2026-12-31T12:00:00Z') // 21:00 in Tokyo
    expect(parseClaudeReset('11:30pm (Asia/Tokyo)', now)?.toISOString()).toBe('2026-12-31T14:30:00.000Z')
    expect(parseClaudeReset('8am (Asia/Tokyo)', now)?.toISOString()).toBe('2026-12-31T23:00:00.000Z') // tomorrow
    expect(parseClaudeReset('Jan 2 at 9am (Asia/Tokyo)', now)?.toISOString()).toBe('2027-01-02T00:00:00.000Z')
    expect(parseClaudeReset('Dec 31 at 9:00am (America/New_York)', now)?.toISOString()).toBe('2026-12-31T14:00:00.000Z')
    expect(parseClaudeReset('Jan 2, 9am (Asia/Tokyo)', now)?.toISOString()).toBe('2027-01-02T00:00:00.000Z') // Windows
    expect(parseClaudeReset('Jan 2, 2027, 9am (Asia/Tokyo)', now)?.toISOString()).toBe('2027-01-02T00:00:00.000Z')
    expect(parseClaudeReset('soon', now)).toBeNull()
  })

  it('finds nothing in unrelated text', () => {
    expect(parseClaudeUsage('Unknown command')).toEqual([])
  })
})

describe('codexUsageWindows', () => {
  const window = (usedPercent: number, windowDurationMins: number) => ({ usedPercent, windowDurationMins, resetsAt: null })

  it('names the 5-hour and weekly windows', () => {
    expect(codexUsageWindows({ rateLimits: { primary: window(12, 300), secondary: window(40, 10_080) } })).toEqual([
      { label: '5 時間枠', usedPercent: 12, resetsAt: null },
      { label: '1 週間', usedPercent: 40, resetsAt: null },
    ])
  })

  it('prefixes the limit name when there are several', () => {
    const labels = codexUsageWindows({
      rateLimitsByLimitId: {
        a: { limitName: 'codex', primary: window(1, 300), secondary: null },
        b: { limitName: 'spark', primary: window(2, 300), secondary: null },
      },
    }).map((w) => w.label)
    expect(labels).toEqual(['codex · 5 時間枠', 'spark · 5 時間枠'])
  })
})

describe('connections', () => {
  it('reads claude mcp list, marking the claude.ai connectors', () => {
    const text = `Checking MCP server health…

claude.ai Notion: https://mcp.notion.com/mcp - ✔ Connected
linear: https://mcp.linear.app/mcp (HTTP) - ! Needs authentication
local: node server.js - ✗ Failed to connect`
    expect(parseClaudeConnections(text)).toEqual([
      { name: 'claude.ai Notion', target: 'https://mcp.notion.com/mcp', status: 'connected', managedAtClaudeAi: true },
      { name: 'linear', target: 'https://mcp.linear.app/mcp (HTTP)', status: 'needs-auth', managedAtClaudeAi: false },
      { name: 'local', target: 'node server.js', status: 'failed', managedAtClaudeAi: false },
    ])
  })

  it('reads codex mcp list --json', () => {
    const json = JSON.stringify([
      { name: 'notion', enabled: true, transport: { type: 'streamable_http', url: 'https://mcp.notion.com/mcp' }, auth_status: 'o_auth' },
      { name: 'files', enabled: false, transport: { type: 'stdio', command: 'npx', args: ['server'] }, auth_status: 'unsupported' },
      { name: 'linear', enabled: true, transport: { url: 'https://mcp.linear.app/mcp' }, auth_status: 'not_logged_in' },
    ])
    expect(parseCodexConnections(json).map((c) => [c.name, c.target, c.status])).toEqual([
      ['notion', 'https://mcp.notion.com/mcp', 'connected'],
      ['files', 'npx server', 'disabled'],
      ['linear', 'https://mcp.linear.app/mcp', 'needs-auth'],
    ])
  })
})
