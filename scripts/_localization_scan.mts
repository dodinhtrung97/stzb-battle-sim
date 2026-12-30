/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const localization = ['status_effects', 'general_names', 'skills']
  .map((file) => fs.readFileSync(path.join(root, 'src', 'localization', `${file}.ts`), 'utf8'))
  .join('\n');
const skillDesc = JSON.parse(fs.readFileSync(path.join(root, 'web', 'data', 'skill_desc.json'), 'utf8'));
const heroes = JSON.parse(fs.readFileSync(path.join(root, 'web', 'data', 'heroes.json'), 'utf8'));
const actionSource = fs.readFileSync(path.join(root, 'src', 'engine', 'action.ts'), 'utf8');
const skillSource = fs.readFileSync(path.join(root, 'src', 'data', 'skills.ts'), 'utf8');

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
const skips = new Set<string>();
for (let i = 2; i < process.argv.length; i += 1) {
  const arg = process.argv[i];
  if (arg === '--skip' && process.argv[i + 1]) {
    skips.add(process.argv[i + 1]);
    i += 1;
  } else if (arg.startsWith('--skip=')) {
    skips.add(arg.slice('--skip='.length));
  }
}
const descViMap = descriptionMap();

const heroByMainSkill = new Map<string, any>();
for (const hero of heroes) if (hero.mainSkillId) heroByMainSkill.set(hero.mainSkillId, hero);

const statusChinese = new Map<string, string>();
for (const match of actionSource.matchAll(/case '([a-z_]+)': return '([^']+)';/g)) {
  statusChinese.set(match[1], match[2]);
}

const registryIds = [...skillSource.matchAll(/^ {2}([a-zA-Z0-9_]+):\s*\{\s*$/gm)]
  .map((match) => match[1])
  .filter((id) => id !== 'SKILL_REGISTRY');

function skillInfo(id: string): { name: string; type: string } {
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const blockMatch = skillSource.match(new RegExp(`^ {2}${escaped}:\\s*\\{\\s*\\n([\\s\\S]*?)\\n  \\},`, 'm'));
  const block = blockMatch?.[1] ?? '';
  const name = block.match(/^\s*name:\s*['"]([^'"]+)['"]/m)?.[1] ?? skillDesc[id]?.name ?? '';
  const type = block.match(/^\s*type:\s*['"]([^'"]+)['"]/m)?.[1] ?? '';
  return { name, type };
}

const gradeRank: Record<string, number> = { S: 0, A: 1, B: 2, C: 3, D: 4 };
const skillGrade = (id: string): string => skillDesc[id]?.quality ?? '';
const gradeOrder = (id: string): number => gradeRank[skillGrade(id)] ?? 99;
const byGrade = (a: string, b: string): number => gradeOrder(a) - gradeOrder(b);

const missingSkillName = registryIds
  .filter((id) => !skillViKeys.has(id) && !skips.has(`skill_name:${id}`))
  .sort(byGrade);
const provisionalDescriptions = Object.keys(skillDesc)
  .filter((id) => descViKeys.has(id) && !officialDescIds.has(id) && !skips.has(`skill_desc:${id}`))
  .sort(byGrade);
const missingHeroes = heroes
  .filter((hero: any) => !heroViKeys.has(hero.name) && !skips.has(`hero_name:${hero.id}`))
  .sort((a: any, b: any) => gradeOrder(a.mainSkillId ?? '') - gradeOrder(b.mainSkillId ?? ''));

function printSkillName(id: string): never {
  const skill = skillInfo(id);
  const hero = heroByMainSkill.get(id);
  const desc = skillDesc[id];
  console.log(JSON.stringify({
    type: 'skill_name',
    sourceKey: id,
    chineseName: skill.name,
    grade: desc?.quality ?? '',
    typeName: skill.type,
    category: hero ? `main skill of ${hero.name}` : 'universal learnable',
    generalChinese: hero?.name ?? '',
    sourceDescription: desc?.desc ?? '',
    provisionalVietnameseDescription: descViMap.get(id)?.desc ?? desc?.desc ?? '',
  }, null, 2));
  process.exit(0);
}

function printSkillDescription(id: string): never {
  const skill = skillInfo(id);
  const hero = heroByMainSkill.get(id);
  const desc = skillDesc[id];
  console.log(JSON.stringify({
    type: 'skill_description',
    sourceKey: id,
    chineseName: skill?.name ?? desc?.name ?? '',
    grade: desc?.quality ?? '',
    typeName: skill?.type ?? '',
    category: hero ? `main skill of ${hero.name}` : 'universal learnable',
    generalChinese: hero?.name ?? '',
    sourceDescription: desc?.desc ?? '',
    provisionalVietnameseDescription: descViMap.get(id)?.desc ?? '',
    official: false,
  }, null, 2));
  process.exit(0);
}

function printHero(hero: any): never {
  console.log(JSON.stringify({
    type: 'hero_name',
    sourceHeroId: hero.id,
    chineseName: hero.name,
    faction: hero.faction,
    troopType: hero.troopType,
    mainSkillId: hero.mainSkillId ?? '',
    mainSkillChinese: hero.mainSkillName ?? '',
  }, null, 2));
  process.exit(0);
}

for (const grade of ['S', 'A', 'B', 'C', 'D']) {
  const name = missingSkillName.find((id) => skillGrade(id) === grade);
  if (name) printSkillName(name);
  const description = provisionalDescriptions.find((id) => skillGrade(id) === grade);
  if (description) printSkillDescription(description);
  const hero = missingHeroes.find((item: any) => skillGrade(item.mainSkillId ?? '') === grade);
  if (hero) printHero(hero);
}

const otherName = missingSkillName.find((id) => !gradeRank[skillGrade(id)]);
if (otherName) printSkillName(otherName);
const otherDescription = provisionalDescriptions.find((id) => !gradeRank[skillGrade(id)]);
if (otherDescription) printSkillDescription(otherDescription);
const otherHero = missingHeroes.find((item: any) => !gradeRank[skillGrade(item.mainSkillId ?? '')]);
if (otherHero) printHero(otherHero);

console.log(JSON.stringify({ type: 'complete', message: 'No unresolved skill/general/description/status items found.' }, null, 2));
