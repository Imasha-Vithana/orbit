import { useEffect, useMemo, useState, type FormEvent } from 'react'
import ReactMarkdown from 'react-markdown'
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Bot,
  Brain,
  ChevronDown,
  CircleHelp,
  Command,
  LayoutDashboard,
  Lightbulb,
  ListTodo,
  MessageSquare,
  Network,
  Plus,
  Search,
  Send,
  Settings2,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'
import './App.css'

type AuthUser = {
  user_id: string
  name: string
  email: string
}

type SectionId =
  | 'overview'
  | 'conversations'
  | 'memories'
  | 'ideas'
  | 'knowledge'
  | 'goals'

type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  content: string
}

type Conversation = {
  id: string
  title: string
  detail: string
  category: string
  messages: ChatMessage[]
}

function loadConversationsForUser(userId: string): Conversation[] {
  try {
    const userKey = `orbit-conversations-${userId}`
    const saved = localStorage.getItem(userKey)

    if (saved) {
      const parsed = JSON.parse(saved) as Conversation[]

      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item) => ({
          ...item,
          messages: Array.isArray(item.messages) ? item.messages : [],
        }))
      }
    }

    // Recover conversations from the old storage key.
    const legacySaved = localStorage.getItem('orbit-conversations-v1')

    if (!legacySaved) return []

    const legacyParsed = JSON.parse(legacySaved) as Conversation[]

    if (!Array.isArray(legacyParsed)) return []

    const recovered = legacyParsed.map((item) => ({
      ...item,
      messages: Array.isArray(item.messages) ? item.messages : [],
    }))

    console.log(
      `Recovered ${recovered.length} old ORBIT conversations.`,
    )

    return recovered
  } catch (error) {
    console.error('Could not load saved ORBIT conversations:', error)
    return []
  }
}

const API_BASE_URL = 'http://127.0.0.1:8000/api'
const API_URL = `${API_BASE_URL}/chat`

const navigation: {
  id: SectionId
  label: string
  icon: LucideIcon
}[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'conversations', label: 'Conversations', icon: MessageSquare },
  { id: 'memories', label: 'Memories', icon: Bookmark },
  { id: 'ideas', label: 'Ideas', icon: Lightbulb },
  { id: 'knowledge', label: 'Knowledge map', icon: Network },
  { id: 'goals', label: 'Goals', icon: ListTodo },
]

const sectionDetails: Record<
  SectionId,
  { title: string; description: string; icon: LucideIcon }
> = {
  overview: {
    title: 'Overview',
    description: 'Your personal knowledge workspace.',
    icon: LayoutDashboard,
  },
  conversations: {
    title: 'Conversations',
    description: 'Your thoughts and discussions in one place.',
    icon: MessageSquare,
  },
  memories: {
    title: 'Memories',
    description: 'Information you choose to keep and revisit.',
    icon: Brain,
  },
  ideas: {
    title: 'Ideas',
    description: 'A space to collect and develop your thoughts.',
    icon: Lightbulb,
  },
  knowledge: {
    title: 'Knowledge map',
    description: 'Explore the connections between your knowledge.',
    icon: Network,
  },
  goals: {
    title: 'Goals',
    description: 'Keep track of the things you want to achieve.',
    icon: ListTodo,
  },
}

function App() {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const saved = sessionStorage.getItem('orbit-user')
      return saved ? (JSON.parse(saved) as AuthUser) : null
    } catch {
      return null
    }
  })

  const [accessToken, setAccessToken] = useState<string | null>(() =>
    sessionStorage.getItem('orbit-access-token'),
  )

  const [activeSection, setActiveSection] =
  useState<SectionId>('overview')

const [authMode, setAuthMode] = useState<
  'login' | 'register' | 'forgot' | 'reset'
>('login')
  const [authName, setAuthName] = useState('')
  const [authEmail, setAuthEmail] = useState('')
