/**
 * Legend:
 * # = wall
 * T = tunnel
 * . = pellet
 * o = power pellet
 * P = player spawn
 * G = ghost spawn
 * space = traversable empty floor
 *
 * Every row must have exactly the same width.
 */
export const DEFAULT_MAZE = [
  '###################',
  '#........#........#',
  '#.###.##.#.##.###.#',
  '#o###.##.#.##.###o#',
  'T.................T',
  '#.###.#.###.#.###.#',
  '#.....#..#..#.....#',
  '#####.##.#.##.#####',
  '#......GGGG.......#',
  '#####.#.###.#.#####',
  'T........o........T',
  '#####.#.###.#.#####',
  '#........#........#',
  '#.###.##.#.##.###.#',
  '#o..#.........#..o#',
  '###.#.#.###.#.#.###',
  '#.....#..#..#.....#',
  '#.#######.#######.#',
  '#........P........#',
  '###################',
] as const;

/**
 * The fifth power pellet, in the open corridor just below the ghost spawns.
 * It only exists on level 1; `GameState` downgrades it to an ordinary pellet
 * from level 2 onwards.
 */
export const LEVEL_ONE_BONUS_POWER_PELLET = { col: 9, row: 10 } as const;
