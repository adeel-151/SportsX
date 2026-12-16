import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildQueryString } from '../src/api/client.js'
import * as apiModules from '../src/api/index.js'
import {
  formatPrice,
  getConditionLabel,
  getInitials,
  getStatusBadgeClasses,
  getStatusLabel,
  mapProductForUi,
  resolveMediaUrl,
} from '../src/utils/formatters.js'

describe('Frontend Formatters & API Client Helpers', () => {
  it('formats PKR prices, condition labels, status labels, and initials', () => {
    assert.equal(formatPrice(18500), 'PKR 18,500')
    assert.equal(formatPrice('bad'), 'PKR 0')
    assert.equal(getConditionLabel('like_new'), 'Like New')
    assert.equal(getStatusLabel('confirmed'), 'Confirmed')
    assert.match(getStatusBadgeClasses('active'), /bg-sx-primary-soft/)
    assert.match(getStatusBadgeClasses('pending'), /bg-amber-50/)
    assert.match(getStatusBadgeClasses('cancelled'), /bg-red-50/)
    assert.equal(getInitials('Adeel Ahmed'), 'AA')
    assert.equal(getInitials(''), 'SX')
  })

  it('builds clean query strings skipping empty/undefined params', () => {
    const qs = buildQueryString({ q: 'bat', category: 'cricket', minPrice: '', maxPrice: undefined, page: 2 })
    assert.equal(qs, '?q=bat&category=cricket&page=2')
    assert.equal(buildQueryString({ a: '', b: null }), '')
  })

  it('maps MongoDB Product document cleanly into UI card/dialog shape', () => {
    const mapped = mapProductForUi({
      _id: '65f000000000000000000001',
      title: 'CA Plus 15000 Bat',
      description: 'English willow bat',
      brand: 'CA',
      price: 22000,
      condition: 'like_new',
      quantity: 1,
      status: 'active',
      categorySlug: 'cricket',
      categoryId: { _id: 'cat1', name: 'Cricket', slug: 'cricket', icon: 'cricket' },
      sellerId: { _id: 'u1', fullName: 'Hamza Ali', ratingAvg: 4.8, ratingCount: 5 },
      location: { city: 'Lahore', area: 'Gulberg' },
      images: [
        { url: '/uploads/products/a.jpg', isPrimary: false },
        { url: '/uploads/products/b.jpg', isPrimary: true },
      ],
    })

    assert.equal(mapped.id, '65f000000000000000000001')
    assert.equal(mapped.name, 'CA Plus 15000 Bat')
    assert.equal(mapped.category, 'Cricket')
    assert.equal(mapped.condition, 'Like New')
    assert.equal(mapped.seller, 'Hamza Ali')
    assert.equal(mapped.sellerId, 'u1')
    assert.equal(mapped.location, 'Gulberg, Lahore')
    assert.equal(mapped.image, '/uploads/products/b.jpg')
    assert.equal(mapped.sellerRatingAvg, 4.8)
  })

  it('rejects dangerous javascript/data media URLs while allowing http(s) and /uploads/ paths', () => {
    assert.equal(resolveMediaUrl('javascript:alert(1)'), '')
    assert.equal(resolveMediaUrl('data:text/html,<script>alert(1)</script>'), '')
    assert.equal(resolveMediaUrl('https://images.unsplash.com/photo-1.jpg'), 'https://images.unsplash.com/photo-1.jpg')
    assert.equal(resolveMediaUrl('/uploads/products/prod_1.jpg'), '/uploads/products/prod_1.jpg')
    assert.equal(typeof apiModules.productsApi.update, 'function')
    assert.equal(typeof apiModules.adminApi.updateUserRole, 'function')
  })
})
