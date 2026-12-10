import mongoose from 'mongoose'

const EVENT_WEIGHTS = {
  view: 1,
  search: 2,
  wishlist: 3,
  message: 4,
  order: 5,
}

const userInteractionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      default: null,
    },
    categorySlug: {
      type: String,
      lowercase: true,
      trim: true,
      default: '',
    },
    eventType: {
      type: String,
      enum: Object.keys(EVENT_WEIGHTS),
      required: true,
    },
    searchQuery: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
    weight: {
      type: Number,
      default: 1,
      min: 1,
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

userInteractionSchema.pre('validate', function setDefaultWeight() {
  if (!this.weight && this.eventType && EVENT_WEIGHTS[this.eventType]) {
    this.weight = EVENT_WEIGHTS[this.eventType]
  }
})

userInteractionSchema.index({ userId: 1, createdAt: -1 })
userInteractionSchema.index({ productId: 1, eventType: 1 })
// Auto-expire interaction logs after 180 days (15,552,000 seconds)
userInteractionSchema.index({ createdAt: 1 }, { expireAfterSeconds: 15552000 })

export const UserInteraction = mongoose.model('UserInteraction', userInteractionSchema)
