import { useEffect, useState } from 'react'
import { productsApi } from '../api'
import EmptyState from '../components/EmptyState'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'

const DEFAULT_CONDITIONS = [
  { value: 'new', label: 'Brand New' },
  { value: 'like_new', label: 'Like New' },
  { value: 'good', label: 'Good' },
  { value: 'fair', label: 'Fair' },
]

export default function SellListingPage({ user, categories = [], onRequireAuth, onPublished }) {
  const [selectedFiles, setSelectedFiles] = useState([])
  const [previews, setPreviews] = useState([])
  const [conditions, setConditions] = useState(DEFAULT_CONDITIONS)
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

  const selectPhotos = (event) => {
    const files = Array.from(event.target.files || []).slice(0, 6)
    previews.forEach((p) => URL.revokeObjectURL(p.url))
    setSelectedFiles(files)
    setPreviews(files.map((file) => ({ name: file.name, url: URL.createObjectURL(file) })))
    setNotice({ type: '', text: '' })
  }

  const submitListing = async (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)

    if (!selectedFiles.length) {
      setNotice({ type: 'error', text: 'Please add at least one product photo (JPEG, PNG, or WebP).' })
      return
    }

    setSubmitting(true)
    setNotice({ type: '', text: '' })

    try {
      const uploadRes = await productsApi.uploadImages(selectedFiles)
      const uploadedImages = uploadRes?.data?.images || []

      const createRes = await productsApi.create({
        categoryId: String(formData.get('categoryId') || ''),
        title: String(formData.get('title') || '').trim(),
        description: String(formData.get('description') || '').trim(),
        brand: String(formData.get('brand') || '').trim(),
        price: Number(formData.get('price')),
        condition: String(formData.get('condition') || 'good'),
        quantity: Number(formData.get('quantity') || 1),
        location: {
          city: String(formData.get('city') || '').trim(),
          area: String(formData.get('area') || '').trim(),
        },
        images: uploadedImages,
        status: String(formData.get('status') || 'active'),
      })

      setNotice({ type: 'success', text: 'Listing published successfully!' })
      onPublished?.(createRes?.data?.product)
      window.location.hash = '#/seller'
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Could not publish listing.' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PageFrame className="narrow-page">
      <PageHeader
        eyebrow="Sell on SportX"
        title="Create a listing"
        description="Upload clear photos, select a sport category, and set a fair asking price in PKR."
        action={
          <a className="secondary-action page-action" href="#/seller">
            Back to Seller hub
          </a>
        }
      />
      <section className="panel">
        <form className="listing-form" onSubmit={submitListing}>
          <label>
            Product title
            <input
              name="title"
              required
              minLength={3}
              maxLength={140}
              placeholder="e.g. CA Plus 15000 English Willow Cricket Bat"
            />
          </label>

          <div className="form-row">
            <label>
              Sport category
              <select name="categoryId" required defaultValue={categories[0]?._id || ''}>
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
              <select name="condition" required defaultValue="like_new">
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
              <input name="brand" maxLength={80} placeholder="e.g. Yonex, Nike, CA, Wilson" />
            </label>
            <label>
              Price (PKR)
              <input name="price" type="number" min="0" required placeholder="e.g. 12500" />
            </label>
          </div>

          <div className="form-row">
            <label>
              Quantity
              <input name="quantity" type="number" min="1" defaultValue="1" required />
            </label>
            <label>
              Listing visibility
              <select name="status" defaultValue="active">
                <option value="active">Publish immediately (Active)</option>
                <option value="draft">Save as Draft</option>
              </select>
            </label>
          </div>

          <div className="form-row">
            <label>
              City
              <input
                name="city"
                required
                defaultValue={user.location?.city || ''}
                placeholder="e.g. Lahore, Karachi, Islamabad"
              />
            </label>
            <label>
              Area / Neighborhood (optional)
              <input
                name="area"
                defaultValue={user.location?.area || ''}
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
              placeholder="Include size, weight, wear details, and any included accessories."
            />
          </label>

          <label>
            Product photos (up to 6 · JPEG, PNG, WebP · max 5 MB each)
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={selectPhotos}
            />
          </label>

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
                      border: index === 0 ? '2px solid #0d9488' : '1px solid #d0d5dd',
                    }}
                  />
                  <div>{index === 0 ? 'Primary' : `Photo ${index + 1}`}</div>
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
            {submitting ? 'Uploading photos & publishing...' : 'Publish listing'}
          </button>
        </form>
      </section>
    </PageFrame>
  )
}
