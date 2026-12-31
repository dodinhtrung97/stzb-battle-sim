/// <reference types="node" />
/**
 * 宝物 / 锻造词条越南语本地化扫描（配套 `enhance-treasure-translation` skill）。
 *
 * 数据源：`src/data/treasures.ts`（TREASURES / AFFIXES / AFFIX_GROUPS，只读）
 * 字典：  `src/localization/treasures.ts`（唯一可写源；由 index.ts 再导出）
 *
 * 用法：`npx tsx scripts/_treasure_scan.mts [--skip=type:key ...]`
 * 每次输出一条未解决项（JSON），顺序：宝物名 → 宝物类型 → 词条名（按词条组 1→11） → 词条描述。
 * 全部解决输出 `{ type: 'complete' }`。
 */
import { TREASURES, AFFIXES, AFFIX_GROUPS } from '../src/data/treasures';
import type { TreasureDef, AffixDef, TreasureType } from '../src/data/treasures';
import {
  TREASURE_VI,
  TREASURE_TYPE_VI,
  AFFIX_VI,
  AFFIX_DESC_VI,
  OFFICIAL_TREASURE_IDS,
  OFFICIAL_AFFIX_NAMES,
} from '../src/localization/treasures';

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

const TREASURE_TYPES: TreasureType[] = ['刀', '剑', '长兵', '弓', '扇', '其他'];

/** 词条所属的最小词条组（AFFIX_GROUPS 1→11；不在任何组里的归 0）。 */
const affixGroupOf = new Map<string, number>();
for (const [group, names] of Object.entries(AFFIX_GROUPS)) {
  for (const name of names) if (!affixGroupOf.has(name)) affixGroupOf.set(name, Number(group));
}
const affixOrder = [
  ...Object.entries(AFFIX_GROUPS)
    .sort(([a], [b]) => Number(a) - Number(b))
    .flatMap(([, names]) => names),
  ...Object.keys(AFFIXES),
].filter((name, index, all) => all.indexOf(name) === index && AFFIXES[name]);

const treasuresMissingName = TREASURES.filter(
  (t: TreasureDef) => !TREASURE_VI[String(t.id)] && !skips.has(`treasure_name:${t.id}`),
);
const typesMissing = TREASURE_TYPES.filter(
  (type) => !TREASURE_TYPE_VI[type] && !skips.has(`treasure_type:${type}`),
);
const affixesMissingName = affixOrder.filter(
  (name) => !AFFIX_VI[name] && !skips.has(`affix_name:${name}`),
);
const affixesMissingDesc = affixOrder.filter(
  (name) => !AFFIX_DESC_VI[name] && !skips.has(`affix_description:${name}`),
);

function printTreasureName(t: TreasureDef): never {
  console.log(JSON.stringify({
    type: 'treasure_name',
    sourceKey: String(t.id),
    chineseName: t.name,
    treasureType: t.type,
    affixGroup: t.affixGroup,
    source: t.source ?? 'official-snapshot',
    image: t.image,
    icon: t.icon,
    // 词条是全局唯一的（AFFIXES 以中文词条名为键，多件宝物共用同一条），
    // 这里直接带出已有的越南语，避免同一词条在不同宝物上重复翻译。
    effects: t.effects.map((e) => ({
      slot: e.slot,
      name: e.name,
      desc: e.desc,
      affixVietnameseName: AFFIX_VI[e.name] ?? '',
      affixVietnameseDesc: AFFIX_DESC_VI[e.name] ?? '',
    })),
    affixPool: t.affixPool,
    affixPoolVietnamese: t.affixPool.map((name) => ({
      name,
      vietnamese: AFFIX_VI[name] ?? '',
    })),
    provisionalVietnameseName: TREASURE_VI[String(t.id)] ?? '',
    official: OFFICIAL_TREASURE_IDS.has(String(t.id)),
  }, null, 2));
  process.exit(0);
}

function printTreasureType(type: TreasureType): never {
  console.log(JSON.stringify({
    type: 'treasure_type',
    sourceKey: type,
    chineseName: type,
    treasureCount: TREASURES.filter((t) => t.type === type).length,
  }, null, 2));
  process.exit(0);
}

function printAffixName(name: string): never {
  const affix: AffixDef = AFFIXES[name];
  console.log(JSON.stringify({
    type: 'affix_name',
    sourceKey: name,
    chineseName: name,
    affixGroup: affixGroupOf.get(name) ?? 0,
    unit: affix.unit,
    range: { min: affix.min, max: affix.max },
    provisionalVietnameseName: AFFIX_VI[name] ?? '',
    official: OFFICIAL_AFFIX_NAMES.has(name),
  }, null, 2));
  process.exit(0);
}

function printAffixDescription(name: string): never {
  const affix: AffixDef = AFFIXES[name];
  console.log(JSON.stringify({
    type: 'affix_description',
    sourceKey: name,
    chineseName: name,
    affixGroup: affixGroupOf.get(name) ?? 0,
    unit: affix.unit,
    range: { min: affix.min, max: affix.max },
    sourceDescription: affix.desc,
    provisionalVietnameseName: AFFIX_VI[name] ?? '',
    provisionalVietnameseDescription: AFFIX_DESC_VI[name] ?? '',
    official: OFFICIAL_AFFIX_NAMES.has(name),
  }, null, 2));
  process.exit(0);
}

if (treasuresMissingName[0]) printTreasureName(treasuresMissingName[0]);
if (typesMissing[0]) printTreasureType(typesMissing[0]);
if (affixesMissingName[0]) printAffixName(affixesMissingName[0]);
if (affixesMissingDesc[0]) printAffixDescription(affixesMissingDesc[0]);

console.log(JSON.stringify({ type: 'complete', message: 'No unresolved treasure/affix items found.' }, null, 2));
