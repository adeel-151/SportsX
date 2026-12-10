import mongoose from 'mongoose'

const wishlistSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v
        return ret
      },
    },
  },
)

wishlistSchema.index({ userId: 1, productId: 1 }, { unique: true })
wishlistSchema.index({ userId: 1, createdAt: -1 })

export const Wishlist = mongoose.model('Wishlist', wishlistSchema)
