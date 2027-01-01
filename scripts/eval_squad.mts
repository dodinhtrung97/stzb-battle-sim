/**
 * Pure logic for the set of teams (scripts/eval_evolve.mts): several teams that exist at the same time, so no hero or
 * strategem is used twice and the Tung hoành cards are shared. Weapons may overlap. No engine calls, no files.
 */
import { CARD_LIMIT, cardsOf, lineIdOf, type Catalog, type Team } from './eval_lines.mts';

/** Teams the operator fields at the same time, at least */
export const SQUAD_SIZE = 5;

/** `value` is what the build adds to the set: its win rate, as far as it is known */
export interface SquadBuild { key: string; team: Team; value: number }

/** Everything a team uses up that no other team can use */
export const resourcesOf = (team: Team): string[] =>
  team.flatMap((s) => [`hero:${s.heroId}`, ...s.skillIds.map((id) => `skill:${id}`)]);

/** What is left of the account when the given teams are fielded */
export function leftFor(others: Team[], cat: Catalog): Catalog {
  const taken = new Set(others.flatMap(resourcesOf));
  return {
    ...cat,
    heroes: cat.heroes.filter((id) => !taken.has(`hero:${id}`)),
    skills: cat.skills.filter((id) => !taken.has(`skill:${id}`)),
    cardLimit: CARD_LIMIT - others.reduce((a, t) => a + cardsOf(t), 0),
  };
}

/** True when a team only uses what the catalog still has */
export function fitsIn(team: Team, left: Catalog): boolean {
  return cardsOf(team) <= (left.cardLimit ?? CARD_LIMIT)
    && team.every((s) => left.heroes.includes(s.heroId) && s.skillIds.every((id) => left.skills.includes(id)));
}

interface Item { build: SquadBuild; mask: Uint32Array; cards: number; trio: string }
interface State { items: Item[]; next: number; value: number; cards: number; mask: Uint32Array }

/** Partial sets kept after each team is added */
const BEAM = 1200;
/** Of those, how many may consist of the same trios, so that variants of one strong team do not crowd out the rest */
const SAME_TRIOS = 12;
/** Extensions tried per partial set, and how many of them may be the same trio */
const BRANCH = 50;
const SAME_TRIO = 4;
const IMPROVE_ROUNDS = 20;

const clash = (a: Uint32Array, b: Uint32Array): boolean => {
  for (let i = 0; i < a.length; i += 1) if ((a[i] & b[i]) !== 0) return true;
  return false;
};
const union = (masks: Uint32Array[], words: number): Uint32Array => {
  const out = new Uint32Array(words);
  for (const m of masks) for (let i = 0; i < words; i += 1) out[i] |= m[i];
  return out;
};
const sumOf = (items: Item[]): number => items.reduce((a, x) => a + x.build.value, 0);

/** Best pair (or single) that can join `kept`, by looking at the most valuable fitting builds first */
function bestPair(kept: Item[], pool: Item[], words: number): Item[] {
  const mask = union(kept.map((x) => x.mask), words);
  const room = CARD_LIMIT - kept.reduce((a, x) => a + x.cards, 0);
  const fit = pool.filter((x) => x.cards <= room && !clash(x.mask, mask));
  let best = fit.slice(0, 1);
  let value = sumOf(best);
  for (let i = 0; i < fit.length && 2 * fit[i].build.value > value; i += 1) {
    for (let j = i + 1; j < fit.length && fit[i].build.value + fit[j].build.value > value; j += 1) {
      if (fit[i].cards + fit[j].cards > room || clash(fit[i].mask, fit[j].mask)) continue;
      best = [fit[i], fit[j]];
      value = sumOf(best);
      break;
    }
  }
  return best;
}

