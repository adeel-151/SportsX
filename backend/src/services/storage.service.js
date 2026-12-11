import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { Order, Product } from '../models/index.js'
import { ApiError } from '../utils/ApiError.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

export const UPLOADS_ROOT_DIR = path.resolve(__dirname, '../../uploads')
export const PRODUCT_UPLOADS_DIR = path.join(UPLOADS_ROOT_DIR, 'products')
export const MAX_IMAGE_PIXELS = 20_000_000
export const ORPHAN_IMAGE_RETENTION_MS = 30 * 24 * 60 * 60 * 1000

const MIME_TO_EXTENSION = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
}

export function getExtensionForMime(mimeType) {
  return MIME_TO_EXTENSION[mimeType] || null
}

export async function sanitizeProductImages(files = []) {
  const sanitizedFiles = []

  for (const file of files) {
    const expectedFormat = {
      'image/jpeg': 'jpeg',
      'image/png': 'png',
      'image/webp': 'webp',
    }[file.mimetype]

    if (!expectedFormat || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
      throw new ApiError(400, 'Only non-empty valid JPEG, PNG, and WebP images are allowed.')
    }

    let image
    let metadata
    try {
      image = sharp(file.buffer, {
        failOn: 'error',
        limitInputPixels: MAX_IMAGE_PIXELS,
      })
      metadata = await image.metadata()
    } catch {
      throw new ApiError(400, 'Image content is invalid or could not be decoded.')
    }

    if (
      metadata.format !== expectedFormat ||
      !metadata.width ||
      !metadata.height ||
      metadata.width * metadata.height > MAX_IMAGE_PIXELS ||
      (metadata.pages || 1) > 1
    ) {
      throw new ApiError(400, 'Image content must match its file type and stay within the image limits.')
    }

    const pipeline = image.rotate()
    let buffer
    try {
      buffer = await (
        expectedFormat === 'jpeg'
          ? pipeline.jpeg({ quality: 90 })
          : expectedFormat === 'png'
            ? pipeline.png()
            : pipeline.webp({ quality: 90 })
      ).toBuffer()
    } catch {
      throw new ApiError(400, 'Image content is invalid or could not be decoded.')
    }
    sanitizedFiles.push({ ...file, buffer })
  }

  return sanitizedFiles
}

/**
 * Saves uploaded in-memory image buffers to local disk storage.
 * Swap this implementation for Cloudinary/S3 in production without changing callers.
 */
export async function saveProductImages(files = [], baseUrl = '', ownerId = '') {
  if (!Array.isArray(files) || files.length === 0) {
    return []
  }

  await fs.mkdir(PRODUCT_UPLOADS_DIR, { recursive: true })

  const normalizedBase = baseUrl ? baseUrl.replace(/\/+$/, '') : ''
  const ownerHex = /^[a-f0-9]{24}$/i.test(String(ownerId || '')) ? String(ownerId).toLowerCase() : ''
  const savedImages = []

  for (let index = 0; index < files.length; index += 1) {
    const file = files[index]
    const ext = getExtensionForMime(file.mimetype)
    if (!ext) {
      throw new Error(`Unsupported image MIME type: ${file.mimetype}`)
    }

    const uniqueId = `prod_${Date.now()}_${ownerHex}${crypto.randomBytes(6).toString('hex')}`
    const filename = `${uniqueId}${ext}`
    const targetPath = path.join(PRODUCT_UPLOADS_DIR, filename)

    await fs.writeFile(targetPath, file.buffer)

    const relativeUrl = `/uploads/products/${filename}`
    savedImages.push({
      url: normalizedBase ? `${normalizedBase}${relativeUrl}` : relativeUrl,
      publicId: `products/${filename}`,
      isPrimary: index === 0,
    })
  }

  return savedImages
}

export async function cleanupOrphanedProductImages({
  now = Date.now(),
  productModel = Product,
  orderModel = Order,
  uploadsDir = PRODUCT_UPLOADS_DIR,
  deleteImage = deleteStoredImage,
} = {}) {
  let filenames
  try {
    filenames = await fs.readdir(uploadsDir)
  } catch (error) {
    if (error.code === 'ENOENT') {
      return 0
    }
    throw error
  }

  const expiredFiles = []
  for (const filename of filenames) {
    if (!/^prod_\d+_[a-f0-9]+\.(?:jpg|png|webp)$/.test(filename)) {
      continue
    }

    const filePath = path.join(uploadsDir, filename)
    const stats = await fs.stat(filePath)
    if (now - stats.mtimeMs >= ORPHAN_IMAGE_RETENTION_MS) {
      expiredFiles.push({ filename, publicId: `products/${filename}` })
    }
  }
  if (expiredFiles.length === 0) {
    return 0
  }

  let deletedCount = 0
  for (let offset = 0; offset < expiredFiles.length; offset += 500) {
    const batch = expiredFiles.slice(offset, offset + 500)
    const publicIds = batch.map((file) => file.publicId)
    const imageUrlPatterns = batch.map(
      (file) =>
        new RegExp(
          `/uploads/products/${file.filename.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:[?#].*)?$`,
        ),
    )
    const [products, orders] = await Promise.all([
      productModel
        .find({
          status: { $ne: 'removed' },
          'images.publicId': { $in: publicIds },
        })
        .select('images.publicId')
        .lean(),
      orderModel
        .find({ 'productSnapshot.imageUrl': { $in: imageUrlPatterns } })
        .select('productSnapshot.imageUrl')
        .lean(),
    ])
    const referencedPublicIds = new Set(
      products.flatMap((product) => (product.images || []).map((image) => image.publicId)),
    )
    const referencedImageUrls = new Set(orders.map((order) => order.productSnapshot.imageUrl))

    const referencedFilenamePattern = /\/uploads\/products\/([^/?#]+)(?:[?#].*)?$/
    const referencedFilenames = new Set(
      Array.from(referencedImageUrls, (url) =>
        typeof url === 'string' ? url.match(referencedFilenamePattern)?.[1] : null,
      ).filter(Boolean),
    )
    const orphanFiles = batch.filter(
      (file) =>
        !referencedPublicIds.has(file.publicId) && !referencedFilenames.has(file.filename),
    )
    const deleted = await Promise.all(orphanFiles.map((file) => deleteImage(file.publicId)))
    deletedCount += deleted.filter(Boolean).length
  }
  return deletedCount
}

export async function deleteStoredImage(publicId) {
  if (!publicId || typeof publicId !== 'string') {
    return false
  }

  // Prevent directory traversal outside UPLOADS_ROOT_DIR
  const resolved = path.resolve(UPLOADS_ROOT_DIR, publicId)
  if (!resolved.startsWith(UPLOADS_ROOT_DIR + path.sep)) {
    return false
  }

  try {
    await fs.unlink(resolved)
    return true
  } catch (error) {
    if (error.code === 'ENOENT') {
      return false
    }
    throw error
  }
}
