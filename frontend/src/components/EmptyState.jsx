import Icon from './Icon'

export default function EmptyState({ icon = 'search', title, description, action }) {
  return (
    <div className="empty-state">
      <span><Icon name={icon} size={26} /></span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  )
}
