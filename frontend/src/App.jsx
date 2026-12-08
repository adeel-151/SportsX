import { useMemo, useState } from 'react'

const products = [
  {
    id: 1,
    name: 'Yonex Astrox 88D',
    category: 'Badminton',
    brand: 'Yonex',
    price: 184,
    oldPrice: 260,
    condition: 'Like New',
    location: 'Karachi',
    emoji: '🏸',
    color: '#dfecdf',
  },
  {
    id: 2,
    name: 'Nike Mercurial Vapor',
    category: 'Football',
    brand: 'Nike',
    price: 96,
    oldPrice: 145,
    condition: 'Excellent',
    location: 'Lahore',
    emoji: '⚽',
    color: '#dce8f4',
  },
  {
    id: 3,
    name: 'Adidas Runner 3',
    category: 'Fitness',
    brand: 'Adidas',
    price: 72,
    oldPrice: 110,
    condition: 'Good',
    location: 'Islamabad',
    emoji: '👟',
    color: '#eee4da',
  },
  {
    id: 4,
    name: 'Gray-Nicolls Cricket Bat',
    category: 'Cricket',
    brand: 'Gray-Nicolls',
    price: 128,
    oldPrice: 210,
    condition: 'Excellent',
    location: 'Karachi',
    emoji: '🏏',
    color: '#eee6d5',
  },
  {
    id: 5,
    name: 'Wilson Pro Staff',
    category: 'Tennis',
    brand: 'Wilson',
    price: 156,
    oldPrice: 220,
    condition: 'Like New',
    location: 'Rawalpindi',
    emoji: '🎾',
    color: '#dde8c9',
  },
  {
    id: 6,
    name: 'Adjustable Dumbbell Set',
    category: 'Fitness',
    brand: 'SportX Gear',
    price: 64,
    oldPrice: null,
    condition: 'Good',
    location: 'Lahore',
    emoji: '🏋️',
    color: '#dddfe5',
  },
]

const categories = [
  ['Cricket', '🏏'],
  ['Football', '⚽'],
  ['Badminton', '🏸'],
  ['Tennis', '🎾'],
  ['Fitness', '🏋️'],
]

function Icon({ name, size = 20 }) {
  const paths = {
    search: <><circle cx="11" cy="11" r="6" /><path d="m16 16 4 4" /></>,
    heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    bag: <><path d="M6 8h12l1 13H5L6 8Z" /><path d="M9 9V6a3 3 0 0 1 6 0v3" /></>,
    pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    close: <path d="m6 6 12 12M18 6 6 18" />,
  }

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}

