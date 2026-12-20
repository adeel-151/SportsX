import mongoose from 'mongoose'

const loginActivitySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    fullName: {
      type: String,
      trim: true,
      default: '',
    },
    role: {
      type: String,
      trim: true,
      default: '',
    },
    eventType: {
      type: String,
      enum: [
        'otp_requested',
        'login_success',
        'trusted_device_login',
        'activation_success',
        'failed_password',
        'failed_otp',
        'blocked_unverified',
        'blocked_suspended',
        'password_reset',
        'logout_all',
      ],
      required: true,
    },
    status: {
      type: String,
      enum: ['success', 'failed', 'blocked'],
      required: true,
    },
    method: {
      type: String,
      enum: ['otp', 'trusted_device', 'activation_link', 'password', 'system'],
      default: 'password',
    },
    ip: {
      type: String,
      trim: true,
      default: '',
    },
    userAgent: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    deviceSummary: {
      type: String,
      trim: true,
      maxlength: 120,
      default: 'Unknown device',
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 240,
      default: '',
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

loginActivitySchema.index({ createdAt: -1 })
loginActivitySchema.index({ userId: 1, createdAt: -1 })
loginActivitySchema.index({ email: 1, createdAt: -1 })
loginActivitySchema.index({ status: 1, createdAt: -1 })
// Auto-expire login activity logs after 90 days
loginActivitySchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 })

export const LoginActivity = mongoose.model('LoginActivity', loginActivitySchema)
