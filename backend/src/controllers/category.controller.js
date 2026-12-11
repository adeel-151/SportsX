import mongoose from 'mongoose'
import { Category } from '../models/index.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export function slugifyCategoryName(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function buildCategoryTree(categories) {
  const map = new Map()
  const roots = []

  for (const cat of categories) {
    map.set(cat._id.toString(), { ...cat.toJSON(), subcategories: [] })
  }

  for (const cat of categories) {
    const node = map.get(cat._id.toString())
    const parentKey = cat.parentId ? cat.parentId.toString() : null
    if (parentKey && map.has(parentKey)) {
      map.get(parentKey).subcategories.push(node)
    } else {
      roots.push(node)
    }
  }

  return roots
}

export const listCategories = asyncHandler(async (req, res) => {
  const includeInactive = req.query.includeInactive === 'true' && req.user?.role === 'admin'
  const asTree = req.query.tree === 'true'

  const filter = includeInactive ? {} : { isActive: true }
  const categories = await Category.find(filter).sort({ sortOrder: 1, name: 1 })

  res.status(200).json({
    success: true,
    data: {
      categories: asTree ? buildCategoryTree(categories) : categories,
    },
  })
})

export const getCategory = asyncHandler(async (req, res) => {
  const { slugOrId } = req.params
  const query = mongoose.isValidObjectId(slugOrId)
    ? { _id: slugOrId }
    : { slug: String(slugOrId).trim().toLowerCase() }

  const category = await Category.findOne(query)
  if (!category || (!category.isActive && req.user?.role !== 'admin')) {
    throw new ApiError(404, 'Category not found.')
  }

  res.status(200).json({
    success: true,
    data: { category },
  })
})

export const createCategory = asyncHandler(async (req, res) => {
  const { name, slug, parentId = null, icon = '', sortOrder = 0 } = req.body || {}

  if (typeof name !== 'string' || name.trim().length < 2 || /[<>]/.test(name)) {
    throw new ApiError(400, 'Category name must be a valid string of at least 2 characters.')
  }

  const computedSlug = slug ? slugifyCategoryName(slug) : slugifyCategoryName(name)
  if (!computedSlug) {
    throw new ApiError(400, 'A valid category slug could not be generated.')
  }

  if (parentId !== null && parentId !== '') {
    if (!mongoose.isValidObjectId(parentId)) {
      throw new ApiError(400, 'Invalid parentId.')
    }
    const parent = await Category.findById(parentId)
    if (!parent) {
      throw new ApiError(404, 'Parent category not found.')
    }
  }

  const category = await Category.create({
    name: String(name).trim(),
    slug: computedSlug,
    parentId: parentId || null,
    icon: String(icon || '').trim(),
    sortOrder: Number.isFinite(Number(sortOrder)) ? Number(sortOrder) : 0,
    isActive: true,
  })

  res.status(201).json({
    success: true,
    message: 'Category created successfully.',
    data: { category },
  })
})

export const updateCategory = asyncHandler(async (req, res) => {
  const { id } = req.params
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid category ID.')
  }

  const { name, slug, parentId, icon, sortOrder, isActive } = req.body || {}
  const updates = {}

  if (name !== undefined) {
    if (typeof name !== 'string' || /[<>]/.test(name)) {
      throw new ApiError(400, 'Category name must be a valid string.')
    }
    const trimmed = name.trim()
    if (trimmed.length < 2) {
      throw new ApiError(400, 'Category name must be at least 2 characters.')
    }
    updates.name = trimmed
  }

  if (slug !== undefined) {
    const normalizedSlug = slugifyCategoryName(slug)
    if (!normalizedSlug) {
      throw new ApiError(400, 'Invalid category slug.')
    }
    updates.slug = normalizedSlug
  }

  if (parentId !== undefined) {
    if (parentId === null || parentId === '') {
      updates.parentId = null
    } else {
      if (!mongoose.isValidObjectId(parentId) || String(parentId) === String(id)) {
        throw new ApiError(400, 'Invalid parentId.')
      }
      const parent = await Category.findById(parentId)
      if (!parent) {
        throw new ApiError(404, 'Parent category not found.')
      }
      updates.parentId = parentId
    }
  }

  if (icon !== undefined) {
    updates.icon = String(icon).trim()
  }

  if (sortOrder !== undefined) {
    const parsedOrder = Number(sortOrder)
    if (!Number.isFinite(parsedOrder)) {
      throw new ApiError(400, 'sortOrder must be a valid number.')
    }
    updates.sortOrder = parsedOrder
  }

  if (isActive !== undefined) {
    updates.isActive = Boolean(isActive)
  }

  const category = await Category.findByIdAndUpdate(id, updates, {
    returnDocument: 'after',
    runValidators: true,
  })

  if (!category) {
    throw new ApiError(404, 'Category not found.')
  }

  res.status(200).json({
    success: true,
    message: 'Category updated successfully.',
    data: { category },
  })
})

export const deactivateCategory = asyncHandler(async (req, res) => {
  const { id } = req.params
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid category ID.')
  }

  const category = await Category.findByIdAndUpdate(
    id,
    { isActive: false },
    { returnDocument: 'after' },
  )

  if (!category) {
    throw new ApiError(404, 'Category not found.')
  }

  res.status(200).json({
    success: true,
    message: 'Category deactivated successfully.',
    data: { category },
  })
})
