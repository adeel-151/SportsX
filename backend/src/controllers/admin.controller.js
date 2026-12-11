import mongoose from 'mongoose'
import { Order, Product, Report, User } from '../models/index.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { escapeRegex } from '../utils/productQuery.js'
import { buildReportAgeFilter } from '../utils/reportQuery.js'
import { requireString } from '../utils/validators.js'

const ALLOWED_ACCOUNT_STATUSES = new Set(['active', 'suspended'])
const ALLOWED_ROLES = new Set(['buyer', 'seller', 'admin'])
const ALLOWED_MODERATION_STATUSES = new Set(['active', 'flagged', 'removed'])
const ALLOWED_REPORT_RESOLUTION_STATUSES = new Set(['reviewed', 'resolved', 'dismissed'])
const ALLOWED_REPORT_ACTIONS = new Set(['none', 'flag_product', 'remove_product', 'suspend_user'])
const ALLOWED_REPORT_STATUSES = new Set(['open', ...ALLOWED_REPORT_RESOLUTION_STATUSES])

export const getPlatformOverview = asyncHandler(async (_req, res) => {
  const [
    totalUsers,
    activeUsers,
    suspendedUsers,
    totalProducts,
    activeProducts,
    flaggedProducts,
    totalOrders,
    completedOrders,
    openReports,
  ] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ accountStatus: 'active' }),
    User.countDocuments({ accountStatus: 'suspended' }),
    Product.countDocuments({}),
    Product.countDocuments({ status: 'active' }),
    Product.countDocuments({ status: 'flagged' }),
    Order.countDocuments({}),
    Order.countDocuments({ orderStatus: 'completed' }),
    Report.countDocuments({ status: 'open' }),
  ])

  res.status(200).json({
    success: true,
    data: {
      overview: {
        users: { total: totalUsers, active: activeUsers, suspended: suspendedUsers },
        products: { total: totalProducts, active: activeProducts, flagged: flaggedProducts },
        orders: { total: totalOrders, completed: completedOrders },
        reports: { open: openReports },
      },
    },
  })
})

