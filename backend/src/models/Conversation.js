import mongoose from 'mongoose'

const conversationSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    lastMessageText: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
    },
    buyerUnreadCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    sellerUnreadCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v
        return ret
      },
    },
  },
)

conversationSchema.index({ productId: 1, buyerId: 1, sellerId: 1 }, { unique: true })
conversationSchema.index({ buyerId: 1, lastMessageAt: -1 })
conversationSchema.index({ sellerId: 1, lastMessageAt: -1 })

export const Conversation = mongoose.model('Conversation', conversationSchema)
