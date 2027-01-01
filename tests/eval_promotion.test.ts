import { describe, it, expect } from 'vitest';
import {
  buildPromotionGate,
  familyKey,
  signatureKey,
  winStdErr,
  type PromoCandidate,
  type PromoHistory,
  type PromoTeamSlot,
} from '../scripts/eval_promotion.mts';

const slot = (heroId: string, skills: string[], treasure: number | null, free: [number, number, number, number]): PromoTeamSlot => ({
  heroId,
  skillIds: skills,
  treasureId: treasure,
  free: { attack: free[0], defense: free[1], strategy: free[2], speed: free[3] },
});

/** A family: same heroes in the same positions with the same strategems. Only weapon and split vary. */
const base = (free: [number, number, number, number] = [40, 0, 0, 0], treasure: number | null = 1051): PromoTeamSlot[] => [
  slot('h24', ['a', 'b'], treasure, free),
  slot('h474', ['c', 'd'], null, [0, 0, 0, 0]),
  slot('h791', ['e', 'f'], null, [0, 0, 0, 0]),
];

const hist = (team: PromoTeamSlot[], victory: number, runs: number, verifyRuns = 40): PromoHistory => ({ team, victory, runs, verifyRuns });
const cand = (key: string, team: PromoTeamSlot[], victory: number, runs: number): PromoCandidate => ({ key, team, victory, runs, verifyRuns: 40 });
const OPTS = { deepRuns: 100, perFamilyLimit: 3 };

describe('keys', () => {
  it('family ignores weapon and stat split', () => {
    expect(familyKey(base([40, 0, 0, 0], 1051))).toBe(familyKey(base([0, 0, 40, 0], 1054)));
  });
  it('family changes with a strategem', () => {
    const other = base();
    other[1] = slot('h474', ['c', 'x'], null, [0, 0, 0, 0]);
    expect(familyKey(other)).not.toBe(familyKey(base()));
  });
  it('signature changes with weapon or stat split', () => {
    expect(signatureKey(base([40, 0, 0, 0], 1051))).not.toBe(signatureKey(base([0, 0, 40, 0], 1051)));
    expect(signatureKey(base([40, 0, 0, 0], 1051))).not.toBe(signatureKey(base([40, 0, 0, 0], 1054)));
  });
  it('standard error is zero without battles', () => {
    expect(winStdErr(0, 0)).toBe(0);
    expect(winStdErr(50, 100)).toBeCloseTo(0.05, 6);
  });
});

describe('promotion gate', () => {
  it('top-ten candidates are always allowed and do not use the family limit', () => {
    const fam = base();
    const gate = buildPromotionGate([hist(fam, 900, 1000)], { ...OPTS, topKeys: new Set(['k']) });
    for (let i = 0; i < 5; i += 1) {
      const d = gate.decide(cand('k', base([0, 0, 40, 0]), 100, 680));
      expect(d).toBe('top-ten');
      gate.record(cand('k', fam, 100, 680), d);
    }
  });

  it('a family with no history is allowed', () => {
    const gate = buildPromotionGate([], { ...OPTS, topKeys: new Set() });
    expect(gate.decide(cand('k', base(), 10, 680))).toBe('near-leader');
  });

  it('a variant within two standard errors of the family best is allowed (tweaks stay open)', () => {
    // Family best 30% at 4080 battles. Variant at 28% from 680 battles: SE ~1.76%, so 28% >= 30% - 3.5%.
    const gate = buildPromotionGate([hist(base(), 1224, 4080, 240)], { ...OPTS, topKeys: new Set() });
    expect(gate.decide(cand('k', base([0, 0, 40, 0], 1054), 190, 680))).toBe('near-leader');
  });

  it('a new weapon or stat split is allowed even when it starts behind the family best', () => {
    // Family best 30%. Variant at 5% from 680 battles, with a signature no deep run has tried.
    const gate = buildPromotionGate([hist(base(), 1224, 4080, 240)], { ...OPTS, topKeys: new Set() });
    expect(gate.decide(cand('k', base([0, 0, 40, 0], 1054), 34, 680))).toBe('new-tweak');
  });

  it('a clearly behind variant whose signature already has a deep run is held', () => {
    const tried = base([40, 0, 0, 0], 1051);
    const gate = buildPromotionGate([hist(base(), 1224, 4080, 240), hist(tried, 1100, 4080, 240)], { ...OPTS, topKeys: new Set() });
    expect(gate.decide(cand('k', tried, 34, 680))).toBe('held');
  });

  it('at most the per-family limit of near-leader or new-tweak promotions per run', () => {
    const gate = buildPromotionGate([hist(base(), 1224, 4080, 240)], { ...OPTS, topKeys: new Set() });
    const variants = [
      base([0, 0, 40, 0], 1054),
      base([0, 40, 0, 0], 1054),
      base([0, 0, 0, 40], 1054),
      base([20, 20, 0, 0], 1054),
    ];
    const decisions = variants.map((team, i) => {
      const c = cand(`v${i}`, team, 190, 680);
      const d = gate.decide(c);
      gate.record(c, d);
      return d;
    });
    expect(decisions.slice(0, 3)).toEqual(['near-leader', 'near-leader', 'near-leader']);
    expect(decisions[3]).toBe('family-limit');
  });

  it('the family limit does not block a top-ten candidate of the same family', () => {
    const fam = base([0, 0, 40, 0], 1054);
    const gate = buildPromotionGate([hist(base(), 1224, 4080, 240)], { ...OPTS, topKeys: new Set(['top']) });
    for (let i = 0; i < 3; i += 1) {
      const c = cand(`v${i}`, base([0, i * 10, 0, 0], 1054), 190, 680);
      gate.record(c, gate.decide(c));
    }
    expect(gate.decide(cand('top', fam, 190, 680))).toBe('top-ten');
  });
});
