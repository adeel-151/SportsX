import multer from 'multer'
import { ApiError } from '../utils/ApiError.js'

export const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp'])
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB
export const MAX_PRODUCT_IMAGES = 6

export function validateImageFile(file) {
  if (!file || !ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
    return new ApiError(400, 'Only JPEG, PNG, and WebP images are allowed.')
  }
  return null
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: MAX_PRODUCT_IMAGES,
  },
  fileFilter(_req, file, cb) {
    const error = validateImageFile(file)
    if (error) {
      return cb(error)
    }
    return cb(null, true)
  },
})

export function uploadProductImagesMiddleware(req, res, next) {
  upload.array('images', MAX_PRODUCT_IMAGES)(req, res, (err) => {
    if (!err) {
      return next()
    }

    if (err instanceof ApiError) {
      return next(err)
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new ApiError(400, 'Each image must be 5 MB or smaller.'))
      }
      if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
        return next(
          new ApiError(400, `You can upload at most ${MAX_PRODUCT_IMAGES} images using field "images".`),
        )
      }
      return next(new ApiError(400, err.message))
    }

    return next(err)
  })
}
