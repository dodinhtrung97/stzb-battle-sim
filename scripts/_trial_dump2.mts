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
const report = runBattle({ myTeam: red, enemyTeam: blue, seed: 7, maxRounds: 8 });
const names = new Map([...red,...blue].map(g=>[g.id,g.name]));
const ev = report.events as any[];
const idx = ev.findIndex(e => e.type==='damage' && e.sourceId==='h22' && e.targetId==='h451');
console.log('first friendly hit at index', idx);
for (let i = Math.max(0, idx-30); i <= idx; i++) {
  const e = ev[i];
  console.log(i, e.type, '|', e.unitId ?? '', e.sourceId ?? '', '→', e.targetId ?? '', '|', e.statusType ?? '', e.skillName ?? '', e.damage ?? '', e.detail ?? '', e.round ?? '');
}
console.log('--- h22 statuses before idx', idx);
for (let i = 0; i < idx; i++) {
  const e = ev[i];
  if ((e.type === 'status_inflicted' || e.type === 'status_expired' || e.type === 'status_conflict') && (e.unitId === 'h22' || e.targetId === 'h22')) {
    console.log(i, e.type, e.unitId ?? e.targetId, e.statusType ?? '', e.detail ?? '', e.round ?? '');
  }
  if (e.type === 'round_start') console.log(i, 'round_start', e.round ?? '');
}
