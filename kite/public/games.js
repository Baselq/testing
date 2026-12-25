// The game shelf. Each game is a list of steps a grown-up can move a child along, so one game lasts for years.
// To add a game: add an entry here, a picture for it in art.js, and an idea with the same id in sparks.js.
// House rules: rounds are short, it sends the child away from the screen, nothing is timed or lost, and it ends with a person.
const RED = '#e8432a', BLUE = '#2f8fd8', YELLOW = '#ffc52e', GREEN = '#2f9e6e', PINK = '#f27ba5', WHITE = '#ffffff', BROWN = '#a76f45', ORANGE = '#ff8f3d';
export const GAMES = {
  find: {
    rounds: 3,
    steps: [
      // about 3: one colour
      [['something red', RED], ['something blue', BLUE], ['something yellow', YELLOW], ['something green', GREEN], ['something white', WHITE], ['something pink', PINK], ['something orange', ORANGE], ['something brown', BROWN]],
      // about 4: two things to hold in mind
      [['something red and small', RED, '1'], ['two blue things', BLUE, '2'], ['something soft and white', WHITE], ['three spoons', YELLOW, '3'], ['something green that grows', GREEN], ['two shoes that match', BROWN, '2'], ['something round', ORANGE], ['something smaller than your hand', PINK]],
      // about 5: the first sounds of words, and thinking
      [['something that starts with B', BLUE, 'B'], ['something that starts with S', RED, 'S'], ['something that starts with T', GREEN, 'T'], ['something that starts with M', PINK, 'M'], ['five things in a line, small to big', YELLOW, '5'], ['something made of wood', BROWN], ['something that needs a battery', ORANGE], ['something older than you', WHITE]],
    ],
  },
};
/** The same three all day, different tomorrow. */
export const roundsFor = (id, step, day) => { const g = GAMES[id], list = g.steps[Math.min(step, g.steps.length) - 1]; return Array.from({ length: g.rounds }, (_, i) => list[(day * g.rounds + i) % list.length]); };
