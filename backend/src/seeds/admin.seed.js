import dotenv from 'dotenv'
import { connectDatabase, disconnectDatabase } from '../config/db.js'
import { User } from '../models/index.js'

dotenv.config()

export async function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL || 'admin@sportx.local').trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD || ''
  const fullName = (process.env.ADMIN_NAME || 'SportX Administrator').trim()

  if (password.length < 8) {
    throw new Error('Set ADMIN_PASSWORD (at least 8 characters) in backend/.env before seeding admin.')
  }

  const existing = await User.findOne({ email })
  if (existing) {
    if (existing.role !== 'admin' || existing.accountStatus !== 'active' || existing.isEmailVerified === false) {
      existing.role = 'admin'
      existing.accountStatus = 'active'
      existing.isEmailVerified = true
      await existing.save()
      return { action: 'promoted', email }
    }
    return { action: 'exists', email }
  }

  const passwordHash = await User.hashPassword(password)
  await User.create({
    fullName,
    email,
    passwordHash,
    role: 'admin',
    accountStatus: 'active',
    isEmailVerified: true,
  })

  return { action: 'created', email }
}

const isDirectExecution = process.argv[1]?.endsWith('admin.seed.js')

if (isDirectExecution) {
  connectDatabase()
    .then(async () => {
      const result = await seedAdmin()
      console.log(`Admin seed (${result.action}): ${result.email}`)
    })
    .catch((error) => {
      console.error('Failed to seed admin account:', error.message)
      process.exitCode = 1
    })
    .finally(() => disconnectDatabase())
}
