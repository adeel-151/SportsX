import dotenv from 'dotenv'
import { connectDatabase, disconnectDatabase } from '../config/db.js'
import { User } from '../models/index.js'

dotenv.config()

export function getDefaultSeedAccounts(env = process.env) {
  const getRequiredPassword = (key) => {
    const password = env[key]
    if (typeof password !== 'string' || password.length < 8) {
      throw new Error(`Set ${key} (at least 8 characters) in backend/.env before running seed:users.`)
    }
    return password
  }

  return [
    {
      fullName: (env.SEED_ADMIN_NAME || 'SportX Admin').trim(),
      email: (env.SEED_ADMIN_EMAIL || 'admin@sportx.com').trim().toLowerCase(),
      password: getRequiredPassword('SEED_ADMIN_PASSWORD'),
      role: 'admin',
      phone: '+923001110001',
      location: { city: 'Lahore', area: 'DHA Phase 5' },
    },
    {
      fullName: (env.SEED_SELLER_NAME || 'Hamza Sports').trim(),
      email: (env.SEED_SELLER_EMAIL || 'seller@sportx.com').trim().toLowerCase(),
      password: getRequiredPassword('SEED_SELLER_PASSWORD'),
      role: 'seller',
      phone: '+923001110002',
      location: { city: 'Lahore', area: 'Gulberg' },
    },
    {
      fullName: (env.SEED_BUYER_NAME || 'Ali Player').trim(),
      email: (env.SEED_BUYER_EMAIL || 'buyer@sportx.com').trim().toLowerCase(),
      password: getRequiredPassword('SEED_BUYER_PASSWORD'),
      role: 'buyer',
      phone: '+923001110003',
      location: { city: 'Karachi', area: 'Clifton' },
    },
  ]
}

export async function seedUsers({ accounts = getDefaultSeedAccounts(), userModel = User } = {}) {
  const results = []

  for (const acc of accounts) {
    const existing = await userModel.findOne({ email: acc.email })

    if (existing) {
      results.push({ email: acc.email, role: existing.role, status: 'skipped-existing' })
      continue
    }

    const passwordHash = await userModel.hashPassword(acc.password)
    await userModel.create({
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

  return results
}

const isDirectExecution = process.argv[1]?.endsWith('users.seed.js')

if (isDirectExecution) {
  try {
    const accounts = getDefaultSeedAccounts()
    connectDatabase()
      .then(async () => {
        const results = await seedUsers({ accounts })
        for (const item of results) {
          console.log(`Seeded [${item.role}] ${item.email} (${item.status})`)
        }
      })
      .catch((error) => {
        console.error('Failed to seed user accounts:', error.message)
        process.exitCode = 1
      })
      .finally(() => disconnectDatabase())
  } catch (error) {
    console.error('Failed to seed user accounts:', error.message)
    process.exitCode = 1
  }
}
