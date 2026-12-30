import { describe, expect, it } from 'vitest';
import { displayHeroName, displayMainSkillPrefix, displaySkillName } from './displayNames';

describe('Vietnamese-first display names', () => {
  it('uses Vietnamese general names when available', () => {
    expect(displayHeroName('文鸯')).toBe('Văn Ương');
  });

  it('falls back to Chinese general names', () => {
    expect(displayHeroName('未收录武将')).toBe('未收录武将');
  });

  it('uses Vietnamese skill names and falls back to Chinese or id', () => {
    expect(displaySkillName('shengqi_hengling')).toBe('Thịnh Khí');
    expect(displaySkillName('unknown_skill', '中文备用')).toBe('中文备用');
    expect(displaySkillName('unknown_skill')).toBe('unknown_skill');
  });

  it('uses Vietnamese skill names for the shared detail-card renderer lookup', () => {
    expect(displaySkillName('shengqi_hengling', '盛气横凌')).toBe('Thịnh Khí');
  });

  it('uses the Vietnamese main-skill prefix', () => {
    expect(displayMainSkillPrefix()).toBe('CP Chính·');
  });
});
