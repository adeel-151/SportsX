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

const CONDITION_HINTS = {
  new: 'Unused equipment in original packaging or with tags.',
  like_new: 'Used only a few times with virtually no cosmetic wear.',
  good: 'Normal match or training wear; 100% functional.',
  fair: 'Visible scuffs or grip wear, priced accordingly for value.',
}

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
  const [isDraggingPhotos, setIsDraggingPhotos] = useState(false)
  const [conditions, setConditions] = useState(DEFAULT_CONDITIONS)
  const [priceEstimate, setPriceEstimate] = useState(null)
  const [estimatingPrice, setEstimatingPrice] = useState(false)
  const [estimateError, setEstimateError] = useState('')
  const [photoSuggestion, setPhotoSuggestion] = useState(null)
  const [classifyingPhoto, setClassifyingPhoto] = useState(false)
  const [classifyError, setClassifyError] = useState('')
  const [loadedEditId, setLoadedEditId] = useState('')
  const loadingListing = Boolean(isEditMode && user && loadedEditId !== editProductId)
  const effectiveCategoryId = categoryId || (!isEditMode ? categories[0]?._id || '' : '')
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
    if (!isEditMode || !user) return undefined
    let cancelled = false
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
        if (!cancelled) setLoadedEditId(editProductId)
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

  useEffect(() => {
    if (!user || (user.role !== 'seller' && user.role !== 'admin')) return undefined
    if (!effectiveCategoryId || !condition) return undefined
    let cancelled = false
    const timer = setTimeout(() => {
      productsApi
        .estimatePrice({
          categoryId: effectiveCategoryId,
          condition,
          brand: brand.trim(),
          title: title.trim(),
        })
        .then((res) => {
          if (cancelled) return
          setPriceEstimate(res?.data?.estimate || null)
          setEstimateError('')
        })
        .catch(() => {
          if (!cancelled) setPriceEstimate(null)
        })
    }, 350)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [user, effectiveCategoryId, condition, brand, title])

  const requestPriceEstimate = async () => {
    if (!effectiveCategoryId || !condition) {
      setEstimateError('Select a sport category and condition grade first.')
      return
    }
    setEstimatingPrice(true)
    setEstimateError('')
    try {
      const res = await productsApi.estimatePrice({
        categoryId: effectiveCategoryId,
        condition,
        brand: brand.trim(),
        title: title.trim(),
      })
      setPriceEstimate(res?.data?.estimate || null)
    } catch (err) {
      setEstimateError(err.message || 'Could not calculate price suggestion.')
    } finally {
      setEstimatingPrice(false)
    }
  }

  if (!user) {
    return (
      <PageFrame narrow>
        <EmptyState
          icon="plus"
          title="Sign in to sell gear"
          description="Create a seller account or sign in to publish sports equipment listings."
          action={
            <button
              type="button"
              className="rounded-md inline-flex h-11 items-center justify-center border border-sx-primary bg-sx-primary px-6 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover"
              onClick={onRequireAuth}
            >
              Sign in
            </button>
          }
        />
      </PageFrame>
    )
  }

  if (user.role !== 'seller' && user.role !== 'admin') {
    return (
      <PageFrame narrow>
        <EmptyState
          icon="plus"
          title="Switch to a Seller account"
          description="Your account is currently set to Buyer. Switch to Seller in your profile to publish listings."
          action={
            <a
              className="rounded-md inline-flex h-11 items-center justify-center border border-sx-primary bg-sx-primary px-6 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover"
              href="#/profile"
            >
              Go to Profile
            </a>
          }
        />
      </PageFrame>
    )
  }

  const maxNewFiles = Math.max(0, 6 - existingImages.length)

  const classifyPhoto = async (file) => {
    if (!file) return
    setClassifyingPhoto(true)
    setClassifyError('')
    try {
      const res = await productsApi.classifyImage(file, title.trim())
      setPhotoSuggestion(res?.data?.classification || null)
    } catch (err) {
      setClassifyError(err.message || 'Could not classify uploaded photo.')
    } finally {
      setClassifyingPhoto(false)
    }
  }

  const addPhotoFiles = (incomingFiles) => {
    const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])
    const valid = Array.from(incomingFiles || []).filter((file) => allowedTypes.has(file.type))
    if (valid.length === 0) return

    const remainingSlots = Math.max(0, maxNewFiles - selectedFiles.length)
    const toAppend = valid.slice(0, remainingSlots)
    if (toAppend.length === 0) {
      setNotice({ type: 'error', text: 'You can attach up to 6 photos per listing.' })
      return
    }

    const hadFiles = selectedFiles.length > 0
    setSelectedFiles((prev) => [...prev, ...toAppend])
    setPreviews((prev) => [
      ...prev,
      ...toAppend.map((file) => ({ name: file.name, url: URL.createObjectURL(file) })),
    ])
    setNotice({ type: '', text: '' })
    if (!hadFiles && toAppend[0]) {
      classifyPhoto(toAppend[0])
    }
  }

  const selectPhotos = (event) => {
    addPhotoFiles(event.target.files)
    event.target.value = ''
  }

  const handlePhotoDrop = (event) => {
    event.preventDefault()
    setIsDraggingPhotos(false)
    addPhotoFiles(event.dataTransfer?.files)
  }

  const makeExistingPrimary = (idx) => {
    if (idx <= 0) return
    setExistingImages((prev) => {
      const next = [...prev]
      const [chosen] = next.splice(idx, 1)
      return chosen ? [chosen, ...next] : prev
    })
  }

  const makePreviewPrimary = (idx) => {
    if (idx <= 0) return
    const chosenFile = selectedFiles[idx]
    setSelectedFiles((prev) => {
      const next = [...prev]
      const [chosen] = next.splice(idx, 1)
      return chosen ? [chosen, ...next] : prev
    })
    setPreviews((prev) => {
      const next = [...prev]
      const [chosen] = next.splice(idx, 1)
      return chosen ? [chosen, ...next] : prev
    })
    if (chosenFile) {
      classifyPhoto(chosenFile)
    }
  }

  const removePreview = (idx) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
    setPreviews((prev) => {
      const target = prev[idx]
      if (target?.url) URL.revokeObjectURL(target.url)
      return prev.filter((_, i) => i !== idx)
    })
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
        categoryId: effectiveCategoryId,
        title: title.trim(),
        description: description.trim(),
        brand: brand.trim(),
        price: Number(price),
        condition,
        ...(photoSuggestion?.hasSuggestion || priceEstimate?.hasEstimate
          ? {
              aiMetadata: {
                ...(photoSuggestion?.hasSuggestion
                  ? {
                      suggestedCategory: photoSuggestion.suggestedCategoryName,
                      classificationConfidence: photoSuggestion.confidence,
                    }
                  : {}),
                ...(priceEstimate?.hasEstimate
                  ? {
                      estimatedPriceMin: priceEstimate.minPrice,
                      estimatedPriceMax: priceEstimate.maxPrice,
                    }
                  : {}),
              },
            }
          : {}),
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

  const inputClass =
    'rounded-md mt-2 w-full border border-sx-border bg-white px-3.5 py-2.5 text-sm text-sx-ink outline-none placeholder:text-sx-subtle focus:border-sx-primary focus:ring-1 focus:ring-sx-primary'

  return (
    <PageFrame narrow>
      <PageHeader
        eyebrow="Sell on SportX"
        title={isEditMode ? 'Edit listing' : 'Create a listing'}
        description={
          isEditMode
            ? 'Update your product details, pricing, stock quantity, or photos.'
            : 'Upload clear photos, select a sport category, and set a fair asking price in PKR.'
        }
        action={
          <a
            className="rounded-md inline-flex h-11 items-center justify-center border border-white/30 bg-white/10 px-5 text-sm font-bold text-white transition-colors hover:border-white hover:bg-white/20"
            href="#/seller"
          >
            Back to Seller hub
          </a>
        }
      />
      <section className="rounded-lg border border-sx-border bg-white p-6 md:p-8 shadow-sm">
        {loadingListing ? (
          <TableSkeleton rows={6} cols={2} label="Loading listing details" />
        ) : (
          <form className="flex flex-col gap-5" onSubmit={submitListing}>
            {(() => {
              const checks = [
                { label: 'Title', done: title.trim().length >= 5 },
                { label: 'Photo', done: existingImages.length + selectedFiles.length > 0 },
                { label: 'Price', done: Number(price) > 0 },
                { label: 'City', done: city.trim().length >= 2 },
                { label: 'Details', done: description.trim().length >= 15 },
              ]
              const doneCount = checks.filter((c) => c.done).length
              const percent = Math.round((doneCount / checks.length) * 100)
              return (
                <div
                  className="rounded-md border border-sx-border bg-sx-canvas p-3.5"
                  aria-label="Listing completeness meter"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-sx-ink">
                      Listing readiness: {doneCount}/{checks.length} ({percent}%)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {checks.map((item) => (
                        <span
                          key={item.label}
                          className={`border px-2 py-0.5 text-[11px] font-semibold ${
                            item.done
                              ? 'border-sx-primary/40 bg-sx-primary-soft text-sx-primary-text-text'
                              : 'border-sx-border bg-white text-sx-muted'
                          }`}
                        >
                          {item.done ? '✓ ' : ''}
                          {item.label}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden bg-sx-border">
                    <div
                      className="rounded-md h-full bg-sx-primary transition-all duration-300"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              )
            })()}
            <label className="block text-xs font-bold text-sx-ink">
              Product title
              <input
                className={inputClass}
                name="title"
                required
                minLength={3}
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. CA Plus 15000 English Willow Cricket Bat"
              />
            </label>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block text-xs font-bold text-sx-ink">
                Sport category
                <select
                  className={inputClass}
                  name="categoryId"
                  required
                  value={effectiveCategoryId}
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
              <label className="block text-xs font-bold text-sx-ink">
                Condition grade
                <select
                  className={inputClass}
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
                {CONDITION_HINTS[condition] && (
                  <span className="mt-1.5 block text-[11px] font-medium text-sx-muted">
                    {CONDITION_HINTS[condition]}
                  </span>
                )}
              </label>
            </div>

            {(classifyingPhoto || photoSuggestion || classifyError || selectedFiles.length > 0) && (
              <div
                className="rounded-md border border-sx-border bg-sx-canvas p-3.5"
                aria-label="Photo sport classifier"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="m-0 text-[11px] font-bold uppercase tracking-[0.12em] text-sx-primary-text">
                        SportX AI Photo Classification
                      </p>
                      {photoSuggestion && (
                        <span className="rounded-full border border-sx-border bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sx-ink">
                          {photoSuggestion.provider === 'vision-api'
                            ? 'CLIP Vision AI'
                            : 'Smart Visual Match'}
                        </span>
                      )}
                    </div>
                    {classifyingPhoto ? (
                      <p className="mt-1 text-xs text-sx-muted">
                        Inspecting uploaded photo to suggest sport category...
                      </p>
                    ) : photoSuggestion?.hasSuggestion ? (
                      <div className="mt-1 space-y-1.5">
                        <p className="text-xs font-semibold text-sx-ink">
                          Suggested sport: <strong>{photoSuggestion.suggestedCategoryName}</strong> (
                          {Math.round((photoSuggestion.confidence || 0) * 100)}% confidence)
                        </p>
                        <div
                          className="h-1.5 w-full max-w-[240px] overflow-hidden rounded-full bg-sx-border"
                          aria-hidden="true"
                        >
                          <div
                            className="h-full rounded-full bg-sx-primary transition-all duration-300"
                            style={{
                              width: `${Math.min(100, Math.max(8, Math.round((photoSuggestion.confidence || 0) * 100)))}%`,
                            }}
                          />
                        </div>
                      </div>
                    ) : (
                      <p className="mt-1 text-xs text-sx-muted">
                        {photoSuggestion?.reason ||
                          'Upload a clear photo or run photo detection to get a category suggestion.'}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {photoSuggestion?.hasSuggestion &&
                      photoSuggestion.suggestedCategoryId &&
                      photoSuggestion.suggestedCategoryId !== effectiveCategoryId && (
                        <button
                          type="button"
                          onClick={() => setCategoryId(photoSuggestion.suggestedCategoryId)}
                          className="rounded-md inline-flex h-8 items-center justify-center border border-sx-primary bg-sx-primary px-3 text-xs font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover"
                        >
                          Apply {photoSuggestion.suggestedCategoryName}
                        </button>
                      )}
                    {selectedFiles.length > 0 && (
                      <button
                        type="button"
                        disabled={classifyingPhoto}
                        onClick={() => classifyPhoto(selectedFiles[0])}
                        className="rounded-md inline-flex h-8 items-center justify-center border border-sx-border bg-white px-3 text-xs font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text disabled:opacity-50"
                      >
                        {classifyingPhoto ? 'Detecting...' : 'Detect sport'}
                      </button>
                    )}
                    {photoSuggestion && (
                      <button
                        type="button"
                        onClick={() => setPhotoSuggestion(null)}
                        className="text-xs font-semibold text-sx-muted hover:text-sx-ink"
                      >
                        Dismiss
                      </button>
                    )}
                  </div>
                </div>
                {photoSuggestion?.detectedSignals?.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-sx-subtle">Signals:</span>
                    {photoSuggestion.detectedSignals.map((signal) => (
                      <span
                        key={signal}
                        className="rounded-md border border-sx-border bg-white px-2 py-0.5 text-[11px] font-medium text-sx-muted"
                      >
                        {signal}
                      </span>
                    ))}
                  </div>
                )}
                {photoSuggestion?.alternatives?.length > 1 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-sx-subtle">Top matches:</span>
                    {photoSuggestion.alternatives.map((alt) => (
                      <button
                        key={alt.slug}
                        type="button"
                        disabled={!alt.categoryId}
                        onClick={() => alt.categoryId && setCategoryId(alt.categoryId)}
                        className="rounded-md border border-sx-border bg-white px-2 py-0.5 text-[11px] font-semibold text-sx-muted transition-colors hover:border-sx-primary hover:text-sx-ink disabled:opacity-60"
                      >
                        {alt.name} ({Math.round((alt.confidence || 0) * 100)}%)
                      </button>
                    ))}
                  </div>
                )}
                {classifyError && (
                  <p className="mt-1.5 text-xs font-semibold text-sx-danger" role="alert">
                    {classifyError}
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block text-xs font-bold text-sx-ink">
                Brand
                <input
                  className={inputClass}
                  name="brand"
                  maxLength={80}
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="e.g. Yonex, Nike, CA, Wilson"
                />
              </label>
              <label className="block text-xs font-bold text-sx-ink">
                Price (PKR)
                <input
                  className={inputClass}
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

            <div
              className="rounded-lg border border-sx-border bg-sx-canvas p-4"
              aria-label="Market price guide"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="m-0 text-[11px] font-bold uppercase tracking-[0.12em] text-sx-primary-text">
                    SportX AI Price Guide
                  </p>
                  {priceEstimate?.hasEstimate ? (
                    <p className="mt-1 text-sm font-bold text-sx-ink">
                      Suggested asking price: PKR{' '}
                      {Number(priceEstimate.suggestedPrice).toLocaleString()}
                      <span className="ml-2 text-xs font-medium text-sx-muted">
                        (Range PKR {Number(priceEstimate.minPrice).toLocaleString()} –{' '}
                        {Number(priceEstimate.maxPrice).toLocaleString()} ·{' '}
                        {priceEstimate.confidence} confidence)
                      </span>
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-sx-muted">
                      {priceEstimate?.basis ||
                        'Compare active listings in your selected sport and condition.'}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {priceEstimate?.hasEstimate && (
                    <button
                      type="button"
                      onClick={() => setPrice(String(priceEstimate.suggestedPrice))}
                      className="rounded-md inline-flex h-9 items-center justify-center border border-sx-primary bg-sx-primary px-3 text-xs font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover"
                    >
                      Apply PKR {Number(priceEstimate.suggestedPrice).toLocaleString()}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={estimatingPrice}
                    onClick={requestPriceEstimate}
                    className="rounded-md inline-flex h-9 items-center justify-center border border-sx-border bg-white px-3 text-xs font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text disabled:opacity-50"
                  >
                    {estimatingPrice ? 'Estimating...' : 'Estimate price'}
                  </button>
                </div>
              </div>
              {priceEstimate?.hasEstimate && priceEstimate.basis && (
                <p className="mt-1.5 text-[11px] text-sx-muted">{priceEstimate.basis}</p>
              )}
              {estimateError && (
                <p className="mt-1.5 text-xs font-semibold text-sx-danger" role="alert">
                  {estimateError}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block text-xs font-bold text-sx-ink">
                Quantity
                <input
                  className={inputClass}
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
                <label className="block text-xs font-bold text-sx-ink">
                  Listing visibility
                  <select
                    className={inputClass}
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

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block text-xs font-bold text-sx-ink">
                City
                <input
                  className={inputClass}
                  name="city"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Lahore, Karachi, Islamabad"
                />
              </label>
              <label className="block text-xs font-bold text-sx-ink">
                Area / Neighborhood <span className="font-medium text-sx-subtle">(optional)</span>
                <input
                  className={inputClass}
                  name="area"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="e.g. DHA Phase 5, Gulberg"
                />
              </label>
            </div>

            <label className="block text-xs font-bold text-sx-ink">
              Description
              <textarea
                className={`${inputClass} resize-y`}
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
                <span className="mb-2 block text-xs font-bold text-sx-ink">
                  Current photos ({existingImages.length})
                </span>
                <div className="flex flex-wrap gap-3">
                  {existingImages.map((img, idx) => (
                    <div key={`${img.url}-${idx}`} className="flex flex-col items-center gap-1.5">
                      <div className="relative">
                        <img
                          src={resolveMediaUrl(img.url)}
                          alt=""
                          className={`h-[84px] w-[84px] object-cover ${
                            idx === 0 ? 'border-2 border-sx-primary' : 'border border-sx-border'
                          }`}
                        />
                        {idx === 0 && (
                          <span className="rounded-md absolute left-1 top-1 bg-sx-primary px-1.5 py-0.5 text-[9px] font-bold uppercase text-sx-ink">
                            Primary
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        {idx > 0 && (
                          <button
                            type="button"
                            className="rounded-md border border-sx-border bg-white px-2 py-0.5 text-[11px] font-bold text-sx-ink hover:border-sx-primary hover:text-sx-primary-text-text"
                            onClick={() => makeExistingPrimary(idx)}
                          >
                            Set cover
                          </button>
                        )}
                        <button
                          type="button"
                          className="rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-bold text-sx-danger hover:bg-sx-danger hover:text-white"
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
              <label
                onDragOver={(event) => {
                  event.preventDefault()
                  setIsDraggingPhotos(true)
                }}
                onDragLeave={() => setIsDraggingPhotos(false)}
                onDrop={handlePhotoDrop}
                className={`block cursor-pointer border border-dashed p-4 text-xs font-bold text-sx-ink transition-colors ${
                  isDraggingPhotos
                    ? 'border-sx-primary bg-sx-primary-soft/50'
                    : 'border-sx-border bg-sx-canvas hover:border-sx-primary'
                }`}
              >
                <span className="block">
                  {isEditMode
                    ? `Drag & drop or browse to add photos (${maxNewFiles - selectedFiles.length} slots left)`
                    : 'Drag & drop or browse product photos (up to 6 · JPEG, PNG, WebP · max 5 MB each)'}
                </span>
                <input
                  className="rounded-md mt-2.5 w-full border border-sx-border bg-white p-2 text-xs text-sx-muted"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={selectPhotos}
                />
              </label>
            )}

            {previews.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {previews.map((img, index) => {
                  const isPrimary = existingImages.length === 0 && index === 0
                  return (
                    <div key={img.url} className="flex flex-col items-center gap-1.5 text-center text-xs text-sx-muted">
                      <div className="relative">
                        <img
                          src={img.url}
                          alt={img.name}
                          className={`h-[84px] w-[84px] object-cover ${
                            isPrimary ? 'border-2 border-sx-primary' : 'border border-sx-border'
                          }`}
                        />
                        {isPrimary && (
                          <span className="rounded-md absolute left-1 top-1 bg-sx-primary px-1.5 py-0.5 text-[9px] font-bold uppercase text-sx-ink">
                            Primary
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        {selectedFiles[index] && (
                          <button
                            type="button"
                            disabled={classifyingPhoto}
                            className="rounded-md border border-sx-border bg-white px-2 py-0.5 text-[11px] font-bold text-sx-ink hover:border-sx-primary hover:text-sx-primary-text-text disabled:opacity-50"
                            onClick={() => classifyPhoto(selectedFiles[index])}
                          >
                            Scan
                          </button>
                        )}
                        {existingImages.length === 0 && index > 0 && (
                          <button
                            type="button"
                            className="rounded-md border border-sx-border bg-white px-2 py-0.5 text-[11px] font-bold text-sx-ink hover:border-sx-primary hover:text-sx-primary-text-text"
                            onClick={() => makePreviewPrimary(index)}
                          >
                            Set cover
                          </button>
                        )}
                        <button
                          type="button"
                          className="rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-bold text-sx-danger hover:bg-sx-danger hover:text-white"
                          onClick={() => removePreview(index)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {notice.text && (
              <p
                className={`border-l-2 px-4 py-3 text-sm font-medium ${
                  notice.type === 'success'
                    ? 'border-sx-primary bg-sx-primary-soft text-sx-primary-text-text'
                    : 'border-sx-danger bg-red-50 text-sx-danger'
                }`}
                role="status"
              >
                {notice.text}
              </p>
            )}

            <button
              className="rounded-md mt-1 inline-flex h-12 w-full items-center justify-center border border-sx-primary bg-sx-primary px-6 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover disabled:opacity-50"
              type="submit"
              disabled={submitting}
            >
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
