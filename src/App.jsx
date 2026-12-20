import { useEffect, useState } from 'react'
import './App.css'
import Navbar from './components/Navbar.jsx'
import HeroSection from './components/HeroSection.jsx'
import SearchBar from './components/SearchBar.jsx'
import CategoryFilter from './components/CategoryFilter.jsx'
import EventGrid from './components/EventGrid.jsx'
import Footer from './components/Footer.jsx'
import { INITIAL_EVENTS } from './data/events.js'
import { fetchRemoteEvents } from './services/eventsApi.js'

const SKELETON_COUNT = 6

function readStoredBookmarks() {
  try {
    const stored = localStorage.getItem('campus-event-explorer-bookmarks')
    return stored ? JSON.parse(stored) : []
  } catch {
    return []
  }
}

// React State Update Loop:
// (1) User Input -> (2) Event Handler -> (3) State Update -> (4) Re-render
function App() {
  // Data source state: static local events vs. dynamic remote API data
  const [dataSource, setDataSource] = useState('local')
  const [events, setEvents] = useState(INITIAL_EVENTS)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const [retryCount, setRetryCount] = useState(0)

  // Interactive UI state for filtering and bookmarks
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [bookmarkedIds, setBookmarkedIds] = useState(() => readStoredBookmarks())

  // Triggers the Request–Response Lifecycle (see src/services/eventsApi.js)
  // whenever the user switches to "Live API" or clicks "Retry".
  useEffect(() => {
    if (dataSource !== 'api') return

    const controller = new AbortController()

    async function loadRemoteEvents() {
      try {
        const remoteEvents = await fetchRemoteEvents(controller.signal)
        setEvents(remoteEvents)
      } catch (err) {
        // Ignore aborted requests when switching sources or unmounting
        if (err.name === 'AbortError') return
        setError(err.message || 'Failed to fetch events')
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    loadRemoteEvents()
    return () => controller.abort()
  }, [dataSource, retryCount])

  // (2) Event Handler -> (3) State Update
  function handleDataSourceChange(nextSource) {
    if (nextSource === dataSource) return
    setDataSource(nextSource)
    setError(null)

    if (nextSource === 'local') {
      setIsLoading(false)
      setEvents(INITIAL_EVENTS)
    } else {
      setIsLoading(true)
    }
  }

  // (2) Event Handler -> (3) State Update (re-runs the API effect)
  function handleRetry() {
    setError(null)
    setIsLoading(true)
    setRetryCount((count) => count + 1)
  }

  // (2) Event Handler -> (3) State Update (triggers (4) Re-render)
  function handleSearchChange(value) {
    setSearch(value)
  }

  // (2) Event Handler -> (3) State Update
  function handleCategoryChange(category) {
    setSelectedCategory(category)
  }

  // (2) Event Handler -> (3) State Update (creates a new array instead of mutating)
  function handleToggleBookmark(eventId) {
    setBookmarkedIds((prevIds) =>
      prevIds.includes(eventId)
        ? prevIds.filter((id) => id !== eventId)
        : [...prevIds, eventId],
    )
  }

  // Persist bookmarks to localStorage whenever the list changes.
  // localStorage.getItem returns null if the key is missing, so the effect
  // body checks for null before JSON.parse to avoid a "null" cast error.
  useEffect(() => {
    if (typeof window === 'undefined') return
    localStorage.setItem(
      'campus-event-explorer-bookmarks',
      JSON.stringify(bookmarkedIds),
    )
  }, [bookmarkedIds])

  // (2) Event Handler -> (3) State Update (resets both filters together)
  function handleResetFilters() {
    setSearch('')
    setSelectedCategory('All')
  }

  // (4) Re-render: derive visible events from the active data source + filters
  const normalizedQuery = search.trim().toLowerCase()
  const filteredEvents = events.filter((event) => {
    const matchesCategory =
      selectedCategory === 'All' || event.category === selectedCategory

    const matchesSearch =
      normalizedQuery === '' ||
      event.title.toLowerCase().includes(normalizedQuery) ||
      event.category.toLowerCase().includes(normalizedQuery) ||
      event.venue.toLowerCase().includes(normalizedQuery)

    return matchesCategory && matchesSearch
  })

  const statusText = isLoading
    ? 'Loading live events...'
    : error
      ? 'Unable to load events'
      : `Showing ${filteredEvents.length} of ${events.length} events`

  return (
    <div className="app">
      <Navbar bookmarkCount={bookmarkedIds.length} />
      <main>
        <HeroSection />
        <section className="controls" aria-label="Search, filter, and data source">
          <div className="controls-top">
            {/* (1) User Input occurs inside SearchBar & CategoryFilter */}
            <SearchBar search={search} onSearchChange={handleSearchChange} />
            <div className="data-source">
              <span className="data-source-label">Data Source</span>
              <div
                className="data-source-toggle"
                role="group"
                aria-label="Data source"
              >
                <button
                  type="button"
                  className={`source-btn${dataSource === 'local' ? ' active' : ''}`}
                  onClick={() => handleDataSourceChange('local')}
                  aria-pressed={dataSource === 'local'}
                >
                  Local Data
                </button>
                <button
                  type="button"
                  className={`source-btn${dataSource === 'api' ? ' active' : ''}`}
                  onClick={() => handleDataSourceChange('api')}
                  aria-pressed={dataSource === 'api'}
                >
                  Live API
                </button>
              </div>
            </div>
          </div>
          <div className="controls-bottom">
            <CategoryFilter
              selectedCategory={selectedCategory}
              onSelectCategory={handleCategoryChange}
            />
            <p className="results-count" aria-live="polite">
              {statusText}
            </p>
          </div>
        </section>

        {isLoading ? (
          <section
            className="event-grid-section"
            aria-label="Loading campus events"
            aria-busy="true"
          >
            <div className="event-grid">
              {Array.from({ length: SKELETON_COUNT }, (_, index) => (
                <div className="skeleton-card" key={index} aria-hidden="true">
                  <span className="skeleton-line skeleton-badge" />
                  <span className="skeleton-line skeleton-title" />
                  <span className="skeleton-line skeleton-text" />
                  <span className="skeleton-line skeleton-text short" />
                  <div className="skeleton-footer">
                    <span className="skeleton-line skeleton-meta" />
                    <span className="skeleton-line skeleton-button" />
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : error ? (
          <section className="event-grid-section" aria-label="Event loading error">
            <div className="error-banner" role="alert">
              <div className="error-banner-copy">
                <p className="error-banner-title">Could not load live events</p>
                <p className="error-banner-message">{error}</p>
              </div>
              <button
                type="button"
                className="retry-btn"
                onClick={handleRetry}
              >
                Retry
              </button>
            </div>
          </section>
        ) : (
          <EventGrid
            events={filteredEvents}
            bookmarkedIds={bookmarkedIds}
            onToggleBookmark={handleToggleBookmark}
            onResetFilters={handleResetFilters}
          />
        )}
      </main>
      <Footer />
    </div>
  )
}

export default App
