const getStatValue = (stats, statId, fallback = 0) => {
  if (!Array.isArray(stats)) {
    return Number(fallback ?? 0);
  }

  const stat = stats.find((entry) => Number(entry?.id) === Number(statId));
  return Number(stat?.value ?? fallback ?? 0);
};

const levelFromClasses = (classes) => {
  if (!Array.isArray(classes)) {
    return 0;
  }

  return classes.reduce((sum, characterClass) => {
    const level = Number(characterClass?.level ?? 0);
    return sum + (Number.isFinite(level) ? level : 0);
  }, 0);
};

const emptySkills = () => ({
  acrobatics_checked: false,
  animal_handling_checked: false,
  arcana_checked: false,
  athletics_checked: false,
  deception_checked: false,
  history_checked: false,
  insight_checked: false,
  intimidation_checked: false,
  investigation_checked: false,
  medicine_checked: false,
  nature_checked: false,
  perception_checked: false,
  performance_checked: false,
  persuasion_checked: false,
  religion_checked: false,
  sleight_of_hand_checked: false,
  stealth_checked: false,
  survival_checked: false,
  acrobatics: 0,
  animal_handling: 0,
  arcana: 0,
  athletics: 0,
  deception: 0,
  history: 0,
  insight: 0,
  intimidation: 0,
  investigation: 0,
  medicine: 0,
  nature: 0,
  perception: 0,
  performance: 0,
  persuasion: 0,
  religion: 0,
  sleight_of_hand: 0,
  stealth: 0,
  survival: 0,
});

const normalizeActions = (actions) => {
  if (Array.isArray(actions)) {
    return actions.map((action) => ({
      name: action?.name ?? '',
      attack_bonus: action?.fixedToHit ?? action?.attackBonus ?? action?.attack_bonus ?? '',
      damage_dice: action?.dice ?? action?.damageDice ?? action?.damage_dice ?? '',
    }));
  }

  if (actions && typeof actions === 'object') {
    const grouped = Object.values(actions)
      .filter(Array.isArray)
      .flat();

    return grouped.map((action) => ({
      name: action?.name ?? '',
      attack_bonus: action?.fixedToHit ?? action?.attackBonus ?? action?.attack_bonus ?? '',
      damage_dice: action?.dice ?? action?.damageDice ?? action?.damage_dice ?? '',
    }));
  }

  return [];
};

const normalizeSpells = (spells, character) => {
  if (Array.isArray(spells)) {
    return spells;
  }

  const spellList = Array.isArray(spells?.class) ? spells.class : [];
  const byLevel = {};

  spellList.forEach((spell) => {
    const definition = spell?.definition ?? {};
    const level = Number(definition.level ?? spell?.level ?? 0);
    const name = definition.name ?? spell?.name ?? '';

    if (!name) {
      return;
    }

    if (!byLevel[level]) {
      byLevel[level] = [];
    }

    byLevel[level].push({
      spell_name: name,
      checked: false,
    });
  });

  const slotMap = {};
  if (Array.isArray(character?.spellSlots)) {
    character.spellSlots.forEach((slot) => {
      const level = Number(slot?.level ?? 0);
      slotMap[level] = {
        slot_num: Number(slot?.available ?? 0),
        slot_spent: Number(slot?.used ?? 0),
      };
    });
  }

  const expectedCounts = [9, 14, 13, 13, 13, 10, 9, 9, 8, 8];
  const normalized = [];

  for (let level = 0; level < 10; level++) {
    const items = (byLevel[level] ?? []).map((spell) => ({
      spell_name: spell.spell_name,
      checked: false,
    }));

    while (items.length < expectedCounts[level]) {
      items.push({ spell_name: '', checked: false });
    }

    normalized.push({
      level,
      slot_num: level === 0 ? 0 : Number(slotMap[level]?.slot_num ?? 0),
      slot_spent: level === 0 ? 0 : Number(slotMap[level]?.slot_spent ?? 0),
      spell_items: items,
    });
  }

  return normalized;
};

export const normalizeDndBeyondCharacter = (character) => {
  if (!character) {
    return character;
  }

  const stats = Array.isArray(character.stats) ? character.stats : [];

  const strength = getStatValue(stats, 1, character.strength ?? 10);
  const dexterity = getStatValue(stats, 2, character.dexterity ?? 10);
  const constitution = getStatValue(stats, 3, character.constitution ?? 10);
  const intelligence = getStatValue(stats, 4, character.intelligence ?? 10);
  const wisdom = getStatValue(stats, 5, character.wisdom ?? 10);
  const charisma = getStatValue(stats, 6, character.charisma ?? 10);

  const level = Number(
    character.level ??
    (Array.isArray(character.classes) ? levelFromClasses(character.classes) : 0) ??
    0
  );

  const conModifier = Math.floor((constitution - 10) / 2);
  const baseHitPoints = Number(character.baseHitPoints ?? character.base_hit_points ?? 0);
  const maxHp = baseHitPoints + (level * conModifier);

  return {
    ...character,
    level: String(level || 1),
    actions: normalizeActions(character.actions),
    action_memo: character.action_memo ?? '',
    stats: {
      strength,
      dexterity,
      constitution,
      intelligence,
      wisdom,
      charisma,
    },
    spells: normalizeSpells(character.spells, character),
    hp: {
      value: Number(character.currentHitPoints ?? character.hp?.value ?? maxHp),
      max: Number(maxHp),
      temp: Number(character.temporaryHitPoints ?? character.hp?.temp ?? 0),
      hit_dice: Number(character.hitDice ?? character.hit_dice ?? 0),
      hit_dice_spent: Number(character.hitDiceUsed ?? character.hit_dice_spent ?? 0),
    },
    armor_class: {
      value: Number(character.armorClass ?? character.ac ?? character.armor_class?.value ?? 0),
    },
    initiative: Number(character.initiative ?? 0),
    speed: {
      walk: Number(character.speed ?? character.speed?.walk ?? 0),
    },
    inspiration: Boolean(character.inspiration),
    proficiency_bonus: Number(character.proficiencyBonus ?? character.proficiency_bonus ?? 0),
    saving_throws: {
      strength_save_checked: false,
      dexterity_save_checked: false,
      constitution_save_checked: false,
      intelligence_save_checked: false,
      wisdom_save_checked: false,
      charisma_save_checked: false,
      strength_save: 0,
      dexterity_save: 0,
      constitution_save: 0,
      intelligence_save: 0,
      wisdom_save: 0,
      charisma_save: 0,
    },
    skills: emptySkills(),
    passive_perception: Number(character.passivePerception ?? 0),
    proficiency: {
      text: character.proficiency?.text ?? '',
    },
    background: character.background ?? {
      type: '',
    },
  };
};
