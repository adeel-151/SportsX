import dotenv from 'dotenv'
import { connectDatabase, disconnectDatabase } from '../config/db.js'
import { User } from '../models/index.js'

dotenv.config()

export function getDefaultSeedAccounts() {
  return [
    {
      fullName: (process.env.SEED_ADMIN_NAME || 'SportX Admin').trim(),
      email: (process.env.SEED_ADMIN_EMAIL || 'admin@sportx.com').trim().toLowerCase(),
      password: process.env.SEED_ADMIN_PASSWORD || 'Admin@1234',
      role: 'admin',
      phone: '+923001110001',
      location: { city: 'Lahore', area: 'DHA Phase 5' },
    },
    {
      fullName: (process.env.SEED_SELLER_NAME || 'Hamza Sports').trim(),
      email: (process.env.SEED_SELLER_EMAIL || 'seller@sportx.com').trim().toLowerCase(),
      password: process.env.SEED_SELLER_PASSWORD || 'Seller@1234',
      role: 'seller',
      phone: '+923001110002',
      location: { city: 'Lahore', area: 'Gulberg' },
    },
    {
      fullName: (process.env.SEED_BUYER_NAME || 'Ali Player').trim(),
      email: (process.env.SEED_BUYER_EMAIL || 'buyer@sportx.com').trim().toLowerCase(),
      password: process.env.SEED_BUYER_PASSWORD || 'Buyer@1234',
      role: 'buyer',
      phone: '+923001110003',
      location: { city: 'Karachi', area: 'Clifton' },
    },
  ]
}

export async function seedUsers() {
  const accounts = getDefaultSeedAccounts()
  const results = []

  for (const acc of accounts) {
    const existing = await User.findOne({ email: acc.email })
    const passwordHash = await User.hashPassword(acc.password)

    if (existing) {
      existing.fullName = acc.fullName
      existing.role = acc.role
      existing.accountStatus = 'active'
      existing.passwordHash = passwordHash
      existing.phone = acc.phone
      existing.location = acc.location
      await existing.save()
      results.push({ email: acc.email, role: acc.role, status: 'updated' })
    } else {
      await User.create({
        fullName: acc.fullName,
        email: acc.email,
        passwordHash,
        role: acc.role,
        accountStatus: 'active',
        phone: acc.phone,
        location: acc.location,
      })
      results.push({ email: acc.email, role: acc.role, status: 'created' })
    }
  }

  return results
}

const isDirectExecution = process.argv[1]?.endsWith('users.seed.js')

if (isDirectExecution) {
  connectDatabase()
    .then(async () => {
      const results = await seedUsers()
      for (const item of results) {
        console.log(`Seeded [${item.role}] ${item.email} (${item.status})`)
      }
    })
    .catch((error) => {
      console.error('Failed to seed user accounts:', error.message)
      process.exitCode = 1
    })
    .finally(() => disconnectDatabase())
}
