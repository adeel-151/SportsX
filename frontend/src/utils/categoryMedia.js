import badmintonImage from '../assets/sports/badminton.webp'
import basketballImage from '../assets/sports/basketball.webp'
import cricketImage from '../assets/sports/cricket.webp'
import cyclingImage from '../assets/sports/cycling.webp'
import fitnessImage from '../assets/sports/fitness.webp'
import footballImage from '../assets/sports/football.webp'
import otherSportsImage from '../assets/sports/other-sports.webp'
import runningImage from '../assets/sports/running-footwear.webp'
import swimmingImage from '../assets/sports/swimming.webp'
import tennisImage from '../assets/sports/tennis.webp'

export const CATEGORY_IMAGES = {
  badminton: badmintonImage,
  basketball: basketballImage,
  cricket: cricketImage,
  cycling: cyclingImage,
  fitness: fitnessImage,
  'gym-fitness': fitnessImage,
  football: footballImage,
  'other-sports': otherSportsImage,
  'running-footwear': runningImage,
  running: runningImage,
  swimming: swimmingImage,
  tennis: tennisImage,
}

export { cricketImage, footballImage, otherSportsImage }

export function getCategoryImage(slugOrName) {
  const key = String(slugOrName || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return CATEGORY_IMAGES[key] || otherSportsImage
}
