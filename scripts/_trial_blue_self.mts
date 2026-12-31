/** 试跑取证：列出某一局里「蓝打蓝」的伤害事件（与 _trial_147333.mts 同一队伍）。 */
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
const red = [
  hero('h24', '大营', 9400, ['heneishize', 'henge']),
  hero('h475', '中军', 9400, ['sanjun_qichu', 'xianqu_tuji']),
  hero('h23', '前锋', 9400, ['shenbing_tianjiang']),
];
const blue = [
  hero('zhaoyun', '前锋', 9000, ['zhanbi_duanjin', 'panzhen_shanshou']),
  hero('h451', '中军', 9000, ['quanjun_tuji', 'luli_tongxin']),
  hero('h22', '大营', 10000, ['jishi']),
];
const blueIds = new Set(blue.map((g) => g.id));
const name = new Map([...red, ...blue].map((g) => [g.id, g.name]));
const seed = Number(process.argv[2] ?? 7);
const report = runBattle({ myTeam: red, enemyTeam: blue, seed, maxRounds: 8 });
for (const ev of report.events as any[]) {
  const src = ev.sourceId ?? ev.casterId;
  if (blueIds.has(src) && blueIds.has(ev.targetId) && typeof ev.damage === 'number') {
    console.log(`R${ev.round ?? '?'} ${ev.type} ${name.get(src)} → ${name.get(ev.targetId)} ${ev.damage} 战法=${ev.skillName ?? ev.dotType ?? '普攻'}`);
  }
  if (ev.type === 'status_inflicted' && blueIds.has(ev.targetId) && /暴走|混乱|rampage|confusion/.test(String(ev.statusType ?? ev.detail ?? ''))) {
    console.log(`  [状态] ${name.get(ev.targetId)} ${ev.statusType} ${ev.detail ?? ''}`);
  }
}
