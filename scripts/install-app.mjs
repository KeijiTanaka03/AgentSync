import { spawn, spawnSync } from 'node:child_process'
import { closeSync, existsSync, mkdtempSync, openSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(import.meta.url)
const cwd = fileURLToPath(new URL('..', import.meta.url))
const env = { ...process.env }
for (const key of Object.keys(env)) {
  if (key.toUpperCase() === 'ELECTRON_RUN_AS_NODE') delete env[key]
}

function run(command, args, capture = false) {
  const result = spawnSync(command, args, {
    cwd, env, encoding: 'utf8', stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
  })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${command}: ${result.status ?? result.signal}`)
  return result.stdout
}

function windowsAgentProcesses(quit = false) {
  return run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `
    $ErrorActionPreference = 'Stop'
    $session = (Get-Process -Id $PID).SessionId
    $apps = @(Get-Process -Name AgentSync -ErrorAction SilentlyContinue |
      Where-Object { $_.SessionId -eq $session })
    ${quit ? `
      foreach ($app in $apps) {
        if (!$app.HasExited) { [void]$app.CloseMainWindow() }
      }
      if ($apps.Count -gt 0) { $apps | Wait-Process -Timeout 15 }
    ` : '$apps | Select-Object -ExpandProperty Id'}
  `], true).trim()
}

function installWindows() {
  const replacing = process.argv[2] === '--replace'
  if (!replacing) run(process.execPath, [process.env.npm_execpath, 'run', 'dist:win'])

  const { version } = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'))
  const installer = join(cwd, 'release', `AgentSync-Setup-${version}.exe`)
  if (!existsSync(installer)) throw new Error(`インストーラーが見つかりません: ${installer}`)

  if (!replacing && windowsAgentProcesses()) {
    const logPath = join(mkdtempSync(join(tmpdir(), 'agentsync-update-')), 'update.log')
    const log = openSync(logPath, 'a')
    const child = spawn(process.execPath, [script, '--replace'], {
      cwd, env, detached: true, windowsHide: true, stdio: ['ignore', log, log],
    })
    closeSync(log)
    child.once('spawn', () => {
      console.log(`AgentSync を再起動して更新します。ログ: ${logPath}`)
      child.unref()
    })
    child.once('error', reportError)
    return
  }

  if (replacing) windowsAgentProcesses(true)
  run(installer, ['/S', '--force-run'])
  console.log('AgentSync をインストールしました。')
}

function reportError(error) {
  console.error(error.message)
  process.exitCode = 1
}

try {
  if (process.platform === 'win32') installWindows()
  else if (process.platform === 'darwin') run('sh', [join(cwd, 'scripts', 'install-app.sh')])
  else throw new Error('macOS または Windows で実行してください。')
} catch (error) {
  reportError(error)
}
