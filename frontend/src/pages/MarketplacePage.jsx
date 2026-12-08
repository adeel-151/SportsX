import { useMemo, useState } from 'react'
import EmptyState from '../components/EmptyState'
import Icon from '../components/Icon'
import ProductCard from '../components/ProductCard'
import SportIcon from '../components/SportIcon'
import { categories } from '../data/marketplace'

export default function MarketplacePage({ products, wishlist, onToggleSave, onSelect, wishlistOnly = false }) {
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState('All')
  const [sort, setSort] = useState('Recommended')
  const [condition, setCondition] = useState('')
  const [minimumPrice, setMinimumPrice] = useState('')
  const [maximumPrice, setMaximumPrice] = useState('')

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase()
    let result = products.filter((product) => {
      const matchesCategory = activeCategory === 'All' || product.category === activeCategory
      const matchesSearch = !query || `${product.name} ${product.brand} ${product.category}`.toLowerCase().includes(query)
      const matchesWishlist = !wishlistOnly || wishlist.includes(product.id)
      const matchesCondition = !condition || product.condition === condition
      const matchesMinimum = !minimumPrice || product.price >= Number(minimumPrice)
      const matchesMaximum = !maximumPrice || product.price <= Number(maximumPrice)
      return matchesCategory && matchesSearch && matchesWishlist && matchesCondition && matchesMinimum && matchesMaximum
    })
    if (sort === 'Price: Low') result = [...result].sort((a, b) => a.price - b.price)
    if (sort === 'Price: High') result = [...result].sort((a, b) => b.price - a.price)
    return result
  }, [products, wishlist, wishlistOnly, search, activeCategory, sort, condition, minimumPrice, maximumPrice])

  const hasFilters = Boolean(search || activeCategory !== 'All' || condition || minimumPrice || maximumPrice)
  const clearFilters = () => {
    setSearch('')
    setActiveCategory('All')
    setCondition('')
    setMinimumPrice('')
    setMaximumPrice('')
  }
  const showResults = () => document.querySelector('#catalog')?.scrollIntoView({ behavior: 'smooth' })

  return (
    <main className={wishlistOnly ? 'wishlist-page' : 'home-page'}>
      {!wishlistOnly && (
        <>
          <section className="hero" id="marketplace">
            <div className="hero-art">
              <img className="hero-main-photo" src="https://images.unsplash.com/photo-1579952363873-27f3bade9f55?auto=format&fit=crop&w=1800&q=90" alt="Football match under the lights" />
              <div className="hero-photo-shade"></div>
              <div className="hero-image-index"><span>SPORTX / FIELD NOTES</span><strong>01</strong></div>
            </div>
            <div className="hero-copy">
              <span className="hero-kicker"><span></span> FIND YOUR NEXT GAME</span>
              <h1>Find your edge.<br /><em>Own your next game.</em></h1>
              <p className="hero-subtitle">The right gear changes how you play. Discover equipment from local athletes, or give your own kit a new run.</p>
              <div className="hero-search">
                <Icon name="search" />
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search equipment, brands, sports..." aria-label="Search sports equipment" onKeyDown={(event) => { if (event.key === 'Enter') showResults() }} />
                <button onClick={showResults}>Explore</button>
              </div>
              <div className="hero-actions">
                <button className="hero-primary" onClick={showResults}>Explore the marketplace <Icon name="arrowDownRight" size={15} /></button>
                <a className="hero-secondary" href="#/seller/new">Sell your gear <Icon name="arrowUpRight" size={15} /></a>
              </div>
              <p className="hero-note"><span>DISCOVER</span><i></i><span>CONNECT</span><i></i><span>PLAY AGAIN</span></p>
            </div>
          </section>

          <section className="categories" id="categories">
            <div className="section-heading home-section-heading">
              <div><p className="eyebrow">Shop the marketplace</p><h2>Find gear for <em>your game.</em></h2><p className="section-intro">Choose a sport to explore the equipment available in the community.</p></div>
              <div className="category-section-actions">
                <span>SPORTX / 05 SPORTS</span>
                <button className="text-button section-link" onClick={() => { setActiveCategory('All'); showResults() }}>View all equipment <Icon name="arrowUpRight" size={14} /></button>
              </div>
            </div>
            <div className="category-grid">
              {categories.map(([category, iconName]) => {
                const count = products.filter((product) => product.category === category).length
                const categoryImage = products.find((product) => product.category === category)?.image
                return (
                  <button className={`category-card ${activeCategory === category ? 'selected' : ''}`} key={category} style={{ '--category-image': `url("${categoryImage || ''}")` }} onClick={() => { setActiveCategory(activeCategory === category ? 'All' : category); showResults() }}>
                    <span className="category-topline"><span><SportIcon name={iconName} size={19} /></span><span className="category-arrow"><Icon name="arrowUpRight" size={14} /></span></span>
                    <span className="category-copy"><strong>{category}</strong><span>{count} {count === 1 ? 'sample listing' : 'sample listings'}</span></span>
                  </button>
                )
              })}
            </div>
          </section>
        </>
      )}

      <section className="catalog" id="catalog">
        <div className="section-heading catalog-heading home-section-heading">
          <div>
            <p className="eyebrow">{wishlistOnly ? 'Your personal collection' : 'Fresh from the community'}</p>
            <h2>{wishlistOnly ? 'Your saved gear' : activeCategory === 'All' ? 'Find your next favourite.' : `${activeCategory} gear`}</h2>
            {!wishlistOnly && <p className="section-intro">Browse the current demo listings, compare details, and message sellers with questions.</p>}
          </div>
          <label className="sort-control"><span>Sort by</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option>Recommended</option><option>Price: Low</option><option>Price: High</option></select></label>
        </div>
        {!wishlistOnly && <div className="sport-chips" aria-label="Filter by sport">
          <button className={activeCategory === 'All' ? 'selected' : ''} onClick={() => setActiveCategory('All')}>All gear</button>
          {categories.map(([category, iconName]) => <button key={category} className={activeCategory === category ? 'selected' : ''} onClick={() => setActiveCategory(activeCategory === category ? 'All' : category)}><SportIcon name={iconName} size={15} />{category}</button>)}
        </div>}
        <div className="catalog-tools">
          <div className="filter-toolbar" aria-label="Filter products">
            <label><span>Condition</span><select value={condition} onChange={(event) => setCondition(event.target.value)}><option value="">Any condition</option><option>New</option><option>Like New</option><option>Excellent</option><option>Good</option></select></label>
            <label><span>Min price · PKR</span><input aria-label="Minimum price in PKR" type="number" min="0" value={minimumPrice} onChange={(event) => setMinimumPrice(event.target.value)} placeholder="No minimum" /></label>
            <label><span>Max price · PKR</span><input aria-label="Maximum price in PKR" type="number" min="0" value={maximumPrice} onChange={(event) => setMaximumPrice(event.target.value)} placeholder="No maximum" /></label>
          </div>
          <div className="catalog-result-row"><span className="result-count" aria-live="polite"><strong>{filteredProducts.length}</strong> {filteredProducts.length === 1 ? 'item' : 'items'}{!wishlistOnly && <span> · Sample listings</span>}</span>{hasFilters && <button className="clear-filters" onClick={clearFilters}>Reset filters</button>}</div>
        </div>
        {filteredProducts.length ? (
          <div className="product-grid">
            {filteredProducts.map((product) => <ProductCard key={product.id} product={product} saved={wishlist.includes(product.id)} onToggleSave={onToggleSave} onSelect={onSelect} />)}
          </div>
        ) : (
          <EmptyState
            icon={wishlistOnly ? 'heart' : 'search'}
            title={wishlistOnly ? 'No saved gear yet' : 'No gear found'}
            description={wishlistOnly ? 'Tap the heart on a listing to save it here.' : 'Try another sport or search term.'}
            action={wishlistOnly ? <a className="primary-action page-action" href="#/">Browse gear</a> : <button onClick={clearFilters}>Clear filters</button>}
          />
        )}
        {!wishlistOnly && <p className="catalog-disclaimer">Listings and prices shown are sample frontend data. Availability and seller details are not live.</p>}
      </section>

      {!wishlistOnly && (
        <>
          <section className="seller-promo">
            <div className="seller-promo-image">
              <img src="https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=1000&q=85" alt="Cricket equipment ready for a new player" loading="lazy" />
              <span className="seller-image-label">Your gear has another game in it.</span>
            </div>
            <div className="seller-promo-copy">
              <p className="eyebrow">For players with extra gear</p>
              <h2>Clear some space.<br /><em>Help someone play.</em></h2>
              <p>List equipment you no longer use, add honest condition details, and connect with interested players nearby.</p>
              <ul><li><Icon className="seller-check" name="check" size={14} />Show the real condition with clear photos</li><li><Icon className="seller-check" name="check" size={14} />Set your asking price in PKR</li><li><Icon className="seller-check" name="check" size={14} />Answer questions directly in messages</li></ul>
              <a className="hero-primary" href="#/seller/new">Start a listing <Icon name="arrowUpRight" size={15} /></a>
            </div>
          </section>

          <section className="how-it-works" id="how-it-works">
            <div className="home-section-heading">
              <div><p className="eyebrow">A better way to gear up</p><h2>From first look to <em>first game.</em></h2><p className="section-intro">A simple flow for buying and selling sports equipment in your community.</p></div>
              <span className="process-mark">SPORTX / 01—04</span>
            </div>
            <div className="steps-grid">
              <article><span className="step-number">01</span><span className="step-symbol"><Icon name="search" size={19} /></span><h3>Find your fit</h3><p>Browse by sport, search for a specific item, and narrow your options by condition and price.</p><span className="step-link">Explore listings <b><Icon name="arrowUpRight" size={12} /></b></span></article>
              <article><span className="step-number">02</span><span className="step-symbol"><Icon name="message" size={19} /></span><h3>Ask the seller</h3><p>Use messages to ask about sizing, wear, included accessories, and pickup arrangements.</p><span className="step-link">Ask a question <b><Icon name="arrowUpRight" size={12} /></b></span></article>
              <article><span className="step-number">03</span><span className="step-symbol"><Icon name="pin" size={19} /></span><h3>Agree the handover</h3><p>Confirm the details together. Inspect the equipment and make a safe local handover plan.</p><span className="step-link">Plan with care <b><Icon name="arrowUpRight" size={12} /></b></span></article>
              <article><span className="step-number">04</span><span className="step-symbol"><Icon name="star" size={19} /></span><h3>Pass it forward</h3><p>After a completed exchange, leave a thoughtful review to help the next player.</p><span className="step-link">Build community <b><Icon name="arrowUpRight" size={12} /></b></span></article>
            </div>
          </section>

          <section className="safety-section">
            <div className="safety-mark"><span>PLAY</span><strong>SMART</strong><small>SPORTX COMMUNITY NOTE</small></div>
            <div className="safety-copy"><p className="eyebrow">Good gear. Good habits.</p><h2>Shop with confidence.<br /><em>Make the handover yours.</em></h2><p>SportX helps buyers and sellers connect. Before you complete a transaction, talk through the details and agree on a handover that feels right to both sides.</p></div>
            <ul className="safety-checklist"><li><span>01</span>Ask for recent, clear photos</li><li><span>02</span>Confirm condition and price in chat</li><li><span>03</span>Meet in a public place when possible</li><li><span>04</span>Inspect before completing the exchange</li></ul>
          </section>

          <section className="closing-cta">
            <div><p className="eyebrow">Your next move</p><h2>Ready to get back<br />in the <em>game?</em></h2><p>Explore the sample marketplace or make room for the next player.</p></div>
            <div className="closing-actions"><button className="hero-primary" onClick={showResults}>Browse equipment <Icon name="arrowDownRight" size={15} /></button><a className="hero-secondary" href="#/seller/new">Sell your gear <Icon name="arrowUpRight" size={15} /></a></div>
            <span className="closing-orbit"></span>
          </section>
        </>
      )}
    </main>
  )
}
