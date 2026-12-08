import { useState } from 'react'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import { categories } from '../data/marketplace'

export default function SellListingPage({ onPublish, onRegisterPhotoUrl }) {
  const [images, setImages] = useState([])
  const [notice, setNotice] = useState('')

  const selectPhotos = (event) => {
    const files = Array.from(event.target.files || [])
    const nextImages = files.map((file) => {
      const url = URL.createObjectURL(file)
      onRegisterPhotoUrl(url)
      return { name: file.name, url }
    })
    setImages(nextImages)
  }

  const submitListing = (event) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    if (!images.length) {
      setNotice('Add at least one product photo to continue.')
      return
    }
    onPublish({
      id: Date.now(),
      name: data.get('name').trim(),
      description: data.get('description').trim(),
      category: data.get('category'),
      brand: data.get('brand').trim(),
      price: Number(data.get('price')),
      oldPrice: null,
      condition: data.get('condition'),
      location: data.get('location').trim(),
      seller: 'You',
      sportIcon: categories.find(([name]) => name === data.get('category'))?.[1] || 'fitness',
      color: '#e5eadd',
      image: images[0].url,
      status: 'Active',
    })
  }

  return (
    <PageFrame className="narrow-page">
      <PageHeader eyebrow="Seller hub" title="Create a listing" description="Add clear details and photos so buyers know exactly what they are getting." />
      <section className="panel listing-form-panel">
        <form className="listing-form" onSubmit={submitListing}>
          <label>Product name<input required name="name" maxLength="90" placeholder="e.g. Yonex badminton racket" /></label>
          <div className="form-row">
            <label>Sport<select required name="category">{categories.map(([category]) => <option key={category}>{category}</option>)}</select></label>
            <label>Condition<select required name="condition"><option>New</option><option>Like New</option><option>Excellent</option><option>Good</option></select></label>
          </div>
          <div className="form-row">
            <label>Brand<input required name="brand" maxLength="60" placeholder="Brand name" /></label>
            <label>Price (PKR)<input required name="price" type="number" min="1" step="1" placeholder="0" /></label>
          </div>
          <label>City<input required name="location" maxLength="60" placeholder="e.g. Lahore" /></label>
          <label>Description<textarea name="description" rows="4" maxLength="1000" placeholder="Describe the condition and included accessories." /></label>
          <label className="photo-upload">
            Product photos <span>Upload multiple images for your listing</span>
            <input required name="images" type="file" accept="image/*" multiple onChange={selectPhotos} />
          </label>
          {images.length > 0 && <div className="photo-previews" aria-label="Selected photos">{images.map((photo) => <img key={photo.url} src={photo.url} alt={photo.name} />)}</div>}
          {notice && <p className="form-notice" role="status">{notice}</p>}
          <button className="primary-action full-width" type="submit">Publish listing</button>
          <p className="demo-disclaimer">Demo only: your listing is kept in this browser session and is not sent to a server.</p>
        </form>
      </section>
    </PageFrame>
  )
}
