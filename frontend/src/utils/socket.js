import { io } from 'socket.io-client'
import { API_BASE_URL } from '../api/client.js'

let socketInstance = null
let activeSocketToken = ''

export function connectUserSocket(token) {
  if (typeof window === 'undefined' || !token) return null

  if (socketInstance && activeSocketToken === token) {
    if (!socketInstance.connected) {
      socketInstance.connect()
    }
    return socketInstance
  }

  disconnectUserSocket()

  const baseUrl = API_BASE_URL || window.location.origin
  activeSocketToken = token
  socketInstance = io(baseUrl, {
    auth: { token },
    transports: ['polling', 'websocket'],
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1500,
  })

  return socketInstance
}

export function getUserSocket() {
  return socketInstance
}

export function disconnectUserSocket() {
  if (socketInstance) {
    socketInstance.disconnect()
    socketInstance = null
  }
  activeSocketToken = ''
}
