import { getCategoryImage } from './categoryMedia'
import { mapProductForUi } from './formatters'

export const FALLBACK_CATEGORIES = [
  { _id: 'cat-cricket', name: 'Cricket', slug: 'cricket', icon: 'cricket', sortOrder: 1 },
  { _id: 'cat-football', name: 'Football', slug: 'football', icon: 'football', sortOrder: 2 },
  { _id: 'cat-badminton', name: 'Badminton', slug: 'badminton', icon: 'badminton', sortOrder: 3 },
  { _id: 'cat-tennis', name: 'Tennis', slug: 'tennis', icon: 'tennis', sortOrder: 4 },
  { _id: 'cat-fitness', name: 'Gym & Fitness', slug: 'fitness', icon: 'fitness', sortOrder: 5 },
  { _id: 'cat-basketball', name: 'Basketball', slug: 'basketball', icon: 'basketball', sortOrder: 6 },
  { _id: 'cat-cycling', name: 'Cycling', slug: 'cycling', icon: 'cycling', sortOrder: 7 },
  { _id: 'cat-running', name: 'Running & Footwear', slug: 'running-footwear', icon: 'running-footwear', sortOrder: 8 },
  { _id: 'cat-swimming', name: 'Swimming', slug: 'swimming', icon: 'swimming', sortOrder: 9 },
  { _id: 'cat-other', name: 'Other Sports', slug: 'other-sports', icon: 'other-sports', sortOrder: 10 },
]

const RAW_FALLBACK_PRODUCTS = [
  {
    _id: 'demo-cricket-bat',
    title: 'CA Pro Grade English Willow Cricket Bat',
    description:
      'Match-knocked Grade 1 English Willow bat with clean sweet spot, factory grip, and protective toe guard. Ready for club and tape-ball/hard-ball net sessions.',
    brand: 'CA Sports',
    price: 18500,
    condition: 'like_new',
    quantity: 1,
    isFeatured: true,
    views: 142,
    status: 'active',
    categorySlug: 'cricket',
    categoryId: { _id: 'cat-cricket', name: 'Cricket', slug: 'cricket' },
    sellerId: {
      fullName: 'Hamza Tariq',
      city: 'Lahore',
      sellerRatingAvg: 4.9,
      sellerRatingCount: 14,
    },
    location: { city: 'Lahore', area: 'Model Town' },
    createdAt: '2026-12-25T10:00:00.000Z',
    images: [{ url: getCategoryImage('cricket'), isPrimary: true }],
  },
  {
    _id: 'demo-football-boots',
    title: 'Adidas Predator Firm Ground Football Boots',
    description:
      'Size UK 9 / EU 43 firm ground football cleats worn for 3 turf matches. Crisp stud profile, clean upper texture, and original laces included.',
    brand: 'Adidas',
    price: 11200,
    condition: 'like_new',
    quantity: 1,
    isFeatured: true,
    views: 198,
    status: 'active',
    categorySlug: 'football',
    categoryId: { _id: 'cat-football', name: 'Football', slug: 'football' },
    sellerId: {
      fullName: 'Bilal Ahmed',
      city: 'Karachi',
      sellerRatingAvg: 4.8,
      sellerRatingCount: 9,
    },
    location: { city: 'Karachi', area: 'Clifton' },
    createdAt: '2026-12-24T14:30:00.000Z',
    images: [{ url: getCategoryImage('football'), isPrimary: true }],
  },
  {
    _id: 'demo-badminton-racket',
    title: 'Yonex Astrox Carbon Badminton Racket',
    description:
      'Lightweight graphite frame strung at 26 lbs with fresh overgrip and padded Yonex zip cover. Ideal for fast doubles play.',
    brand: 'Yonex',
    price: 9400,
    condition: 'good',
    quantity: 2,
    isFeatured: false,
    views: 165,
    status: 'active',
    categorySlug: 'badminton',
    categoryId: { _id: 'cat-badminton', name: 'Badminton', slug: 'badminton' },
    sellerId: {
      fullName: 'Saad Mahmood',
      city: 'Islamabad',
      sellerRatingAvg: 4.7,
      sellerRatingCount: 6,
    },
    location: { city: 'Islamabad', area: 'F-10' },
    createdAt: '2026-12-23T09:15:00.000Z',
    images: [{ url: getCategoryImage('badminton'), isPrimary: true }],
  },
  {
    _id: 'demo-gym-dumbbells',
    title: 'Hex Rubber Dumbbells Pair (15kg x 2)',
    description:
      'Heavy-duty anti-roll rubber hex dumbbells with knurled chrome handles for home strength and conditioning workouts.',
    brand: 'ProIron',
    price: 14500,
    condition: 'new',
    quantity: 2,
    isFeatured: true,
    views: 176,
    status: 'active',
    categorySlug: 'fitness',
    categoryId: { _id: 'cat-fitness', name: 'Gym & Fitness', slug: 'fitness' },
    sellerId: {
      fullName: 'Usman Farooq',
      city: 'Lahore',
      sellerRatingAvg: 4.9,
      sellerRatingCount: 11,
    },
    location: { city: 'Lahore', area: 'DHA Phase 5' },
    createdAt: '2026-12-22T17:45:00.000Z',
    images: [{ url: getCategoryImage('fitness'), isPrimary: true }],
  },
  {
    _id: 'demo-tennis-racket',
    title: 'Wilson Pro Staff Graphite Tennis Racket',
    description:
      'Balanced mid-plus head size with fresh synthetic gut strings and dampener. Zero frame cracks, smooth baseline control.',
    brand: 'Wilson',
    price: 15800,
    condition: 'good',
    quantity: 1,
    isFeatured: false,
    views: 121,
    status: 'active',
    categorySlug: 'tennis',
    categoryId: { _id: 'cat-tennis', name: 'Tennis', slug: 'tennis' },
    sellerId: {
      fullName: 'Zainab Raza',
      city: 'Islamabad',
      sellerRatingAvg: 5.0,
      sellerRatingCount: 5,
    },
    location: { city: 'Islamabad', area: 'E-11' },
    createdAt: '2026-12-21T11:20:00.000Z',
    images: [{ url: getCategoryImage('tennis'), isPrimary: true }],
  },
  {
    _id: 'demo-cycling-helmet',
    title: 'Giro Aero Ventilated Road Cycling Helmet',
    description:
      'Lightweight M/L road cycling helmet with rear fit dial, removable washable pads, and 22 airflow vents.',
    brand: 'Giro',
    price: 7800,
    condition: 'like_new',
    quantity: 1,
    isFeatured: false,
    views: 109,
    status: 'active',
    categorySlug: 'cycling',
    categoryId: { _id: 'cat-cycling', name: 'Cycling', slug: 'cycling' },
    sellerId: {
      fullName: 'Faisal Khan',
      city: 'Rawalpindi',
      sellerRatingAvg: 4.6,
      sellerRatingCount: 4,
    },
    location: { city: 'Rawalpindi', area: 'Bahria Town' },
    createdAt: '2026-12-20T08:00:00.000Z',
    images: [{ url: getCategoryImage('cycling'), isPrimary: true }],
  },
  {
    _id: 'demo-basketball-ball',
    title: 'Spalding TF-1000 Indoor/Outdoor Basketball',
    description:
      'Official size 7 composite leather basketball with deep channel grip. Holds air cleanly, barely used on indoor wooden court.',
    brand: 'Spalding',
    price: 6200,
    condition: 'like_new',
    quantity: 1,
    isFeatured: false,
    views: 134,
    status: 'active',
    categorySlug: 'basketball',
    categoryId: { _id: 'cat-basketball', name: 'Basketball', slug: 'basketball' },
    sellerId: {
      fullName: 'Omer Siddiqui',
      city: 'Karachi',
      sellerRatingAvg: 4.8,
      sellerRatingCount: 7,
    },
    location: { city: 'Karachi', area: 'Gulshan-e-Iqbal' },
    createdAt: '2026-12-19T16:10:00.000Z',
    images: [{ url: getCategoryImage('basketball'), isPrimary: true }],
  },
  {
    _id: 'demo-running-shoes',
    title: 'Nike Pegasus 40 Cushioned Running Shoes',
    description:
      'UK 9.5 neutral road running shoes with responsive foam midsole and clean outsole tread. Great for 5K–10K road training.',
    brand: 'Nike',
    price: 13900,
    condition: 'good',
    quantity: 1,
    isFeatured: true,
    views: 189,
    status: 'active',
    categorySlug: 'running-footwear',
    categoryId: { _id: 'cat-running', name: 'Running & Footwear', slug: 'running-footwear' },
    sellerId: {
      fullName: 'Ali Haider',
      city: 'Lahore',
      sellerRatingAvg: 4.9,
      sellerRatingCount: 12,
    },
    location: { city: 'Lahore', area: 'Johar Town' },
    createdAt: '2026-12-18T12:00:00.000Z',
    images: [{ url: getCategoryImage('running-footwear'), isPrimary: true }],
  },
]

