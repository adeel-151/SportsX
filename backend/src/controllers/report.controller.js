import mongoose from 'mongoose'
import { Product, Report, User } from '../models/index.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const ALLOWED_TARGET_TYPES = new Set(['product', 'user'])
const ALLOWED_REPORT_REASONS = new Set([
  'counterfeit',
  'spam',
  'inappropriate',
  'misleading_condition',
  'other',
])

export const createReport = asyncHandler(async (req, res) => {
  const { targetType, targetId, reason, details = '' } = req.body || {}

  if (!ALLOWED_TARGET_TYPES.has(targetType)) {
    throw new ApiError(400, 'targetType must be either "product" or "user".')
  }
  if (!targetId || !mongoose.isValidObjectId(targetId)) {
    throw new ApiError(400, 'A valid targetId is required.')
  }
  if (!ALLOWED_REPORT_REASONS.has(reason)) {
    throw new ApiError(
      400,
      `Invalid reason. Allowed: ${Array.from(ALLOWED_REPORT_REASONS).join(', ')}.`,
    )
  }

  if (targetType === 'user' && String(targetId) === req.user._id.toString()) {
    throw new ApiError(400, 'You cannot report your own account.')
  }

  const targetExists =
    targetType === 'product'
      ? await Product.exists({ _id: targetId })
      : await User.exists({ _id: targetId })

  if (!targetExists) {
    throw new ApiError(404, `Reported ${targetType} was not found.`)
  }

  const existingOpen = await Report.findOne({
    reporterId: req.user._id,
    targetType,
    targetId,
    status: 'open',
  })

  if (existingOpen) {
    throw new ApiError(409, 'You already have an open report for this item.')
  }

  const report = await Report.create({
    reporterId: req.user._id,
    targetType,
    targetId,
    reason,
    details: String(details || '').trim(),
  })

  res.status(201).json({
    success: true,
    message: 'Report submitted for administrative review.',
    data: { report },
  })
})

export const getMyReports = asyncHandler(async (req, res) => {
  const reports = await Report.find({ reporterId: req.user._id })
    .sort({ createdAt: -1 })
    .limit(50)

  res.status(200).json({
    success: true,
    data: { reports },
  })
})
