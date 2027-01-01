import { SKILL_REGISTRY } from '../src/data/skills';
import { TITLE_VI, heroVi, skillVi, uiVi } from '../src/localization';

/** Vietnamese-first skill label; Chinese engine data is the fallback. */
export function displaySkillName(skillId: string, fallback?: string): string {
  return skillVi(skillId) ?? SKILL_REGISTRY[skillId]?.name ?? fallback ?? skillId;
}

/** Vietnamese-first general label; the Chinese source name is the fallback. */
export function displayHeroName(chineseName: string): string {
  return heroVi(chineseName) ?? chineseName;
}

/** Vietnamese-first title (称号) label; the Chinese source name is the fallback. */
export function displayTitleName(titleId: string, fallback?: string): string {
  return TITLE_VI[titleId] ?? fallback ?? titleId;
}

/** Vietnamese-first main-skill prefix; Chinese UI text is the fallback. */
export function displayMainSkillPrefix(): string {
  return uiVi('main_skill_prefix') ?? '主·';
}
