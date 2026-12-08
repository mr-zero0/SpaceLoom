// Single-command local launcher for SideraDeck: ensures dependencies, .dev.vars, core assets,
// and dist/ exist, selects Workers AI when signed into Wrangler (falling back to --no-ai),
// starts the Pages Functions API (:8788) and Vite dev server (:5173), and opens the browser.
//
//   npm start / start.bat         launch :8788 + :5173 and open http://localhost:5173/
//   node scripts/dev.mjs --host   also expose Vite on LAN (--host) for phone testing
//   node scripts/dev.mjs --no-ai  force `npm run dev:api` (skip Workers AI binding)
//   node scripts/dev.mjs --build  force `npm run build` before starting
//   node scripts/dev.mjs --no-open  do not auto-open the browser
import { spawn, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, readFileSync, statSync } from 'node:fs'
import { createConnection } from 'node:net'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const WIN = process.platform === 'win32'
const API_PORT = 8788
const WEB_PORT = 5173
const READY_TIMEOUT_MS = 60_000
const POLL_MS = 250

const flags = new Set(process.argv.slice(2))
if (flags.has('--help') || flags.has('-h')) {
  console.log(
    [
      'Usage: npm start [-- options]  |  node scripts/dev.mjs [options]  |  start.bat [options]',
      '',
      'Automatically installs missing dependencies, creates .dev.vars from .dev.vars.example,',
      'fetches missing core textures/stars/spacecraft data, builds dist/ if missing, and falls',
      'back to `npm run dev:api` if Wrangler is not signed in.',
      '',
      'Options:',
      '  --build    Rebuild dist/ before starting the API server',
      '  --host     Expose Vite on LAN (--host) for phone testing',
      '  --no-ai    Run `npm run dev:api` instead of `npm run dev:api:ai`',
      '  --no-open  Do not open http://localhost:5173/ automatically',
    ].join('\n'),
  )
  process.exit(0)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const spawnArgs = (bin, args) => (WIN ? ['cmd', ['/d', '/s', '/c', bin, ...args]] : [bin, args])

function runSync(bin, args, opts = { cwd: ROOT, stdio: 'inherit' }) {
  const [cmd, cmdArgs] = spawnArgs(bin, args)
  return spawnSync(cmd, cmdArgs, opts)
}

function runNpmSync(npmArgs) {
  const res = runSync('npm', npmArgs)
  if (res.status !== 0) process.exit(res.status ?? 1)
}

function hasAsset(publicSubPath) {
  const full = join(ROOT, 'public', publicSubPath)
  return existsSync(full) && statSync(full).size > 0
}

const readJson = (relPath) => JSON.parse(readFileSync(join(ROOT, relPath), 'utf8'))

function bootstrap() {
  if (!existsSync(join(ROOT, 'node_modules'))) {
    console.log('[setup] Installing npm dependencies ...')
    runNpmSync(['install'])
  }

  const devVars = join(ROOT, '.dev.vars')
  const devVarsExample = join(ROOT, '.dev.vars.example')
  if (!existsSync(devVars) && existsSync(devVarsExample)) {
    copyFileSync(devVarsExample, devVars)
    console.log('[setup] Created .dev.vars from .dev.vars.example. Add your free API keys there for live AI & NASA gallery.')
  }

  const registry = readJson('config/celestial-registry.json')
  const scene = readJson('config/scene-config.json')
  const spacecraft = readJson('config/spacecraft.json')
  const coreTextures = registry.bodies
    .flatMap((b) => [b.render.albedoMap, b.render.nightMap, b.render.clouds?.map, b.render.ring?.map])
    .filter(Boolean)
  const craftModels = spacecraft.craft.filter((c) => c.model).map((c) => c.model.path)

  const dataSteps = [
    { label: 'textures', script: 'data:textures', needed: coreTextures.some((p) => !hasAsset(p)) },
    { label: 'star catalog', script: 'data:stars', needed: !hasAsset(scene.starfield.dataUrl) },
    { label: 'spacecraft trajectories', script: 'data:spacecraft', needed: !hasAsset(spacecraft.dataUrl) },
    { label: 'spacecraft models', script: 'data:models', needed: craftModels.some((p) => !hasAsset(p)) },
  ]
  for (const step of dataSteps) {
    if (!step.needed) continue
    console.log(`[setup] Fetching ${step.label} (${step.script}) ...`)
    runNpmSync(['run', step.script])
  }

  if (flags.has('--build') || !existsSync(join(ROOT, 'dist', 'index.html'))) {
    console.log('[build] Building dist/ ...')
    runNpmSync(['run', 'build'])
  }
}

function hasWranglerAuth() {
  const wranglerJs = join(ROOT, 'node_modules', 'wrangler', 'bin', 'wrangler.js')
  if (!existsSync(wranglerJs)) return false
  const res = spawnSync(process.execPath, [wranglerJs, 'whoami', '--json'], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'ignore'],
    encoding: 'utf8',
  })
  if (res.status !== 0) return false
  try {
    const raw = res.stdout?.trim()
    return Boolean(raw && JSON.parse(raw).loggedIn)
  } catch {
    return false
  }
}

