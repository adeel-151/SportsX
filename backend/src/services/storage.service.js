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
const CLOUDINARY_API_TIMEOUT_MS = 30_000

function getStorageProvider() {
  return (process.env.IMAGE_STORAGE_PROVIDER || 'local').trim().toLowerCase()
}

function getCloudinaryConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim()
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim()
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim()
  if (!cloudName || !apiKey || !apiSecret) {
    throw new ApiError(503, 'Cloud image storage is not configured. Set the Cloudinary environment variables.')
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(cloudName)) {
    throw new ApiError(503, 'Cloudinary cloud name is invalid.')
  }
  return { cloudName, apiKey, apiSecret }
}

function signCloudinaryParams(params, apiSecret) {
  const serialized = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join('&')
  return crypto.createHash('sha1').update(`${serialized}${apiSecret}`).digest('hex')
}

async function cloudinaryRequest(url, options = {}) {
  let response
  try {
    response = await fetch(url, {
      ...options,
      signal: AbortSignal.timeout(CLOUDINARY_API_TIMEOUT_MS),
    })
  } catch (error) {
    throw new ApiError(503, `Cloud image storage is unavailable: ${error.message}`)
  }

  let payload
  try {
    payload = await response.json()
  } catch {
    throw new ApiError(503, 'Cloud image storage returned an invalid response.')
  }
  if (!response.ok) {
    const message = payload?.error?.message || 'Cloud image storage rejected the request.'
    throw new ApiError(503, message)
  }
  return payload
}

function cloudinaryDeliveryUrl(url, transformation) {
  return url.replace('/image/upload/', `/image/upload/${transformation}/`)
}

async function uploadCloudinaryImage(file, publicId) {
  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig()
  const timestamp = Math.floor(Date.now() / 1000)
  const cloudPublicId = `products/${publicId}`
  const params = { public_id: cloudPublicId, timestamp }
  const form = new FormData()
  form.set('file', new Blob([file.buffer], { type: file.mimetype }), file.originalname || 'product-image')
  form.set('api_key', apiKey)
  form.set('public_id', params.public_id)
  form.set('timestamp', String(timestamp))
  form.set('signature', signCloudinaryParams(params, apiSecret))

  const uploaded = await cloudinaryRequest(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    { method: 'POST', body: form },
  )
  if (!uploaded.public_id || !uploaded.secure_url) {
    throw new ApiError(503, 'Cloud image storage did not return an image URL.')
  }
  return {
    url: cloudinaryDeliveryUrl(uploaded.secure_url, 'w_1600,c_limit/f_auto/q_auto'),
    thumbnailUrl: cloudinaryDeliveryUrl(uploaded.secure_url, 'w_640,h_640,c_fill/f_auto/q_auto'),
    publicId: uploaded.public_id,
  }
}

async function deleteCloudinaryImage(publicId) {
  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig()
  const timestamp = Math.floor(Date.now() / 1000)
  const params = { public_id: publicId, timestamp }
  const form = new URLSearchParams({
    api_key: apiKey,
    public_id: publicId,
    timestamp: String(timestamp),
    signature: signCloudinaryParams(params, apiSecret),
  })
  const result = await cloudinaryRequest(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`,
    { method: 'POST', body: form },
  )
  return result.result === 'ok'
}

async function listCloudinaryProductImages() {
  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig()
  const auth = Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')
  const resources = []
  let nextCursor

  do {
    const params = new URLSearchParams({ prefix: 'products/prod_', max_results: '500' })
    if (nextCursor) params.set('next_cursor', nextCursor)
    let response
    try {
      response = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/resources/image/upload?${params}`,
        {
          headers: { Authorization: `Basic ${auth}` },
          signal: AbortSignal.timeout(CLOUDINARY_API_TIMEOUT_MS),
        },
      )
    } catch (error) {
      throw new ApiError(503, `Cloud image cleanup could not reach Cloudinary: ${error.message}`)
    }
    const payload = await response.json().catch(() => null)
    if (!response.ok) {
      throw new ApiError(503, payload?.error?.message || 'Cloud image cleanup failed.')
    }
    resources.push(...(payload.resources || []))
    nextCursor = payload.next_cursor || null
  } while (nextCursor)

  return resources
}

const MIME_TO_EXTENSION = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
}

export function getExtensionForMime(mimeType) {
  return MIME_TO_EXTENSION[mimeType] || null
}

