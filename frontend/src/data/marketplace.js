export const categories = [
  ['Cricket', 'cricket'],
  ['Football', 'football'],
  ['Badminton', 'badminton'],
  ['Tennis', 'tennis'],
  ['Fitness', 'fitness'],
]

export const initialProducts = [
  {
    id: 1,
    name: 'Yonex Astrox 88D',
    category: 'Badminton',
    brand: 'Yonex',
    price: 18400,
    oldPrice: 26000,
    condition: 'Like New',
    location: 'Karachi',
    sportIcon: 'badminton',
    color: '#dfecdf',
    seller: 'Hamza Ali',
    image: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 2,
    name: 'Nike Mercurial Vapor',
    category: 'Football',
    brand: 'Nike',
    price: 9600,
    oldPrice: 14500,
    condition: 'Excellent',
    location: 'Lahore',
    sportIcon: 'football',
    color: '#dce8f4',
    seller: 'Sara Khan',
    image: 'https://images.unsplash.com/photo-1579952363873-27f3bade9f55?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 3,
    name: 'Adidas Runner 3',
    category: 'Fitness',
    brand: 'Adidas',
    price: 7200,
    oldPrice: 11000,
    condition: 'Good',
    location: 'Islamabad',
    sportIcon: 'fitness',
    color: '#eee4da',
    seller: 'Omar Raza',
    image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 4,
    name: 'Gray-Nicolls Cricket Bat',
    category: 'Cricket',
    brand: 'Gray-Nicolls',
    price: 12800,
    oldPrice: 21000,
    condition: 'Excellent',
    location: 'Karachi',
    sportIcon: 'cricket',
    color: '#eee6d5',
    seller: 'Bilal Ahmed',
    image: 'https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 5,
    name: 'Wilson Pro Staff',
    category: 'Tennis',
    brand: 'Wilson',
    price: 15600,
    oldPrice: 22000,
    condition: 'Like New',
    location: 'Rawalpindi',
    sportIcon: 'tennis',
    color: '#dde8c9',
    seller: 'Ayesha Noor',
    image: 'https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 6,
    name: 'Adjustable Dumbbell Set',
    category: 'Fitness',
    brand: 'SportX Gear',
    price: 6400,
    oldPrice: null,
    condition: 'Good',
    location: 'Lahore',
    sportIcon: 'fitness',
    color: '#dddfe5',
    seller: 'Usman Tariq',
    image: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?auto=format&fit=crop&w=600&q=80',
  },
]

export const initialOrders = [
  { id: 'SX-1048', item: 'Nike Mercurial Vapor', date: '12 May 2025', amount: 9600, status: 'In transit', seller: 'Sara Khan' },
  { id: 'SX-1032', item: 'Wilson Pro Staff', date: '02 May 2025', amount: 15600, status: 'Delivered', seller: 'Ayesha Noor' },
  { id: 'SX-1016', item: 'Adjustable Dumbbell Set', date: '18 Apr 2025', amount: 6400, status: 'Completed', seller: 'Usman Tariq' },
]

export const initialConversations = [
  { id: 1, person: 'Sara Khan', item: 'Nike Mercurial Vapor', unread: 2, messages: [{ text: 'Hi, is this still available?', sender: 'seller' }, { text: 'Yes, it is! I can share more photos if you need them.', sender: 'you' }] },
  { id: 2, person: 'Hamza Ali', item: 'Yonex Astrox 88D', unread: 0, messages: [{ text: 'Would you consider a slightly lower price?', sender: 'seller' }] },
  { id: 3, person: 'Ayesha Noor', item: 'Wilson Pro Staff', unread: 0, messages: [{ text: 'Thanks, the racket arrived in great condition.', sender: 'seller' }] },
]

export const initialReviews = [
  { id: 1, reviewer: 'Zain Malik', seller: 'Sara Khan', rating: 5, item: 'Football boots', comment: 'Quick replies and the item was exactly as described.', date: '10 May 2025' },
  { id: 2, reviewer: 'Mariam Shah', seller: 'Hamza Ali', rating: 4, item: 'Badminton racket', comment: 'Smooth handover and friendly communication.', date: '06 May 2025' },
]

export const initialUsers = [
  { id: 1, name: 'Sara Khan', email: 'sara@example.com', role: 'Seller', status: 'Active' },
  { id: 2, name: 'Hamza Ali', email: 'hamza@example.com', role: 'Buyer / Seller', status: 'Active' },
  { id: 3, name: 'Omar Raza', email: 'omar@example.com', role: 'Buyer', status: 'Pending' },
]

export const initialPendingListings = [
  {
    id: 101,
    name: 'Puma Future Play boots',
    brand: 'Puma',
    seller: 'Daniyal Khan',
    category: 'Football',
    condition: 'Good',
    price: 8500,
    location: 'Lahore',
    submitted: 'Today',
    sportIcon: 'football',
    color: '#dce8f4',
    image: 'https://images.unsplash.com/photo-1579952363873-27f3bade9f55?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 102,
    name: 'Kookaburra Kashmir Willow',
    brand: 'Kookaburra',
    seller: 'Raza Shah',
    category: 'Cricket',
    condition: 'Excellent',
    price: 11400,
    location: 'Karachi',
    submitted: 'Yesterday',
    sportIcon: 'cricket',
    color: '#eee6d5',
    image: 'https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=600&q=80',
  },
]

export const formatPrice = (price) => `PKR ${new Intl.NumberFormat('en-PK').format(price)}`
