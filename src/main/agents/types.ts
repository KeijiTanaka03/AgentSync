import type { AgentActivity, AgentChoices, AgentId, AgentQuestion, ApprovalEntry, ApprovalMode, FileAttachment, QuestionAnswers, TokenUsage, ToolLogEntry } from '../../shared/types'

/**
 * What an agent may do on this turn. In every case the CLI keeps its own abilities (web search, the
 * connectors set up in it such as Notion).
 * - `chat`: a conversation without a project, in an empty folder. Everything goes ahead, as in auto.
 * - `read`: read and search the project, change nothing.
 * - `write`: also edit files and run commands, with the user's approval unless `approval` is `auto`.
 */
export type Access = 'chat' | 'read' | 'write'

/** Whether everything the agent does on this turn goes ahead without asking the user. */
export function approvesAll(access: Access, approval: ApprovalMode): boolean {
  return access === 'chat' || (access === 'write' && approval === 'auto')
}

/** What an adapter asks the user to allow. */
export type ApprovalRequest = Pick<ApprovalEntry, 'kind' | 'title' | 'detail'>

export type AgentAttachment = Pick<FileAttachment, 'name' | 'size' | 'mediaType'> & { path: string }

export interface AgentRunRequest {
  /** Text sent to the agent for this turn. */
  prompt: string
  /** Hands the adapter's way to add a message to the turn in progress (text, and images). */
  onSteer?(steer: (text: string, attachments?: AgentAttachment[]) => Promise<boolean>): void
  attachments?: AgentAttachment[]
  systemPrompt: string
  /** CLI session (Claude) or thread (Codex) to continue. Null starts a new one. */
  sessionId: string | null
  cwd: string
  /** Null only when the recommended one could not be read: the CLI's recommended model if it can be named, else its own pick. */
  model: string | null
  /** Reasoning effort (e.g. `low`). Null likewise, or for a model with none to choose. */
  effort: string | null
  access: Access
  /** For `write` access. */
  approval: ApprovalMode
  signal: AbortSignal
  /** Called as soon as the CLI reports the session/thread ID. */
  onSession(sessionId: string): void
  onModel(model: string): void
  /** Called with each chunk of streamed reply text. */
  onText(delta: string): void
  /** The model usage reported for this reply by the CLI, including its tool-call rounds. */
  onUsage?(usage: TokenUsage): void
  /**
   * Called when the agent starts thinking, searching or using a tool.
   * (Writing is known from `onText`, so adapters need not report it.)
   */
  onActivity(activity: AgentActivity): void
  /** A step the agent took (read, edit, command, …), first as running, then finished. */
  onTool(tool: ToolLogEntry): void
  /** Asks the user before an edit or a command; resolves with their answer. */
  requestApproval(request: ApprovalRequest): Promise<'allow' | 'deny'>
  /** Shows the agent's questions to the user, even in auto; resolves with the answers, or null if skipped. */
  askUser(questions: AgentQuestion[]): Promise<QuestionAnswers | null>
}

export interface AgentRunResult {
  /** The full reply text. */
  text: string
  status: 'done' | 'stopped'
}

/** One AI participant backed by a CLI. Errors are thrown as `Error` with a message fit to show the user. */
export interface AgentAdapter {
  readonly id: AgentId
  run(request: AgentRunRequest): Promise<AgentRunResult>
  /** What can be chosen for this agent with the given model (null: the recommended model). */
  choices(model: string | null): Promise<AgentChoices>
  dispose(): void
}
