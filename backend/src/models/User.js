import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'

const locationSchema = new mongoose.Schema(
  {
    city: { type: String, trim: true, maxlength: 80, default: '' },
    area: { type: String, trim: true, maxlength: 120, default: '' },
  },
  { _id: false },
)

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters'],
      maxlength: [100, 'Full name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 25,
      default: '',
    },
    avatarUrl: {
      type: String,
      trim: true,
      default: '',
    },
    role: {
      type: String,
      enum: ['buyer', 'seller', 'admin'],
      default: 'buyer',
    },
    accountStatus: {
      type: String,
      enum: ['active', 'suspended', 'deleted'],
      default: 'active',
    },
    isEmailVerified: {
      type: Boolean,
      default: true,
    },
    otpHash: {
      type: String,
      default: '',
      select: false,
    },
    otpPurpose: {
      type: String,
      enum: ['', 'register', 'login'],
      default: '',
      select: false,
    },
    otpExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
    otpAttempts: {
      type: Number,
      default: 0,
      select: false,
    },
    otpResendAfter: {
      type: Date,
      default: null,
      select: false,
    },
    verifyTokenHash: {
      type: String,
      default: '',
      select: false,
    },
    verifyTokenExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
    resetOtpHash: {
      type: String,
      default: '',
      select: false,
    },
    resetTokenHash: {
      type: String,
      default: '',
      select: false,
    },
    resetExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
    resetAttempts: {
      type: Number,
      default: 0,
      select: false,
    },
    resetResendAfter: {
      type: Date,
      default: null,
      select: false,
    },
    trustedDevices: {
      type: [
        {
          tokenHash: { type: String, required: true },
          expiresAt: { type: Date, required: true },
        },
      ],
      default: [],
      select: false,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    lastLoginIp: {
      type: String,
      trim: true,
      default: '',
    },
    suspensionReason: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    location: {
      type: locationSchema,
      default: () => ({}),
    },
    ratingAvg: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    ratingCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash
        delete ret.__v
        return ret
      },
    },
  },
)

userSchema.index({ role: 1, accountStatus: 1 })

userSchema.methods.comparePassword = function comparePassword(plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash)
}

userSchema.statics.hashPassword = function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, 12)
}

export const User = mongoose.model('User', userSchema)
