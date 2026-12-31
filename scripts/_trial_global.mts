import { runBattle } from '../src/engine/combat';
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
const sum = (a: unknown) => (a as number[]).reduce((s, x) => s + x, 0);
const maxTotal = [...red, ...blue].reduce((s, g) => s + g.maxTroops, 0);
const runs = Number(process.argv[2] ?? 300);
let viol = 0, worst = 0, worstSeed = 0;
const types: Record<string, number> = {};
for (let seed = 1; seed <= runs; seed++) {
  const r = runBattle({ myTeam: red, enemyTeam: blue, seed, maxRounds: 8 });
  const loss = maxTotal - sum(r.finalMyTroops) - sum(r.finalEnemyTroops);
  let rec = 0;
  for (const ev of r.events as any[]) {
    if (['attack_hit','damage','split_damage','dot_tick'].includes(ev.type)) rec += ev.damage;
    else if (ev.type === 'seal_settle' || ev.type === 'share_damage') types[ev.type] = (types[ev.type] ?? 0) + 1;
  }
  if (loss > rec) { viol++; if (loss - rec > worst) { worst = loss - rec; worstSeed = seed; } }
}
console.log(`全局：${runs} 局中「总损失 > 总记录伤害」${viol} 局；最大缺口 ${worst}（seed ${worstSeed}）`);
console.log('其它事件计数（share/seal）', types);
