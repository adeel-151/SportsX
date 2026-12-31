import mongoose from 'mongoose'
import {
  AdminAuditLog,
  Category,
  LoginActivity,
  Order,
  Product,
  Report,
  User,
} from '../models/index.js'
import { recordAdminAudit } from '../services/activity.service.js'
import {
  estimatePriceFromAi,
  getAiTelemetrySummary,
  getRecommendationsFromAi,
  parseSearchWithAi,
} from '../services/ai.service.js'
import { getSystemAuditSnapshot } from '../services/telemetry.service.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { buildAnalyticsWindow, mergeDailyActivity } from '../utils/adminAnalytics.js'
import { ORDER_STATUSES } from '../utils/orderWorkflow.js'
import { escapeRegex } from '../utils/productQuery.js'
import { buildReportAgeFilter } from '../utils/reportQuery.js'
import { optionalString, requireString } from '../utils/validators.js'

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
    featuredProducts,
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
    Product.countDocuments({ status: 'active', isFeatured: true }),
    Order.countDocuments({}),
    Order.countDocuments({ orderStatus: 'completed' }),
    Report.countDocuments({ status: 'open' }),
  ])

  res.status(200).json({
    success: true,
    data: {
      overview: {
        users: { total: totalUsers, active: activeUsers, suspended: suspendedUsers },
        products: {
          total: totalProducts,
          active: activeProducts,
          flagged: flaggedProducts,
          featured: featuredProducts,
        },
        orders: { total: totalOrders, completed: completedOrders },
        reports: { open: openReports },
      },
    },
  })
})