function resolveApiScript() {
  if (flags.has('--no-ai')) return 'dev:api'
  if (hasWranglerAuth()) return 'dev:api:ai'
  console.log('[api] Wrangler is not signed in; using `npm run dev:api` without Workers AI (run `npx wrangler login` to enable it).')
  return 'dev:api'
}

function probeHost(host, port) {
  return new Promise((resolve) => {
    const sock = createConnection({ host, port })
    sock.once('connect', () => {
      sock.destroy()
      resolve(true)
    })
    sock.once('error', () => {
      sock.destroy()
      resolve(false)
    })
  })
}

async function isPortOpen(port) {
  return (await probeHost('127.0.0.1', port)) || (await probeHost('::1', port))
}

async function waitForPort(port, label, isAlive) {
  const deadline = Date.now() + READY_TIMEOUT_MS
  while (Date.now() < deadline) {
    if (!isAlive()) throw new Error(`${label} exited before listening on :${port}`)
    if (await isPortOpen(port)) return
    await sleep(POLL_MS)
  }
  throw new Error(`Timed out waiting for ${label} on :${port}`)
}

function prefixPipe(stream, tag, out) {
  let buf = ''
  stream.setEncoding('utf8')
  stream.on('data', (chunk) => {
    buf += chunk
    const lines = buf.split(/\r?\n/)
    buf = lines.pop() ?? ''
    for (const line of lines) out.write(`[${tag}] ${line}\n`)
  })
  stream.on('end', () => {
    if (buf) out.write(`[${tag}] ${buf}\n`)
  })
}

function killTree(child) {
  if (!child.pid || child.exitCode !== null || child.signalCode !== null) return
  if (WIN) {
    spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  } else {
    child.kill('SIGTERM')
  }
}

function openBrowser(url) {
  const cmd = WIN ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]]
  spawn(cmd[0], cmd[1], { stdio: 'ignore', detached: true }).unref()
}

bootstrap()

if (await isPortOpen(API_PORT)) {
  console.error(`[api] Port ${API_PORT} is already in use. Stop the existing server first.`)
  process.exit(1)
}
if (await isPortOpen(WEB_PORT)) {
  console.error(`[web] Port ${WEB_PORT} is already in use. Stop the existing server first.`)
  process.exit(1)
}

const children = new Set()
let shuttingDown = false
const shutdown = (code = 0) => {
  if (shuttingDown) return
  shuttingDown = true
  for (const c of children) killTree(c)
  process.exit(code)
}
process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

function launch(tag, npmArgs) {
  const [cmd, cmdArgs] = spawnArgs('npm', npmArgs)
  const child = spawn(cmd, cmdArgs, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] })
  children.add(child)
  if (child.stdout) prefixPipe(child.stdout, tag, process.stdout)
  if (child.stderr) prefixPipe(child.stderr, tag, process.stderr)
  child.on('exit', (code) => {
    if (!shuttingDown) {
      console.error(`[${tag}] Exited with code ${code ?? 1}`)
      shutdown(code ?? 1)
    }
  })
  return child
}

try {
  const apiScript = resolveApiScript()
  console.log(`[api] Starting npm run ${apiScript} on :${API_PORT} ...`)
  const api = launch('api', ['run', apiScript])
  await waitForPort(API_PORT, 'API server', () => api.exitCode === null && api.signalCode === null)

  const webArgs = flags.has('--host') ? ['run', 'dev', '--', '--host'] : ['run', 'dev']
  console.log(`[web] Starting npm ${webArgs.join(' ')} on :${WEB_PORT} ...`)
  const web = launch('web', webArgs)
  await waitForPort(WEB_PORT, 'Vite dev server', () => web.exitCode === null && web.signalCode === null)

  const url = `http://localhost:${WEB_PORT}/`
  console.log(`\nSideraDeck ready at ${url} (API proxy -> 127.0.0.1:${API_PORT}). Press Ctrl+C to stop.\n`)
  if (!flags.has('--no-open')) openBrowser(url)
} catch (err) {
  console.error(err instanceof Error ? err.message : err)
  shutdown(1)
}