const [authPassword, setAuthPassword] = useState('')
const [confirmPassword, setConfirmPassword] = useState('')
const [resetToken, setResetToken] = useState('')
const [authError, setAuthError] = useState('')
  const [authNotice, setAuthNotice] = useState('')
  const [isAuthenticating, setIsAuthenticating] = useState(false)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const token = params.get('reset_token')

    if (token) {
      setResetToken(token)
      setAuthMode('reset')
      setAuthNotice('Enter your new password below.')
      window.history.replaceState(
        {},
        document.title,
        window.location.pathname,
      )
    }
  }, [])
const [conversations, setConversations] = useState<Conversation[]>(() => {
  try {
    const savedUser = sessionStorage.getItem('orbit-user')

    if (!savedUser) return []

    const parsedUser = JSON.parse(savedUser) as AuthUser

    return loadConversationsForUser(parsedUser.user_id)
  } catch {
    console.warn('Could not load saved ORBIT conversations.')
    return []
  }
})

  const [selectedConversationId, setSelectedConversationId] =
    useState<string | null>(null)

  const [draft, setDraft] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [chatError, setChatError] = useState('')

  useEffect(() => {
    if (!user) return

    try {
      localStorage.setItem(
        `orbit-conversations-${user.user_id}`,
        JSON.stringify(conversations),
      )
    } catch {
      console.warn('Could not save ORBIT conversations.')
    }
  }, [conversations, user])

  function clearSession() {
    sessionStorage.removeItem('orbit-access-token')
    sessionStorage.removeItem('orbit-user')

    setAccessToken(null)
    setUser(null)
    setConversations([])
    setSelectedConversationId(null)
    setDraft('')
    setChatError('')
    setAuthError('Your session has expired. Please log in again.')
    setAuthNotice('')
  }

  async function handleAuthSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAuthError('')
    setAuthNotice('')
        // Forgot password request
    if (authMode === 'forgot') {
      if (!authEmail.trim()) {
        setAuthError('Please enter your email address.')
        return
      }

      setIsAuthenticating(true)

      try {
        const response = await fetch(
          `${API_BASE_URL}/auth/forgot-password`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({
              email: authEmail.trim(),
            }),
          },
        )

        const result = await response.json()

        if (!response.ok) {
          throw new Error(
            result.detail || 'Unable to process your request.',
          )
        }

        setAuthNotice(
          'If an account exists, a password reset link will be sent to your email.',
        )
        setAuthError('')
      } catch (error) {
        setAuthError(
          error instanceof Error
            ? error.message
            : 'Unable to send reset request.',
        )
      } finally {
        setIsAuthenticating(false)
      }

      return
    }

    // Reset password request
    if (authMode === 'reset') {
      if (!resetToken) {
        setAuthError('Invalid or missing reset link.')
        return
      }

      if (authPassword.length < 8) {
        setAuthError('Password must contain at least 8 characters.')
        return
      }

      if (authPassword !== confirmPassword) {
        setAuthError('Passwords do not match.')
        return
      }

      setIsAuthenticating(true)

      try {
        const response = await fetch(
          `${API_BASE_URL}/auth/reset-password`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({
              token: resetToken,
              new_password: authPassword,
            }),
          },
        )

        const result = await response.json()

        if (!response.ok) {
          throw new Error(
            result.detail || 'Unable to reset password.',
          )
        }

        setAuthMode('login')
        setAuthPassword('')
        setConfirmPassword('')
        setResetToken('')
        setAuthError('')
        setAuthNotice(
          'Password reset successful. Please sign in with your new password.',
        )
      } catch (error) {
        setAuthError(
          error instanceof Error
            ? error.message
            : 'Unable to reset password.',
        )
      } finally {
        setIsAuthenticating(false)
      }

      return
    }

    if (!authEmail.trim() || !authPassword) {
      setAuthError('Please enter your email and password.')
      return
    }

    if (authMode === 'register' && !authName.trim()) {
      setAuthError('Please enter your name.')
      return
    }

    setIsAuthenticating(true)

    try {
      const endpoint = authMode === 'login' ? 'login' : 'register'

      const payload =
        authMode === 'login'
          ? {
              email: authEmail.trim(),
              password: authPassword,
            }
          : {
              name: authName.trim(),
              email: authEmail.trim(),
              password: authPassword,
            }

      const response = await fetch(`${API_BASE_URL}/auth/${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      })

      const result = (await response.json()) as {
        message?: string
        detail?: string
        access_token?: string
        user?: AuthUser
      }

      if (!response.ok) {
        throw new Error(
          result.detail ||
            result.message ||
            `Request failed (${response.status}).`,
        )
      }

      if (authMode === 'register') {
        setAuthMode('login')
        setAuthPassword('')
        setAuthNotice('Account created successfully. Please log in.')
        return
      }

      if (!result.access_token || !result.user) {
        throw new Error(
          'The server returned an incomplete login response.',
        )
      }

      sessionStorage.setItem(
        'orbit-access-token',
        result.access_token,
      )

      sessionStorage.setItem(
        'orbit-user',
        JSON.stringify(result.user),
      )

      setAccessToken(result.access_token)
      setUser(result.user)

      setConversations(
        loadConversationsForUser(result.user.user_id),
      )

      setSelectedConversationId(null)
      setActiveSection('overview')
      setAuthPassword('')
      setAuthError('')
      setAuthNotice('')
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? error.message
          : 'Unable to authenticate. Please try again.',
      )
    } finally {
      setIsAuthenticating(false)
    }
  }

  function handleLogout() {
    sessionStorage.removeItem('orbit-access-token')
    sessionStorage.removeItem('orbit-user')

    setAccessToken(null)
    setUser(null)
    setConversations([])
    setSelectedConversationId(null)
    setDraft('')
    setChatError('')
    setAuthError('')
    setAuthNotice('')
    setAuthMode('login')
  }

  const filteredConversations = useMemo(() => {
    return conversations.filter((conversation) =>
      conversation.title
        .toLowerCase()
        .includes(searchQuery.toLowerCase()),
    )
  }, [conversations, searchQuery])

  const currentSection = sectionDetails[activeSection]
  const ActiveIcon = currentSection.icon

  const selectedConversation = conversations.find(
    (conversation) => conversation.id === selectedConversationId,
  )

  function handleNewConversation() {
    setSelectedConversationId(null)
    setActiveSection('conversations')
    setDraft('')
    setChatError('')
  }

async function openConversation(id: string) {
  setSelectedConversationId(id)
  setActiveSection('conversations')
  setChatError('')

  // Open recovered conversations directly from local storage.
  const localConversation = conversations.find(
    (conversation) => conversation.id === id,
  )

  if (localConversation?.messages.length) {
    return
  }

  try {
      const response = await fetch(
        `${API_BASE_URL}/conversations/${encodeURIComponent(id)}`,
        {
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
        },
      )

      if (response.status === 401) {
        clearSession()
        return
      }

      if (!response.ok) {
        const localConversation = conversations.find(
          (conversation) => conversation.id === id,
        )

        if (localConversation?.messages.length) {
          return
        }

        throw new Error(
          `Could not load conversation (${response.status}).`,
        )
      }

      const result = (await response.json()) as {
        conversation?: {
          conversation_id: string
        } | null
        messages?: {
          id?: string
          role: 'user' | 'assistant'
          content: string
        }[]
      }

      if (result.conversation && result.messages?.length) {
        const databaseMessages: ChatMessage[] =
          result.messages.map((item, index) => ({
            id: item.id ?? `${id}-${index}`,
            role: item.role,
            content: item.content,
          }))

        setConversations((current) =>
          current.map((conversation) =>
            conversation.id === id
              ? {
                  ...conversation,
                  messages: databaseMessages,
                }
              : conversation,
          ),
        )
      }
    } catch (error) {
      console.error('ORBIT conversation loading error:', error)

      setChatError(
        error instanceof Error
          ? error.message
          : 'Unable to load this conversation.',
      )
    }
  }

async function handleSubmit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault()

  const message = draft.trim()

  if (!message || isSending || !accessToken || !user) return

  const isNewConversation = !selectedConversationId
    const conversationId =
      selectedConversationId ?? `temp-${Date.now()}`

    const existingConversation = conversations.find(
      (conversation) => conversation.id === conversationId,
    )

    const userMessage: ChatMessage = {
      id: `${Date.now()}-user`,
      role: 'user',
      content: message,
    }

    const conversationTitle =
      message.length > 48
        ? `${message.slice(0, 48)}...`
        : message

    if (existingConversation) {
      setConversations((current) =>
        current.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                detail: 'Just now',
                messages: [
                  ...conversation.messages,
                  userMessage,
                ],
              }
            : conversation,
        ),
      )
    } else {
      const newConversation: Conversation = {
        id: conversationId,
        title: conversationTitle,
        detail: 'Just now',
        category: 'Chat',
        messages: [userMessage],
      }

      setConversations((current) => [
        newConversation,
        ...current,
      ])
    }

    setSelectedConversationId(conversationId)
    setActiveSection('conversations')
    setDraft('')
    setChatError('')
    setIsSending(true)

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          message,
          conversation_id: isNewConversation
            ? null
            : conversationId,
        }),
      })

      const result = (await response.json()) as {
        status?: string
        reply?: string
        message?: string
        detail?: string
        conversation_id?: string
      }

      if (response.status === 401) {
        clearSession()
        return
      }

      if (!response.ok) {
        throw new Error(
          result.detail ||
            result.message ||
            `API request failed: ${response.status}`,
        )
      }

      if (!result.reply || !result.conversation_id) {
        throw new Error(
          'ORBIT received an incomplete response from the server.',
        )
      }

      const serverConversationId = result.conversation_id

      const assistantMessage: ChatMessage = {
        id: `${Date.now()}-assistant`,
        role: 'assistant',
        content: result.reply,
      }

      setConversations((current) =>
        current.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                id: serverConversationId,
                messages: [
                  ...conversation.messages,
                  assistantMessage,
                ],
              }
            : conversation,
        ),
      )

      setSelectedConversationId(serverConversationId)
    } catch (error) {
      console.error('ORBIT chat error:', error)

      if (isNewConversation) {
        setConversations((current) =>
          current.filter(
            (conversation) => conversation.id !== conversationId,
          ),
        )

        setSelectedConversationId(null)
      }

      setChatError(
        error instanceof Error
          ? error.message
          : 'Unable to connect to ORBIT. Please try again.',
      )
    } finally {
      setIsSending(false)
    }
  }

if (!user || !accessToken) {
  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-brand">
          <span className="brand-mark">O</span>
          <span className="brand-name">ORBIT</span>
        </div>

        <p className="auth-eyebrow">
          YOUR PERSONAL KNOWLEDGE WORKSPACE
        </p>

        <h1>
          {authMode === 'login'
            ? 'Welcome back.'
            : authMode === 'register'
              ? 'Create your account.'
              : authMode === 'forgot'
                ? 'Forgot password?'
                : 'Choose a new password.'}
        </h1>

        <p className="auth-subtitle">
          {authMode === 'login'
            ? 'Sign in to continue to your personal workspace.'
            : authMode === 'register'
              ? 'Create an account to keep your conversations private.'
              : authMode === 'forgot'
                ? 'Enter your email address and we will send you a password reset link.'
                : 'Create a new password for your ORBIT account.'}
        </p>

        {authNotice && (
          <p className="auth-success" role="status">
            {authNotice}
          </p>
        )}

        {authError && (
          <p className="auth-error" role="alert">
            {authError}
          </p>
        )}

        <form className="auth-form" onSubmit={handleAuthSubmit}>
          {authMode === 'register' && (
            <label className="auth-field">
              <span>Full name</span>
              <input
                className="auth-input"
                type="text"
                autoComplete="name"
                value={authName}
                onChange={(event) => setAuthName(event.target.value)}
                placeholder="Your name"
                required
                minLength={2}
                maxLength={80}
              />
            </label>
          )}

          {authMode !== 'reset' && (
            <label className="auth-field">
              <span>Email address</span>
              <input
                className="auth-input"
                type="email"
                autoComplete="email"
                value={authEmail}
                onChange={(event) => setAuthEmail(event.target.value)}
                placeholder="you@example.com"
                required
              />
            </label>
          )}

          {authMode !== 'forgot' && (
            <label className="auth-field">
              <span>
                {authMode === 'reset' ? 'New password' : 'Password'}
              </span>
              <input
                className="auth-input"
                type="password"
                autoComplete={
                  authMode === 'login'
                    ? 'current-password'
                    : 'new-password'
                }
                value={authPassword}
                onChange={(event) => setAuthPassword(event.target.value)}
                placeholder="At least 8 characters"
                required
                minLength={8}
                maxLength={128}
              />
            </label>
          )}

          {authMode === 'reset' && (
            <label className="auth-field">
              <span>Confirm new password</span>
              <input
                className="auth-input"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) =>
                  setConfirmPassword(event.target.value)
                }
                placeholder="Re-enter your new password"
                required
                minLength={8}
                maxLength={128}
              />
            </label>
          )}

          {authMode === 'login' && (
            <div className="auth-forgot-wrapper">
              <button
                type="button"
                className="auth-forgot-link"
                onClick={() => {
                  setAuthMode('forgot')
                  setAuthError('')
                  setAuthNotice('')
                }}
              >
                Forgot password?
              </button>
            </div>
          )}

          <button
            className="auth-submit"
            type="submit"
            disabled={isAuthenticating}
          >
            {isAuthenticating
              ? 'Please wait...'
              : authMode === 'login'
                ? 'Sign in'
                : authMode === 'register'
                  ? 'Create account'
                  : authMode === 'forgot'
                    ? 'Send reset link'
                    : 'Reset password'}
          </button>
        </form>

        <p className="auth-switch">
          {authMode === 'login' ? (
            <>
              Don't have an account?
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register')
                  setAuthError('')
                  setAuthNotice('')
                }}
              >
                Create account
              </button>
            </>
          ) : (
            <>
              {authMode === 'register'
                ? 'Already have an account?'
                : 'Remembered your password?'}

              <button
                type="button"
                onClick={() => {
                  setAuthMode('login')
                  setAuthError('')
                  setAuthNotice('')
                  setAuthPassword('')
                  setConfirmPassword('')
                  setResetToken('')
                }}
              >
                Sign in
              </button>
            </>
          )}
        </p>

        <p className="auth-footnote">
          Private workspace · Secure sign in
        </p>
      </div>
    </div>
  )
}

  return (
    <div className="app-shell">
      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="sidebar-top">
          <button
            className="brand"
            onClick={() => setActiveSection('overview')}
            aria-label="Go to ORBIT overview"
          >
            <span className="brand-mark">O</span>
            <span className="brand-name">ORBIT</span>
          </button>

          <button className="workspace-switcher">
            <span className="workspace-avatar">P</span>

            <span className="workspace-label">
              <strong>Personal space</strong>
              <small>Private workspace</small>
            </span>

            <ChevronDown size={15} />
          </button>

          <button
            className="new-conversation-button"
            onClick={handleNewConversation}
          >
            <Plus size={17} />
            <span>New conversation</span>
          </button>

          <div className="sidebar-group">
            <p className="sidebar-label">WORKSPACE</p>

            <nav className="sidebar-nav">
              {navigation.map((item) => {
                const Icon = item.icon

                return (
                  <button
                    key={item.id}
                    className={`nav-item ${
                      activeSection === item.id ? 'active' : ''
                    }`}
                    onClick={() => {
                      setActiveSection(item.id)
                      setChatError('')
                    }}
                  >
                    <Icon size={17} strokeWidth={1.8} />
                    <span>{item.label}</span>

                    {item.id === 'conversations' &&
                      conversations.length > 0 && (
                        <span className="nav-count">
                          {String(conversations.length).padStart(2, '0')}
                        </span>
                      )}
                  </button>
                )
              })}
            </nav>
          </div>
        </div>

        <div className="sidebar-bottom">
          <button className="nav-item secondary-nav">
            <CircleHelp size={17} />
            <span>Help &amp; support</span>
          </button>

          <button className="nav-item secondary-nav">
            <Settings2 size={17} />
            <span>Settings</span>
          </button>

          <div className="sidebar-divider" />

          <div className="user-profile">
            <div className="user-avatar">
              {user.name.charAt(0).toUpperCase()}
            </div>

            <div className="user-details">
              <strong>{user.name}</strong>
              <span>{user.email}</span>
            </div>

            <button
              className="profile-more logout-trigger"
              type="button"
              onClick={handleLogout}
              aria-label="Log out"
              title="Log out"
            >
              Log out
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN AREA */}
      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs">
            <span>Personal space</span>
            <span className="breadcrumb-separator">/</span>
            <strong>{currentSection.title}</strong>
          </div>

          <div className="topbar-actions">
            {showSearch ? (
              <div className="top-search">
                <Search size={16} />

                <input
                  autoFocus
                  placeholder="Search conversations..."
                  value={searchQuery}
                  onChange={(event) =>
                    setSearchQuery(event.target.value)
                  }
                  aria-label="Search conversations"
                />

                <button
                  onClick={() => {
                    setShowSearch(false)
                    setSearchQuery('')
                  }}
                  aria-label="Close search"
                >
                  ×
                </button>
              </div>
            ) : (
              <button
                className="search-button"
                onClick={() => setShowSearch(true)}
                aria-label="Search"
              >
                <Search size={16} />
                <span>Search</span>
                <kbd>
                  <Command size={11} /> K
                </kbd>
              </button>
            )}

            <div className="topbar-divider" />

            <div className="topbar-avatar">
              {user.name.charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        <div className="page-content">
          {/* OVERVIEW */}
          {activeSection === 'overview' && (
            <>
              <section className="page-heading">
                <div>
                  <p className="eyebrow">PERSONAL WORKSPACE</p>
                  <h1>
                    Welcome back, {user.name.split(' ')[0]}.
                  </h1>
                  <p className="page-subtitle">
                    A clear space for your thoughts, ideas and progress.
                  </p>
                </div>

                <button
                  className="primary-button"
                  onClick={handleNewConversation}
                >
                  <Plus size={17} />
                  New conversation
                </button>
              </section>

              <section className="stat-grid">
                <div className="stat-card">
                  <div className="stat-top">
                    <span className="stat-icon">
                      <MessageSquare size={17} />
                    </span>
                    <span className="stat-caption">YOUR ACTIVITY</span>
                  </div>

                  <strong className="stat-number">
                    {String(conversations.length).padStart(2, '0')}
                  </strong>

                  <span className="stat-label">Conversations</span>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span className="stat-icon">
                      <Bookmark size={17} />
                    </span>
                    <span className="stat-caption">YOUR LIBRARY</span>
                  </div>

                  <strong className="stat-number">—</strong>
                  <span className="stat-label">Saved memories</span>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span className="stat-icon">
                      <Lightbulb size={17} />
                    </span>
                    <span className="stat-caption">YOUR THINKING</span>
                  </div>

                  <strong className="stat-number">—</strong>
                  <span className="stat-label">Collected ideas</span>
                </div>
              </section>

              <section className="dashboard-grid">
                <div className="panel recent-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Recent conversations</h2>
                      <p>Pick up where you left off.</p>
                    </div>

                    <button
                      className="text-button"
                      onClick={() =>
                        setActiveSection('conversations')
                      }
                    >
                      View all <ArrowRight size={15} />
                    </button>
                  </div>

                  <div className="conversation-list">
                    {filteredConversations.slice(0, 5).map((item) => (
                      <button
                        className="conversation-row"
                        key={item.id}
                        onClick={() => openConversation(item.id)}
                      >
                        <span className="conversation-icon">
                          <MessageSquare size={17} />
                        </span>

                        <span className="conversation-info">
                          <strong>{item.title}</strong>

                          <span>
                            {item.detail}
                            <span className="inline-dot">·</span>
                            {item.category}
                          </span>
                        </span>

                        <ArrowUpRight
                          size={16}
                          className="conversation-arrow"
                        />
                      </button>
                    ))}

                    {filteredConversations.length === 0 && (
                      <div className="no-results">
                        No conversations yet. Start your first chat below.
                      </div>
                    )}
                  </div>
                </div>

                <div className="right-column">
                  <div className="panel focus-panel">
                    <div className="panel-heading">
                      <div>
                        <h2>Your space</h2>
                        <p>Keep everything connected.</p>
                      </div>

                      <span className="small-status">PRIVATE</span>
                    </div>

                    <div className="focus-content">
                      <div className="focus-icon">
                        <Network size={21} />
                      </div>

                      <h3>
                        Ideas become more useful when they connect.
                      </h3>

                      <p>
                        Bring your conversations, memories and goals
                        together in one organized workspace.
                      </p>

                      <button
                        className="inline-link"
                        onClick={() =>
                          setActiveSection('knowledge')
                        }
                      >
                        Explore knowledge map
                        <ArrowRight size={15} />
                      </button>
                    </div>
                  </div>

                  <div className="panel quick-panel">
                    <div className="panel-heading">
                      <div>
                        <h2>Quick access</h2>
                        <p>Go straight to your workspace.</p>
                      </div>
                    </div>

                    <button
                      className="quick-link"
                      onClick={() =>
                        setActiveSection('memories')
                      }
                    >
                      <span className="quick-icon">
                        <Bookmark size={16} />
                      </span>
                      <span>Browse memories</span>
                      <ArrowUpRight size={15} />
                    </button>

                    <button
                      className="quick-link"
                      onClick={() => setActiveSection('ideas')}
                    >
                      <span className="quick-icon">
                        <Lightbulb size={16} />
                      </span>
                      <span>Explore your ideas</span>
                      <ArrowUpRight size={15} />
                    </button>

                    <button
                      className="quick-link"
                      onClick={() => setActiveSection('goals')}
                    >
                      <span className="quick-icon">
                        <ListTodo size={16} />
                      </span>
                      <span>Review your goals</span>
                      <ArrowUpRight size={15} />
                    </button>
                  </div>
                </div>
              </section>

              {/* OVERVIEW CHAT COMPOSER */}
              <section className="panel composer-panel">
                <div className="composer-heading">
                  <div>
                    <h2>Start with a thought.</h2>
                    <p>
                      Ask ORBIT a question, share an idea or explore
                      something new.
                    </p>
                  </div>

                  <span className="composer-label">GEMINI AI</span>
                </div>

                <form
                  className="composer-form"
                  onSubmit={handleSubmit}
                >
                  <textarea
                    value={draft}
                    onChange={(event) =>
                      setDraft(event.target.value)
                    }
                    placeholder="What would you like to think about today?"
                    rows={2}
                    aria-label="Start a conversation"
                    disabled={isSending}
                  />

                  <div className="composer-footer">
                    <span>Powered by ORBIT AI</span>

                    <button
                      type="submit"
                      className="send-button"
                      disabled={!draft.trim() || isSending}
                    >
                      <Send size={16} />
                      {isSending ? 'Sending...' : 'Ask ORBIT'}
                    </button>
                  </div>
                </form>

                {chatError && (
                  <p className="error-message" role="alert">
                    {chatError}
                  </p>
                )}
              </section>
            </>
          )}

          {/* CONVERSATIONS / CHAT */}
          {activeSection === 'conversations' && (
            <section className="section-page">
              <div className="page-heading">
                <div>
                  <p className="eyebrow">YOUR WORKSPACE</p>
                  <h1>Conversations</h1>
                  <p className="page-subtitle">
                    Think, explore and build ideas with ORBIT.
                  </p>
                </div>

                <button
                  className="primary-button"
                  onClick={handleNewConversation}
                >
                  <Plus size={17} />
                  New conversation
                </button>
              </div>

              <div className="panel chat-panel">
                <div className="chat-header">
                  <div className="chat-title-icon">
                    <Sparkles size={19} />
                  </div>

                  <div className="chat-title">
                    <h2>
                      {selectedConversation?.title ||
                        'New conversation'}
                    </h2>
                    <p>ORBIT personal AI assistant</p>
                  </div>

                  <span className="model-status">
                    GEMINI CONNECTED
                  </span>
                </div>

                <div className="chat-messages">
                  {!selectedConversation ||
                  selectedConversation.messages.length === 0 ? (
                    <div className="chat-empty">
                      <div className="chat-empty-icon">
                        <Bot size={30} />
                      </div>

                      <h2>What is on your mind?</h2>

                      <p>
                        Ask a question, explore an idea or work through
                        something step by step.
                      </p>
                    </div>
                  ) : (
                    selectedConversation.messages.map((message) => (
                      <article
                        key={message.id}
                        className={`message ${message.role}`}
                      >
                        <div className="message-avatar">
                          {message.role === 'assistant' ? (
                            <Sparkles size={16} />
                          ) : (
                            user.name.charAt(0).toUpperCase()
                          )}
                        </div>

                        <div className="message-body">
                          <span className="message-author">
                            {message.role === 'assistant'
                              ? 'ORBIT'
                              : 'YOU'}
                          </span>

                          <ReactMarkdown>
                            {message.content}
                          </ReactMarkdown>
                        </div>
                      </article>
                    ))
                  )}

                  {isSending && (
                    <div className="typing-indicator">
                      <Sparkles size={15} />
                      ORBIT is thinking...
                    </div>
                  )}

                  <div className="chat-bottom-anchor" />
                </div>

                {chatError && (
                  <div
                    className="error-message chat-error"
                    role="alert"
                  >
                    {chatError}
                  </div>
                )}

                <form
                  className="chat-composer"
                  onSubmit={handleSubmit}
                >
                  <textarea
                    value={draft}
                    onChange={(event) =>
                      setDraft(event.target.value)
                    }
                    placeholder="Message ORBIT..."
                    rows={2}
                    aria-label="Message ORBIT"
                    disabled={isSending}
                    onKeyDown={(event) => {
                      if (
                        event.key === 'Enter' &&
                        !event.shiftKey
                      ) {
                        event.preventDefault()
                        event.currentTarget.form?.requestSubmit()
                      }
                    }}
                  />

                  <div className="chat-composer-footer">
                    <span>
                      Enter to send · Shift + Enter for a new line
                    </span>

                    <button
                      type="submit"
                      className="send-button"
                      disabled={!draft.trim() || isSending}
                      aria-label="Send message"
                    >
                      <Send size={16} />
                      {isSending ? 'Sending...' : 'Send'}
                    </button>
                  </div>
                </form>
              </div>
            </section>
          )}

          {/* OTHER WORKSPACE SECTIONS */}
          {activeSection !== 'overview' &&
            activeSection !== 'conversations' && (
              <section className="section-page">
                <div className="page-heading">
                  <div>
                    <p className="eyebrow">YOUR WORKSPACE</p>
                    <h1>{currentSection.title}</h1>
                    <p className="page-subtitle">
                      {currentSection.description}
                    </p>
                  </div>
                </div>

                <div className="panel empty-section-panel">
                  <div className="empty-section-icon">
                    <ActiveIcon size={24} />
                  </div>

                  <h2>
                    {currentSection.title} will take shape here.
                  </h2>

                  <p>
                    This part of your workspace is being prepared.
                    We will connect it to your personal data and
                    memory system in the next development stages.
                  </p>

                  <button
                    className="secondary-button"
                    onClick={() =>
                      setActiveSection('overview')
                    }
                  >
                    Back to overview
                    <ArrowRight size={15} />
                  </button>
                </div>
              </section>
            )}
        </div>

        <footer className="app-footer">
          <span>ORBIT workspace</span>

          <span className="footer-status">
            <span className="status-dot" />
            Gemini AI connected
          </span>
        </footer>
      </main>
    </div>
  )
}

export default App