/** Replace two teams at a time while that makes the set better */
function improve(start: Item[], pool: Item[], size: number, words: number): Item[] {
  let set = start;
  for (let round = 0; round < IMPROVE_ROUNDS; round += 1) {
    const before = sumOf(set);
    for (let i = 0; i < size; i += 1) {
      for (let j = i + 1; j < size; j += 1) {
        const kept = set.filter((_, k) => k !== i && k !== j);
        if (kept.length > size - 2) continue;
        const next = [...kept, ...bestPair(kept, pool, words)];
        if (sumOf(next) > sumOf(set) + 1e-9) set = next;
      }
    }
    if (sumOf(set) <= before + 1e-9) break;
  }
  return set;
}

/**
 * The set of at most `size` teams with the highest total value that can exist at the same time, strongest first.
 * A beam search followed by exchanges of two teams: very good, not proven optimal. `current` is never made worse.
 */
export function planSquad(builds: SquadBuild[], size = SQUAD_SIZE, current: string[] = []): SquadBuild[] {
  const bits = new Map<string, number>();
  for (const b of builds) for (const r of resourcesOf(b.team)) if (!bits.has(r)) bits.set(r, bits.size);
  const words = Math.ceil(bits.size / 32);
  const sorted = [...builds].sort((a, b) => b.value - a.value);
  // Builds that use up exactly the same things only differ in value: keep the best
  const unique = new Map<string, Item>();
  for (const build of sorted) {
    const used = resourcesOf(build.team);
    const cards = cardsOf(build.team);
    const id = `${[...used].sort().join()}#${cards}`;
    if (unique.has(id) || new Set(used).size !== used.length || cards > CARD_LIMIT) continue;
    const mask = new Uint32Array(words);
    for (const r of used) mask[bits.get(r)! >> 5] |= 1 << (bits.get(r)! & 31);
    unique.set(id, { build, mask, cards, trio: lineIdOf(build.team) });
  }
  const pool = [...unique.values()];

  let beam: State[] = [{ items: [], next: 0, value: 0, cards: 0, mask: new Uint32Array(words) }];
  let best: Item[] = [];
  for (let n = 0; n < size; n += 1) {
    const grown: State[] = [];
    for (const s of beam) {
      const perTrio = new Map<string, number>();
      let added = 0;
      for (let i = s.next; i < pool.length && (n === 0 || added < BRANCH); i += 1) {
        const x = pool[i];
        if (s.cards + x.cards > CARD_LIMIT || clash(s.mask, x.mask) || (n > 0 && (perTrio.get(x.trio) ?? 0) >= SAME_TRIO)) continue;
        perTrio.set(x.trio, (perTrio.get(x.trio) ?? 0) + 1);
        added += 1;
        grown.push({ items: [...s.items, x], next: i + 1, value: s.value + x.build.value, cards: s.cards + x.cards, mask: union([s.mask, x.mask], words) });
      }
    }
    if (grown.length === 0) break;
    grown.sort((a, b) => b.value - a.value);
    const perSet = new Map<string, number>();
    beam = [];
    for (const s of grown) {
      const id = s.items.map((x) => x.trio).sort().join();
      if ((perSet.get(id) ?? 0) >= SAME_TRIOS) continue;
      perSet.set(id, (perSet.get(id) ?? 0) + 1);
      beam.push(s);
      if (beam.length >= BEAM) break;
    }
    if (beam[0].value > sumOf(best)) best = beam[0].items;
  }
  const now = current.flatMap((key) => pool.find((x) => x.build.key === key) ?? []);
  const sets = [best, ...(now.length === current.length ? [now] : [])].map((s) => improve(s, pool, size, words));
  return sets.reduce((a, b) => (sumOf(b) > sumOf(a) + 1e-9 ? b : a)).map((x) => x.build).sort((a, b) => b.value - a.value);
}

/** Far above any win rate, so the planner always keeps a build that carries it */
const MUST_HAVE = 10;
/** The best set that includes this trio, in whichever of its builds leaves the most for the other teams */
export function planAround(trio: string, builds: SquadBuild[], size = SQUAD_SIZE): SquadBuild[] {
  const originals = new Map(builds.map((b) => [b.key, b]));
  const set = planSquad(builds.map((b) => (lineIdOf(b.team) === trio ? { ...b, value: b.value + MUST_HAVE } : b)), size);
  return set.map((b) => originals.get(b.key)!);
}
