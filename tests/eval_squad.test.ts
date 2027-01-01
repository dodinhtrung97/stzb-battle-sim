import { describe, expect, it } from 'vitest';
import { ALLIANCE, cardsOf, type Catalog, type Team } from '../scripts/eval_lines.mts';
import { fitsIn, leftFor, planAround, planSquad, resourcesOf, type SquadBuild } from '../scripts/eval_squad.mts';

function seeded(seed: number): () => number {
  let a = seed;
  return () => ((a = (a * 1103515245 + 12345) % 2147483648) / 2147483648);
}
const slot = (heroId: string, skillIds: string[], weapon = '-', feature = ''): Team[number] => ({ heroId, skillIds, weapon, troop: '', traits: [], free: { attack: 0, defense: 0, strategy: 0, speed: 0 }, feature });
/** A one-hero build is enough here: the planner only looks at what a team uses up */
const build = (key: string, value: number, skills: string[], weapon?: string, feature?: string): SquadBuild => ({ key, value, team: [slot(`h${key}`, skills, weapon, feature)] });
const keys = (set: SquadBuild[]): string => set.map((b) => b.key).join();
const total = (set: SquadBuild[]): number => set.reduce((a, b) => a + b.value, 0);

describe('set of teams', () => {
  it('two good teams beat the strongest one that uses up what both need', () => {
    const star = build('star', 0.6, ['s1', 's2']);
    const a = build('a', 0.5, ['s1']);
    const b = build('b', 0.45, ['s2']);
    expect(keys(planSquad([star, a, b], 2))).toBe('a,b');
    expect(keys(planSquad([star, a, b], 1))).toBe('star');
  });

  it('planning around a trio keeps it, in the build that leaves the most for the other teams', () => {
    const greedy = { ...build('x', 0.6, ['s1', 's2']), key: 'greedy' };
    const thrifty = { ...build('x', 0.5, ['s3']), key: 'thrifty' };
    const others = [build('a', 0.45, ['s1']), build('b', 0.4, ['s2'])];
    expect(planAround('hx', [greedy, thrifty, ...others], 3).map((b) => [b.key, b.value])).toEqual([['thrifty', 0.5], ['a', 0.45], ['b', 0.4]]);
    const weak = build('weak', 0.05, ['s1', 's2', 's3']);
    expect(keys(planAround('hweak', [greedy, weak, ...others], 3))).toBe('weak');
  });

  it('Tung hoành cards are limited over all teams, while weapons may overlap', () => {
    const card = `${ALLIANCE}X`;
    expect(planSquad([build('a', 0.5, ['s1'], 'w'), build('b', 0.4, ['s2'], 'w')])).toHaveLength(2);
    expect(keys(planSquad([build('a', 0.5, ['s1'], '-', card), build('b', 0.4, ['s2'], '-', card), build('c', 0.3, ['s3'], '-', card), build('d', 0.2, ['s4'])]))).toBe('a,b,d');
  });

  it('matches an exhaustive search on small random accounts and never uses anything twice', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const rng = seeded(seed * 7919);
      const pick = (n: number, prefix: string): string => `${prefix}${Math.floor(rng() * n)}`;
      const pool: SquadBuild[] = Array.from({ length: 16 }, (_, i) => ({
        key: String(i), value: 0.1 + rng() * 0.5,
        team: [slot(pick(8, 'h'), [pick(9, 's')], pick(6, 'w'), rng() < 0.3 ? `${ALLIANCE}X` : '')],
      }));
      let best = 0;
      const extend = (from: number, set: SquadBuild[]): void => {
        best = Math.max(best, total(set));
        if (set.length === 3) return;
        for (let i = from; i < pool.length; i += 1) {
          const next = [...set, pool[i]];
          const used = next.flatMap((b) => resourcesOf(b.team));
          if (new Set(used).size === used.length && next.reduce((a, b) => a + cardsOf(b.team), 0) <= 2) extend(i + 1, next);
        }
      };
      extend(0, []);
      const set = planSquad(pool, 3);
      const used = set.flatMap((b) => resourcesOf(b.team));
      expect(new Set(used).size).toBe(used.length);
      expect(total(set)).toBeCloseTo(best);
    }
  });

  it('what is left excludes the heroes, strategems and cards the other teams hold, not their weapons', () => {
    const cat = { heroes: ['a', 'b'], skills: ['s1', 's2'], weapons: ['w1', 'w2'] } as unknown as Catalog;
    const other: Team = [slot('a', ['s1'], 'w1', `${ALLIANCE}X`)];
    const left = leftFor([other], cat);
    expect([left.heroes, left.skills, left.weapons, left.cardLimit]).toEqual([['b'], ['s2'], ['w1', 'w2'], 1]);
    expect(fitsIn([slot('b', ['s2'], 'w2')], left)).toBe(true);
    expect(fitsIn([slot('b', ['s1'])], left)).toBe(false);
    expect(fitsIn([slot('b', ['s2'], 'w1')], left)).toBe(true);
  });
});
