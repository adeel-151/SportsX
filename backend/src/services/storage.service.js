import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

export const UPLOADS_ROOT_DIR = path.resolve(__dirname, '../../uploads')
export const PRODUCT_UPLOADS_DIR = path.join(UPLOADS_ROOT_DIR, 'products')

const MIME_TO_EXTENSION = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
}

export function getExtensionForMime(mimeType) {
  return MIME_TO_EXTENSION[mimeType] || null
}

/**
 * Saves uploaded in-memory image buffers to local disk storage.
 * Swap this implementation for Cloudinary/S3 in production without changing callers.
 */
export async function saveProductImages(files = [], baseUrl = '') {
  if (!Array.isArray(files) || files.length === 0) {
    return []
  }

  await fs.mkdir(PRODUCT_UPLOADS_DIR, { recursive: true })

  const normalizedBase = baseUrl ? baseUrl.replace(/\/+$/, '') : ''
  const savedImages = []

  for (let index = 0; index < files.length; index += 1) {
    const file = files[index]
    const ext = getExtensionForMime(file.mimetype)
    if (!ext) {
      throw new Error(`Unsupported image MIME type: ${file.mimetype}`)
    }

    const uniqueId = `prod_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`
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
