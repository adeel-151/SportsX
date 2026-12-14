import { useEffect, useState } from 'react'
import { productsApi } from '../api/index.js'
import EmptyState from '../components/EmptyState'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import { TableSkeleton } from '../components/Skeletons'
import { resolveMediaUrl } from '../utils/formatters.js'

const DEFAULT_CONDITIONS = [
  { value: 'new', label: 'Brand New' },
  { value: 'like_new', label: 'Like New' },
  { value: 'good', label: 'Good' },
  { value: 'fair', label: 'Fair' },
]

export default function SellListingPage({
  user,
  categories = [],
  editProductId = '',
  onRequireAuth,
  onPublished,
}) {
  const isEditMode = Boolean(editProductId)

  const [title, setTitle] = useState('')
  const [categoryId, setCategoryId] = useState(categories[0]?._id || '')
  const [condition, setCondition] = useState('like_new')
  const [brand, setBrand] = useState('')
  const [price, setPrice] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [status, setStatus] = useState('active')
  const [city, setCity] = useState(user?.location?.city || '')
  const [area, setArea] = useState(user?.location?.area || '')
  const [description, setDescription] = useState('')
  const [existingImages, setExistingImages] = useState([])

  const [selectedFiles, setSelectedFiles] = useState([])
  const [previews, setPreviews] = useState([])
  const [conditions, setConditions] = useState(DEFAULT_CONDITIONS)
  const [loadingListing, setLoadingListing] = useState(isEditMode)
  const [submitting, setSubmitting] = useState(false)
  const [notice, setNotice] = useState({ type: '', text: '' })

  useEffect(() => {
    productsApi
      .getConditions()
      .then((res) => {
        if (res?.data?.conditions?.length) {
          setConditions(res.data.conditions)
        }
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!categoryId && categories[0]?._id && !isEditMode) {
      setCategoryId(categories[0]._id)
    }
  }, [categories, categoryId, isEditMode])

  useEffect(() => {
    if (!isEditMode || !user) {
      setLoadingListing(false)
      return undefined
    }
    let cancelled = false
    setLoadingListing(true)
    productsApi
      .getById(editProductId)
      .then((res) => {
        if (cancelled) return
        const p = res?.data?.product
        if (!p) return
        setTitle(p.title || '')
        setCategoryId(p.categoryId?._id || p.categoryId || '')
        setCondition(p.condition || 'good')
        setBrand(p.brand || '')
        setPrice(String(p.price ?? ''))
        setQuantity(p.quantity ?? 1)
        setStatus(p.status === 'draft' ? 'draft' : 'active')
        setCity(p.location?.city || '')
        setArea(p.location?.area || '')
        setDescription(p.description || '')
        setExistingImages(p.images || [])
      })
      .catch((err) => {
        if (!cancelled) {
          setNotice({ type: 'error', text: err.message || 'Could not load listing for editing.' })
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingListing(false)
      })
    return () => {
      cancelled = true
    }
  }, [isEditMode, editProductId, user])

  useEffect(() => {
    return () => {
      previews.forEach((p) => URL.revokeObjectURL(p.url))
    }
  }, [previews])

  if (!user) {
    return (
      <PageFrame className="narrow-page">
        <EmptyState
          icon="plus"
          title="Sign in to sell gear"
          description="Create a seller account or sign in to publish sports equipment listings."
          action={
            <button className="primary-action page-action" onClick={onRequireAuth}>
              Sign in
            </button>
          }
        />
      </PageFrame>
    )
  }

  if (user.role !== 'seller' && user.role !== 'admin') {
    return (
      <PageFrame className="narrow-page">
        <EmptyState
          icon="plus"
          title="Switch to a Seller account"
          description="Your account is currently set to Buyer. Switch to Seller in your profile to publish listings."
          action={
            <a className="primary-action page-action" href="#/profile">
              Go to Profile
            </a>
          }
        />
      </PageFrame>
    )
  }

  const maxNewFiles = Math.max(0, 6 - existingImages.length)

  const selectPhotos = (event) => {
    const files = Array.from(event.target.files || []).slice(0, maxNewFiles || 6)
    previews.forEach((p) => URL.revokeObjectURL(p.url))
    setSelectedFiles(files)
    setPreviews(files.map((file) => ({ name: file.name, url: URL.createObjectURL(file) })))
    setNotice({ type: '', text: '' })
  }

  const removeExistingImage = (idx) => {
    setExistingImages((prev) => prev.filter((_, i) => i !== idx))
  }

  const submitListing = async (event) => {
    event.preventDefault()

    if (existingImages.length + selectedFiles.length === 0) {
      setNotice({ type: 'error', text: 'Please keep or upload at least one product photo.' })
      return
    }

    setSubmitting(true)
    setNotice({ type: '', text: '' })

    try {
      let newlyUploaded = []
      if (selectedFiles.length > 0) {
        const uploadRes = await productsApi.uploadImages(selectedFiles)
        newlyUploaded = uploadRes?.data?.images || []
      }

      const mergedImages = [...existingImages, ...newlyUploaded].slice(0, 6).map((img, index) => ({
        url: img.url,
        publicId: img.publicId || '',
        isPrimary: index === 0,
      }))

      const payload = {
        categoryId,
        title: title.trim(),
        description: description.trim(),
        brand: brand.trim(),
        price: Number(price),
        condition,
        quantity: Number(quantity),
        location: {
          city: city.trim(),
          area: area.trim(),
        },
        images: mergedImages,
      }

      if (isEditMode) {
        const updateRes = await productsApi.update(editProductId, payload)
        setNotice({ type: 'success', text: 'Listing updated successfully!' })
        onPublished?.(updateRes?.data?.product)
      } else {
        const createRes = await productsApi.create({ ...payload, status })
        setNotice({ type: 'success', text: 'Listing published successfully!' })
        onPublished?.(createRes?.data?.product)
      }
      window.location.hash = '#/seller'
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Could not save listing.' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PageFrame className="narrow-page">
      <PageHeader
        eyebrow="Sell on SportX"
        title={isEditMode ? 'Edit listing' : 'Create a listing'}
        description={
          isEditMode
            ? 'Update your product details, pricing, stock quantity, or photos.'
            : 'Upload clear photos, select a sport category, and set a fair asking price in PKR.'
        }
        action={
          <a className="secondary-action page-action" href="#/seller">
            Back to Seller hub
          </a>
        }
      />
      <section className="panel">
        {loadingListing ? (
          <div className="p-5">
            <TableSkeleton rows={6} cols={2} label="Loading listing details" />
          </div>
        ) : (
          <form className="listing-form" onSubmit={submitListing}>
            <label>
              Product title
              <input
                name="title"
                required
                minLength={3}
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. CA Plus 15000 English Willow Cricket Bat"
              />
            </label>

            <div className="form-row">
              <label>
                Sport category
                <select
                  name="categoryId"
                  required
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  <option value="" disabled>
                    Select sport category
                  </option>
                  {categories.map((cat) => (
                    <option key={cat._id} value={cat._id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Condition grade
                <select
                  name="condition"
                  required
                  value={condition}
                  onChange={(e) => setCondition(e.target.value)}
                >
                  {conditions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="form-row">
              <label>
                Brand
                <input
                  name="brand"
                  maxLength={80}
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="e.g. Yonex, Nike, CA, Wilson"
                />
              </label>
              <label>
                Price (PKR)
                <input
                  name="price"
                  type="number"
                  min="0"
                  max="100000000"
                  required
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="e.g. 12500"
                />
              </label>
            </div>

            <div className="form-row">
              <label>
                Quantity
                <input
                  name="quantity"
                  type="number"
                  min="1"
                  max="10000"
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </label>
              {!isEditMode && (
                <label>
                  Listing visibility
                  <select
                    name="status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    <option value="active">Publish immediately (Active)</option>
                    <option value="draft">Save as Draft</option>
                  </select>
                </label>
              )}
            </div>

            <div className="form-row">
              <label>
                City
                <input
                  name="city"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Lahore, Karachi, Islamabad"
                />
              </label>
              <label>
                Area / Neighborhood (optional)
                <input
                  name="area"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="e.g. DHA Phase 5, Gulberg"
                />
              </label>
            </div>

            <label>
              Description
              <textarea
                name="description"
                required
                rows={4}
                maxLength={3000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Include size, weight, wear details, and any included accessories."
              />
            </label>

            {existingImages.length > 0 && (
              <div>
                <span style={{ fontSize: '0.85rem', fontWeight: 700, display: 'block', marginBottom: '0.4rem' }}>
                  Current photos ({existingImages.length})
                </span>
                <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                  {existingImages.map((img, idx) => (
                    <div key={`${img.url}-${idx}`} style={{ textAlign: 'center', fontSize: '0.75rem' }}>
                      <img
                        src={resolveMediaUrl(img.url)}
                        alt=""
                        style={{
                          width: 84,
                          height: 84,
                          objectFit: 'cover',
                          borderRadius: 8,
                          border: idx === 0 ? '2px solid #0f8178' : '1px solid #d0d5dd',
                        }}
                      />
                      <div>
                        <button
                          type="button"
                          className="quiet-button danger-button"
                          style={{ padding: '2px 6px', fontSize: '0.7rem', marginTop: '3px' }}
                          onClick={() => removeExistingImage(idx)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {maxNewFiles > 0 && (
              <label>
                {isEditMode ? `Add new photos (up to ${maxNewFiles} more)` : 'Product photos (up to 6 · JPEG, PNG, WebP · max 5 MB each)'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={selectPhotos}
                />
              </label>
            )}

            {previews.length > 0 && (
              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                {previews.map((img, index) => (
                  <div key={img.url} style={{ textAlign: 'center', fontSize: '0.75rem' }}>
                    <img
                      src={img.url}
                      alt={img.name}
                      style={{
                        width: 84,
                        height: 84,
                        objectFit: 'cover',
                        borderRadius: 8,
                        border: existingImages.length === 0 && index === 0 ? '2px solid #0f8178' : '1px solid #d0d5dd',
                      }}
                    />
                    <div>New #{index + 1}</div>
                  </div>
                ))}
              </div>
            )}

            {notice.text && (
              <p
                className={`form-notice ${notice.type === 'success' ? 'success-notice' : ''}`}
                role="status"
                style={notice.type === 'error' ? { color: '#b42318' } : undefined}
              >
                {notice.text}
              </p>
            )}

            <button className="primary-action full-width" type="submit" disabled={submitting}>
              {submitting
                ? isEditMode
                  ? 'Saving changes...'
                  : 'Uploading photos & publishing...'
                : isEditMode
                  ? 'Save changes'
                  : 'Publish listing'}
            </button>
          </form>
        )}
      </section>
    </PageFrame>
  )
}
