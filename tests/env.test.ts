import { describe, expect, it } from 'vitest'
import { windowsExecutableCandidates } from '../src/main/env'

const home = 'C:\\Users\\me'
const env = { PATH: 'C:\\Windows;"C:\\Users\\me\\AppData\\Roaming\\npm"', APPDATA: 'C:\\Users\\me\\AppData\\Roaming', LOCALAPPDATA: 'C:\\Users\\me\\AppData\\Local' }

describe('windowsExecutableCandidates', () => {
  it('looks for the native executable on PATH and behind npm launchers', () => {
    const claude = windowsExecutableCandidates('claude', undefined, env, home)
    expect(claude).toContain('C:\\Windows\\claude.exe')
    expect(claude).toContain('C:\\Users\\me\\.local\\bin\\claude.exe')
    expect(claude).toContain('C:\\Users\\me\\AppData\\Roaming\\npm\\node_modules\\@anthropic-ai\\claude-code\\bin\\claude.exe')

    const codex = windowsExecutableCandidates('codex', undefined, env, home)
    expect(codex).toContain(
      'C:\\Users\\me\\AppData\\Roaming\\npm\\node_modules\\@openai\\codex\\node_modules\\@openai\\codex-win32-x64\\vendor\\x86_64-pc-windows-msvc\\bin\\codex.exe',
    )
    expect(codex).toContain(
      'C:\\Users\\me\\AppData\\Roaming\\npm\\node_modules\\@openai\\codex-win32-arm64\\vendor\\aarch64-pc-windows-msvc\\bin\\codex.exe',
    )
  })

  it('uses a chosen .exe as is, follows a chosen npm .cmd, and ignores anything else', () => {
    expect(windowsExecutableCandidates('codex', 'D:\\tools\\codex.exe', env, home)).toEqual(['D:\\tools\\codex.exe'])
    expect(windowsExecutableCandidates('claude', 'D:\\npm\\claude.cmd', env, home)).toEqual([
      'D:\\npm\\node_modules\\@anthropic-ai\\claude-code\\bin\\claude.exe',
    ])
    expect(windowsExecutableCandidates('claude', 'claude.exe', env, home)).toEqual([])
    expect(windowsExecutableCandidates('claude', 'D:\\npm\\codex.cmd', env, home)).toEqual([])
  })
})
