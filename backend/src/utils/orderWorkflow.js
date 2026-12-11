import crypto from 'node:crypto'
import { ApiError } from './ApiError.js'

export const ORDER_STATUSES = ['pending', 'confirmed', 'completed', 'cancelled']
export const PAYMENT_METHODS = ['meetup_cash', 'cod']

const ALLOWED_TRANSITIONS = {
  pending: {
    confirmed: ['seller', 'admin'],
    cancelled: ['buyer', 'seller', 'admin'],
  },
  confirmed: {
    completed: ['buyer', 'seller', 'admin'],
    cancelled: ['buyer', 'seller', 'admin'],
  },
  completed: {},
  cancelled: {},
}

export function generateOrderNumber(date = new Date()) {
  const yyyy = date.getUTCFullYear()
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(date.getUTCDate()).padStart(2, '0')
  const rand = crypto.randomInt(100000, 1000000)
  return `SX-${yyyy}${mm}${dd}-${rand}`
}

export function validateOrderTransition({ currentStatus, nextStatus, actorRole }) {
  if (!ORDER_STATUSES.includes(nextStatus)) {
    throw new ApiError(400, `Invalid order status "${nextStatus}". Allowed: ${ORDER_STATUSES.join(', ')}.`)
  }

  if (currentStatus === nextStatus) {
    throw new ApiError(400, `Order is already in "${currentStatus}" status.`)
  }

  const transitionMap = ALLOWED_TRANSITIONS[currentStatus] || {}
  const allowedActors = transitionMap[nextStatus]

  if (!allowedActors) {
    throw new ApiError(
      400,
      `Cannot transition order from "${currentStatus}" to "${nextStatus}".`,
    )
  }

  if (!allowedActors.includes(actorRole)) {
    throw new ApiError(
      403,
      `Role "${actorRole}" is not permitted to transition order from "${currentStatus}" to "${nextStatus}".`,
    )
  }

  return {
    allowed: true,
    shouldRestoreStock: nextStatus === 'cancelled',
    shouldMarkSoldIfOutOfStock: nextStatus === 'completed',
  }
}
