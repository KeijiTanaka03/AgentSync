import { describe, expect, it } from 'vitest'
import { ClaudeAdapter } from '../src/main/agents/claude'
import { codexPolicy, connectorOverrides } from '../src/main/agents/codex'
import { GROUP_CHAT_PROMPT, turnNote } from '../src/main/chat/prompt'
import { parseApprovalMode } from '../src/shared/validate'
import { parseConversation } from '../src/main/store/conversationStore'

const base = { systemPrompt: 'SYS', model: null, effort: null, sessionId: null, approval: 'auto' as const }
describe('persistent always-allow mode', () => {
  it('uses full permissions in both CLIs for write turns', () => {
    expect(turnNote('write', 'auto')).toContain('without approval (auto), outside the folder too')
    // Claude stays in manual mode and is allowed by the host, so switching auto keeps the same process and cache.
    expect(ClaudeAdapter.buildArgs({ ...base, access: 'write' })).toEqual(ClaudeAdapter.buildArgs({ ...base, access: 'write', approval: 'ask' }))
    expect(GROUP_CHAT_PROMPT).not.toContain('auto')
    expect(codexPolicy('write', 'auto')).toEqual({ sandbox: 'danger-full-access', approvalPolicy: 'never', approvalsReviewer: 'user', sandboxPolicy: { type: 'dangerFullAccess' } })
    expect(connectorOverrides(['notion'], true)).toEqual({ 'mcp_servers.notion.default_tools_approval_mode': 'approve' })
    expect(connectorOverrides(['notion'])).toEqual({ 'mcp_servers.notion.default_tools_approval_mode': 'prompt' })
  })
  it('keeps reviewers and group conversations read-only', () => {
    expect(ClaudeAdapter.buildArgs({ ...base, access: 'read' }).join(' ')).toContain('--permission-mode manual')
    expect(codexPolicy('read', 'auto').sandbox).toBe('read-only')
  })
  it('runs chats (no project) as auto, whatever the mode', () => {
    expect(codexPolicy('chat', 'ask')).toEqual(codexPolicy('write', 'auto'))
  })
  it('accepts and reloads the choice, while unknown values remain ask', () => {
    expect(parseApprovalMode('auto')).toBe('auto')
    expect(parseConversation({ version: 1, approvalMode: 'always', kind: 'code', workdir: '/work/app' }, 'a').approvalMode).toBe('auto')
    expect(parseConversation({ version: 1, approvalMode: 'unknown' }, 'a').approvalMode).toBe('ask')
  })
})
