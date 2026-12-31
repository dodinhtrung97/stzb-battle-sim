import { runBattle } from '../src/engine/combat';
import { computeDetailedStats } from '../src/engine/stats';
import { recordToGeneral, level40FromRecord } from '../src/data/hero-utils';
import { SKILL_REGISTRY } from '../src/data/skills';
import fs from 'node:fs';
import type { General } from '../src/engine/types';
const heroes = JSON.parse(fs.readFileSync('web/data/heroes.json', 'utf8')) as any[];
const byId = new Map<string, any>(heroes.map((h) => [h.id, h]));
function hero(id: string, position: General['position'], troops: number, extras: string[]): General {
  const rec = byId.get(id);
  const base = level40FromRecord(recordToGeneral(rec), rec, {}, troops);
  const g = { ...base, position, morale: 120 } as General;
  for (const sid of extras) {
    const t = (SKILL_REGISTRY as Record<string, { type: string }>)[sid].type;
    if (t === 'command') g.commandSkillIds = [...g.commandSkillIds, sid];
    else if (t === 'passive') g.passiveSkillIds = [...g.passiveSkillIds, sid];
    else if (t === 'pursuit') g.pursuitSkillIds = [...g.pursuitSkillIds, sid];
    else g.activeSkillIds = [...g.activeSkillIds, sid];
  }
  return g;
}
const red = [hero('h24','大营',9400,['heneishize','henge']), hero('h475','中军',9400,['sanjun_qichu','xianqu_tuji']), hero('h23','前锋',9400,['shenbing_tianjiang'])];
const blue = [hero('zhaoyun','前锋',9000,['zhanbi_duanjin','panzhen_shanshou']), hero('h451','中军',9000,['quanjun_tuji','luli_tongxin']), hero('h22','大营',10000,['jishi'])];
const runs = Number(process.argv[2] ?? 300);
let gapSeeds = 0; let worst = 0; let worstSeed = 0; const noSkill: Record<string, number> = {};
for (let seed = 1; seed <= runs; seed++) {
  const r = runBattle({ myTeam: red, enemyTeam: blue, seed, maxRounds: 8 });
  const units = [...red.map((g) => ({ general: g, side: 'my' })), ...blue.map((g) => ({ general: g, side: 'enemy' }))];
  const st = computeDetailedStats(r.events as any, units as any);
  // 每队：单位面板「实际输出」合计 vs 战法栏（普攻 attackDamage + 各战法 damage）合计
  for (const side of ['my', 'enemy'] as const) {
    let dealt = 0, cells = 0;
    for (const u of st) {
      if (u.side !== side) continue;
      dealt += u.dealtDamage;
      cells += u.attackDamage + u.skills.reduce((s, k) => s + k.damage, 0);
    }
    const gap = dealt - cells;
    if (gap > 0) { gapSeeds++; if (gap > worst) { worst = gap; worstSeed = seed; } }
  }
  for (const ev of r.events as any[]) {
    if ((ev.type === 'damage' || ev.type === 'split_damage' || ev.type === 'dot_tick') && !ev.skillId) {
      noSkill[ev.type] = (noSkill[ev.type] ?? 0) + 1;
    }
  }
}
console.log(`队×局：实际输出 > 战法栏合计 ${gapSeeds} 次；最大缺口 ${worst}（seed ${worstSeed}）`);
console.log('无 skillId 的伤害事件计数：', noSkill);
