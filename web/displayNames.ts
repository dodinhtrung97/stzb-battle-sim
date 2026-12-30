import { SKILL_REGISTRY } from '../src/data/skills';
import { heroVi, skillVi, uiVi } from '../src/localization';

/** Vietnamese-first skill label; Chinese engine data is the fallback. */
export function displaySkillName(skillId: string, fallback?: string): string {
  return skillVi(skillId) ?? SKILL_REGISTRY[skillId]?.name ?? fallback ?? skillId;
}

/** Vietnamese-first general label; the Chinese source name is the fallback. */
export function displayHeroName(chineseName: string): string {
  return heroVi(chineseName) ?? chineseName;
}

/** Vietnamese-first main-skill prefix; Chinese UI text is the fallback. */
export function displayMainSkillPrefix(): string {
  return uiVi('main_skill_prefix') ?? '主·';
}
