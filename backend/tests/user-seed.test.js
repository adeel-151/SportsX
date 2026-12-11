import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { getDefaultSeedAccounts, seedUsers } from '../src/seeds/users.seed.js'

describe('User seed safety', () => {
  it('requires explicit passwords for every seeded role', () => {
    const seedEnv = {
      SEED_ADMIN_PASSWORD: 'admin-seed-password',
      SEED_SELLER_PASSWORD: 'seller-seed-password',
      SEED_BUYER_PASSWORD: 'buyer-seed-password',
    }

    for (const key of Object.keys(seedEnv)) {
      const env = { ...seedEnv }
      delete env[key]
      assert.throws(() => getDefaultSeedAccounts(env), new RegExp(key))
    }

    assert.throws(
      () => getDefaultSeedAccounts({ ...seedEnv, SEED_ADMIN_PASSWORD: 'short' }),
      /SEED_ADMIN_PASSWORD/,
    )
  })

  it('uses explicit seed passwords without embedding default credentials', () => {
    const accounts = getDefaultSeedAccounts({
      SEED_ADMIN_PASSWORD: 'admin-seed-password',
      SEED_SELLER_PASSWORD: 'seller-seed-password',
      SEED_BUYER_PASSWORD: 'buyer-seed-password',
    })

    assert.deepEqual(
      accounts.map(({ role, password }) => ({ role, password })),
      [
        { role: 'admin', password: 'admin-seed-password' },
        { role: 'seller', password: 'seller-seed-password' },
        { role: 'buyer', password: 'buyer-seed-password' },
      ],
    )
  })

  it('skips existing accounts without changing their role or password', async () => {
    const accounts = [
      { email: 'admin@example.test', password: 'admin-password', role: 'admin' },
      { email: 'seller@example.test', password: 'seller-password', role: 'seller' },
    ]
    const existingAccount = {
      email: accounts[0].email,
      role: 'buyer',
      passwordHash: 'existing-password-hash',
    }
    const createdUsers = []
    let hashCount = 0
    const userModel = {
      findOne: async ({ email }) => (email === existingAccount.email ? existingAccount : null),
      hashPassword: async (password) => {
        hashCount += 1
        return `hashed:${password}`
      },
      create: async (user) => createdUsers.push(user),
    }

    const results = await seedUsers({ accounts, userModel })

    assert.deepEqual(results, [
      { email: 'admin@example.test', role: 'buyer', status: 'skipped-existing' },
      { email: 'seller@example.test', role: 'seller', status: 'created' },
    ])
    assert.equal(existingAccount.role, 'buyer')
    assert.equal(existingAccount.passwordHash, 'existing-password-hash')
    assert.equal(hashCount, 1)
    assert.equal(createdUsers.length, 1)
    assert.equal(createdUsers[0].role, 'seller')
  })
})
