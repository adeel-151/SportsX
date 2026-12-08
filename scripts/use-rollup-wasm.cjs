const fs = require('node:fs')
const path = require('node:path')

const nativeEntry = path.resolve(__dirname, '..', 'node_modules', 'rollup', 'dist', 'native.js')

if (!fs.existsSync(nativeEntry)) {
  throw new Error(`Rollup entry not found: ${nativeEntry}`)
}

const source = fs.readFileSync(nativeEntry, 'utf8')
const wasmEntry = "const nativeModule = require('@rollup/wasm-node/dist/native.js');"

if (source.includes(wasmEntry)) {
  console.log('Rollup is already configured for WASM.')
  process.exit(0)
}

const marker = 'const nativeModule = requireWithFriendlyError('
const start = source.indexOf(marker)

if (start === -1) {
  throw new Error('Could not locate the Rollup native module loader.')
}

const endMarker = ');\n\nconst { parse'
const end = source.indexOf(endMarker, start)

if (end === -1) {
  throw new Error('Could not safely patch the Rollup native module loader.')
}

const patched = `${source.slice(0, start)}${wasmEntry}${source.slice(end + 2)}`
fs.writeFileSync(nativeEntry, patched)
console.log('Configured Rollup to use the WASM implementation.')
