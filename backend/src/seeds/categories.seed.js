import dotenv from 'dotenv'
import { connectDatabase, disconnectDatabase } from '../config/db.js'
import { Category } from '../models/index.js'

dotenv.config()

export const DEFAULT_SPORT_CATEGORIES = [
  { name: 'Cricket', slug: 'cricket', icon: 'cricket', sortOrder: 1 },
  { name: 'Football', slug: 'football', icon: 'football', sortOrder: 2 },
  { name: 'Badminton', slug: 'badminton', icon: 'badminton', sortOrder: 3 },
  { name: 'Tennis', slug: 'tennis', icon: 'tennis', sortOrder: 4 },
  { name: 'Gym & Fitness', slug: 'gym-fitness', icon: 'dumbbell', sortOrder: 5 },
  { name: 'Basketball', slug: 'basketball', icon: 'basketball', sortOrder: 6 },
  { name: 'Cycling', slug: 'cycling', icon: 'bike', sortOrder: 7 },
  { name: 'Running & Footwear', slug: 'running-footwear', icon: 'shoe', sortOrder: 8 },
  { name: 'Swimming', slug: 'swimming', icon: 'swim', sortOrder: 9 },
  { name: 'Other Sports', slug: 'other-sports', icon: 'trophy', sortOrder: 10 },
]

export async function seedCategories() {
  const operations = DEFAULT_SPORT_CATEGORIES.map((category) => ({
    updateOne: {
      filter: { slug: category.slug },
      update: { $setOnInsert: { ...category, isActive: true } },
      upsert: true,
    },
  }))

  const result = await Category.bulkWrite(operations)
  return result
}

const isDirectExecution = process.argv[1]?.endsWith('categories.seed.js')

if (isDirectExecution) {
  connectDatabase()
    .then(async () => {
      const result = await seedCategories()
      console.log(
        `Sports categories seeded: ${result.upsertedCount} inserted, ${result.matchedCount} already existed.`,
      )
    })
    .catch((error) => {
      console.error('Failed to seed sports categories:', error.message)
      process.exitCode = 1
    })
    .finally(() => disconnectDatabase())
}
