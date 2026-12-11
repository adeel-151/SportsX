import('./backend/src/server.js').catch((error) => {
  console.error('Failed to start SportX API server:', error)
  process.exit(1)
})
