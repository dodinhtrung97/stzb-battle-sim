import fs from 'node:fs';
import path from 'node:path';
import { SKILL_REGISTRY } from '../src/data/skills.ts';

const root = process.cwd();
const localization = fs.readFileSync(path.join(root, 'src', 'localization.ts'), 'utf8');
const skillDesc = JSON.parse(fs.readFileSync(path.join(root, 'web', 'data', 'skill_desc.json'), 'utf8'));
const heroes = JSON.parse(fs.readFileSync(path.join(root, 'web', 'data', 'heroes.json'), 'utf8'));
const actionSource = fs.readFileSync(path.join(root, 'src', 'engine', 'action.ts'), 'utf8');

function objectKeys(blockName: string): string[] {
  const start = localization.indexOf(`export const ${blockName}`);
  if (start < 0) return [];
  const open = localization.indexOf('{', start);
  const close = localization.indexOf('\n});', open);
  const block = localization.slice(open + 1, close < 0 ? localization.length : close);
  const keys: string[] = [];
  const re = /^\s*(?:["']([^"']+)["']|([^\s:]+))\s*:/gm;
  for (const match of block.matchAll(re)) keys.push(match[1] ?? match[2]);
  return keys;
}

function setKeys(blockName: string): string[] {
  const start = localization.indexOf(`export const ${blockName}`);
  if (start < 0) return [];
  const open = localization.indexOf('[', start);
  const close = localization.indexOf(']);', open);
  const block = localization.slice(open + 1, close < 0 ? localization.length : close);
  return [...block.matchAll(/['"]([^'"]+)['"]/g)].map((match) => match[1]);
}

function descriptionMap(): Map<string, { desc: string; desc1: string }> {
  const start = localization.indexOf('export const SKILL_DESC_VI');
  const open = localization.indexOf('{', start);
  const close = localization.indexOf('\n});', open);
  const block = localization.slice(open + 1, close < 0 ? localization.length : close);
  const result = new Map<string, { desc: string; desc1: string }>();
  const re = /^\s*"([^"]+)"\s*:\s*\{\s*desc:\s*("(?:\\.|[^"\\])*")\s*,\s*desc1:\s*("(?:\\.|[^"\\])*")\s*\}/gm;
  for (const match of block.matchAll(re)) {
    result.set(match[1], { desc: JSON.parse(match[2]), desc1: JSON.parse(match[3]) });
  }
  return result;
}

const skillViKeys = new Set(objectKeys('SKILL_VI'));
const heroViKeys = new Set(objectKeys('HERO_VI'));
const descViKeys = new Set(objectKeys('SKILL_DESC_VI'));
const officialDescIds = new Set(setKeys('OFFICIAL_SKILL_DESC_IDS'));
const statusViKeys = new Set(objectKeys('STATUS_VI'));
const officialStatusIds = new Set(setKeys('OFFICIAL_STATUS_IDS'));
const descViMap = descriptionMap();

const heroByMainSkill = new Map<string, any>();
for (const hero of heroes) if (hero.mainSkillId) heroByMainSkill.set(hero.mainSkillId, hero);

const statusChinese = new Map<string, string>();
for (const match of actionSource.matchAll(/case '([a-z_]+)': return '([^']+)';/g)) {
  statusChinese.set(match[1], match[2]);
}

const missingSkillName = Object.keys(SKILL_REGISTRY).find((id) => !skillViKeys.has(id));
if (missingSkillName) {
  const skill = SKILL_REGISTRY[missingSkillName];
  const hero = heroByMainSkill.get(missingSkillName);
  const desc = skillDesc[missingSkillName];
  console.log(JSON.stringify({
    type: 'skill_name',
    sourceKey: missingSkillName,
    chineseName: skill.name,
    grade: desc?.quality ?? '',
    typeName: skill.type,
    category: hero ? `main skill of ${hero.name}` : 'universal learnable',
    generalChinese: hero?.name ?? '',
    sourceDescription: desc?.desc ?? '',
    provisionalVietnameseDescription: descViMap.get(missingSkillName)?.desc ?? desc?.desc ?? '',
  }, null, 2));
  process.exit(0);
}

const missingHeroName = heroes.find((hero: any) => !heroViKeys.has(hero.name));
if (missingHeroName) {
  console.log(JSON.stringify({
    type: 'hero_name',
    sourceHeroId: missingHeroName.id,
    chineseName: missingHeroName.name,
    faction: missingHeroName.faction,
    troopType: missingHeroName.troopType,
    mainSkillId: missingHeroName.mainSkillId ?? '',
    mainSkillChinese: missingHeroName.mainSkillName ?? '',
  }, null, 2));
  process.exit(0);
}

const provisionalDescription = Object.keys(skillDesc).find((id) => descViKeys.has(id) && !officialDescIds.has(id));
if (provisionalDescription) {
  const skill = SKILL_REGISTRY[provisionalDescription];
  const hero = heroByMainSkill.get(provisionalDescription);
  const desc = skillDesc[provisionalDescription];
  console.log(JSON.stringify({
    type: 'skill_description',
    sourceKey: provisionalDescription,
    chineseName: skill?.name ?? desc?.name ?? '',
    grade: desc?.quality ?? '',
    typeName: skill?.type ?? '',
    category: hero ? `main skill of ${hero.name}` : 'universal learnable',
    generalChinese: hero?.name ?? '',
    sourceDescription: desc?.desc ?? '',
    provisionalVietnameseDescription: descViMap.get(provisionalDescription)?.desc ?? '',
    official: false,
  }, null, 2));
  process.exit(0);
}

const statusKey = [...statusChinese.keys()].find((key) => statusViKeys.has(key) && !officialStatusIds.has(key));
if (statusKey) {
  console.log(JSON.stringify({
    type: 'status',
    sourceKey: statusKey,
    chineseName: statusChinese.get(statusKey) ?? '',
    provisionalVietnamese: '',
    official: false,
  }, null, 2));
  process.exit(0);
}

console.log(JSON.stringify({ type: 'complete', message: 'No unresolved skill/general/description/status items found.' }, null, 2));
