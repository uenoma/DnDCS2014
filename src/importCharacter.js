const skillAbilities = {
  acrobatics: 'dexterity', animal_handling: 'wisdom', arcana: 'intelligence',
  athletics: 'strength', deception: 'charisma', history: 'intelligence',
  insight: 'wisdom', intimidation: 'charisma', investigation: 'intelligence',
  medicine: 'wisdom', nature: 'intelligence', perception: 'wisdom',
  performance: 'charisma', persuasion: 'charisma', religion: 'intelligence',
  sleight_of_hand: 'dexterity', stealth: 'dexterity', survival: 'wisdom',
};
const spellCounts = [9, 14, 13, 13, 13, 10, 9, 9, 8, 8];
const conModifier = score => Math.floor((Number(score ?? 10) - 10) / 2);
const levelConBonus = (level, score) => (Number(level ?? 0) * conModifier(score));
const text = value => value == null ? '' : String(value);
const signed = value => value >= 0 ? `+${value}` : String(value);
const plainText = value => text(value)
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<li\b[^>]*>/gi, '- ')
  .replace(/<\/(?:p|div|li|ul|ol|h[1-6]|blockquote|dl|dt|dd)>/gi, '\n')
  .replace(/<[^>]*>/g, '')
  .replace(/&nbsp;|&#160;/gi, ' ')
  .replace(/&amp;/gi, '&')
  .replace(/&lt;/gi, '<')
  .replace(/&gt;/gi, '>')
  .replace(/&quot;/gi, '"')
  .replace(/&#39;|&#x27;|&apos;/gi, "'")
  .replace(/&mdash;/gi, '—')
  .replace(/&ndash;/gi, '–')
  .replace(/&rsquo;|&lsquo;/gi, "'")
  .replace(/&rdquo;|&ldquo;/gi, '"')
  .replace(/[ \t]+\n/g, '\n')
  .replace(/\n{3,}/g, '\n\n')
  .trim();
const featureText = feature => {
  const name = text(feature?.name).trim();
  const description = plainText(feature?.description);
  return [name, description].filter(Boolean).join('\n');
};
const abilityIds = {
  1: 'strength', 2: 'dexterity', 3: 'constitution',
  4: 'intelligence', 5: 'wisdom', 6: 'charisma',
};
const abilityShortNames = {
  strength: 'str', dexterity: 'dex', constitution: 'con',
  intelligence: 'int', wisdom: 'wis', charisma: 'cha',
};
const alignmentNames = {
  1: 'Lawful Good', 2: 'Neutral Good', 3: 'Chaotic Good',
  4: 'Lawful Neutral', 5: 'True Neutral', 6: 'Chaotic Neutral',
  7: 'Lawful Evil', 8: 'Neutral Evil', 9: 'Chaotic Evil',
  10: 'Unaligned',
};
function convertDndBeyondCharacter(source) {
  const classes = source.classes;
  const statValues = Object.fromEntries((source.stats ?? []).map(stat => [abilityIds[stat.id], stat.value]));
  const bonusStats = Object.fromEntries((source.bonusStats ?? []).map(stat => [abilityIds[stat.id], stat.value]));
  const overrideStats = Object.fromEntries((source.overrideStats ?? []).map(stat => [abilityIds[stat.id], stat.value]));
  const modifierList = Object.values(source.modifiers ?? {}).flat();

  const abilities = Object.fromEntries(Object.entries(abilityIds).map(([id, ability]) => {
    const base = Number(statValues[ability]);
    if (!Number.isFinite(base)) throw new Error(`D&D Beyondの${ability}能力値が不正です。`);
    const bonuses = modifierList
      .filter(modifier => modifier.type === 'bonus' && modifier.subType === `${ability}-score`)
      .reduce((total, modifier) => {
        const bonus = Number(modifier.value ?? modifier.fixedValue ?? 0);
        if (!Number.isFinite(bonus)) throw new Error(`D&D Beyondの${ability}能力値修正が不正です。`);
        return total + bonus;
      }, 0);
    const override = overrideStats[ability];
    const score = override == null
      ? base + Number(bonusStats[ability] ?? 0) + bonuses
      : Number(override);
    if (!Number.isFinite(score)) throw new Error(`D&D Beyondの${ability}能力値が不正です。`);
    return [ability, score];
  }));
  const proficiencyBonus = 2 + Math.floor((classes.reduce((total, link) => total + (link.level ?? 0), 0) - 1) / 4);
  const proficiencyTypes = new Set(modifierList
    .filter(modifier => modifier.type === 'proficiency' || modifier.type === 'expertise')
    .map(modifier => `${modifier.type}:${modifier.subType}`));
  const savingThrows = Object.fromEntries(Object.values(abilityIds).map(ability => [
    ability,
    { proficient: proficiencyTypes.has(`proficiency:${ability}-saving-throws`) },
  ]));
  const skills = Object.fromEntries(Object.keys(skillAbilities).map(skill => {
    const subtype = skill.replace(/_/g, '-');
    return [skill, {
      proficiency: proficiencyTypes.has(`proficiency:${subtype}`),
      expertise: proficiencyTypes.has(`expertise:${subtype}`),
    }];
  }));

  const classLinks = classes.map(link => {
    const classDefinition = link.definition;
    const ability = abilityIds[classDefinition?.spellCastingAbilityId];
    return {
      class_id: link.id,
      level: link.level,
      class_: {
        name: classDefinition?.name,
        hit_die: classDefinition?.hitDice ? `d${classDefinition.hitDice}` : '',
        spellcasting: ability ? { ability } : null,
      },
    };
  });
  const casterLevel = classes.reduce((total, link) => {
    const divisor = link.definition?.spellRules?.multiClassSpellSlotDivisor;
    return total + (divisor ? Math.floor(link.level / divisor) : 0);
  }, 0);
  const spellRules = classes.find(link =>
    Array.isArray(link.definition?.spellRules?.levelSpellSlots))?.definition.spellRules.levelSpellSlots ?? [];
  const slotProgression = spellRules[Math.min(casterLevel, spellRules.length - 1)] ?? [];
  const spellSlots = Array.from({ length: 9 }, (_, index) => {
    const max = slotProgression[index] ?? 0;
    if (max === 0) return null;
    const used = source.spellSlots?.find(slot => slot.level === index + 1)?.used ?? 0;
    return {
      resource: { name: `Level ${index + 1} Spell Slots` },
      evaluated_max: max,
      remaining: Math.max(0, max - used),
      character_item_id: null,
    };
  }).filter(Boolean);
  const classSpellLinks = (source.classSpells ?? []).flatMap(group => group.spells ?? []);
  const additionalSpellLinks = Object.values(source.spells ?? {}).flatMap(spells =>
    Array.isArray(spells) ? spells : []);
  const spellLinks = [...classSpellLinks, ...additionalSpellLinks]
    .filter(spell => spell.definition?.name)
    .filter((spell, index, list) => list.findIndex(other =>
      other.definition?.name === spell.definition.name &&
      other.definition?.level === spell.definition.level) === index)
    .map(spell => ({
      spell: { name: spell.definition.name, level: spell.definition.level },
      prepared: Boolean(spell.prepared),
      always_prepared: Boolean(spell.alwaysPrepared),
    }));

  const items = source.inventory ?? [];
  const itemLinks = items.map(link => {
    const definition = link.definition ?? {};
    const isShield = definition.filterType === 'Armor' && definition.armorClass > 0 &&
      definition.armorClass <= 2;
    const armorType = definition.armorTypeId;
    return {
      name: definition.name,
      count: link.quantity,
      equipped: Boolean(link.equipped),
      item: isShield ? null : {
        name: definition.name,
        ac: definition.armorClass ? {
          value: definition.armorClass,
          max_dex_bonus: armorType === 3 ? 0 : armorType === 2 ? 2 : null,
        } : null,
        armor_category: armorType === 3 ? 'heavy' : armorType === 2 ? 'medium' : 'light',
      },
      isShield,
      armorClass: definition.armorClass,
    };
  });
  const itemModifiers = itemLinks.filter(link => link.equipped && link.isShield).map(link => ({
    equipped: true,
    modifiers: [{ others: ['ac'], relative_value: link.armorClass }],
  }));
  const itemActions = items.filter(link => link.equipped && link.definition?.filterType === 'Weapon')
    .map(link => {
      const definition = link.definition;
      const finesse = definition.properties?.some(property => property.name === 'Finesse');
      const ranged = definition.attackType === 2;
      const ability = finesse
        ? (abilities.dexterity > abilities.strength ? 'dexterity' : 'strength')
        : ranged ? 'dexterity' : 'strength';
      const abilityKey = abilityShortNames[ability];
      const damage = definition.damage?.diceString ?? '';
      return {
        equipped: true,
        action: {
          name: definition.name,
          rolls: [
            { roll_type: 'to_hit', formula: `1d20 + #${abilityKey} + #pb` },
            { roll_type: 'damage', formula: `${damage}+#${abilityKey} ${text(definition.damageType)}` },
          ],
        },
      };
    });

  const traits = source.traits ?? {};
  const notes = source.notes ?? {};
  const features = classes.flatMap(link => (link.classFeatures ?? [])
    .filter(feature => (feature.definition?.requiredLevel ?? 1) <= link.level)
    .map(feature => feature.definition));
  const feats = (source.feats ?? []).map(feat => feat.definition);
  const proficiencyLinks = modifierList.filter(modifier =>
    modifier.type === 'proficiency' || modifier.type === 'expertise' || modifier.type === 'language')
    .map(modifier => ({
      proficiency_type: modifier.friendlyTypeName || modifier.type,
      item: { name: modifier.friendlySubtypeName || modifier.subType },
    }));
  const walk = source.race?.weightSpeeds?.normal?.walk;
  const levelTotal = classes.reduce((total, link) => total + (link.level ?? 0), 0);
  const constitutionScore = Number(source.abilities?.constitution ?? source.stats?.find(stat => stat.id === 3)?.value ?? 10);
  const baseMaxHp = source.overrideHitPoints ?? (source.baseHitPoints ?? 0) + (source.bonusHitPoints ?? 0);
  const currentHp = Number(source.currentHitPoints ?? Math.max(0, (baseMaxHp ?? 0) - (source.removedHitPoints ?? 0)));
  const hitDiceRemaining = Object.fromEntries(classes.map(link => [link.id, {
    remaining: Math.max(0, link.level - (link.hitDiceUsed ?? 0)),
  }]));
  const deathSaves = source.deathSaves ?? {};
  const saveCount = count => Array.from({ length: 3 }, (_, index) => index < (count ?? 0));
  const alignment = typeof source.alignment === 'string' && source.alignment.trim()
    ? source.alignment
    : source.alignment?.name || alignmentNames[source.alignmentId] || source.alignmentId || '';

  return convertExternalToAppFormat({
    name: source.name,
    level: classes.reduce((total, link) => total + (link.level ?? 0), 0),
    xp: source.currentXp,
    species_id: source.race?.baseRaceId,
    species: {
      name: source.race?.fullName ?? source.race?.baseName,
      speed: walk == null ? [] : [{ speed_type: 'walk', distance: { value: walk, unit: 'feet' } }],
    },
    background: { name: source.background?.definition?.name },
    abilities,
    saving_throws: savingThrows,
    skills,
    proficiency_bonus: proficiencyBonus,
    hp_current: currentHp,
    hp_max: baseMaxHp,
    hp_temp: source.temporaryHitPoints ?? 0,
    money: source.currencies,
    bio: {
      alignment,
      age: source.age,
      height: source.height,
      weight: source.weight,
      eyes: source.eyes,
      skin: source.skin,
      hair: source.hair,
      appearance: traits.appearance,
      personality_traits: traits.personalityTraits,
      ideals: traits.ideals,
      bonds: traits.bonds,
      flaws: traits.flaws,
      allies: notes.allies,
      organizations: notes.organizations,
      backstory: notes.backstory,
      personal_possessions: notes.personalPossessions,
      other_holdings: notes.otherHoldings,
    },
    class_links: classLinks,
    hit_dice_remaining: hitDiceRemaining,
    item_links: itemLinks,
    item_modifiers: itemModifiers,
    item_actions: itemActions,
    spell_links: spellLinks,
    resource_links: spellSlots,
    proficiency_links: proficiencyLinks,
    trait_links: features.filter(Boolean).map(trait => ({ trait })),
    feat_links: feats.filter(Boolean).map(feat => ({ feat })),
    image: source.decorations?.avatarUrl,
    username: source.username,
    inspiration: source.inspiration,
    death_saves: deathSaves,
    _deathSaveArrays: {
      successes: saveCount(deathSaves.successCount),
      failures: saveCount(deathSaves.failCount),
    },
  });
}

export function convertExternalToAppFormat(source) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    throw new Error('キャラクターデータが不正です。');
  }
  if (source.success === false) {
    throw new Error(source.message || 'D&D Beyondからキャラクターデータを取得できませんでした。');
  }
  if (source.success === true) {
    if (!source.data || typeof source.data !== 'object' || Array.isArray(source.data)) {
      throw new Error('D&D BeyondのAPIレスポンスにキャラクターデータがありません。');
    }
    return convertExternalToAppFormat(source.data);
  }
  if (Array.isArray(source.classes) && Array.isArray(source.stats)) {
    return convertDndBeyondCharacter(source);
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
  const levelTotal = classes.reduce((total, link) => total + (link.level ?? 0), 0);
  const conScore = Number(source.abilities?.constitution ?? 10);
  const levelHpBonus = levelConBonus(levelTotal, conScore);
  const baseHpMax = source.hp_max_override ?? source.hp_max ?? 0;
  const hpMax = baseHpMax + levelHpBonus;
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
    return {
      total: die ? `${link.level}${die}` : '',
      remaining: die && remaining != null ? `${remaining}${die}` : '',
      spent: die && source.hit_dice_remaining?.[link.class_id]?.spent != null
        ? `${source.hit_dice_remaining[link.class_id].spent}${die}` : '',
    };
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
    player_name: text(source.username), species: text(source.species?.name), alignment: text(bio.alignment),
    xp: text(source.xp), password: '',
    basic_info: Object.fromEntries(['age', 'height', 'weight', 'eyes', 'skin', 'hair'].map(key => [key, text(bio[key])])),
    stats: Object.fromEntries(Object.entries(source.abilities).map(([key, value]) => [key, text(value)])),
    saving_throws: savingThrows, proficiency_bonus: signed(bonus),
    inspiration: Boolean(source.inspiration), skills, passive_perception: text(10 + Number(skills.perception)),
    proficiency: { text: (source.proficiency_links ?? []).map(link =>
      [link.proficiency_type, link.armor_category || link.weapon_category || link.language || link.item?.name].filter(Boolean).join(': ')).join('\n') },
    armor_class: { value: text(ac) }, initiative: text(modifiers.dexterity),
    speed: { walk: walk ? `${walk.value}${walk.unit === 'feet' ? 'ft' : ` ${walk.unit}`}` : '' },
    hp: { value: text(source.hp_current), max: text(hpMax),
      temp: text(source.hp_temp), hit_dice: hitDice.map(die => die.remaining).filter(Boolean).join(' / '),
      hit_dice_spent: hitDice.map(die => die.spent || die.total).filter(Boolean).join(' / ') },
    death_saves: source._deathSaveArrays ?? { successes: [false, false, false], failures: [false, false, false] },
    actions, action_memo: '',
    equipment: { value: [items.map(link => `${text(link.name || link.item?.name)}${link.count > 1 ? ` ×${link.count}` : ''}`).join('\n'), bio.personal_possessions].filter(Boolean).join('\n'),
      magic_item: Array.from({ length: 3 }, () => ({ name: '', checked: false })) },
    coins: Object.fromEntries(['cp', 'sp', 'gp', 'ep', 'pp'].map(key => [key, text(source.money?.[key])])),
    background: { type: text(source.background?.name),
      details: ['personality_traits', 'ideals', 'bonds', 'flaws'].map(key => text(bio[key])) },
    class_features: [[...(source.trait_links ?? []).map(link => featureText(link.trait)),
      ...(source.feat_links ?? []).map(link => featureText(link.feat))].filter(Boolean).join('\n\n')],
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