async function validateAndInspectImageFile(file) {
  const expectedFormat = {
    'image/jpeg': 'jpeg',
    'image/png': 'png',
    'image/webp': 'webp',
  }[file?.mimetype]

  if (!expectedFormat || !Buffer.isBuffer(file?.buffer) || file.buffer.length === 0) {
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

  return { expectedFormat, image, metadata }
}

export async function sanitizeProductImages(files = []) {
  const sanitizedFiles = []

  for (const file of files) {
    const { expectedFormat, image } = await validateAndInspectImageFile(file)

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

/** Save sanitized buffers through the configured durable cloud or local adapter. */
export async function saveProductImages(files = [], baseUrl = '', ownerId = '') {
  if (!Array.isArray(files) || files.length === 0) {
    return []
  }

  const normalizedBase = baseUrl ? baseUrl.replace(/\/+$/, '') : ''
  const ownerHex = /^[a-f0-9]{24}$/i.test(String(ownerId || '')) ? String(ownerId).toLowerCase() : ''
  const savedImages = []

  if (getStorageProvider() === 'cloudinary') {
    try {
      for (let index = 0; index < files.length; index += 1) {
        const publicId = `prod_${Date.now()}_${ownerHex}${crypto.randomBytes(6).toString('hex')}`
        const uploaded = await uploadCloudinaryImage(files[index], publicId)
        savedImages.push({ ...uploaded, isPrimary: index === 0 })
      }
      return savedImages
    } catch (error) {
      await Promise.allSettled(savedImages.map((image) => deleteCloudinaryImage(image.publicId)))
      throw error
    }
  }

  if (getStorageProvider() !== 'local') {
    throw new ApiError(503, 'IMAGE_STORAGE_PROVIDER must be either "local" or "cloudinary".')
  }

  await fs.mkdir(PRODUCT_UPLOADS_DIR, { recursive: true })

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
      thumbnailUrl: normalizedBase ? `${normalizedBase}${relativeUrl}` : relativeUrl,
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
  if (getStorageProvider() === 'cloudinary') {
    const resources = await listCloudinaryProductImages()
    const expiredResources = resources.filter(
      (resource) =>
        /^products\/prod_[a-zA-Z0-9_-]+$/.test(resource.public_id || '') &&
        now - new Date(resource.created_at).getTime() >= ORPHAN_IMAGE_RETENTION_MS,
    )
    let deletedCount = 0

    for (let offset = 0; offset < expiredResources.length; offset += 500) {
      const batch = expiredResources.slice(offset, offset + 500)
      const publicIds = batch.map((resource) => resource.public_id)
      const imageNameRegexes = publicIds.map((publicId) => {
        const imageName = publicId.split('/').at(-1)
        const escapedName = imageName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        return new RegExp(`${escapedName}(?:\\.[a-z0-9]+)?(?:[?#].*)?$`, 'i')
      })
      const [products, orders] = await Promise.all([
        productModel
          .find({ status: { $ne: 'removed' }, 'images.publicId': { $in: publicIds } })
          .select('images.publicId')
          .lean(),
        orderModel
          .find({
            $or: [
              { 'productSnapshot.imagePublicId': { $in: publicIds } },
              { 'productSnapshot.imageUrl': { $in: imageNameRegexes } },
            ],
          })
          .select('productSnapshot.imagePublicId productSnapshot.imageUrl')
          .lean(),
      ])
      const referencedPublicIds = new Set([
        ...products.flatMap((product) => (product.images || []).map((image) => image.publicId)),
        ...orders.map((order) => order.productSnapshot?.imagePublicId).filter(Boolean),
      ])
      const referencedNames = new Set(
        orders
          .map((order) => order.productSnapshot?.imageUrl?.match(/\/v\d+\/([^/?#]+)(?:[?#].*)?$/)?.[1])
          .filter(Boolean)
          .map((name) => name.replace(/\.[a-z0-9]+$/i, '')),
      )
      const orphans = batch.filter((resource) => {
        const name = resource.public_id.split('/').at(-1)
        return !referencedPublicIds.has(resource.public_id) && !referencedNames.has(name)
      })
      const deleted = await Promise.all(orphans.map((resource) => deleteCloudinaryImage(resource.public_id)))
      deletedCount += deleted.filter(Boolean).length
    }
    return deletedCount
  }

  if (getStorageProvider() !== 'local') {
    throw new ApiError(503, 'IMAGE_STORAGE_PROVIDER must be either "local" or "cloudinary".')
  }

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

  if (/^products\/prod_\d+_[a-f0-9]+$/i.test(publicId) && getStorageProvider() === 'cloudinary') {
    return deleteCloudinaryImage(publicId)
  }

  // Prevent directory traversal outside UPLOADS_ROOT_DIR for legacy/local files.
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

export async function extractImageVisualSummary(file) {
  const { image, metadata } = await validateAndInspectImageFile(file)
  const [stats, thumbBuffer] = await Promise.all([
    image.clone().stats(),
    image.clone().rotate().resize({ width: 224, height: 224, fit: 'inside' }).jpeg({ quality: 75 }).toBuffer(),
  ])
  const dom = stats?.dominant || { r: 128, g: 128, b: 128 }
  return {
    filename: String(file.originalname || ''),
    mimeType: String(file.mimetype || ''),
    width: metadata.width,
    height: metadata.height,
    dominantRgb: [Math.round(dom.r || 0), Math.round(dom.g || 0), Math.round(dom.b || 0)],
    imageBase64: thumbBuffer.toString('base64'),
  }
}
