import { useState } from 'react'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'

export default function ProfilePage({ profile, onSave }) {
  const [form, setForm] = useState(profile)
  const [saved, setSaved] = useState(false)

  const updateField = (event) => {
    setForm({ ...form, [event.target.name]: event.target.value })
    setSaved(false)
  }

  const submitProfile = (event) => {
    event.preventDefault()
    onSave(form)
    setSaved(true)
  }

  return (
    <PageFrame className="narrow-page">
      <PageHeader eyebrow="Your account" title="Profile" description="Keep your contact and location details current for smoother marketplace handovers." />
      <section className="panel profile-panel">
        <div className="profile-summary"><span className="profile-avatar">{form.name.split(' ').map((part) => part[0]).join('')}</span><div><h2>{form.name}</h2><p>{form.role} account · Demo profile</p></div></div>
        <form className="listing-form" onSubmit={submitProfile}>
          <label>Full name<input required name="name" value={form.name} onChange={updateField} /></label>
          <label>Email address<input required type="email" name="email" value={form.email} onChange={updateField} /></label>
          <div className="form-row">
            <label>Account type<select name="role" value={form.role} onChange={updateField}><option>Buyer</option><option>Seller</option><option>Buyer / Seller</option></select></label>
            <label>City<input name="city" value={form.city} onChange={updateField} placeholder="Your city" /></label>
          </div>
          <label>About you<textarea name="about" rows="3" maxLength="300" value={form.about} onChange={updateField} placeholder="Share a little about your sports interests." /></label>
          <button className="primary-action full-width" type="submit">Save profile</button>
          {saved && <p className="form-notice success-notice" role="status">Profile updated for this demo session.</p>}
        </form>
      </section>
      <p className="demo-disclaimer">Profile edits are local only. Secure authentication and database storage will be implemented with the backend.</p>
    </PageFrame>
  )
}
