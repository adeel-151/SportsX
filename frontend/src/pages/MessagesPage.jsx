import { useCallback, useEffect, useState } from 'react'
import { messagesApi } from '../api'
import EmptyState from '../components/EmptyState'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import { formatTime, getInitials } from '../utils/formatters'

export default function MessagesPage({ user, initialConversationId, onRequireAuth, onUnreadChange }) {
  const [conversations, setConversations] = useState([])
  const [activeId, setActiveId] = useState(initialConversationId || '')
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [loadingList, setLoadingList] = useState(true)
  const [loadingThread, setLoadingThread] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const loadConversations = useCallback(async () => {
    if (!user) {
      setLoadingList(false)
      return
    }
    try {
      const res = await messagesApi.listConversations({ limit: 50 })
      const list = res?.data?.conversations || []
      setConversations(list)
      const totalUnread = list.reduce((sum, c) => sum + (c.unreadCount || 0), 0)
      onUnreadChange?.(totalUnread)

      setActiveId((prev) => {
        if (prev && list.some((c) => c._id === prev)) return prev
        if (initialConversationId && list.some((c) => c._id === initialConversationId)) {
          return initialConversationId
        }
        return list[0]?._id || ''
      })
    } catch (err) {
      setError(err.message || 'Could not load conversations.')
    } finally {
      setLoadingList(false)
    }
  }, [user, initialConversationId, onUnreadChange])

  useEffect(() => {
    loadConversations()
  }, [loadConversations])

  const loadMessages = useCallback(async (conversationId) => {
    if (!conversationId || !user) {
      setMessages([])
      return
    }
    setLoadingThread(true)
    setError('')
    try {
      const res = await messagesApi.getMessages(conversationId, { limit: 100 })
      setMessages(res?.data?.messages || [])
      setConversations((prev) => {
        const next = prev.map((c) => (c._id === conversationId ? { ...c, unreadCount: 0 } : c))
        onUnreadChange?.(next.reduce((sum, c) => sum + (c.unreadCount || 0), 0))
        return next
      })
    } catch (err) {
      setError(err.message || 'Could not load messages.')
    } finally {
      setLoadingThread(false)
    }
  }, [user, onUnreadChange])

  useEffect(() => {
    if (activeId) {
      loadMessages(activeId)
    }
  }, [activeId, loadMessages])

  if (!user) {
    return (
      <PageFrame>
        <EmptyState
          icon="message"
          title="Sign in to view messages"
          description="Connect directly with buyers and sellers regarding sports equipment listings."
          action={
            <button className="primary-action page-action" onClick={onRequireAuth}>
              Sign in
            </button>
          }
        />
      </PageFrame>
    )
  }

  const active = conversations.find((c) => c._id === activeId)

  const handleSend = async (event) => {
    event.preventDefault()
    if (!active || !draft.trim() || sending) return
    setSending(true)
    setError('')
    try {
      const res = await messagesApi.send({
        conversationId: active._id,
        messageText: draft.trim(),
      })
      const created = res?.data?.message
      if (created) {
        setMessages((prev) => [...prev, created])
      }
      setDraft('')
      loadConversations()
    } catch (err) {
      setError(err.message || 'Could not send message.')
    } finally {
      setSending(false)
    }
  }

  return (
    <PageFrame>
      <PageHeader
        eyebrow="Stay connected"
        title="Messages"
        description="Talk with buyers and sellers about gear, condition, and safe handovers."
        action={
          <button
            type="button"
            className="secondary-action page-action"
            onClick={() => {
              loadConversations()
              if (activeId) loadMessages(activeId)
            }}
          >
            Refresh
          </button>
        }
      />

      {error && (
        <p className="form-notice" role="alert" style={{ color: '#b42318', marginBottom: '0.75rem' }}>
          {error}
        </p>
      )}

      <section className="message-panel">
        <aside className="conversation-list">
          <div className="conversation-list-heading">
            <strong>Conversations</strong>
            <span>{conversations.length}</span>
          </div>
          {loadingList ? (
            <div className="admin-empty">Loading inbox...</div>
          ) : (
            conversations.map((conversation) => {
              const otherName = conversation.otherParticipant?.fullName || 'SportX Member'
              const itemTitle = conversation.productId?.title || 'Product inquiry'
              return (
                <button
                  key={conversation._id}
                  type="button"
                  className={`conversation-item ${activeId === conversation._id ? 'selected' : ''}`}
                  onClick={() => setActiveId(conversation._id)}
                >
                  <span className="avatar">{getInitials(otherName)}</span>
                  <span className="conversation-copy">
                    <strong>{otherName}</strong>
                    <small>{itemTitle}</small>
                    <span>{conversation.lastMessageText || 'Start a conversation'}</span>
                  </span>
                  {conversation.unreadCount > 0 && (
                    <span className="unread-dot">{conversation.unreadCount}</span>
                  )}
                </button>
              )
            })
          )}
        </aside>

        <section className="chat-pane">
          {active ? (
            <>
              <header className="chat-header">
                <span className="avatar">
                  {getInitials(active.otherParticipant?.fullName || 'Member')}
                </span>
                <span>
                  <strong>{active.otherParticipant?.fullName || 'SportX Member'}</strong>
                  <small>Regarding: {active.productId?.title || 'Listing'}</small>
                </span>
              </header>
              <div className="chat-messages">
                <p className="chat-safety-note">
                  Keep personal details private until you have agreed on a safe handover.
                </p>
                {loadingThread ? (
                  <p style={{ textAlign: 'center', opacity: 0.7 }}>Loading messages...</p>
                ) : (
                  messages.map((msg) => {
                    const isMine = String(msg.senderId) === String(user._id)
                    return (
                      <div key={msg._id} className={`chat-bubble ${isMine ? 'mine' : ''}`}>
                        {msg.messageText}
                        <small>{formatTime(msg.createdAt)}</small>
                      </div>
                    )
                  })
                )}
              </div>
              <form className="chat-compose" onSubmit={handleSend}>
                <input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Write a message..."
                  aria-label="Message"
                />
                <button className="primary-action" type="submit" disabled={!draft.trim() || sending}>
                  {sending ? 'Sending...' : 'Send'}
                </button>
              </form>
            </>
          ) : (
            <EmptyState
              icon="message"
              title="No conversations yet"
              description="Open any product listing and click Message seller to start chatting."
            />
          )}
        </section>
      </section>
    </PageFrame>
  )
}
