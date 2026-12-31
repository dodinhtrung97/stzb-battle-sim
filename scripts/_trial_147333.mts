/**
 * 试跑（2026-12-31）：复现截图队伍，核对「蓝方损失 ≤ 落在蓝方身上的记录伤害」。
 *
 * 近似点（截图未给全）：面板按 40 级默认加点；红方战法 = 截图可辨认的主 + 装配；
 * 未知战法（红曹操 Ban Thường、蓝张飞 Câu Chiến）未挂；兵力红 9400×3、蓝 9000/9000/10000。
 *
 * 口径：蓝损 = 蓝方兵力上限 − finalEnemyTroops（逐单位求和）。
 *       记录 = 目标为蓝方的 attack_hit / damage / split_damage / dot_tick 之和，按来源方拆开。
 *
 * 用法：npx tsx scripts/_trial_147333.mts [局数]
 */
import fs from 'node:fs';
import { runBattle } from '../src/engine/combat';
import { recordToGeneral, level40FromRecord } from '../src/data/hero-utils';
import { SKILL_REGISTRY } from '../src/data/skills';
import type { General } from '../src/engine/types';

const heroes = JSON.parse(fs.readFileSync('web/data/heroes.json', 'utf8')) as any[];
const byId = new Map<string, any>(heroes.map((h) => [h.id, h]));

function hero(id: string, position: General['position'], troops: number, extras: string[]): General {
  const rec = byId.get(id);
  if (!rec) throw new Error('hero not found: ' + id);
  const base = level40FromRecord(recordToGeneral(rec), rec, {}, troops);
  const g = { ...base, position, morale: 120 } as General;
  for (const sid of extras) {
    const def = (SKILL_REGISTRY as Record<string, { type: string }>)[sid];
    if (!def) throw new Error('skill not in registry: ' + sid);
    if (def.type === 'command') g.commandSkillIds = [...g.commandSkillIds, sid];
    else if (def.type === 'passive') g.passiveSkillIds = [...g.passiveSkillIds, sid];
    else if (def.type === 'pursuit') g.pursuitSkillIds = [...g.pursuitSkillIds, sid];
    else g.activeSkillIds = [...g.activeSkillIds, sid];
  }
  return g;
}

const red: General[] = [
  hero('h24', '大营', 9400, ['heneishize', 'henge']),
  hero('h475', '中军', 9400, ['sanjun_qichu', 'xianqu_tuji']),
  hero('h23', '前锋', 9400, ['shenbing_tianjiang']),
];
const blue: General[] = [
  hero('zhaoyun', '前锋', 9000, ['zhanbi_duanjin', 'panzhen_shanshou']),
  hero('h451', '中军', 9000, ['quanjun_tuji', 'luli_tongxin']),
  hero('h22', '大营', 10000, ['jishi']),
];
const redIds = new Set(red.map((g) => g.id));
const blueIds = new Set(blue.map((g) => g.id));
const blueMax = blue.reduce((s, g) => s + g.maxTroops, 0);
const redMax = red.reduce((s, g) => s + g.maxTroops, 0);
const sum = (a: unknown) => (a as number[]).reduce((s, x) => s + x, 0);

type Side = 'red' | 'blue' | 'none';
const sideOf = (id: string | undefined): Side => (id && redIds.has(id) ? 'red' : id && blueIds.has(id) ? 'blue' : 'none');

interface Row {
  seed: number;
  blueLoss: number;
  /** 落在蓝方身上的记录伤害，按来源方 + 事件类型 */
  toBlue: Record<string, number>;
  redLoss: number;
  finalMy: number;
  finalEnemy: number;
}

const DMG_TYPES = new Set(['attack_hit', 'damage', 'split_damage', 'dot_tick']);

function row(seed: number): Row {
  const report = runBattle({ myTeam: red, enemyTeam: blue, seed, maxRounds: 8 });
  const toBlue: Record<string, number> = {};
  for (const ev of report.events as any[]) {
    if (!DMG_TYPES.has(ev.type)) continue;
    const target = sideOf(ev.targetId);
    if (target !== 'blue') continue;
    const src = sideOf(ev.sourceId ?? ev.casterId);
    const key = `${src}/${ev.type}`;
    toBlue[key] = (toBlue[key] ?? 0) + (ev.damage as number);
  }
  const finalMy = sum(report.finalMyTroops);
  const finalEnemy = sum(report.finalEnemyTroops);
  return { seed, blueLoss: blueMax - finalEnemy, toBlue, redLoss: redMax - finalMy, finalMy, finalEnemy };
}

const recordedTotal = (r: Row) => Object.values(r.toBlue).reduce((s, x) => s + x, 0);
const redRecorded = (r: Row) =>
  Object.entries(r.toBlue).filter(([k]) => k.startsWith('red/')).reduce((s, [, x]) => s + x, 0);

const runs = Number(process.argv[2] ?? 300);
const focus = row(147333);
console.log('=== seed 147333（近似复现）===');
console.log(`蓝损 ${focus.blueLoss} | 落蓝记录 ${recordedTotal(focus)} | 红方来源 ${redRecorded(focus)} | 红损 ${focus.redLoss} | 终局 我${focus.finalMy}/敌${focus.finalEnemy}`);
console.log(JSON.stringify(focus.toBlue));

let violRed = 0;
let violAny = 0;
const samples: Row[] = [];
for (let seed = 1; seed <= runs; seed++) {
  const r = row(seed);
  if (r.blueLoss > redRecorded(r)) violRed++;
  if (r.blueLoss > recordedTotal(r)) {
    violAny++;
    if (samples.length < 6) samples.push(r);
  }
}
console.log(`\n=== ${runs} 局扫描 ===`);
console.log(`蓝损 > 红方来源记录：${violRed} 局`);
console.log(`蓝损 > 任何来源记录：${violAny} 局`);
for (const s of samples) {
  console.log(`seed ${s.seed}: 蓝损 ${s.blueLoss} | 落蓝记录 ${recordedTotal(s)} | 明细 ${JSON.stringify(s.toBlue)}`);
}
