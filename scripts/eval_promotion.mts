/**
 * Promotion gate for deep verification (scripts/eval_top_teams.mts).
 *
 * A composition already verified at a shallow depth is "promoted" when a later run asks for
 * more battles (`--verify` at or above DEEP_RUNS). Without a gate, every near-variant of a
 * good hero+strategem family (same heroes and strategems, different weapon or stat split)
 * gets a full deep run, which spends most battles on variants that are clearly behind.
 *
 * The gate only ever decides promotions. Screening and the first verification at the
 * operator's depth are never gated, so no new variant is hidden. A promotion is allowed when:
 *   1. the composition is in the current top ten (always allowed, no family limit), or
 *   2. its win rate is within two standard errors of its family's best result so far
 *      (the family is the same heroes in the same positions with the same strategems), or
 *   3. it is the first deep run in its family for this weapon and stat-split signature,
 *      so tweaking stays open.
 * Families with no history are always allowed. For rules 2 and 3, at most `perFamilyLimit`
 * promotions per family per run are allowed.
 */

export interface PromoTeamSlot {
  heroId: string;
  skillIds: string[];
  treasureId: number | null;
  free: { attack: number; defense: number; strategy: number; speed: number };
}

export interface PromoCandidate {
  key: string;
  team: PromoTeamSlot[];
  /** Wins and battles of the existing verification record (shallow) */
  victory: number;
  runs: number;
  /** Battles per opponent of that existing record */
  verifyRuns: number;
}

/** Any verified record in the ledger, of any depth, used for family history */
export interface PromoHistory {
  team: PromoTeamSlot[];
  victory: number;
  runs: number;
  verifyRuns: number;
}

export interface PromotionGateOptions {
  /** Depth (battles per opponent) at which a re-verification counts as deep */
  deepRuns: number;
  /** Promotions allowed per family per run for rules 2 and 3 */
  perFamilyLimit: number;
  /** Keys of the current top ten (rule 1) */
  topKeys: Set<string>;
}

export type PromotionDecision = 'top-ten' | 'near-leader' | 'new-tweak' | 'family-limit' | 'held';

/** Same heroes in the same positions with the same strategems, ignoring weapon and stat split */
export function familyKey(team: PromoTeamSlot[]): string {
  return team.map((s) => `${s.heroId}:${[...s.skillIds].sort().join('+')}`).join('|');
}

/** Weapon and stat split of each member, in the same positional order as the family */
export function signatureKey(team: PromoTeamSlot[]): string {
  return team
    .map((s) => `${s.treasureId ?? '-'}:${s.free.attack}.${s.free.defense}.${s.free.strategy}.${s.free.speed}`)
    .join('|');
}

/** Standard error of a win rate from `n` battles. Zero when there are no battles. */
export function winStdErr(victory: number, runs: number): number {
  if (runs <= 0) return 0;
  const p = victory / runs;
  return Math.sqrt((p * (1 - p)) / runs);
}

export interface PromotionGate {
  /** Decide one promotion. Call `record` afterwards if the promotion actually ran. */
  decide(c: PromoCandidate): PromotionDecision;
  /** Count a performed promotion against its family's per-run limit (rules 2 and 3 only) */
  record(c: PromoCandidate, decision: PromotionDecision): void;
}

export function buildPromotionGate(history: PromoHistory[], opts: PromotionGateOptions): PromotionGate {
  // Best win rate per family across every verified record, and the set of deep signatures
  const bestByFamily = new Map<string, number>();
  const deepSignatures = new Map<string, Set<string>>();
  for (const h of history) {
    if (h.runs <= 0) continue;
    const fam = familyKey(h.team);
    const p = h.victory / h.runs;
    if (p > (bestByFamily.get(fam) ?? -1)) bestByFamily.set(fam, p);
    if (h.verifyRuns >= opts.deepRuns) {
      const set = deepSignatures.get(fam) ?? new Set<string>();
      set.add(signatureKey(h.team));
      deepSignatures.set(fam, set);
    }
  }
  const usedThisRun = new Map<string, number>();

  return {
    decide(c: PromoCandidate): PromotionDecision {
      if (opts.topKeys.has(c.key)) return 'top-ten';
      const fam = familyKey(c.team);
      if ((usedThisRun.get(fam) ?? 0) >= opts.perFamilyLimit) return 'family-limit';
      const p = c.runs > 0 ? c.victory / c.runs : 0;
      const best = bestByFamily.get(fam);
      if (best === undefined) return 'near-leader';
      if (p >= best - 2 * winStdErr(c.victory, c.runs)) return 'near-leader';
      if (!deepSignatures.get(fam)?.has(signatureKey(c.team))) return 'new-tweak';
      return 'held';
    },
    record(c: PromoCandidate, decision: PromotionDecision): void {
      if (decision !== 'near-leader' && decision !== 'new-tweak') return;
      const fam = familyKey(c.team);
      usedThisRun.set(fam, (usedThisRun.get(fam) ?? 0) + 1);
    },
  };
}
