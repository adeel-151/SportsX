import mongoose from 'mongoose'
import { Order, Product, UserInteraction } from '../models/index.js'
import { createAndPushNotification } from '../services/activity.service.js'
import { emitToAdmins } from '../services/socket.service.js'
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

  // Reserve inventory and create the order in one transaction so failures cannot strand stock.
  const session = await mongoose.startSession()
  let order
  let purchasedProduct
  try {
    await session.withTransaction(async () => {
      const lockedProduct = await Product.findOneAndUpdate(
        {
          _id: productId,
          status: 'active',
          quantity: { $gte: qty },
        },
        { $inc: { quantity: -qty } },
        { returnDocument: 'after', session },
      )

      if (!lockedProduct) {
        const productExists = await Product.exists({ _id: productId }).session(session)
        throw new ApiError(
          productExists ? 409 : 404,
          productExists
            ? 'Product is no longer available or does not have enough stock remaining.'
            : 'Product not found.',
        )
      }
      if (lockedProduct.sellerId.toString() === req.user._id.toString()) {
        throw new ApiError(400, 'You cannot place an order on your own product listing.')
      }
      purchasedProduct = lockedProduct

      if (lockedProduct.quantity === 0) {
        await Product.updateOne(
          { _id: lockedProduct._id, quantity: 0, status: 'active' },
          { $set: { status: 'reserved' } },
          { session },
        )
      }

      const primaryImage =
        lockedProduct.images?.find((img) => img.isPrimary) || lockedProduct.images?.[0] || {}
      const [createdOrder] = await Order.create(
        [{
          orderNumber: generateOrderNumber(),
          buyerId: req.user._id,
          sellerId: lockedProduct.sellerId,
          productId: lockedProduct._id,
          productSnapshot: {
            title: lockedProduct.title,
            price: lockedProduct.price,
            condition: lockedProduct.condition,
            brand: lockedProduct.brand || '',
            imageUrl: primaryImage.url || '',
            imagePublicId: primaryImage.publicId || '',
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
        }],
        { session },
      )
      order = createdOrder
    })
  } finally {
    await session.endSession()
  }

  // Non-blocking AI purchase signal
  UserInteraction.create({
    userId: req.user._id,
    productId: purchasedProduct._id,
    categorySlug: purchasedProduct.categorySlug,
    eventType: 'order',
    weight: 5,
  }).catch(() => {})

  // Real-time Socket.IO + persisted notification to seller & admins
  await createAndPushNotification({
    userId: purchasedProduct.sellerId,
    type: 'order_placed',
    title: 'New order received',
    message: `Order ${order.orderNumber} placed for "${purchasedProduct.title}" (PKR ${Number(order.totalAmount || 0).toLocaleString()}).`,
    orderId: order._id,
    linkHash: `#/orders/${order._id}`,
    socketEvent: 'order:created',
    socketData: {
      orderId: order._id.toString(),
      orderNumber: order.orderNumber,
      orderStatus: 'pending',
    },
  })
  emitToAdmins('admin:order_event', {
    orderId: order._id.toString(),
    orderNumber: order.orderNumber,
    orderStatus: 'pending',
    totalAmount: order.totalAmount,
  })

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

  const session = await mongoose.startSession()
  let updatedOrder
  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(id).session(session)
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
      updatedOrder = await Order.findOneAndUpdate(
        { _id: id, orderStatus: order.orderStatus },
        {
          $set: { orderStatus: nextStatus },
          $push: {
            statusHistory: {
              status: nextStatus,
              changedBy: req.user._id,
              note: String(note || '').trim().slice(0, 300),
              changedAt: new Date(),
            },
          },
        },
        { returnDocument: 'after', runValidators: true, session },
      )
      if (!updatedOrder) {
        throw new ApiError(409, 'Order status changed while this request was being processed. Refresh and try again.')
      }

      if (shouldRestoreStock || shouldMarkSoldIfOutOfStock) {
        const product = await Product.findById(order.productId).session(session)
        if (!product) {
          throw new ApiError(409, 'The product record is unavailable; the order transition was rolled back.')
        }

        if (shouldRestoreStock) {
          product.quantity += order.quantity
          if (['active', 'reserved', 'sold'].includes(product.status)) {
            product.status = 'active'
          }
          await product.save({ session })
        } else if (product.quantity <= 0 && product.status === 'reserved') {
          product.status = 'sold'
          await product.save({ session })
        }
      }
    })
  } finally {
    await session.endSession()
  }

  // Real-time Socket.IO notification to the opposite participant(s)
  const recipientIds = []
  if (updatedOrder.buyerId.toString() !== req.user._id.toString()) {
    recipientIds.push(updatedOrder.buyerId)
  }
  if (updatedOrder.sellerId.toString() !== req.user._id.toString()) {
    recipientIds.push(updatedOrder.sellerId)
  }

  await Promise.all(
    recipientIds.map((recipientId) =>
      createAndPushNotification({
        userId: recipientId,
        type: 'order_status',
        title: `Order ${updatedOrder.orderNumber} ${nextStatus}`,
        message: `Order status changed to "${nextStatus}" for "${updatedOrder.productSnapshot?.title || 'Sports item'}".`,
        orderId: updatedOrder._id,
        linkHash: `#/orders/${updatedOrder._id}`,
        socketEvent: 'order:status_updated',
        socketData: {
          orderId: updatedOrder._id.toString(),
          orderNumber: updatedOrder.orderNumber,
          orderStatus: nextStatus,
        },
      }),
    ),
  )

  res.status(200).json({
    success: true,
    message: `Order status updated to "${nextStatus}".`,
    data: { order: updatedOrder },
  })
})