export const getPlatformAnalytics = asyncHandler(async (req, res) => {
  const period = String(req.query.period || '30d').trim().toLowerCase()
  const window = buildAnalyticsWindow(period)
  const dailyCounts = (Model) =>
    Model.aggregate([
      { $match: { createdAt: { $gte: window.start, $lte: window.end } } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$createdAt',
              timezone: 'UTC',
            },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ])

  const report24HourCutoff = new Date(window.end.getTime() - 24 * 60 * 60 * 1000)
  const report7DayCutoff = new Date(window.end.getTime() - 7 * 24 * 60 * 60 * 1000)
  const [
    usersByDay,
    listingsByDay,
    ordersByDay,
    orderStatusRows,
    categoryRows,
    reportsLast24Hours,
    reportsOneToSevenDays,
    reportsOverSevenDays,
  ] = await Promise.all([
    dailyCounts(User),
    dailyCounts(Product),
    dailyCounts(Order),
    Order.aggregate([{ $group: { _id: '$orderStatus', count: { $sum: 1 } } }]),
    Product.aggregate([
      { $match: { status: 'active' } },
      { $group: { _id: '$categorySlug', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
    ]),
    Report.countDocuments({
      status: 'open',
      createdAt: { $gte: report24HourCutoff, $lte: window.end },
    }),
    Report.countDocuments({
      status: 'open',
      createdAt: { $gte: report7DayCutoff, $lt: report24HourCutoff },
    }),
    Report.countDocuments({ status: 'open', createdAt: { $lt: report7DayCutoff } }),
  ])

  const categorySlugs = categoryRows.map((row) => row._id).filter(Boolean)
  const categoryDocs = categorySlugs.length
    ? await Category.find({ slug: { $in: categorySlugs } }).select('name slug').lean()
    : []
  const categoryNames = new Map(categoryDocs.map((category) => [category.slug, category.name]))
  const orderStatuses = ['pending', 'confirmed', 'completed', 'cancelled'].map((status) => ({
    status,
    count: orderStatusRows.find((row) => row._id === status)?.count || 0,
  }))

  res.status(200).json({
    success: true,
    data: {
      analytics: {
        period,
        from: window.start.toISOString(),
        to: window.end.toISOString(),
        activity: mergeDailyActivity(window.dates, usersByDay, listingsByDay, ordersByDay),
        orderStatuses,
        activeListingsByCategory: categoryRows.map((row) => ({
          category: categoryNames.get(row._id) || row._id,
          categorySlug: row._id,
          count: row.count,
        })),
        openReportsByAge: {
          last24Hours: reportsLast24Hours,
          oneToSevenDays: reportsOneToSevenDays,
          overSevenDays: reportsOverSevenDays,
        },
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
  const { accountStatus, reason = '' } = req.body || {}

  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid user ID.')
  }
  if (!ALLOWED_ACCOUNT_STATUSES.has(accountStatus)) {
    throw new ApiError(400, 'accountStatus must be either "active" or "suspended".')
  }
  if (String(id) === req.user._id.toString() && accountStatus !== 'active') {
    throw new ApiError(400, 'Administrators cannot suspend their own account.')
  }

  const cleanReason =
    accountStatus === 'suspended'
      ? optionalString(reason, 'reason', { max: 300 }) || 'Suspended by administrator'
      : ''

  const updateOp =
    accountStatus === 'suspended'
      ? {
          $set: { accountStatus, suspensionReason: cleanReason, trustedDevices: [] },
          $inc: { tokenVersion: 1 },
        }
      : { $set: { accountStatus, suspensionReason: '' } }

  const user = await User.findByIdAndUpdate(id, updateOp, { returnDocument: 'after' })
  if (!user) {
    throw new ApiError(404, 'User not found.')
  }

  await recordAdminAudit({
    admin: req.user,
    action: 'user_status_updated',
    targetType: 'user',
    targetId: user._id,
    summary: `Set ${user.email} status to "${accountStatus}"${cleanReason ? ` (${cleanReason})` : ''}`,
  })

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
    { $set: { role, trustedDevices: [] }, $inc: { tokenVersion: 1 } },
    { returnDocument: 'after' },
  )
  if (!user) {
    throw new ApiError(404, 'User not found.')
  }

  await recordAdminAudit({
    admin: req.user,
    action: 'user_role_updated',
    targetType: 'user',
    targetId: user._id,
    summary: `Changed ${user.email} role to "${role}"`,
  })

  res.status(200).json({
    success: true,
    message: `User role updated to "${role}".`,
    data: { user },
  })
})

export const getUserDetails = asyncHandler(async (req, res) => {
  const { id } = req.params
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid user ID.')
  }

  const targetUser = await User.findById(id).select('+trustedDevices')
  if (!targetUser) {
    throw new ApiError(404, 'User not found.')
  }

  const [listingsCount, buyerOrdersCount, sellerOrdersCount, recentLogins] = await Promise.all([
    Product.countDocuments({ sellerId: id }),
    Order.countDocuments({ buyerId: id }),
    Order.countDocuments({ sellerId: id }),
    LoginActivity.find({ userId: id }).sort({ createdAt: -1 }).limit(10),
  ])

  const trustedDeviceCount = Array.isArray(targetUser.trustedDevices)
    ? targetUser.trustedDevices.filter((d) => new Date(d.expiresAt).getTime() > Date.now()).length
    : 0

  res.status(200).json({
    success: true,
    data: {
      user: targetUser.toJSON(),
      stats: {
        listingsCount,
        buyerOrdersCount,
        sellerOrdersCount,
        trustedDeviceCount,
      },
      recentLogins,
    },
  })
})

export const revokeUserSessions = asyncHandler(async (req, res) => {
  const { id } = req.params
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid user ID.')
  }

  const user = await User.findByIdAndUpdate(
    id,
    { $inc: { tokenVersion: 1 }, $set: { trustedDevices: [] } },
    { returnDocument: 'after' },
  )
  if (!user) {
    throw new ApiError(404, 'User not found.')
  }

  await recordAdminAudit({
    admin: req.user,
    action: 'user_sessions_revoked',
    targetType: 'user',
    targetId: user._id,
    summary: `Revoked active sessions & trusted devices for ${user.email}`,
  })

  res.status(200).json({
    success: true,
    message: `All active sessions and remembered devices revoked for ${user.fullName}.`,
    data: { user },
  })
})

export const verifyUserEmailByAdmin = asyncHandler(async (req, res) => {
  const { id } = req.params
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid user ID.')
  }

  const user = await User.findByIdAndUpdate(
    id,
    {
      $set: {
        isEmailVerified: true,
        verifyTokenHash: '',
        verifyTokenExpiresAt: null,
      },
    },
    { returnDocument: 'after' },
  )
  if (!user) {
    throw new ApiError(404, 'User not found.')
  }

  await recordAdminAudit({
    admin: req.user,
    action: 'user_email_verified',
    targetType: 'user',
    targetId: user._id,
    summary: `Manually marked email verified for ${user.email}`,
  })

  res.status(200).json({
    success: true,
    message: `Verified email for ${user.email}.`,
    data: { user },
  })
})

export const listListingsForModeration = asyncHandler(async (req, res) => {
  const filter = {}
  if (req.query.status && req.query.status !== 'all') {
    filter.status = String(req.query.status).trim().toLowerCase()
  }
  if (String(req.query.featured || '').trim().toLowerCase() === 'true') {
    filter.isFeatured = true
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
      .sort({ isFeatured: -1, updatedAt: -1 })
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

  const updateFields = status === 'active' ? { status } : { status, isFeatured: false, featuredAt: null }
  const product = await Product.findByIdAndUpdate(
    id,
    { $set: updateFields },
    { returnDocument: 'after' },
  )

  if (!product) {
    throw new ApiError(404, 'Product not found.')
  }

  await recordAdminAudit({
    admin: req.user,
    action: 'listing_moderated',
    targetType: 'product',
    targetId: product._id,
    summary: `Set listing "${product.title}" status to "${status}"`,
  })

  res.status(200).json({
    success: true,
    message: `Product listing moderation status set to "${status}".`,
    data: { product },
  })
})

export const featureListing = asyncHandler(async (req, res) => {
  const { id } = req.params
  const { isFeatured } = req.body || {}

  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid product ID.')
  }
  if (typeof isFeatured !== 'boolean') {
    throw new ApiError(400, 'isFeatured must be a boolean.')
  }

  const existing = await Product.findById(id)
  if (!existing) {
    throw new ApiError(404, 'Product not found.')
  }
  if (isFeatured && existing.status !== 'active') {
    throw new ApiError(400, 'Only active product listings can be featured.')
  }

  existing.isFeatured = isFeatured
  existing.featuredAt = isFeatured ? new Date() : null
  await existing.save()

  await recordAdminAudit({
    admin: req.user,
    action: 'listing_featured',
    targetType: 'product',
    targetId: existing._id,
    summary: `${isFeatured ? 'Featured' : 'Unfeatured'} listing "${existing.title}"`,
  })

  res.status(200).json({
    success: true,
    message: isFeatured
      ? `"${existing.title}" is now featured.`
      : `Removed "${existing.title}" from featured listings.`,
    data: { product: existing },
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
      $set: { accountStatus: 'suspended', trustedDevices: [] },
      $inc: { tokenVersion: 1 },
    })
  }

  report.status = status
  report.reviewedBy = req.user._id
  report.resolutionNote = validResolutionNote
  await report.save()

  await recordAdminAudit({
    admin: req.user,
    action: 'report_resolved',
    targetType: 'report',
    targetId: report._id,
    summary: `Resolved ${report.targetType} report as "${status}" (action: ${action})`,
  })

  res.status(200).json({
    success: true,
    message: `Report marked as "${status}".`,
    data: { report, appliedAction: action },
  })
})

