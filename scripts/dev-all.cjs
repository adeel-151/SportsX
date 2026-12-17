const { spawn } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const rootDir = path.resolve(__dirname, '..')
const isWin = process.platform === 'win32'
const npmCmd = isWin ? 'npm.cmd' : 'npm'

const aiPython = isWin
  ? path.join(rootDir, 'ai-service', '.venv', 'Scripts', 'python.exe')
  : path.join(rootDir, 'ai-service', '.venv', 'bin', 'python')

const COLORS = {
  reset: '\x1b[0m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  magenta: '\x1b[35m',
  yellow: '\x1b[33m',
}

function prefixStream(stream, label, color, output) {
  let buffer = ''
  stream.on('data', (chunk) => {
    buffer += chunk.toString()
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() || ''
    for (const line of lines) {
      if (line.length > 0) {
        output.write(`${color}[${label}]${COLORS.reset} ${line}\n`)
      }
    }
  })
  stream.on('end', () => {
    if (buffer.length > 0) {
      output.write(`${color}[${label}]${COLORS.reset} ${buffer}\n`)
    }
  })
}

const services = [
  {
    name: 'backend',
    color: COLORS.green,
    command: npmCmd,
    args: ['run', 'dev:backend'],
    shell: isWin,
  },
  {
    name: 'frontend',
    color: COLORS.cyan,
    command: npmCmd,
    args: ['run', 'dev:frontend'],
    shell: isWin,
  },
]

if (fs.existsSync(aiPython)) {
  services.push({
    name: 'ai-service',
    color: COLORS.magenta,
    command: aiPython,
    args: ['-m', 'uvicorn', 'app.main:app', '--app-dir', 'ai-service', '--reload', '--port', '8000'],
    shell: false,
  })
} else {
  console.log(
    `${COLORS.yellow}[ai-service]${COLORS.reset} Virtualenv not found at ai-service/.venv — skipping AI service (run python -m venv ai-service/.venv to enable).`,
  )
}

console.log('\nStarting SportX services...')
console.log(`  Frontend:   http://localhost:5173`)
console.log(`  Backend:    http://localhost:5000/api/health`)
if (fs.existsSync(aiPython)) {
  console.log(`  AI Service: http://localhost:8000/docs`)
}
console.log('Press Ctrl+C to stop all services.\n')

const children = []
let shuttingDown = false

function killChild(child) {
  if (!child || child.killed || !child.pid) return
  if (isWin) {
    spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' })
  } else {
    child.kill('SIGTERM')
  }
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return
  shuttingDown = true
  console.log('\nStopping all SportX services...')
  for (const child of children) {
    killChild(child)
  }
  setTimeout(() => process.exit(exitCode), 400)
}

for (const svc of services) {
  const child = spawn(svc.command, svc.args, {
    cwd: rootDir,
    shell: svc.shell,
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  prefixStream(child.stdout, svc.name, svc.color, process.stdout)
  prefixStream(child.stderr, svc.name, svc.color, process.stderr)

  child.on('exit', (code) => {
    if (!shuttingDown) {
      console.log(`${svc.color}[${svc.name}]${COLORS.reset} exited with code ${code ?? 0}`)
    }
  })

  children.push(child)
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))
