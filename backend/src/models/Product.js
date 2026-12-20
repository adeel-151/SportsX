import mongoose from 'mongoose'

const productImageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true },
    thumbnailUrl: { type: String, trim: true, default: '' },
    publicId: { type: String, trim: true, default: '' },
    isPrimary: { type: Boolean, default: false },
  },
  { _id: false },
)

const aiMetadataSchema = new mongoose.Schema(
  {
    suggestedCategory: { type: String, trim: true, default: '' },
    classificationConfidence: { type: Number, min: 0, max: 1, default: null },
    estimatedPriceMin: { type: Number, min: 0, default: null },
    estimatedPriceMax: { type: Number, min: 0, default: null },
  },
  { _id: false },
)

const productSchema = new mongoose.Schema(
  {
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Seller is required'],
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
    },
    categorySlug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Product title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [140, 'Title cannot exceed 140 characters'],
    },
    description: {
      type: String,
      required: [true, 'Product description is required'],
      trim: true,
      maxlength: [3000, 'Description cannot exceed 3000 characters'],
    },
    brand: {
      type: String,
      trim: true,
      maxlength: 80,
      default: '',
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
      max: [100_000_000, 'Price cannot exceed 100,000,000 PKR'],
    },
    condition: {
      type: String,
      enum: ['new', 'like_new', 'good', 'fair'],
      required: [true, 'Condition grade is required'],
    },
    quantity: {
      type: Number,
      default: 1,
      min: [0, 'Quantity cannot be negative'],
      max: [10_000, 'Quantity cannot exceed 10,000'],
    },
    location: {
      city: { type: String, trim: true, maxlength: 80, default: '' },
      area: { type: String, trim: true, maxlength: 120, default: '' },
    },
    images: {
      type: [productImageSchema],
      default: [],
    },
    status: {
      type: String,
      enum: ['draft', 'active', 'reserved', 'sold', 'flagged', 'removed'],
      default: 'active',
    },
    aiMetadata: {
      type: aiMetadataSchema,
      default: () => ({}),
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    featuredAt: {
      type: Date,
      default: null,
    },
    viewsCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    wishlistCount: {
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

// Primary marketplace browse, filter, and seller dashboard compound indexes
productSchema.index({ status: 1, isFeatured: -1, createdAt: -1 })
productSchema.index({ status: 1, categoryId: 1, price: 1, createdAt: -1 })
productSchema.index({ status: 1, categorySlug: 1, createdAt: -1 })
productSchema.index({ status: 1, condition: 1, price: 1 })
productSchema.index({ sellerId: 1, status: 1, createdAt: -1 })
productSchema.index({ brand: 1, categorySlug: 1, condition: 1 })

// Weighted full-text search index
productSchema.index(
  { title: 'text', brand: 'text', description: 'text' },
  { weights: { title: 10, brand: 5, description: 2 }, name: 'product_text_search' },
)

export const Product = mongoose.model('Product', productSchema)