export const getSystemAudit = asyncHandler(async (_req, res) => {
  const audit = await getSystemAuditSnapshot()
  res.status(200).json({
    success: true,
    data: { audit },
  })
})

export const exportSystemAudit = asyncHandler(async (req, res) => {
  const format = String(req.query.format || 'json').trim().toLowerCase()
  const audit = await getSystemAuditSnapshot()

  if (format === 'csv') {
    const csvEscape = (val) => `"${String(val ?? '').replaceAll('"', '""')}"`
    const rows = [
      ['Metric', 'Value'].map(csvEscape).join(','),
      ['Captured At', audit.capturedAt].map(csvEscape).join(','),
      ['Environment', audit.runtime.environment].map(csvEscape).join(','),
      ['Uptime (s)', audit.runtime.uptimeSeconds].map(csvEscape).join(','),
      ['Heap Used (MB)', audit.runtime.heapUsedMb].map(csvEscape).join(','),
      ['Connected Sockets', audit.runtime.connectedSockets].map(csvEscape).join(','),
      ['Database Status', audit.dependencies.database.status].map(csvEscape).join(','),
      ['Database Ping (ms)', audit.dependencies.database.pingMs ?? 'N/A'].map(csvEscape).join(','),
      ['AI Service Status', audit.dependencies.aiService.status].map(csvEscape).join(','),
      ['AI Service Ping (ms)', audit.dependencies.aiService.pingMs ?? 'N/A'].map(csvEscape).join(','),
      ['AI Vision Provider', audit.dependencies.aiService.visionProvider || 'heuristic-vision'].map(csvEscape).join(','),
      ['AI Circuit State', audit.ai?.telemetry?.circuitState || 'closed'].map(csvEscape).join(','),
      ['AI Total Calls', audit.ai?.telemetry?.totalCalls ?? 0].map(csvEscape).join(','),
      ['AI Fallback Rate (%)', audit.ai?.telemetry?.fallbackRatePct ?? 0].map(csvEscape).join(','),
      ['Avg Latency (ms)', audit.api.avgLatencyMs].map(csvEscape).join(','),
      ['P95 Latency (ms)', audit.api.p95LatencyMs].map(csvEscape).join(','),
      ['P99 Latency (ms)', audit.api.p99LatencyMs].map(csvEscape).join(','),
      ['Requests Last Minute', audit.api.requestsLastMinute].map(csvEscape).join(','),
      ['5xx Error Rate (%)', audit.api.errorRatePct].map(csvEscape).join(','),
    ]
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', 'attachment; filename="sportx-system-audit.csv"')
    return res.status(200).send(rows.join('\n'))
  }

  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Content-Disposition', 'attachment; filename="sportx-system-audit.json"')
  return res.status(200).send(JSON.stringify(audit, null, 2))
})

