import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import Icon from '../components/Icon'
import { formatPrice } from '../data/marketplace'
import EmptyState from '../components/EmptyState'

export default function SellerHubPage({ products, onChangeStatus, onRemove }) {
  const myListings = products.filter((product) => product.seller === 'You')
  const activeCount = myListings.filter((product) => (product.status || 'Active') === 'Active').length
  const reservedCount = myListings.filter((product) => product.status === 'Reserved').length

  return (
    <PageFrame>
      <PageHeader
        eyebrow="Seller hub"
        title="Your listings"
        description="Manage your gear, update availability, and track your seller activity."
        action={<a className="primary-action page-action" href="#/seller/new">＋ New listing</a>}
      />
      <div className="stat-grid">
        <div className="stat-card"><span>My listings</span><strong>{myListings.length}</strong><small>All gear you have listed</small></div>
        <div className="stat-card"><span>Active</span><strong>{activeCount}</strong><small>Visible in the marketplace</small></div>
        <div className="stat-card"><span>Reserved</span><strong>{reservedCount}</strong><small>Temporarily unavailable</small></div>
        <div className="stat-card"><span>Seller rating</span><strong>4.8 <Icon className="star-inline" name="star" size={15} /></strong><small>Based on demo reviews</small></div>
      </div>
      <section className="panel table-panel">
        <div className="panel-heading"><div><h2>Manage listings</h2><p>Change availability or remove an item from your storefront.</p></div></div>
        {myListings.length ? (
          <div className="table-scroll"><table><thead><tr><th>Item</th><th>Price</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{myListings.map((item) => <tr key={item.id}>
              <td><div className="table-product"><img src={item.image} alt="" /><span><strong>{item.name}</strong><small>{item.category} · {item.condition}</small></span></div></td>
              <td>{formatPrice(item.price)}</td>
              <td><span className={`status-pill ${(item.status || 'Active').toLowerCase()}`}>{item.status || 'Active'}</span></td>
              <td><div className="row-actions">
                <button className="quiet-button" onClick={() => onChangeStatus(item.id, item.status === 'Reserved' ? 'Active' : 'Reserved')}>{item.status === 'Reserved' ? 'Reactivate' : 'Mark reserved'}</button>
                <button className="quiet-button danger-button" onClick={() => onRemove(item.id)}>Remove</button>
              </div></td>
            </tr>)}</tbody>
          </table></div>
        ) : <EmptyState icon="plus" title="No listings yet" description="Publish your first item to start your SportX storefront." action={<a className="primary-action page-action" href="#/seller/new">Create a listing</a>} />}
      </section>
      <p className="demo-disclaimer">Demo data only: listing changes are held in memory and will reset when the page reloads.</p>
    </PageFrame>
  )
}