function App() {
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState('All')
  const [sort, setSort] = useState('Recommended')
  const [wishlist, setWishlist] = useState([2])
  const [selected, setSelected] = useState(null)
  const [showSell, setShowSell] = useState(false)
  const [showAuth, setShowAuth] = useState(false)

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase()
    let result = products.filter((product) => {
      const matchesCategory = activeCategory === 'All' || product.category === activeCategory
      const matchesSearch = !query || `${product.name} ${product.brand} ${product.category}`.toLowerCase().includes(query)
      return matchesCategory && matchesSearch
    })
    if (sort === 'Price: Low') result = [...result].sort((a, b) => a.price - b.price)
    if (sort === 'Price: High') result = [...result].sort((a, b) => b.price - a.price)
    return result
  }, [search, activeCategory, sort])

  const toggleWishlist = (id) => {
    setWishlist((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="SportX home">
          <span className="brand-mark">SX</span>
          <span>Sport<span>X</span></span>
        </a>
        <nav className="nav-links" aria-label="Main navigation">
          <a className="active" href="#marketplace">Marketplace</a>
          <a href="#categories">Categories</a>
          <a href="#how-it-works">How it works</a>
        </nav>
        <div className="nav-actions">
          <button className="icon-button" aria-label="Wishlist" title="Wishlist">
            <Icon name="heart" />
            {wishlist.length > 0 && <span className="badge">{wishlist.length}</span>}
          </button>
          <button className="icon-button account-button" onClick={() => setShowAuth(true)} aria-label="Account">
            <Icon name="user" />
          </button>
          <button className="sell-button" onClick={() => setShowSell(true)}>
            <Icon name="plus" size={17} />
            Sell gear
          </button>
        </div>
      </header>

      <main>
        <section className="hero" id="marketplace">
          <div className="hero-copy">
            <p className="eyebrow">The sports gear marketplace</p>
            <h1>Good gear deserves<br />a <em>second game.</em></h1>
            <p className="hero-subtitle">Buy quality pre-owned equipment or give your unused gear a new home.</p>
            <div className="hero-search">
              <Icon name="search" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search bats, shoes, rackets..."
                aria-label="Search sports equipment"
              />
              <button onClick={() => document.querySelector('#catalog')?.scrollIntoView({ behavior: 'smooth' })}>Search</button>
            </div>
            <div className="hero-stats">
              <div><strong>12k+</strong><span>Active listings</span></div>
              <div><strong>48k+</strong><span>Happy athletes</span></div>
              <div><strong>4.9</strong><span>Average rating</span></div>
            </div>
          </div>
          <div className="hero-art" aria-label="Sports equipment illustration">
            <span className="shape shape-one"></span>
            <span className="shape shape-two"></span>
            <div className="hero-card football-card"><span>⚽</span><small>Football</small></div>
            <div className="hero-card bat-card"><span>🏏</span><small>Cricket</small></div>
            <div className="hero-ball">⚽</div>
            <div className="hero-badge"><strong>Up to</strong><span>60% off</span></div>
          </div>
        </section>

        <section className="categories" id="categories">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Shop by sport</p>
              <h2>Find your game</h2>
            </div>
            <button className="text-button" onClick={() => setActiveCategory('All')}>View all <span>→</span></button>
          </div>
          <div className="category-grid">
            {categories.map(([category, emoji]) => (
              <button
                className={`category-card ${activeCategory === category ? 'selected' : ''}`}
                key={category}
                onClick={() => setActiveCategory(activeCategory === category ? 'All' : category)}
              >
                <span className="category-emoji">{emoji}</span>
                <strong>{category}</strong>
                <span>{products.filter((product) => product.category === category).length * 124 + 18} listings</span>
              </button>
            ))}
          </div>
        </section>

        <section className="catalog" id="catalog">
          <div className="section-heading catalog-heading">
            <div>
              <p className="eyebrow">Fresh finds</p>
              <h2>{activeCategory === 'All' ? 'Popular this week' : `${activeCategory} gear`}</h2>
            </div>
            <label className="sort-control">
              <span>Sort:</span>
              <select value={sort} onChange={(event) => setSort(event.target.value)}>
                <option>Recommended</option>
                <option>Price: Low</option>
                <option>Price: High</option>
              </select>
            </label>
          </div>

          {filteredProducts.length > 0 ? (
            <div className="product-grid">
              {filteredProducts.map((product) => (
                <article className="product-card" key={product.id}>
                  <button className="product-image" style={{ backgroundColor: product.color }} onClick={() => setSelected(product)} aria-label={`View ${product.name}`}>
                    <span className="condition">{product.condition}</span>
                    <span className="product-emoji">{product.emoji}</span>
                  </button>
                  <button
                    className={`wishlist-button ${wishlist.includes(product.id) ? 'saved' : ''}`}
                    onClick={() => toggleWishlist(product.id)}
                    aria-label={wishlist.includes(product.id) ? 'Remove from wishlist' : 'Add to wishlist'}
                  >
                    <Icon name="heart" size={18} />
                  </button>
                  <div className="product-info">
                    <p>{product.brand}</p>
                    <button onClick={() => setSelected(product)} className="product-name">{product.name}</button>
                    <div className="product-meta">
                      <div><strong>${product.price}</strong>{product.oldPrice && <del>${product.oldPrice}</del>}</div>
                      <span><Icon name="pin" size={13} /> {product.location}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <span>🔎</span>
              <h3>No gear found</h3>
              <p>Try another sport or search term.</p>
              <button onClick={() => { setSearch(''); setActiveCategory('All') }}>Clear filters</button>
            </div>
          )}
        </section>

        <section className="how-it-works" id="how-it-works">
          <p className="eyebrow">Simple by design</p>
          <h2>Three steps to your next game</h2>
          <div className="steps-grid">
            <div><span>01</span><h3>Discover gear</h3><p>Browse thousands of quality listings by sport, brand and condition.</p></div>
            <div><span>02</span><h3>Connect with sellers</h3><p>Ask questions and arrange the purchase directly with the seller.</p></div>
            <div><span>03</span><h3>Get back in the game</h3><p>Meet safely, complete the order and enjoy your new equipment.</p></div>
          </div>
        </section>
      </main>

      {selected && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setSelected(null)}>
          <section className="modal product-modal" role="dialog" aria-modal="true" aria-labelledby="product-title" onMouseDown={(event) => event.stopPropagation()}>
            <button className="modal-close" onClick={() => setSelected(null)} aria-label="Close"><Icon name="close" /></button>
            <div className="modal-product-image" style={{ backgroundColor: selected.color }}>
              <span>{selected.emoji}</span>
            </div>
            <div className="modal-product-copy">
              <p className="eyebrow">{selected.category} · {selected.condition}</p>
              <h2 id="product-title">{selected.name}</h2>
              <div className="modal-price">${selected.price} {selected.oldPrice && <del>${selected.oldPrice}</del>}</div>
              <p>Quality {selected.condition.toLowerCase()} gear from {selected.brand}, ready for its next game.</p>
              <span className="modal-location"><Icon name="pin" size={16} /> {selected.location}</span>
              <div className="modal-actions">
                <button className="primary-action">Message seller</button>
                <button className="secondary-action" onClick={() => toggleWishlist(selected.id)}>
                  <Icon name={wishlist.includes(selected.id) ? 'heart' : 'heart'} size={18} />
                  {wishlist.includes(selected.id) ? 'Saved' : 'Save'}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {showSell && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setShowSell(false)}>
          <section className="modal form-modal" role="dialog" aria-modal="true" aria-labelledby="sell-title" onMouseDown={(event) => event.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowSell(false)} aria-label="Close"><Icon name="close" /></button>
            <p className="eyebrow">Create a listing</p>
            <h2 id="sell-title">Sell your sports gear</h2>
            <form onSubmit={(event) => { event.preventDefault(); setShowSell(false) }}>
              <label>Product name<input required placeholder="e.g. Yonex badminton racket" /></label>
              <div className="form-row">
                <label>Sport<select required><option>Cricket</option><option>Football</option><option>Badminton</option><option>Tennis</option><option>Fitness</option></select></label>
                <label>Condition<select required><option>New</option><option>Like New</option><option>Excellent</option><option>Good</option></select></label>
              </div>
              <div className="form-row">
                <label>Brand<input required placeholder="Brand name" /></label>
                <label>Price ($)<input required type="number" min="1" placeholder="0" /></label>
              </div>
              <label>Description<textarea rows="3" placeholder="Describe condition and included accessories"></textarea></label>
              <button className="primary-action full-width" type="submit">Publish listing</button>
            </form>
          </section>
        </div>
      )}

      {showAuth && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setShowAuth(false)}>
          <section className="modal form-modal auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title" onMouseDown={(event) => event.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowAuth(false)} aria-label="Close"><Icon name="close" /></button>
            <span className="brand-mark large">SX</span>
            <h2 id="auth-title">Welcome to SportX</h2>
            <p>Sign in to manage listings and connect with buyers.</p>
            <form onSubmit={(event) => { event.preventDefault(); setShowAuth(false) }}>
              <label>Email<input required type="email" placeholder="you@example.com" /></label>
              <label>Password<input required type="password" placeholder="••••••••" /></label>
              <button className="primary-action full-width" type="submit">Sign in</button>
            </form>
            <button className="auth-switch">New to SportX? Create an account</button>
          </section>
        </div>
      )}
    </div>
  )
}

export default App