export const runAiDiagnostics = asyncHandler(async (_req, res) => {
  const sampleCategories = [
    { id: 'diag-cricket', slug: 'cricket', name: 'Cricket' },
    { id: 'diag-badminton', slug: 'badminton', name: 'Badminton' },
    { id: 'diag-football', slug: 'football', name: 'Football' },
  ]
  const sampleCandidates = [
    {
      id: 'diag-1',
      title: 'CA Pro English Willow Cricket Bat',
      brand: 'CA',
      categorySlug: 'cricket',
      categoryName: 'Cricket',
      condition: 'good',
      price: 18500,
      city: 'Lahore',
      viewsCount: 24,
      wishlistCount: 4,
    },
    {
      id: 'diag-2',
      title: 'CA Gold Match Cricket Bat',
      brand: 'CA',
      categorySlug: 'cricket',
      categoryName: 'Cricket',
      condition: 'like_new',
      price: 23000,
      city: 'Karachi',
      viewsCount: 19,
      wishlistCount: 3,
    },
    {
      id: 'diag-3',
      title: 'Yonex Astrox Carbon Badminton Racket',
      brand: 'Yonex',
      categorySlug: 'badminton',
      categoryName: 'Badminton',
      condition: 'new',
      price: 14500,
      city: 'Islamabad',
      viewsCount: 35,
      wishlistCount: 6,
    },
  ]

  const measure = async (moduleName, endpoint, fn, summarize) => {
    const startNs = process.hrtime.bigint()
    try {
      const result = await fn()
      const latencyMs = Math.round((Number(process.hrtime.bigint() - startNs) / 1e6) * 100) / 100
      return {
        module: moduleName,
        endpoint,
        ok: true,
        source: result?.source || 'catalog-fallback',
        latencyMs,
        detail: summarize(result),
      }
    } catch (err) {
      const latencyMs = Math.round((Number(process.hrtime.bigint() - startNs) / 1e6) * 100) / 100
      return {
        module: moduleName,
        endpoint,
        ok: false,
        source: 'error',
        latencyMs,
        detail: err.message || 'Diagnostic check failed',
      }
    }
  }

  const checks = await Promise.all([
    measure(
      'Natural-Language Search',
      '/parse-search',
      () =>
        parseSearchWithAi({
          query: 'used cricket bat under 20k in lhr',
          categories: sampleCategories,
        }),
      (r) =>
        r?.isNaturalLanguage
          ? `Extracted ${r.filters?.category || 'sport'} · ${r.filters?.city || 'city'} · max PKR ${r.filters?.maxPrice || '—'}`
          : 'Parsed as literal search',
    ),
    measure(
      'Fair Price Estimator',
      '/estimate-price',
      () =>
        estimatePriceFromAi({
          categorySlug: 'cricket',
          condition: 'good',
          brand: 'CA',
          title: 'CA Cricket Bat',
          comparables: sampleCandidates,
        }),
      (r) =>
        r?.hasEstimate
          ? `Suggested PKR ${Number(r.suggestedPrice).toLocaleString()} (${r.confidence} confidence)`
          : 'Insufficient comparables',
    ),
    measure(
      'Personalized Recommendations',
      '/recommendations',
      () =>
        getRecommendationsFromAi({
          candidates: sampleCandidates,
          interactions: [{ categorySlug: 'cricket', eventType: 'search', searchQuery: 'willow bat', weight: 2 }],
          wishlistProductIds: [],
          preferredCity: 'Lahore',
          limit: 2,
        }),
      (r) => `Ranked ${r?.items?.length || 0} items (${r?.mode || 'trending'} mode)`,
    ),
  ])

  res.status(200).json({
    success: true,
    data: {
      diagnostics: {
        checkedAt: new Date().toISOString(),
        checks,
        telemetry: getAiTelemetrySummary(),
      },
    },
  })
})