export const listUsers = asyncHandler(async (req, res) => {
  const filter = {}
  if (req.query.role && ALLOWED_ROLES.has(String(req.query.role))) {
    filter.role = String(req.query.role)
  }
  if (req.query.accountStatus && ['active', 'suspended', 'deleted'].includes(String(req.query.accountStatus))) {
    filter.accountStatus = String(req.query.accountStatus)
  }
  if (req.query.q && String(req.query.q).trim()) {
    const regex = { $regex: escapeRegex(String(req.query.q).trim()), $options: 'i' }
    filter.$or = [{ fullName: regex }, { email: regex }]
  }

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20))
  const skip = (page - 1) * limit

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ])

  const totalPages = Math.ceil(total / limit) || 1

  res.status(200).json({
    success: true,
    data: {
      users,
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

export const updateUserAccountStatus = asyncHandler(async (req, res) => {
  const { id } = req.params
  const { accountStatus } = req.body || {}

  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid user ID.')
  }
  if (!ALLOWED_ACCOUNT_STATUSES.has(accountStatus)) {
    throw new ApiError(400, 'accountStatus must be either "active" or "suspended".')
  }
  if (String(id) === req.user._id.toString() && accountStatus !== 'active') {
    throw new ApiError(400, 'Administrators cannot suspend their own account.')
  }

  const updateOp =
    accountStatus === 'suspended'
      ? { $set: { accountStatus }, $inc: { tokenVersion: 1 } }
      : { $set: { accountStatus } }

  const user = await User.findByIdAndUpdate(id, updateOp, { returnDocument: 'after' })
  if (!user) {
    throw new ApiError(404, 'User not found.')
  }

  res.status(200).json({
    success: true,
    message: `User account status updated to "${accountStatus}".`,
    data: { user },
  })
})

export const updateUserRole = asyncHandler(async (req, res) => {
  const { id } = req.params
  const { role } = req.body || {}

  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid user ID.')
  }
  if (!ALLOWED_ROLES.has(role)) {
    throw new ApiError(400, 'role must be one of: buyer, seller, admin.')
  }
  if (String(id) === req.user._id.toString() && role !== 'admin') {
    throw new ApiError(400, 'Administrators cannot remove their own admin role.')
  }

  const user = await User.findByIdAndUpdate(
    id,
    { $set: { role }, $inc: { tokenVersion: 1 } },
    { returnDocument: 'after' },
  )
  if (!user) {
    throw new ApiError(404, 'User not found.')
  }

  res.status(200).json({
    success: true,
    message: `User role updated to "${role}".`,
    data: { user },
  })
})

export const listListingsForModeration = asyncHandler(async (req, res) => {
  const filter = {}
  if (req.query.status && req.query.status !== 'all') {
    filter.status = String(req.query.status).trim().toLowerCase()
  }
  if (req.query.q && String(req.query.q).trim()) {
    const regex = { $regex: escapeRegex(String(req.query.q).trim()), $options: 'i' }
    filter.$or = [{ title: regex }, { brand: regex }]
  }

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20))
  const skip = (page - 1) * limit

  const [products, total] = await Promise.all([
    Product.find(filter)
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('categoryId', 'name slug')
      .populate('sellerId', 'fullName email accountStatus'),
    Product.countDocuments(filter),
  ])

  const totalPages = Math.ceil(total / limit) || 1

  res.status(200).json({
    success: true,
    data: {
      products,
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

export const moderateListing = asyncHandler(async (req, res) => {
  const { id } = req.params
  const { status } = req.body || {}

  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid product ID.')
  }
  if (!ALLOWED_MODERATION_STATUSES.has(status)) {
    throw new ApiError(400, 'Moderation status must be one of: active, flagged, removed.')
  }

  const product = await Product.findByIdAndUpdate(
    id,
    { $set: { status } },
    { returnDocument: 'after' },
  )

  if (!product) {
    throw new ApiError(404, 'Product not found.')
  }

  res.status(200).json({
    success: true,
    message: `Product listing moderation status set to "${status}".`,
    data: { product },
  })
})

export const listReports = asyncHandler(async (req, res) => {
  const filter = {}
  const status = String(req.query.status || 'open').trim().toLowerCase()
  if (status !== 'all') {
    if (!ALLOWED_REPORT_STATUSES.has(status)) {
      throw new ApiError(400, 'status must be one of: open, reviewed, resolved, dismissed, all.')
    }
    filter.status = status
  }
  const targetType = String(req.query.targetType || 'all').trim().toLowerCase()
  if (targetType !== 'all') {
    if (!['product', 'user'].includes(targetType)) {
      throw new ApiError(400, 'targetType must be either "product", "user", or "all".')
    }
    filter.targetType = targetType
  }

  const age = String(req.query.age || 'any').trim().toLowerCase()
  Object.assign(filter, buildReportAgeFilter(age))

  const query = String(req.query.q || '').trim()
  if (query.length > 100) {
    throw new ApiError(400, 'q cannot exceed 100 characters.')
  }
  if (query) {
    const regex = { $regex: escapeRegex(query), $options: 'i' }
    const matchingReporters = await User.find({
      $or: [{ fullName: regex }, { email: regex }],
    })
      .select('_id')
      .limit(100)
      .lean()
    const conditions = [{ reason: regex }, { details: regex }]
    if (mongoose.isValidObjectId(query)) {
      conditions.push({ targetId: new mongoose.Types.ObjectId(query) })
    }
    if (matchingReporters.length) {
      conditions.push({ reporterId: { $in: matchingReporters.map((reporter) => reporter._id) } })
    }
    filter.$or = conditions
  }

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20))
  const skip = (page - 1) * limit

  const [reports, total] = await Promise.all([
    Report.find(filter)
      .sort(status === 'open' ? { createdAt: 1, _id: 1 } : { createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate('reporterId', 'fullName email')
      .populate('reviewedBy', 'fullName email'),
    Report.countDocuments(filter),
  ])

  const productTargetIds = reports
    .filter((report) => report.targetType === 'product')
    .map((report) => report.targetId)
  const userTargetIds = reports
    .filter((report) => report.targetType === 'user')
    .map((report) => report.targetId)
  const [products, users] = await Promise.all([
    productTargetIds.length
      ? Product.find({ _id: { $in: productTargetIds } }).select('title brand status').lean()
      : [],
    userTargetIds.length
      ? User.find({ _id: { $in: userTargetIds } }).select('fullName role accountStatus').lean()
      : [],
  ])
  const targetById = new Map([
    ...products.map((target) => [`product:${target._id.toString()}`, target]),
    ...users.map((target) => [`user:${target._id.toString()}`, target]),
  ])
  const reportsWithTargets = reports.map((report) => {
    const record = report.toObject()
    record.target = targetById.get(`${record.targetType}:${record.targetId.toString()}`) || null
    return record
  })

  const totalPages = Math.ceil(total / limit) || 1

  res.status(200).json({
    success: true,
    data: {
      reports: reportsWithTargets,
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

export const resolveReport = asyncHandler(async (req, res) => {
  const { id } = req.params
  const { status = 'resolved', resolutionNote, action = 'none' } = req.body || {}

  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid report ID.')
  }
  if (!ALLOWED_REPORT_RESOLUTION_STATUSES.has(status)) {
    throw new ApiError(400, 'status must be one of: reviewed, resolved, dismissed.')
  }
  if (!ALLOWED_REPORT_ACTIONS.has(action)) {
    throw new ApiError(
      400,
      'action must be one of: none, flag_product, remove_product, suspend_user.',
    )
  }
  const validResolutionNote = requireString(resolutionNote, 'resolutionNote', {
    min: 5,
    max: 500,
  })

  const report = await Report.findById(id)
  if (!report) {
    throw new ApiError(404, 'Report not found.')
  }

  if ((action === 'flag_product' || action === 'remove_product') && report.targetType !== 'product') {
    throw new ApiError(400, `Action "${action}" can only be applied to product reports.`)
  }
  if (action === 'suspend_user' && report.targetType !== 'user') {
    throw new ApiError(400, 'Action "suspend_user" can only be applied to user reports.')
  }

  // Optional one-step enforcement action on the reported target
  if (action === 'flag_product' && report.targetType === 'product') {
    await Product.findByIdAndUpdate(report.targetId, { $set: { status: 'flagged' } })
  } else if (action === 'remove_product' && report.targetType === 'product') {
    await Product.findByIdAndUpdate(report.targetId, { $set: { status: 'removed' } })
  } else if (action === 'suspend_user' && report.targetType === 'user') {
    if (report.targetId.toString() === req.user._id.toString()) {
      throw new ApiError(400, 'Administrators cannot suspend their own account.')
    }
    await User.findByIdAndUpdate(report.targetId, {
      $set: { accountStatus: 'suspended' },
      $inc: { tokenVersion: 1 },
    })
  }

  report.status = status
  report.reviewedBy = req.user._id
  report.resolutionNote = validResolutionNote
  await report.save()

  res.status(200).json({
    success: true,
    message: `Report marked as "${status}".`,
    data: { report, appliedAction: action },
  })
})
