import { useState } from 'react'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import EmptyState from '../components/EmptyState'

export default function MessagesPage({ conversations, onSend, onRead }) {
  const [activeId, setActiveId] = useState(conversations[0]?.id)
  const [draft, setDraft] = useState('')
  const active = conversations.find((conversation) => conversation.id === activeId)

  const selectConversation = (id) => {
    setActiveId(id)
    onRead(id)
  }

  const sendMessage = (event) => {
    event.preventDefault()
    if (!active || !draft.trim()) return
    onSend(active.id, draft.trim())
    setDraft('')
  }

  return (
    <PageFrame>
      <PageHeader eyebrow="Stay connected" title="Messages" description="Talk with buyers and sellers about gear, condition, and safe handovers." />
      <section className="message-panel">
        <aside className="conversation-list">
          <div className="conversation-list-heading"><strong>Conversations</strong><span>{conversations.length}</span></div>
          {conversations.map((conversation) => (
            <button key={conversation.id} className={`conversation-item ${activeId === conversation.id ? 'selected' : ''}`} onClick={() => selectConversation(conversation.id)}>
              <span className="avatar">{conversation.person.split(' ').map((part) => part[0]).join('')}</span>
              <span className="conversation-copy"><strong>{conversation.person}</strong><small>{conversation.item}</small><span>{conversation.messages[conversation.messages.length - 1]?.text || 'Start a conversation'}</span></span>
              {conversation.unread > 0 && <span className="unread-dot">{conversation.unread}</span>}
            </button>
          ))}
        </aside>
        <section className="chat-pane">
          {active ? <>
            <header className="chat-header"><span className="avatar">{active.person.split(' ').map((part) => part[0]).join('')}</span><span><strong>{active.person}</strong><small>Regarding: {active.item}</small></span></header>
            <div className="chat-messages">
              <p className="chat-safety-note">Keep personal details private until you have agreed on a safe handover.</p>
              {active.messages.map((message, index) => <div key={`${active.id}-${index}`} className={`chat-bubble ${message.sender === 'you' ? 'mine' : ''}`}>{message.text}<small>{index === active.messages.length - 1 ? 'Just now' : 'Earlier'}</small></div>)}
            </div>
            <form className="chat-compose" onSubmit={sendMessage}><input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Write a message..." aria-label="Message" /><button className="primary-action" type="submit" disabled={!draft.trim()}>Send</button></form>
          </> : <EmptyState icon="message" title="No conversations" description="Start a conversation from a marketplace listing." />}
        </section>
      </section>
      <p className="demo-disclaimer">Demo only: messages are stored in page memory, not sent to another user or saved on a server.</p>
    </PageFrame>
  )
}