export const getLoginLogs = asyncHandler(async (req, res) => {
  const filter = {}
  const status = String(req.query.status || 'all').trim().toLowerCase()
  if (status !== 'all') {
    if (!['success', 'failed', 'blocked'].includes(status)) {
      throw new ApiError(400, 'status must be one of: all, success, failed, blocked.')
    }
    filter.status = status
  }

  const role = String(req.query.role || 'all').trim().toLowerCase()
  if (role !== 'all' && ALLOWED_ROLES.has(role)) {
    filter.role = role
  }

  const q = String(req.query.q || '').trim()
  if (q) {
    const regex = { $regex: escapeRegex(q), $options: 'i' }
    filter.$or = [{ email: regex }, { fullName: regex }, { ip: regex }]
  }

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 25))
  const skip = (page - 1) * limit

  const [logs, total] = await Promise.all([
    LoginActivity.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    LoginActivity.countDocuments(filter),
  ])

  const totalPages = Math.ceil(total / limit) || 1

  res.status(200).json({
    success: true,
    data: {
      logs,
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

export const getAdminAuditLogs = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 25))
  const skip = (page - 1) * limit

  const [logs, total] = await Promise.all([
    AdminAuditLog.find({}).sort({ createdAt: -1 }).skip(skip).limit(limit),
    AdminAuditLog.countDocuments({}),
  ])

  const totalPages = Math.ceil(total / limit) || 1

  res.status(200).json({
    success: true,
    data: {
      logs,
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

export const listOrdersForAdmin = asyncHandler(async (req, res) => {
  const filter = {}
  const status = String(req.query.status || 'all').trim().toLowerCase()
  if (status !== 'all') {
    if (!ORDER_STATUSES.includes(status)) {
      throw new ApiError(400, `Invalid order status filter: ${status}`)
    }
    filter.orderStatus = status
  }

  const q = String(req.query.q || '').trim()
  if (q) {
    const regex = { $regex: escapeRegex(q), $options: 'i' }
    filter.$or = [{ orderNumber: regex }, { 'productSnapshot.title': regex }]
  }

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20))
  const skip = (page - 1) * limit

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('buyerId', 'fullName email')
      .populate('sellerId', 'fullName email'),
    Order.countDocuments(filter),
  ])

  const totalPages = Math.ceil(total / limit) || 1

  res.status(200).json({
    success: true,
    data: {
      orders,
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
