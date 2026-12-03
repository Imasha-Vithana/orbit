
import { useMemo, useState, type FormEvent } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Brain,
  ChevronDown,
  CircleHelp,
  Command,
  LayoutDashboard,
  Lightbulb,
  ListTodo,
  MessageSquare,
  MoreHorizontal,
  Network,
  Plus,
  Search,
  Send,
  Settings2,
  type LucideIcon,
} from 'lucide-react'
import './App.css'

type SectionId =
  | 'overview'
  | 'conversations'
  | 'memories'
  | 'ideas'
  | 'knowledge'
  | 'goals'

type Conversation = {
  id: number
  title: string
  detail: string
  category: string
}

const navigation: {
  id: SectionId
  label: string
  icon: LucideIcon
  count?: string
}[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'conversations', label: 'Conversations', icon: MessageSquare, count: '04' },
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

const initialConversations: Conversation[] = [
  {
    id: 1,
    title: 'Planning my next learning journey',
    detail: 'Today, 10:42 AM',
    category: 'Learning',
  },
  {
    id: 2,
    title: 'Ideas for a new software project',
    detail: 'Yesterday, 4:18 PM',
    category: 'Projects',
  },
  {
    id: 3,
    title: 'Understanding local AI models',
    detail: 'Nov 28, 2026',
    category: 'Research',
  },
  {
    id: 4,
    title: 'Organizing my personal goals',
    detail: 'Nov 26, 2026',
    category: 'Personal',
  },
]

function App() {
  const [activeSection, setActiveSection] = useState<SectionId>('overview')
  const [conversations, setConversations] =
    useState<Conversation[]>(initialConversations)
  const [draft, setDraft] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  const [notice, setNotice] = useState('')

  const filteredConversations = useMemo(() => {
    return conversations.filter((conversation) =>
      conversation.title.toLowerCase().includes(searchQuery.toLowerCase()),
    )
  }, [conversations, searchQuery])

  const currentSection = sectionDetails[activeSection]
  const ActiveIcon = currentSection.icon

  function handleNewConversation() {
    setActiveSection('overview')
    setDraft('')
    setNotice('')
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const title = draft.trim()
    if (!title) return

    const newConversation: Conversation = {
      id: Date.now(),
      title,
      detail: 'Just now',
      category: 'New',
    }

    setConversations((current) => [newConversation, ...current])
    setDraft('')
    setActiveSection('conversations')
    setNotice(
      'Your conversation draft has been added. AI responses will be connected in a later development step.',
    )
  }

  function openConversations() {
    setActiveSection('conversations')
    setNotice('')
  }

  return (
    <div className="app-shell">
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
            <Plus size={17} strokeWidth={2} />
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
                      setNotice('')
                    }}
                  >
                    <Icon size={17} strokeWidth={1.8} />
                    <span>{item.label}</span>
                    {item.count && (
                      <span className="nav-count">{item.count}</span>
                    )}
                  </button>
                )
              })}
            </nav>
          </div>
        </div>

        <div className="sidebar-bottom">
          <button className="nav-item secondary-nav">
            <CircleHelp size={17} strokeWidth={1.8} />
            <span>Help & support</span>
          </button>

          <button className="nav-item secondary-nav">
            <Settings2 size={17} strokeWidth={1.8} />
            <span>Settings</span>
          </button>

          <div className="sidebar-divider" />

          <div className="user-profile">
            <div className="user-avatar">U</div>
            <div className="user-details">
              <strong>Your workspace</strong>
              <span>Local environment</span>
            </div>
            <MoreHorizontal size={18} className="profile-more" />
          </div>
        </div>
      </aside>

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
                  onChange={(event) => setSearchQuery(event.target.value)}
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

            <div className="topbar-avatar">U</div>
          </div>
        </header>

        <div className="page-content">
          {activeSection === 'overview' && (
            <>
              <section className="page-heading">
                <div>
                  <p className="eyebrow">PERSONAL WORKSPACE</p>
                  <h1>Welcome back.</h1>
                  <p className="page-subtitle">
                    A clear space for your thoughts, ideas and progress.
                  </p>
                </div>

                <button
                  className="primary-button"
                  onClick={() => {
                    setActiveSection('overview')
                    setNotice('Start by writing something in the conversation box below.')
                  }}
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
                      onClick={openConversations}
                    >
                      View all <ArrowRight size={15} />
                    </button>
                  </div>

                  <div className="conversation-list">
                    {filteredConversations.slice(0, 4).map((item) => (
                      <button
                        className="conversation-row"
                        key={item.id}
                        onClick={openConversations}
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
                        No conversations match your search.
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
                        <Network size={21} strokeWidth={1.7} />
                      </div>
                      <h3>Ideas become more useful when they connect.</h3>
                      <p>
                        Bring your conversations, memories and goals together
                        in one organized workspace.
                      </p>
                      <button
                        className="inline-link"
                        onClick={() => setActiveSection('knowledge')}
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
                      onClick={() => setActiveSection('memories')}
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

              <section className="panel composer-panel">
                <div className="composer-heading">
                  <div>
                    <h2>Start with a thought.</h2>
                    <p>
                      Write down a question, an idea or something you want to
                      explore.
                    </p>
                  </div>
                  <span className="composer-label">NEW CONVERSATION</span>
                </div>

                <form className="composer-form" onSubmit={handleSubmit}>
                  <textarea
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder="What would you like to think about today?"
                    rows={2}
                    aria-label="Start a conversation"
                  />
                  <div className="composer-footer">
                    <span>Personal workspace</span>
                    <button
                      type="submit"
                      className="send-button"
                      disabled={!draft.trim()}
                      aria-label="Save conversation draft"
                    >
                      <Send size={16} />
                      Start
                    </button>
                  </div>
                </form>

                {notice && (
                  <p className="notice-message" role="status">
                    {notice}
                  </p>
                )}
              </section>
            </>
          )}

          {activeSection === 'conversations' && (
            <section className="section-page">
              <div className="page-heading">
                <div>
                  <p className="eyebrow">YOUR WORKSPACE</p>
                  <h1>Conversations</h1>
                  <p className="page-subtitle">
                    Your thoughts and discussions in one place.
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

              <div className="panel full-list-panel">
                <div className="panel-heading">
                  <div>
                    <h2>All conversations</h2>
                    <p>{conversations.length} items in this preview.</p>
                  </div>
                  <span className="small-status">RECENT FIRST</span>
                </div>

                <div className="conversation-list">
                  {filteredConversations.map((item) => (
                    <div className="conversation-row static-row" key={item.id}>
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
                      <MoreHorizontal
                        size={18}
                        className="conversation-arrow"
                      />
                    </div>
                  ))}

                  {filteredConversations.length === 0 && (
                    <div className="no-results">
                      No conversations match your search.
                    </div>
                  )}
                </div>
              </div>

              {notice && (
                <p className="notice-message" role="status">
                  {notice}
                </p>
              )}
            </section>
          )}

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
                    <ActiveIcon size={24} strokeWidth={1.6} />
                  </div>
                  <h2>{currentSection.title} will take shape here.</h2>
                  <p>
                    This part of your workspace is being prepared. We will
                    connect it to your personal data and memory system in the
                    next development stages.
                  </p>
                  <button
                    className="secondary-button"
                    onClick={() => setActiveSection('overview')}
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
            Local preview
          </span>
        </footer>
      </main>
    </div>
  )
}

export default App
