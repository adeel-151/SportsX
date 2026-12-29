import { useCallback, useEffect, useRef, useState } from 'react'
import { messagesApi } from '../api'
import EmptyState from '../components/EmptyState'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import { ChatSkeleton, ConversationSkeleton } from '../components/Skeletons'
import { formatPrice, formatTime, getInitials, resolveMediaUrl } from '../utils/formatters'

const QUICK_REPLIES = [
  'Is this still available?',
  'Could you confirm the final price?',
  'Where can we meet to inspect it?',
  'Any wear or defects I should know about?',
]

// The backend exposes REST-only messaging (no WebSocket/SSE channel), so the
// inbox stays live by polling the documented conversation endpoints.
const CONVERSATION_POLL_INTERVAL_MS = 15000

export default function MessagesPage({
  user,
  initialConversationId,
  liveRefreshKey = 0,
  onRequireAuth,
  onUnreadChange,
}) {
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
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) loadConversations()
    })
    return () => {
      cancelled = true
    }
  }, [loadConversations, liveRefreshKey])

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
    if (!activeId) return undefined
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) loadMessages(activeId)
    })
    return () => {
      cancelled = true
    }
  }, [activeId, loadMessages, liveRefreshKey])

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
            className="rounded-md inline-flex h-11 items-center justify-center border border-white/30 bg-white/10 px-5 text-sm font-bold text-white transition-colors hover:border-white hover:bg-white/20"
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
        <div
          className="rounded-lg mb-4 flex flex-wrap items-center justify-between gap-3 border-l-2 border-sx-danger bg-red-50 px-4 py-3 text-sm text-sx-danger"
          role="alert"
        >
          <span>{listError}</span>
          <button
            type="button"
            className="rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-sx-ink"
            onClick={retryConversations}
          >
            Retry inbox
          </button>
        </div>
      )}
      {activeThreadError && (
        <div
          className="rounded-lg mb-4 flex flex-wrap items-center justify-between gap-3 border-l-2 border-sx-danger bg-red-50 px-4 py-3 text-sm text-sx-danger"
          role="alert"
        >
          <span>{activeThreadError}</span>
          {activeId && (
            <button
              type="button"
              className="rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-sx-ink"
              onClick={retryThread}
            >
              Retry conversation
            </button>
          )}
        </div>
      )}

      <section className="rounded-lg grid min-h-[560px] grid-cols-1 overflow-hidden border border-sx-border bg-white md:grid-cols-[320px_1fr] shadow-sm">
        <aside
          className={`border-b border-sx-border md:border-b-0 md:border-r ${
            showMobileThread ? 'hidden md:block' : 'block'
          }`}
        >
          <div className="rounded-md flex items-center justify-between border-b border-sx-border bg-sx-canvas px-4 py-3.5 text-xs font-bold uppercase tracking-wider text-sx-ink">
            <span>Conversations</span>
            <span className="rounded-full bg-sx-ink px-2 py-0.5 text-[11px] text-white">{conversations.length}</span>
          </div>
          {loadingList ? (
            <ConversationSkeleton count={5} />
          ) : conversations.length ? (
            <div className="divide-y divide-sx-border">
              {conversations.map((conversation) => {
                const otherName = conversation.otherParticipant?.fullName || 'SportX Member'
                const itemTitle = conversation.productId?.title || 'Product inquiry'
                const isSelected = activeId === conversation._id
                return (
                  <button
                    key={conversation._id}
                    type="button"
                    className={`flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors ${
                      isSelected ? 'border-l-2 border-l-sx-primary bg-sx-primary-soft/60' : 'bg-white hover:bg-sx-canvas'
                    }`}
                    onClick={() => {
                      setActiveId(conversation._id)
                      setMobileThreadOpen(true)
                    }}
                  >
                    <span className="rounded-md grid h-10 w-10 shrink-0 place-items-center bg-sx-ink font-display text-xs font-bold text-white">
                      {getInitials(otherName)}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <strong className="truncate text-sm font-bold text-sx-ink">{otherName}</strong>
                      <small className="truncate text-[11px] font-semibold text-sx-primary-text">
                        {itemTitle}
                      </small>
                      <span className="truncate text-xs text-sx-muted">
                        {conversation.lastMessageText || 'Start a conversation'}
                      </span>
                    </span>
                    {conversation.unreadCount > 0 && (
                      <span className="rounded-full grid h-5 min-w-5 shrink-0 place-items-center bg-sx-accent px-1.5 text-[10px] font-extrabold text-sx-ink">
                        {conversation.unreadCount}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          ) : !listError ? (
            <div className="p-4">
              <EmptyState
                icon="message"
                title="Your inbox is clear"
                description="Message a seller from any listing to start a conversation."
              />
            </div>
          ) : null}
        </aside>

        <section
          className={`flex min-w-0 flex-col ${
            showMobileThread ? 'flex min-h-[500px]' : 'hidden md:flex'
          }`}
        >
          {active ? (
            <>
              <header className="rounded-md flex flex-wrap items-center justify-between gap-3 border-b border-sx-border bg-white px-4 py-3.5 md:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 border-r border-sx-border bg-transparent py-1 pr-3 text-xs font-bold text-sx-primary-text md:hidden"
                    onClick={() => setMobileThreadOpen(false)}
                    aria-label="Back to conversations"
                  >
                    <span aria-hidden="true" className="text-lg leading-none">‹</span>
                    Inbox
                  </button>
                  <span className="rounded-md grid h-9 w-9 shrink-0 place-items-center bg-sx-primary font-display text-xs font-bold text-sx-ink">
                    {getInitials(active.otherParticipant?.fullName || 'Member')}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <strong className="truncate text-sm font-bold text-sx-ink">
                      {active.otherParticipant?.fullName || 'SportX Member'}
                    </strong>
                    <small className="truncate text-xs text-sx-muted">
                      Regarding: {active.productId?.title || 'Listing'}
                    </small>
                  </span>
                </div>

                {active.productId && (
                  <div className="rounded-md flex items-center gap-2.5 border border-sx-border bg-sx-canvas px-2.5 py-1.5">
                    {resolveMediaUrl(active.productId.images?.[0]?.url) && (
                      <img
                        src={resolveMediaUrl(active.productId.images[0].url)}
                        alt={active.productId.title || 'Listing thumbnail'}
                        className="h-8 w-8 shrink-0 object-cover"
                      />
                    )}
                    <div className="min-w-0 max-w-[180px]">
                      <p className="truncate text-xs font-bold text-sx-ink">
                        {active.productId.title || 'Product'}
                      </p>
                      {active.productId.price > 0 && (
                        <p className="text-[11px] font-extrabold text-sx-primary-text">
                          {formatPrice(active.productId.price)}
                        </p>
                      )}
                    </div>
                    {active.productId._id && (
                      <a
                        href={`#/products/${active.productId._id}`}
                        className="rounded-md shrink-0 border border-sx-border bg-white px-2.5 py-1 text-[11px] font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text"
                      >
                        View item
                      </a>
                    )}
                  </div>
                )}
              </header>

              <div
                className="rounded-lg flex flex-1 flex-col items-start gap-3 overflow-y-auto scroll-smooth bg-sx-canvas p-4 md:p-5"
                ref={chatScrollRef}
              >
                <p className="rounded-md mb-1 w-full border border-sx-primary/20 bg-sx-primary-soft px-3 py-2 text-center text-xs font-medium text-sx-primary-text-text">
                  Keep personal details private until you have agreed on a safe handover.
                </p>
                {loadingThread ? (
                  <ChatSkeleton count={5} />
                ) : messages.length ? (
                  loadedConversationId === activeId &&
                  messages.map((msg) => {
                    const isMine = String(msg.senderId) === String(user._id)
                    return (
                      <div
                        key={msg._id}
                        className={`max-w-[80%] border px-3.5 py-2.5 text-sm leading-relaxed ${
                          isMine
                            ? 'self-end border-sx-primary/25 bg-sx-primary-soft text-sx-ink'
                            : 'self-start border-sx-border bg-white text-sx-ink'
                        }`}
                      >
                        <div>{msg.messageText}</div>
                        <small className="mt-1 block text-right text-[10px] text-sx-subtle">
                          {formatTime(msg.createdAt)}
                        </small>
                      </div>
                    )
                  })
                ) : !activeThreadError ? (
                  <div className="m-auto flex flex-col gap-1 text-center text-xs text-sx-muted">
                    <strong className="text-sm text-sx-ink">
                      No messages in this conversation yet
                    </strong>
                    <span>Send a message to continue the conversation.</span>
                  </div>
                ) : null}
              </div>

              <div className="rounded-md border-t border-sx-border bg-white">
                <div
                  className="rounded-md flex gap-1.5 overflow-x-auto border-b border-sx-border/60 bg-sx-canvas/70 px-3 py-2"
                  aria-label="Quick message suggestions"
                >
                  {QUICK_REPLIES.map((snippet) => (
                    <button
                      key={snippet}
                      type="button"
                      onClick={() => setDraft(snippet)}
                      className="rounded-md shrink-0 border border-sx-border bg-white px-2.5 py-1 text-[11px] font-semibold text-sx-muted transition-colors hover:border-sx-primary hover:text-sx-primary-text-text"
                    >
                      {snippet}
                    </button>
                  ))}
                </div>
                <form className="flex gap-2 p-3" onSubmit={handleSend}>
                  <input
                    className="rounded-md min-w-0 flex-1 border border-sx-border bg-sx-canvas px-3.5 py-2.5 text-sm text-sx-ink outline-none placeholder:text-sx-subtle focus:border-sx-primary focus:bg-white focus:ring-1 focus:ring-sx-primary"
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder="Write a message..."
                    aria-label="Message"
                  />
                  <button
                    className="rounded-md inline-flex h-11 min-w-[88px] items-center justify-center border border-sx-primary bg-sx-primary px-4 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                    type="submit"
                    disabled={!draft.trim() || sending}
                  >
                    {sending ? 'Sending...' : 'Send'}
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center p-6">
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
