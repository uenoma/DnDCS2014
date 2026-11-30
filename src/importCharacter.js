const skillAbilities = {
  acrobatics: 'dexterity', animal_handling: 'wisdom', arcana: 'intelligence',
  athletics: 'strength', deception: 'charisma', history: 'intelligence',
  insight: 'wisdom', intimidation: 'charisma', investigation: 'intelligence',
  medicine: 'wisdom', nature: 'intelligence', perception: 'wisdom',
  performance: 'charisma', persuasion: 'charisma', religion: 'intelligence',
  sleight_of_hand: 'dexterity', stealth: 'dexterity', survival: 'wisdom',
};
const spellCounts = [9, 14, 13, 13, 13, 10, 9, 9, 8, 8];
const text = value => value == null ? '' : String(value);
const signed = value => value >= 0 ? `+${value}` : String(value);

export function convertExternalToAppFormat(source) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    throw new Error('キャラクターデータが不正です。');
  }
  if (!('class_links' in source) && !('species_id' in source)) return source;
  if (!Array.isArray(source.class_links) || !source.abilities ||
      typeof source.proficiency_bonus !== 'number' ||
      Object.values(skillAbilities).some(ability => typeof source.abilities[ability] !== 'number')) {
    throw new Error('外部形式のクラス、能力値または習熟ボーナスが不正です。');
  }

  const classes = source.class_links;
  const modifiers = Object.fromEntries(Object.entries(source.abilities)
    .map(([ability, score]) => [ability, Math.floor((score - 10) / 2)]));
  const bonus = source.proficiency_bonus;
  const savingThrows = {};
  Object.keys(modifiers).forEach(ability => {
    const save = source.saving_throws?.[ability];
    savingThrows[`${ability}_save_checked`] = Boolean(save?.proficient);
    savingThrows[`${ability}_save`] = text(modifiers[ability] + (save?.proficient ? bonus : 0) + (save?.bonus ?? 0));
  });
  const skills = {};
  Object.entries(skillAbilities).forEach(([skill, defaultAbility]) => {
    const entry = source.skills?.[skill];
    const ability = entry?.ability_modifier?.toLowerCase() || defaultAbility;
    if (!(ability in modifiers)) throw new Error(`技能 ${skill} の能力値が不正です。`);
    const proficiency = entry?.expertise ? bonus * 2 :
      entry?.proficiency ? bonus : entry?.half_proficient ? Math.floor(bonus / 2) : 0;
    skills[`${skill}_checked`] = Boolean(entry?.proficiency || entry?.expertise);
    skills[skill] = text(modifiers[ability] + proficiency + (entry?.bonus ?? 0));
  });

  const spells = spellCounts.map((count, level) => {
    const links = (source.spell_links ?? []).filter(link => link.spell?.level === level);
    if (links.length > count) throw new Error(`レベル${level}の呪文がシートの枠数を超えています。`);
    const items = links.map(link => ({
      checked: level === 0 || Boolean(link.prepared || link.always_prepared),
      spell_name: text(link.spell.name),
    }));
    while (items.length < count) items.push({ checked: level === 0, spell_name: '' });
    const slot = (source.resource_links ?? []).find(link =>
      link.resource?.name === `Level ${level} Spell Slots` && link.character_item_id == null);
    return {
      level,
      slot_num: level === 0 ? 0 : text(slot?.evaluated_max),
      slot_spent: level === 0 ? 0 : slot && slot.evaluated_max != null && slot.remaining != null
        ? text(slot.evaluated_max - slot.remaining) : '',
      spell_items: items,
    };
  });
  if ((source.spell_links ?? []).some(link => !Number.isInteger(link.spell?.level) ||
      link.spell.level < 0 || link.spell.level > 9)) {
    throw new Error('呪文レベルが不正です。');
  }

  const bio = source.bio ?? {};
  const items = source.item_links ?? [];
  const armor = items.find(link => link.equipped && link.item?.ac);
  let ac = source.ac_override;
  if (ac == null) {
    const armorAC = armor?.item.ac;
    const dex = modifiers.dexterity;
    ac = armorAC ? armorAC.value + (armor.item.armor_category === 'heavy' ? 0 :
      armorAC.max_dex_bonus == null ? dex : Math.min(dex, armorAC.max_dex_bonus)) : 10 + dex;
    for (const item of source.item_modifiers ?? []) {
      if (!item.equipped) continue;
      for (const modifier of item.modifiers ?? []) {
        if (modifier.others?.includes('ac') && modifier.relative_value != null) {
          const value = Number(modifier.relative_value);
          if (!Number.isFinite(value)) throw new Error('AC修正値を変換できません。');
          ac += value;
        }
      }
    }
  }
  const castingClass = classes.find(link => link.class_?.spellcasting?.ability);
  const castingAbility = castingClass?.class_.spellcasting.ability.toLowerCase();
  const spellModifier = modifiers[castingAbility];
  const walk = source.species?.speed?.find(speed => speed.speed_type === 'walk')?.distance;
  const hitDice = classes.map(link => {
    const die = link.class_?.hit_die;
    const remaining = source.hit_dice_remaining?.[link.class_id]?.remaining;
    return { total: die ? `${link.level}${die}` : '', remaining: die && remaining != null ? `${remaining}${die}` : '' };
  });
  const actionLinks = (source.item_actions ?? []).filter(link => link.equipped &&
    link.action?.rolls?.some(roll => roll.roll_type === 'to_hit'));
  const formula = value => text(value)
    .replace(/#(str|dex|con|int|wis|cha|pb)\b/g, (_, key) => text({
      str: modifiers.strength, dex: modifiers.dexterity, con: modifiers.constitution,
      int: modifiers.intelligence, wis: modifiers.wisdom, cha: modifiers.charisma, pb: bonus,
    }[key]));
  const actions = actionLinks.slice(0, 5).map(link => {
    const rolls = link.action.rolls;
    const attack = formula(rolls.find(roll => roll.roll_type === 'to_hit')?.formula);
    const terms = attack.replace(/\s/g, '').match(/^1d20((?:[+-]\d+)*)$/);
    const attackBonus = terms ? (terms[1].match(/[+-]\d+/g) ?? []).reduce((sum, term) => sum + Number(term), 0) : null;
    return {
      name: text(link.action.name),
      attack_bonus: attackBonus == null ? attack : signed(attackBonus),
      damage_dice: formula(rolls.find(roll => roll.roll_type === 'damage')?.formula),
    };
  });
  while (actions.length < 5) actions.push({ name: '', attack_bonus: '', damage_dice: '' });

  return {
    name: text(source.name),
    level: classes.map(link => `${text(link.class_?.name)} Lv${text(link.level)}`).join(' / '),
    player_name: '', species: text(source.species?.name), alignment: text(bio.alignment),
    xp: text(source.xp), password: '',
    basic_info: Object.fromEntries(['age', 'height', 'weight', 'eyes', 'skin', 'hair'].map(key => [key, text(bio[key])])),
    stats: Object.fromEntries(Object.entries(source.abilities).map(([key, value]) => [key, text(value)])),
    saving_throws: savingThrows, proficiency_bonus: signed(bonus),
    inspiration: Boolean(source.inspiration), skills, passive_perception: text(10 + Number(skills.perception)),
    proficiency: { text: (source.proficiency_links ?? []).map(link =>
      [link.proficiency_type, link.armor_category || link.weapon_category || link.language || link.item?.name].filter(Boolean).join(': ')).join('\n') },
    armor_class: { value: text(ac) }, initiative: text(modifiers.dexterity),
    speed: { walk: walk ? `${walk.value}${walk.unit === 'feet' ? 'ft' : ` ${walk.unit}`}` : '' },
    hp: { value: text(source.hp_current), max: text(source.hp_max_override ?? source.hp_max),
      temp: text(source.hp_temp), hit_dice: hitDice.map(die => die.remaining).filter(Boolean).join(' / '),
      hit_dice_spent: hitDice.map(die => die.total).filter(Boolean).join(' / ') },
    death_saves: { successes: [false, false, false], failures: [false, false, false] },
    actions, action_memo: '',
    equipment: { value: [items.map(link => `${text(link.name || link.item?.name)}${link.count > 1 ? ` ×${link.count}` : ''}`).join('\n'), bio.personal_possessions].filter(Boolean).join('\n'),
      magic_item: Array.from({ length: 3 }, () => ({ name: '', checked: false })) },
    coins: Object.fromEntries(['cp', 'sp', 'gp', 'ep', 'pp'].map(key => [key, text(source.money?.[key])])),
    background: { type: text(source.background?.name),
      details: ['personality_traits', 'ideals', 'bonds', 'flaws'].map(key => text(bio[key])) },
    class_features: [[...(source.trait_links ?? []).map(link => link.trait?.name),
      ...(source.feat_links ?? []).map(link => link.feat?.name)].filter(Boolean).join('\n')],
    appearance: { value: text(bio.appearance), image_url: typeof source.image === 'string' ? source.image : '' },
    organization: { symbol_name: '', symbol: '', image_url: '', texts: [text(bio.allies), text(bio.organizations)] },
    backstory: text(bio.backstory), species_traits: '', treasure: text(bio.other_holdings),
    spell_class: text(castingClass?.class_?.name),
    spell_modifier: spellModifier == null ? '' : signed(spellModifier),
    spell_dc: spellModifier == null ? '' : text(8 + spellModifier + bonus),
    spell_attack: spellModifier == null ? '' : signed(spellModifier + bonus),
    spells, memos: { memo1: '', memo2: '', memo3: '' },
  };
}
