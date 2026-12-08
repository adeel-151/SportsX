import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import EmptyState from '../components/EmptyState'
import { formatPrice } from '../data/marketplace'

export default function OrdersPage({ orders, onUpdateStatus }) {
  return (
    <PageFrame>
      <PageHeader eyebrow="Buyer account" title="Orders" description="Review your recent purchases and update the status of items you have received." />
      <section className="panel table-panel">
        <div className="panel-heading"><div><h2>Order history</h2><p>{orders.length} sample orders in this demo account</p></div></div>
        {orders.length ? <div className="table-scroll"><table><thead><tr><th>Order</th><th>Item</th><th>Order date</th><th>Total</th><th>Status</th><th></th></tr></thead>
          <tbody>{orders.map((order) => <tr key={order.id}>
            <td><strong>{order.id}</strong></td><td>{order.item}<small className="cell-subtitle">Seller: {order.seller}</small></td>
            <td>{order.date}</td><td>{formatPrice(order.amount)}</td>
            <td><span className={`status-pill ${order.status.toLowerCase().replace(/\s+/g, '-')}`}>{order.status}</span></td>
            <td>{order.status === 'In transit' && <button className="quiet-button" onClick={() => onUpdateStatus(order.id, 'Delivered')}>Mark delivered</button>}</td>
          </tr>)}</tbody></table></div> : <EmptyState icon="bag" title="No orders yet" description="When you place an order, it will appear here." />}
      </section>
      <div className="info-banner"><strong>Marketplace safety</strong><span>Inspect an item before completing a handover, and keep conversations in the platform.</span></div>
      <p className="demo-disclaimer">These are sample order records; checkout and payment processing are not connected in this frontend.</p>
    </PageFrame>
  )
}
