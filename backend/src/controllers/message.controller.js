import mongoose from 'mongoose'
import { Conversation, Message, Product, UserInteraction } from '../models/index.js'
import { createAndPushNotification } from '../services/activity.service.js'
import { emitToUser } from '../services/socket.service.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const listConversations = asyncHandler(async (req, res) => {
  const userId = req.user._id
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20))
  const skip = (page - 1) * limit

  const filter = { $or: [{ buyerId: userId }, { sellerId: userId }] }

  const [conversations, total] = await Promise.all([
    Conversation.find(filter)
      .sort({ lastMessageAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('productId', 'title price images status condition')
      .populate('buyerId', 'fullName avatarUrl location ratingAvg')
      .populate('sellerId', 'fullName avatarUrl location ratingAvg'),
    Conversation.countDocuments(filter),
  ])

  const formatted = conversations.map((convo) => {
    const isBuyer = convo.buyerId?._id?.toString() === userId.toString()
    return {
      ...convo.toJSON(),
      unreadCount: isBuyer ? convo.buyerUnreadCount : convo.sellerUnreadCount,
      otherParticipant: isBuyer ? convo.sellerId : convo.buyerId,
    }
  })

  const totalPages = Math.ceil(total / limit) || 1

  res.status(200).json({
    success: true,
    data: {
      conversations: formatted,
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

export const getConversationMessages = asyncHandler(async (req, res) => {
  const { conversationId } = req.params
  if (!mongoose.isValidObjectId(conversationId)) {
    throw new ApiError(400, 'Invalid conversationId.')
  }

  const conversation = await Conversation.findById(conversationId)
    .populate('productId', 'title price images status condition')
    .populate('buyerId', 'fullName avatarUrl location ratingAvg')
    .populate('sellerId', 'fullName avatarUrl location ratingAvg')

  if (!conversation) {
    throw new ApiError(404, 'Conversation not found.')
  }

  const userIdStr = req.user._id.toString()
  const isBuyer = conversation.buyerId?._id?.toString() === userIdStr
  const isSeller = conversation.sellerId?._id?.toString() === userIdStr

  if (!isBuyer && !isSeller) {
    throw new ApiError(403, 'You do not have access to this conversation.')
  }

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 30))
  const skip = (page - 1) * limit

  const [messages, total] = await Promise.all([
    Message.find({ conversationId: conversation._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Message.countDocuments({ conversationId: conversation._id }),
  ])

  // Mark incoming messages as read & reset caller's unread counter
  const unreadReset = isBuyer ? { buyerUnreadCount: 0 } : { sellerUnreadCount: 0 }
  await Promise.all([
    Message.updateMany(
      { conversationId: conversation._id, receiverId: req.user._id, readAt: null },
      { $set: { readAt: new Date() } },
    ),
    Conversation.updateOne({ _id: conversation._id }, { $set: unreadReset }),
  ])

  const totalPages = Math.ceil(total / limit) || 1

  res.status(200).json({
    success: true,
    data: {
      conversation,
      // Return chronologically ascending for chat UI rendering
      messages: messages.reverse(),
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

export const sendMessage = asyncHandler(async (req, res) => {
  const { conversationId, productId, messageText } = req.body || {}

  if (!messageText || typeof messageText !== 'string' || !messageText.trim()) {
    throw new ApiError(400, 'messageText is required.')
  }

  const trimmedText = messageText.trim()
  if (trimmedText.length > 2000) {
    throw new ApiError(400, 'Message cannot exceed 2000 characters.')
  }

  let conversation = null
  let receiverId = null
  let resolvedProductId = null
  let productCategorySlug = ''

  if (conversationId) {
    if (!mongoose.isValidObjectId(conversationId)) {
      throw new ApiError(400, 'Invalid conversationId.')
    }

    conversation = await Conversation.findById(conversationId)
    if (!conversation) {
      throw new ApiError(404, 'Conversation not found.')
    }

    const senderStr = req.user._id.toString()
    const isBuyer = conversation.buyerId.toString() === senderStr
    const isSeller = conversation.sellerId.toString() === senderStr

    if (!isBuyer && !isSeller) {
      throw new ApiError(403, 'You are not a participant in this conversation.')
    }

    receiverId = isBuyer ? conversation.sellerId : conversation.buyerId
    resolvedProductId = conversation.productId
  } else {
    if (!productId || !mongoose.isValidObjectId(productId)) {
      throw new ApiError(400, 'Either a valid conversationId or productId is required.')
    }

    const product = await Product.findOne({
      _id: productId,
      status: { $in: ['active', 'reserved'] },
    })
    if (!product) {
      throw new ApiError(404, 'Product not found.')
    }

    if (product.sellerId.toString() === req.user._id.toString()) {
      throw new ApiError(400, 'You cannot start a buyer inquiry on your own product listing.')
    }

    receiverId = product.sellerId
    resolvedProductId = product._id
    productCategorySlug = product.categorySlug || ''

    conversation = await Conversation.findOneAndUpdate(
      {
        productId: product._id,
        buyerId: req.user._id,
        sellerId: product.sellerId,
      },
      {
        $setOnInsert: {
          productId: product._id,
          buyerId: req.user._id,
          sellerId: product.sellerId,
        },
      },
      { returnDocument: 'after', upsert: true },
    )
  }

  const message = await Message.create({
    conversationId: conversation._id,
    senderId: req.user._id,
    receiverId,
    productId: resolvedProductId,
    messageText: trimmedText,
  })

  const senderIsBuyer = conversation.buyerId.toString() === req.user._id.toString()
  const unreadIncrement = senderIsBuyer ? { sellerUnreadCount: 1 } : { buyerUnreadCount: 1 }

  await Conversation.updateOne(
    { _id: conversation._id },
    {
      $set: {
        lastMessageText: trimmedText.slice(0, 200),
        lastMessageAt: message.createdAt,
      },
      $inc: unreadIncrement,
    },
  )

  // Non-blocking AI engagement signal
  UserInteraction.create({
    userId: req.user._id,
    productId: resolvedProductId,
    categorySlug: productCategorySlug,
    eventType: 'message',
    weight: 4,
  }).catch(() => {})

  emitToUser(receiverId, 'message:new', {
    conversationId: conversation._id.toString(),
    message: message.toJSON ? message.toJSON() : message,
    senderName: req.user.fullName || 'Member',
  })

  await createAndPushNotification({
    userId: receiverId,
    type: 'message_new',
    title: `New message from ${req.user.fullName || 'SportX member'}`,
    message: trimmedText.slice(0, 140),
    conversationId: conversation._id,
    linkHash: '#/messages',
  })

  res.status(201).json({
    success: true,
    message: 'Message sent successfully.',
    data: {
      conversationId: conversation._id,
      message,
    },
  })
})