export const FALLBACK_PRODUCTS = RAW_FALLBACK_PRODUCTS.map((item) => ({
  ...mapProductForUi(item),
  isDemoPreview: true,
  views: item.views,
  createdAt: item.createdAt,
})).filter(Boolean)

export const FALLBACK_TRENDING_PRODUCTS = [...FALLBACK_PRODUCTS].sort(
  (a, b) => Number(b.views || 0) - Number(a.views || 0),
)

export function findFallbackProductById(id) {
  if (!id) return null
  return FALLBACK_PRODUCTS.find((item) => String(item.id) === String(id)) || null
}

export function filterFallbackProducts({
  q = '',
  category = '',
  condition = '',
  city = '',
  minPrice = '',
  maxPrice = '',
  sort = 'newest',
} = {}) {
  const query = String(q || '').trim().toLowerCase()
  const catSlug = String(category || '').trim().toLowerCase()
  const condValue = String(condition || '').trim().toLowerCase()
  const cityQuery = String(city || '').trim().toLowerCase()
  const minVal = minPrice !== '' ? Number(minPrice) : 0
  const maxVal = maxPrice !== '' ? Number(maxPrice) : 0

  const filtered = FALLBACK_PRODUCTS.filter((item) => {
    if (catSlug && item.categorySlug !== catSlug) return false
    if (condValue && item.conditionRaw !== condValue.replace(/-/g, '_')) return false
    if (cityQuery && !String(item.location || '').toLowerCase().includes(cityQuery)) return false
    if (Number.isFinite(minVal) && minVal > 0 && item.price < minVal) return false
    if (Number.isFinite(maxVal) && maxVal > 0 && item.price > maxVal) return false
    if (
      query &&
      !`${item.name} ${item.brand} ${item.category} ${item.description} ${item.location}`
        .toLowerCase()
        .includes(query)
    ) {
      return false
    }
    return true
  })

  if (sort === 'price_asc') {
    filtered.sort((a, b) => a.price - b.price)
  } else if (sort === 'price_desc') {
    filtered.sort((a, b) => b.price - a.price)
  } else if (sort === 'popular') {
    filtered.sort((a, b) => Number(b.views || 0) - Number(a.views || 0))
  } else if (sort === 'featured') {
    filtered.sort((a, b) => Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)))
  }

  return filtered
}
