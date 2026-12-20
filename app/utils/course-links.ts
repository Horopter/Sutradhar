export const courseLinks = {
  eecs183: {
    slug: 'eecs183',
    label: 'EECS 183',
    description: 'Redirects to the EECS 183 YouTube resource.',
    destination: 'https://www.youtube.com/watch?v=sCHpQP5LyxY'
  },
  eecs203: {
    slug: 'eecs203',
    label: 'EECS 203',
    description: 'Redirects to the EECS 203 YouTube resource.',
    destination: 'https://www.youtube.com/watch?v=Hoqmb7s1hgI'
  }
} as const

export const courseLinkList = Object.values(courseLinks)
