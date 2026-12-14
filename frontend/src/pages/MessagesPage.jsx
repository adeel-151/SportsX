import { useCallback, useEffect, useRef, useState } from 'react'
import { messagesApi } from '../api'
import EmptyState from '../components/EmptyState'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import { ChatSkeleton, ConversationSkeleton } from '../components/Skeletons'
import { formatTime, getInitials } from '../utils/formatters'

// The backend exposes REST-only messaging (no WebSocket/SSE channel), so the
// inbox stays live by polling the documented conversation endpoints.
const CONVERSATION_POLL_INTERVAL_MS = 15000

export default function MessagesPage({ user, initialConversationId, onRequireAuth, onUnreadChange }) {
  const [conversations, setConversations] = useState([])
  const conversationsRef = useRef([])
  const [activeId, setActiveId] = useState(initialConversationId || '')
  const [mobileThreadOpen, setMobileThreadOpen] = useState(null)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [listLoaded, setListLoaded] = useState(false)
  const [loadedConversationId, setLoadedConversationId] = useState('')
  const [sending, setSending] = useState(false)
  const [listError, setListError] = useState('')
  const [threadError, setThreadError] = useState({ conversationId: '', message: '' })
  const loadingList = Boolean(user && !listLoaded)
  const activeThreadError =
    threadError.conversationId === activeId ? threadError.message : ''
  const loadingThread = Boolean(activeId && loadedConversationId !== activeId && !activeThreadError)
  const showMobileThread = mobileThreadOpen ?? Boolean(initialConversationId)

  const loadConversations = useCallback(async () => {
    if (!user) return
    try {
      const res = await messagesApi.listConversations({ limit: 50 })
      const list = res?.data?.conversations || []
      setListError('')
      conversationsRef.current = list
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
      setListError(err.message || 'Could not load conversations.')
    } finally {
      setListLoaded(true)
    }
  }, [user, initialConversationId, onUnreadChange])

  useEffect(() => {
    loadConversations()
  }, [loadConversations])

  const loadMessages = useCallback(async (conversationId) => {
    if (!conversationId || !user) return
    try {
      const res = await messagesApi.getMessages(conversationId, { limit: 100 })
      setMessages(res?.data?.messages || [])
      setLoadedConversationId(conversationId)
      setThreadError({ conversationId: '', message: '' })
      const next = conversationsRef.current.map((conversation) =>
        conversation._id === conversationId ? { ...conversation, unreadCount: 0 } : conversation,
      )
      conversationsRef.current = next
      setConversations(next)
      onUnreadChange?.(next.reduce((sum, conversation) => sum + (conversation.unreadCount || 0), 0))
    } catch (err) {
      setThreadError({
        conversationId,
        message: err.message || 'Could not load messages.',
      })
    }
  }, [user, onUnreadChange])

  const chatScrollRef = useRef(null)

  useEffect(() => {
    if (activeId) {
      loadMessages(activeId)
    }
  }, [activeId, loadMessages])

  // Keep the newest message in view whenever a thread loads or receives messages.
  useEffect(() => {
    const container = chatScrollRef.current
    if (container) {
      container.scrollTop = container.scrollHeight
    }
  }, [messages, activeId])

  // Live inbox: poll conversations and pull new messages for the open thread.
  useEffect(() => {
    if (!user) return undefined
    const poll = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      loadConversations().then(() => {
        const activeConversation = conversationsRef.current.find(
          (conversation) => conversation._id === activeId,
        )
        if (activeConversation && activeConversation.unreadCount > 0) {
          loadMessages(activeId)
        }
      }).catch(() => {})
    }, CONVERSATION_POLL_INTERVAL_MS)
    return () => clearInterval(poll)
  }, [user, activeId, loadConversations, loadMessages])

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

  const retryConversations = () => {
    setListLoaded(false)
    setListError('')
    loadConversations()
  }

  const retryThread = () => {
    setThreadError({ conversationId: '', message: '' })
    setLoadedConversationId('')
    loadMessages(activeId)
  }

  const handleSend = async (event) => {
    event.preventDefault()
    if (!active || !draft.trim() || sending) return
    setSending(true)
    setThreadError({ conversationId: active._id, message: '' })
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
      setThreadError({
        conversationId: active._id,
        message: err.message || 'Could not send message.',
      })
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

      {listError && (
        <div className="form-notice messages-error" role="alert">
          <span>{listError}</span>
          <button type="button" className="quiet-button" onClick={retryConversations}>
            Retry inbox
          </button>
        </div>
      )}
      {activeThreadError && (
        <div className="form-notice messages-error" role="alert">
          <span>{activeThreadError}</span>
          {activeId && (
            <button type="button" className="quiet-button" onClick={retryThread}>
              Retry conversation
            </button>
          )}
        </div>
      )}

      <section className={`message-panel ${showMobileThread ? 'mobile-thread-open' : ''}`}>
        <aside className="conversation-list">
          <div className="conversation-list-heading">
            <strong>Conversations</strong>
            <span>{conversations.length}</span>
          </div>
          {loadingList ? (
            <ConversationSkeleton count={5} />
          ) : conversations.length ? (
            conversations.map((conversation) => {
              const otherName = conversation.otherParticipant?.fullName || 'SportX Member'
              const itemTitle = conversation.productId?.title || 'Product inquiry'
              return (
                <button
                  key={conversation._id}
                  type="button"
                  className={`conversation-item ${activeId === conversation._id ? 'selected' : ''}`}
                  onClick={() => {
                    setActiveId(conversation._id)
                    setMobileThreadOpen(true)
                  }}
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
          ) : !listError ? (
            <div className="conversation-empty">
              <EmptyState
                icon="message"
                title="Your inbox is clear"
                description="Message a seller from any listing to start a conversation."
              />
            </div>
          ) : null}
        </aside>

        <section className="chat-pane">
          {active ? (
            <>
              <header className="chat-header">
                <button
                  type="button"
                  className="chat-back-button"
                  onClick={() => setMobileThreadOpen(false)}
                  aria-label="Back to conversations"
                >
                  <span aria-hidden="true">‹</span>
                  Inbox
                </button>
                <span className="avatar">
                  {getInitials(active.otherParticipant?.fullName || 'Member')}
                </span>
                <span>
                  <strong>{active.otherParticipant?.fullName || 'SportX Member'}</strong>
                  <small>Regarding: {active.productId?.title || 'Listing'}</small>
                </span>
              </header>
              <div className="chat-messages" ref={chatScrollRef}>
                <p className="chat-safety-note">
                  Keep personal details private until you have agreed on a safe handover.
                </p>
                {loadingThread ? (
                  <ChatSkeleton count={5} />
                ) : messages.length ? (
                  loadedConversationId === activeId && messages.map((msg) => {
                    const isMine = String(msg.senderId) === String(user._id)
                    return (
                      <div key={msg._id} className={`chat-bubble ${isMine ? 'mine' : ''}`}>
                        {msg.messageText}
                        <small>{formatTime(msg.createdAt)}</small>
                      </div>
                    )
                  })
                ) : !activeThreadError ? (
                  <div className="chat-empty">
                    <strong>No messages in this conversation yet</strong>
                    <span>Send a message to continue the conversation.</span>
                  </div>
                ) : null}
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
            <div className="chat-no-selection">
              {loadingList ? (
                <ChatSkeleton count={3} />
              ) : (
                <EmptyState
                  icon="message"
                  title={conversations.length ? 'Choose a conversation' : 'No conversations yet'}
                  description={
                    conversations.length
                      ? 'Select a conversation to view messages.'
                      : 'Open any product listing and click Message seller to start chatting.'
                  }
                />
              )}
            </div>
          )}
        </section>
      </section>
    </PageFrame>
  )
}
