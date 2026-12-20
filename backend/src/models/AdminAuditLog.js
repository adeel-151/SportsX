import mongoose from 'mongoose'

const adminAuditLogSchema = new mongoose.Schema(
  {
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    adminEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    adminName: {
      type: String,
      trim: true,
      default: '',
    },
    action: {
      type: String,
      enum: [
        'user_status_updated',
        'user_role_updated',
        'user_sessions_revoked',
        'user_email_verified',
        'listing_moderated',
        'listing_featured',
        'report_resolved',
      ],
      required: true,
    },
    targetType: {
      type: String,
      enum: ['user', 'product', 'report'],
      required: true,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 280,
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

adminAuditLogSchema.index({ createdAt: -1 })
adminAuditLogSchema.index({ adminId: 1, createdAt: -1 })
adminAuditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 })

export const AdminAuditLog = mongoose.model('AdminAuditLog', adminAuditLogSchema)
