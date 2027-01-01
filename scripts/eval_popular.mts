/**
 * What popular teams use (Team meta and the operator's presets), for scripts/eval_evolve.mts. No battles, no files.
 * Popular loadouts feed the strategem worth, the choice of strategems and the starting builds of hypotheses.
 */
import { popularityOf, type Free, type Loadout, type SkillValue } from './eval_lines.mts';

export interface PopularSlot extends Loadout { free: Partial<Free> }
export type PopularTeam = PopularSlot[];

export type Style = 'Công' | 'Mưu';
export interface PopularView {
  heroName(id: string): string;
  skillName(id: string): string;
  /** Kind of damage the hero's main strategem deals, null when it deals none */
  mainDamage(heroId: string): Style | null;
  owned(skillId: string): boolean;
  valueOf(skillId: string): SkillValue | undefined;
  isValuable(skillId: string): boolean;
}

const STYLES = ['Công', 'Mưu', 'mixed'] as const;
/** Points in Công mean the hero deals its damage with it, whatever its main strategem does. Points in Mưu do not: supports use them too. */
const dealsCong = (s: PopularSlot, view: PopularView): boolean => view.mainDamage(s.heroId) === 'Công' || ((s.free.attack ?? 0) > 0 && (s.free.attack ?? 0) >= (s.free.strategy ?? 0));
/** The damage dealers decide the style of a team; supports do not count */
export function teamStyle(team: PopularTeam, view: PopularView): (typeof STYLES)[number] {
  const cong = team.filter((s) => dealsCong(s, view)).length;
  const muu = team.filter((s) => !dealsCong(s, view) && view.mainDamage(s.heroId) === 'Mưu').length;
  return cong === muu ? 'mixed' : cong > muu ? 'Công' : 'Mưu';
}

const LEAST_TEAMS = 2;
const count = <T,>(xs: T[], f: (x: T) => boolean): number => xs.filter(f).length;
const byCount = (m: Map<string, number>): Array<[string, number]> => [...m].sort((a, b) => b[1] - a[1]);
function tallyBy<T>(xs: T[], key: (x: T) => string): Map<string, number> {
  const m = new Map<string, number>();
  for (const x of xs) m.set(key(x), (m.get(key(x)) ?? 0) + 1);
  return m;
}

export function popularReport(teams: PopularTeam[], view: PopularView): string[] {
  const uses = (t: PopularTeam, id: string): boolean => t.some((s) => s.skillIds.includes(id));
  const styles = new Map(teams.map((t) => [t, teamStyle(t, view)]));
  const perStyle = (f: (t: PopularTeam) => boolean): number[] => STYLES.map((style) => count(teams, (t) => styles.get(t) === style && f(t)));
  const totals = perStyle(() => true);
  const loadouts = popularityOf(teams.flat());
  const worthText = (id: string): string => {
    const v = view.valueOf(id);
    return v ? `${(v.worth * 100).toFixed(1)} ±${(200 * v.se).toFixed(1)}${view.isValuable(id) ? ', valuable' : ''}` : 'no evidence';
  };
  const out = ['## Strategems in popular teams', '', `${teams.length} teams: ${STYLES.map((style, i) => `${totals[i]} ${style}`).join(', ')}, by the damage dealers; supports do not count. Worth is in points of score compared with an ordinary strategem.`, '',
    '| Strategem | Teams | Different loadouts | Công / Mưu / mixed teams | Usual carriers | Worth in our ledger |', '| --- | --- | --- | --- | --- | --- |'];
  const inTeams = byCount(tallyBy(teams.flatMap((t) => [...new Set(t.flatMap((s) => s.skillIds))]), (id) => id)).filter(([, n]) => n >= LEAST_TEAMS);
  for (const [id, n] of inTeams) {
    const carriers = byCount(tallyBy(teams.flat().filter((s) => s.skillIds.includes(id)), (s) => s.heroId)).slice(0, 4).map(([h, k]) => `${view.heroName(h)} ${k}`);
    out.push(`| ${view.skillName(id)}${view.owned(id) ? '' : ' (not owned)'} | ${n} | ${loadouts.get(id)} | ${perStyle((t) => uses(t, id)).join(' / ')} | ${carriers.join(', ')} | ${worthText(id)} |`);
  }
  out.push('', '## Loadouts used in several popular teams', '', '| Hero | Strategems | Teams |', '| --- | --- | --- |');
  for (const [key, n] of byCount(tallyBy(teams.flat(), (s) => `${s.heroId}:${[...s.skillIds].sort().join('+')}`)).filter(([, k]) => k >= LEAST_TEAMS)) {
    const [hero, skills] = key.split(':');
    out.push(`| ${view.heroName(hero)} | ${skills.split('+').map(view.skillName).join(' + ')} | ${n} |`);
  }
  return out;
}
