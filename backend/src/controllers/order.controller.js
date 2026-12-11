import mongoose from 'mongoose'
import { Order, Product, UserInteraction } from '../models/index.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import {
  generateOrderNumber,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  validateOrderTransition,
} from '../utils/orderWorkflow.js'
import { optionalString, requireString, validatePhoneInput } from '../utils/validators.js'

export const placeOrder = asyncHandler(async (req, res) => {
  const {
    productId,
    quantity = 1,
    paymentMethod = 'meetup_cash',
    shippingAddress,
  } = req.body || {}

  if (!productId || !mongoose.isValidObjectId(productId)) {
    throw new ApiError(400, 'A valid productId is required.')
  }

  const qty = Number(quantity)
  if (!Number.isInteger(qty) || qty < 1) {
    throw new ApiError(400, 'quantity must be a positive integer.')
  }

  if (!PAYMENT_METHODS.includes(paymentMethod)) {
    throw new ApiError(
      400,
      `Invalid paymentMethod. Allowed in v1.0: ${PAYMENT_METHODS.join(', ')}.`,
    )
  }

  if (!shippingAddress || typeof shippingAddress !== 'object' || Array.isArray(shippingAddress)) {
    throw new ApiError(
      400,
      'shippingAddress with fullName, phone, city, and addressLine is required.',
    )
  }

  const validRecipient = requireString(shippingAddress.fullName || '', 'shippingAddress.fullName', {
    min: 2,
    max: 100,
  })
  const validPhone = validatePhoneInput(shippingAddress.phone)
  if (!validPhone) {
    throw new ApiError(400, 'shippingAddress.phone is required.')
  }
  const validCity = requireString(shippingAddress.city || '', 'shippingAddress.city', {
    min: 2,
    max: 80,
  })
  const validAddressLine = requireString(
    shippingAddress.addressLine || '',
    'shippingAddress.addressLine',
    { min: 3, max: 250 },
  )
  const validNotes =
    optionalString(shippingAddress.notes, 'shippingAddress.notes', { max: 500, allowHtml: true }) ?? ''

  // Pre-check ownership before mutating stock
  const existingProduct = await Product.findById(productId).select('sellerId status quantity')
  if (!existingProduct) {
    throw new ApiError(404, 'Product not found.')
  }
  if (existingProduct.sellerId.toString() === req.user._id.toString()) {
    throw new ApiError(400, 'You cannot place an order on your own product listing.')
  }

  // Atomic stock reservation to prevent double-booking race conditions
  const lockedProduct = await Product.findOneAndUpdate(
    {
      _id: productId,
      status: 'active',
      quantity: { $gte: qty },
    },
    {
      $inc: { quantity: -qty },
    },
    { returnDocument: 'after' },
  )

  if (!lockedProduct) {
    throw new ApiError(
      409,
      'Product is no longer available or does not have enough stock remaining.',
    )
  }

  const transitionedToReserved = lockedProduct.quantity === 0
  if (transitionedToReserved) {
    await Product.updateOne({ _id: lockedProduct._id }, { $set: { status: 'reserved' } })
  }

  const primaryImage =
    lockedProduct.images?.find((img) => img.isPrimary)?.url ||
    lockedProduct.images?.[0]?.url ||
    ''

  let order
  try {
    let lastCreateError
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        order = await Order.create({
          orderNumber: generateOrderNumber(),
          buyerId: req.user._id,
          sellerId: lockedProduct.sellerId,
          productId: lockedProduct._id,
          productSnapshot: {
            title: lockedProduct.title,
            price: lockedProduct.price,
            condition: lockedProduct.condition,
            brand: lockedProduct.brand || '',
            imageUrl: primaryImage,
          },
          quantity: qty,
          totalAmount: lockedProduct.price * qty,
          orderStatus: 'pending',
          paymentMethod,
          shippingAddress: {
            fullName: validRecipient,
            phone: validPhone,
            city: validCity,
            addressLine: validAddressLine,
            notes: validNotes,
          },
          statusHistory: [
            {
              status: 'pending',
              changedBy: req.user._id,
              note: 'Order placed by buyer',
            },
          ],
        })
        lastCreateError = null
        break
      } catch (err) {
        lastCreateError = err
        if (err.code !== 11000) break
      }
    }
    if (lastCreateError) {
      throw lastCreateError
    }
  } catch (error) {
    // Roll back stock reservation if order persistence fails
    await Product.updateOne(
      { _id: lockedProduct._id },
      {
        $inc: { quantity: qty },
        ...(transitionedToReserved ? { $set: { status: 'active' } } : {}),
      },
    ).catch(() => {})
    throw error
  }

  // Non-blocking AI purchase signal
  UserInteraction.create({
    userId: req.user._id,
    productId: lockedProduct._id,
    categorySlug: lockedProduct.categorySlug,
    eventType: 'order',
    weight: 5,
  }).catch(() => {})

  res.status(201).json({
    success: true,
    message: 'Order placed successfully.',
    data: { order },
  })
})

