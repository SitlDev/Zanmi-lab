export const RELATIONSHIP_PHASES = [
  {
    id: 1,
    name: 'First Impressions',
    status: 'single',
    description: 'The beginning of something new. Getting to know each other, cautiously and with excitement.',
    minDays: 0,
    tone: 'careful/warm'
  },
  {
    id: 2,
    name: 'Early Dating',
    status: 'dating',
    description: 'Feelings are growing. More comfort, more sharing, and the first signs of a deeper connection.',
    minDays: 14,
    tone: 'playful/curious'
  },
  {
    id: 3,
    name: 'Exclusive',
    status: 'exclusive',
    description: 'A commitment to each other. Vulnerability deepens as trust is built and intimacy opens up.',
    minDays: 45,
    tone: 'intimate/vulnerable'
  },
  {
    id: 4,
    name: 'Devoted',
    status: 'devoted',
    description: 'An uninhibited, deeply bonded partnership. Shared secrets, absolute trust, and a future built together.',
    minDays: 90,
    tone: 'devoted/uninhibited'
  }
];
