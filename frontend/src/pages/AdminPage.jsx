import { useState } from 'react'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import { categories as seedCategories } from '../data/marketplace'

const tabs = ['Listings', 'Users', 'Categories']

export default function AdminPage({ users, pendingListings, onReviewListing, onToggleUser }) {
  const [activeTab, setActiveTab] = useState('Listings')
  const [categoryList, setCategoryList] = useState(seedCategories.map(([name]) => name))
  const [categoryName, setCategoryName] = useState('')
  const [notice, setNotice] = useState('')

  const addCategory = (event) => {
    event.preventDefault()
    const category = categoryName.trim()
    if (!category || categoryList.some((item) => item.toLowerCase() === category.toLowerCase())) {
      setNotice(category ? 'That category already exists.' : 'Enter a category name.')
      return
    }
    setCategoryList([...categoryList, category])
    setCategoryName('')
    setNotice('Category added to this demo view.')
  }

  return (
    <PageFrame>
      <PageHeader eyebrow="Administration" title="Marketplace moderation" description="Review listings, manage demo accounts, and maintain the sports categories." />
      <div className="admin-notice"><strong>Demo admin view</strong><span>Moderation actions below update local page state only. No account or listing data is sent to a server.</span></div>
      <div className="admin-tabs" role="tablist" aria-label="Admin sections">
        {tabs.map((tab) => <button key={tab} role="tab" aria-selected={activeTab === tab} className={activeTab === tab ? 'selected' : ''} onClick={() => { setActiveTab(tab); setNotice('') }}>{tab}</button>)}
      </div>
      <section className="panel table-panel">
        {activeTab === 'Listings' && <>
          <div className="panel-heading"><div><h2>Pending listings</h2><p>{pendingListings.length} listings waiting for moderation</p></div></div>
          {pendingListings.length ? <div className="table-scroll"><table><thead><tr><th>Listing</th><th>Seller</th><th>Category</th><th>Submitted</th><th>Review</th></tr></thead>
            <tbody>{pendingListings.map((item) => <tr key={item.id}>
              <td><strong>{item.name}</strong></td><td>{item.seller}</td><td>{item.category}</td><td>{item.submitted}</td>
              <td><div className="row-actions"><button className="quiet-button approve-button" onClick={() => onReviewListing(item.id, 'approved')}>Approve</button><button className="quiet-button danger-button" onClick={() => onReviewListing(item.id, 'rejected')}>Reject</button></div></td>
            </tr>)}</tbody></table></div> : <div className="admin-empty">All caught up. There are no listings awaiting review.</div>}
        </>}
        {activeTab === 'Users' && <>
          <div className="panel-heading"><div><h2>User accounts</h2><p>Review demo account roles and account status.</p></div></div>
          <div className="table-scroll"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>{users.map((user) => <tr key={user.id}>
              <td><strong>{user.name}</strong></td><td>{user.email}</td><td>{user.role}</td>
              <td><span className={`status-pill ${user.status.toLowerCase()}`}>{user.status}</span></td>
              <td><button className="quiet-button" onClick={() => onToggleUser(user.id)}>{user.status === 'Suspended' ? 'Reactivate' : 'Suspend'}</button></td>
            </tr>)}</tbody></table></div>
        </>}
        {activeTab === 'Categories' && <>
          <div className="panel-heading"><div><h2>Sports categories</h2><p>Keep browsing organized with clear sport categories.</p></div></div>
          <form className="category-add-form" onSubmit={addCategory}><input value={categoryName} onChange={(event) => setCategoryName(event.target.value)} maxLength="40" placeholder="Add a category" aria-label="New category name" /><button className="primary-action" type="submit">Add category</button></form>
          {notice && <p className="form-notice" role="status">{notice}</p>}
          <div className="managed-categories">{categoryList.map((category, index) => <span className="managed-category" key={`${category}-${index}`}>{category}<small>{index < seedCategories.length ? 'Core' : 'Added'}</small></span>)}</div>
        </>}
      </section>
    </PageFrame>
  )
}