export const listOrders = asyncHandler(async (req, res) => {
  const roleFilter = String(req.query.role || 'all').trim().toLowerCase()
  const statusFilter = req.query.status ? String(req.query.status).trim().toLowerCase() : ''

  const filter = {}
  if (roleFilter === 'buyer') {
    filter.buyerId = req.user._id
  } else if (roleFilter === 'seller') {
    filter.sellerId = req.user._id
  } else {
    filter.$or = [{ buyerId: req.user._id }, { sellerId: req.user._id }]
  }

  if (statusFilter) {
    if (!ORDER_STATUSES.includes(statusFilter)) {
      throw new ApiError(400, `Invalid order status filter: ${statusFilter}`)
    }
    filter.orderStatus = statusFilter
  }

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 12))
  const skip = (page - 1) * limit

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('buyerId', 'fullName phone avatarUrl location')
      .populate('sellerId', 'fullName phone avatarUrl location ratingAvg')
      .populate('productId', 'title images status'),
    Order.countDocuments(filter),
  ])

  const totalPages = Math.ceil(total / limit) || 1

  res.status(200).json({
    success: true,
    data: {
      orders,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    },
  })
})

export const getOrderById = asyncHandler(async (req, res) => {
  const { id } = req.params
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid order ID.')
  }

  const order = await Order.findById(id)
    .populate('buyerId', 'fullName email phone avatarUrl location')
    .populate('sellerId', 'fullName email phone avatarUrl location ratingAvg')
    .populate('productId', 'title images status categorySlug')

  if (!order) {
    throw new ApiError(404, 'Order not found.')
  }

  const userIdStr = req.user._id.toString()
  const isParticipant =
    order.buyerId?._id?.toString() === userIdStr ||
    order.sellerId?._id?.toString() === userIdStr
  const isAdmin = req.user.role === 'admin'

  if (!isParticipant && !isAdmin) {
    throw new ApiError(403, 'You do not have permission to view this order.')
  }

  res.status(200).json({
    success: true,
    data: { order },
  })
})

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const { id } = req.params
  const { status: nextStatus, note = '' } = req.body || {}

  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid order ID.')
  }
  if (!nextStatus) {
    throw new ApiError(400, 'status is required.')
  }

  const order = await Order.findById(id)
  if (!order) {
    throw new ApiError(404, 'Order not found.')
  }

  const userIdStr = req.user._id.toString()
  let actorRole = null
  if (req.user.role === 'admin') {
    actorRole = 'admin'
  } else if (order.sellerId.toString() === userIdStr) {
    actorRole = 'seller'
  } else if (order.buyerId.toString() === userIdStr) {
    actorRole = 'buyer'
  }

  if (!actorRole) {
    throw new ApiError(403, 'You do not have permission to update this order.')
  }

  const { shouldRestoreStock, shouldMarkSoldIfOutOfStock } = validateOrderTransition({
    currentStatus: order.orderStatus,
    nextStatus,
    actorRole,
  })

  order.orderStatus = nextStatus
  order.statusHistory.push({
    status: nextStatus,
    changedBy: req.user._id,
    note: String(note || '').trim().slice(0, 300),
    changedAt: new Date(),
  })
  await order.save()

  if (shouldRestoreStock) {
    await Product.updateOne(
      { _id: order.productId, status: { $in: ['active', 'reserved'] } },
      {
        $inc: { quantity: order.quantity },
        $set: { status: 'active' },
      },
    )
  } else if (shouldMarkSoldIfOutOfStock) {
    await Product.updateOne(
      { _id: order.productId, quantity: { $lte: 0 }, status: 'reserved' },
      { $set: { status: 'sold' } },
    )
  }

  res.status(200).json({
    success: true,
    message: `Order status updated to "${nextStatus}".`,
    data: { order },
  })
})
