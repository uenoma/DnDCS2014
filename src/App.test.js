import { fireEvent, render, waitFor } from '@testing-library/react';
import App from './App';
import { convertExternalToAppFormat } from './importCharacter';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));

const source = {
  name: 'Test', level: 2, xp: 556, species_id: 1,
  species: { name: 'Human', speed: [{ speed_type: 'walk', distance: { value: 30, unit: 'feet' } }] },
  background: { name: 'Acolyte' },
  abilities: { strength: 16, dexterity: 9, constitution: 12, intelligence: 10, wisdom: 16, charisma: 10 },
  saving_throws: { wisdom: { proficient: true }, charisma: { proficient: true } },
  skills: Object.fromEntries(['history', 'insight', 'perception', 'persuasion', 'religion']
    .map(skill => [skill, { proficiency: true }])),
  proficiency_bonus: 2, hp_current: 15, hp_max: 13, hp_temp: 0,
  money: { gp: 46 }, bio: {}, image: { id: 1, name: 'portrait.png' },
  class_links: [{ class_id: 1, level: 2, class_: { name: 'Cleric', hit_die: 'd8', spellcasting: { ability: 'Wisdom' } } }],
  item_links: [{ equipped: true, item: { name: 'Chain Mail', armor_category: 'heavy', ac: { value: 16, max_dex_bonus: 0 } } }],
  item_modifiers: [{ equipped: true, modifiers: [{ others: ['ac'], relative_value: '2' }] }],
  item_actions: [
    { equipped: true, action: { name: 'Handaxe', rolls: [{ roll_type: 'to_hit', formula: '1d20 + #str + #pb' }] } },
    { equipped: true, action: { name: 'Warhammer', rolls: [
      { roll_type: 'to_hit', formula: '1d20 + #str + #pb' },
      { roll_type: 'damage', formula: '(1d8+#str)[bludgeoning]' },
    ] } },
  ],
  spell_links: [
    { spell: { name: 'Guidance', level: 0 }, known: true },
    { spell: { name: 'Cure Wounds', level: 1 }, known: true, prepared: true },
    { spell: { name: 'Thunderwave', level: 1 }, known: true, prepared: false },
  ],
  resource_links: [{ resource: { name: 'Level 1 Spell Slots' }, evaluated_max: 3, remaining: 0 }],
};
const beyondApiResponse = {
  success: true,
  data: {
    name: 'Lander',
    username: 'Player',
    currentXp: 926,
    alignmentId: 1,
    stats: [15, 9, 12, 10, 15, 10].map((value, index) => ({ id: index + 1, value })),
    bonusStats: [],
    overrideStats: [],
    modifiers: {
      race: [
        { type: 'bonus', subType: 'strength-score', value: 1 },
        { type: 'bonus', subType: 'wisdom-score', value: 1 },
        { type: 'proficiency', subType: 'perception' },
      ],
      class: [
        { type: 'proficiency', subType: 'wisdom-saving-throws' },
        { type: 'proficiency', subType: 'charisma-saving-throws' },
        { type: 'proficiency', subType: 'history' },
        { type: 'proficiency', subType: 'insight' },
      ],
      background: [{ type: 'proficiency', subType: 'religion' }],
    },
    classes: [{
      id: 1,
      level: 2,
      hitDiceUsed: 1,
      definition: {
        name: 'Cleric',
        hitDice: 8,
        spellCastingAbilityId: 5,
        spellRules: {
          multiClassSpellSlotDivisor: 1,
          levelSpellSlots: [[0], [2], [3]],
        },
      },
      classFeatures: [{
        definition: {
          name: 'Divine Domain',
          description: '<p>Tempest feature.</p><ul><li>Extra effect &amp; use.</li></ul>',
          requiredLevel: 1,
        },
      }],
    }],
    race: {
      baseRaceId: 1,
      baseName: 'Human',
      fullName: 'Variant Human',
      weightSpeeds: { normal: { walk: 30 } },
    },
    background: { definition: { name: 'Acolyte' } },
    baseHitPoints: 15,
    bonusHitPoints: null,
    overrideHitPoints: null,
    removedHitPoints: 1,
    temporaryHitPoints: 0,
    currencies: { cp: 0, sp: 0, gp: 46, ep: 0, pp: 0 },
    spellSlots: [{ level: 1, used: 1 }],
    classSpells: [{
      spells: [
        { definition: { name: 'Guidance', level: 0 }, prepared: false },
        { definition: { name: 'Cure Wounds', level: 1 }, prepared: true },
      ],
    }],
    inventory: [
      { equipped: true, quantity: 1, definition: { name: 'Chain Mail', filterType: 'Armor', armorClass: 16, armorTypeId: 3 } },
      { equipped: true, quantity: 1, definition: { name: 'Shield', filterType: 'Armor', armorClass: 2, armorTypeId: 4 } },
      {
        equipped: true,
        quantity: 1,
        definition: {
          name: 'Warhammer', filterType: 'Weapon', attackType: 1,
          damage: { diceString: '1d8' }, damageType: 'Bludgeoning', properties: [],
        },
      },
    ],
    traits: { personalityTraits: 'Optimistic', ideals: 'Power', bonds: 'Faith', flaws: 'Obsessive' },
    notes: { backstory: 'Acolyte story' },
    feats: [{ definition: { name: 'War Caster', description: '<p>Cast during combat.</p>' } }],
    deathSaves: { successCount: 1, failCount: 2 },
    inspiration: false,
    decorations: { avatarUrl: 'https://example.com/avatar.png' },
  },
};
const native = {
  ...convertExternalToAppFormat(source),
  player_name: 'Player', xp: '926', appearance: { value: '', image_url: 'https://example.com/portrait.png' },
};

test('converts external data into the sheet format using source values', () => {
  const data = convertExternalToAppFormat(source);
  expect(data.name).toBe(native.name);
  expect(data.stats).toEqual(native.stats);
  expect(data.saving_throws.wisdom_save).toBe('5');
  expect(data.saving_throws.dexterity_save).toBe('-1');
  expect(data.skills.insight).toBe('5');
  expect(data.skills.acrobatics).toBe('-1');
  expect(data.passive_perception).toBe('15');
  expect(data.armor_class.value).toBe('18');
  expect(data.hp).toMatchObject({ value: '15', max: '15', temp: '0' });
  expect(data.xp).toBe('556');
  expect(data.background.type).toBe('Acolyte');
  expect(data.coins.gp).toBe('46');
  expect(data.actions).toEqual(expect.arrayContaining([
    expect.objectContaining({ name: 'Warhammer', attack_bonus: '+5', damage_dice: '(1d8+3)[bludgeoning]' }),
  ]));
  expect(data.spell_modifier).toBe('+3');
  expect(data.spell_dc).toBe('13');
  expect(data.spell_attack).toBe('+5');
  expect(data.spells.map(level => level.spell_items.length)).toEqual([9, 14, 13, 13, 13, 10, 9, 9, 8, 8]);
  expect(data.spells[1]).toMatchObject({ slot_num: '3', slot_spent: '3' });
  expect(data.spells[1].spell_items).toEqual(expect.arrayContaining([
    { checked: true, spell_name: 'Cure Wounds' },
    { checked: false, spell_name: 'Thunderwave' },
  ]));
  expect(data.appearance.image_url).toBe('');
});

test('preserves native data and handles empty spells, expertise and zero values', () => {
  expect(convertExternalToAppFormat(native)).toBe(native);
  const data = convertExternalToAppFormat({
    ...source, spell_links: [], resource_links: [], ac_override: 0,
    skills: { perception: { expertise: true, bonus: 1 }, history: { half_proficient: true } },
    bio: { ideals: 'ideal' },
  });
  expect(data.armor_class.value).toBe('0');
  expect(data.skills.perception).toBe('8');
  expect(data.skills.history).toBe('1');
  expect(data.background.details).toEqual(['', 'ideal', '', '']);
  expect(data.spells[0].spell_items).toHaveLength(9);
  expect(data.spells[1].slot_num).toBe('');
});

test('rejects invalid external data and too many spells', () => {
  expect(() => convertExternalToAppFormat({ species_id: 1 })).toThrow();
  expect(() => convertExternalToAppFormat({ success: false, message: 'Character is private' }))
    .toThrow('Character is private');
  expect(() => convertExternalToAppFormat({ success: true })).toThrow('キャラクターデータがありません');
  const spell = source.spell_links.find(link => link.spell.level === 0);
  expect(() => convertExternalToAppFormat({ ...source, spell_links: Array(10).fill(spell) })).toThrow('枠数');
});

test('converts a D&D Beyond API response into the sheet format', () => {
  const data = convertExternalToAppFormat(beyondApiResponse);
  expect(data).toMatchObject({
    name: 'Lander',
    level: 'Cleric Lv2',
    alignment: 'Lawful Good',
    player_name: 'Player',
    species: 'Variant Human',
    xp: '926',
    proficiency_bonus: '+2',
    stats: { strength: '16', wisdom: '16' },
    saving_throws: { wisdom_save: '5', charisma_save: '2' },
    skills: { history: '2', insight: '5', perception: '5' },
    armor_class: { value: '18' },
    speed: { walk: '30ft' },
    hp: { value: '14', max: '17' },
    background: { type: 'Acolyte' },
    coins: { gp: '46' },
    spell_class: 'Cleric',
    spell_modifier: '+3',
    spell_dc: '13',
    spell_attack: '+5',
    appearance: { image_url: 'https://example.com/avatar.png' },
    death_saves: { successes: [true, false, false], failures: [true, true, false] },
  });
  expect(data.actions[0]).toEqual({
    name: 'Warhammer',
    attack_bonus: '+5',
    damage_dice: '1d8+3 Bludgeoning',
  });
  expect(data.spells[1]).toMatchObject({
    slot_num: '3',
    slot_spent: '1',
    spell_items: expect.arrayContaining([
      { checked: true, spell_name: 'Cure Wounds' },
    ]),
  });
  expect(data.spells[2].slot_num).toBe('');
  expect(data.hp.max).toBe('17');
  expect(data.hp.value).toBe('14');
  expect(data.class_features[0]).toContain('Divine Domain');
  expect(data.class_features[0]).toContain('Tempest feature.');
  expect(data.class_features[0]).toContain('Extra effect & use.');
  expect(data.class_features[0]).toContain('War Caster');
  expect(data.class_features[0]).toContain('Cast during combat.');
});

test('imports descriptions from external feature and feat links', () => {
  const data = convertExternalToAppFormat({
    ...source,
    trait_links: [{ trait: { name: 'Feature', description: 'Feature details.' } }],
    feat_links: [{ feat: { name: 'Feat', description: '<p>Feat details &amp; effects.</p>' } }],
  });
  expect(data.class_features[0]).toBe(
    'Feature\nFeature details.\n\nFeat\nFeat details & effects.'
  );
});

test('imports both formats, clears old fields, and exports the external data', async () => {
  const { container } = render(<App />);
  const input = container.querySelector('input[type="file"]');
  const upload = data => fireEvent.change(input, {
    target: { files: [new File([JSON.stringify(data)], 'character.json', { type: 'application/json' })] },
  });
  upload(native);
  await waitFor(() => expect(document.getElementById('BasicInfoPlayerName').value).toBe('Player'));
  upload(source);
  await waitFor(() => expect(document.getElementById('BasicInfoXP').value).toBe('556'));
  expect(document.getElementById('BasicInfoPlayerName').value).toBe('');
  expect(document.getElementById('ImageUrl').value).toBe('');
  expect(document.getElementById('ArmorClassValue').value).toBe('18');
  expect(document.getElementById('spell_name1_0').value).toBe('Cure Wounds');
  const createObjectURL = jest.fn(() => 'blob:test');
  const revokeObjectURL = jest.fn();
  URL.createObjectURL = createObjectURL;
  URL.revokeObjectURL = revokeObjectURL;
  const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  const BlobClass = window.Blob;
  const blob = jest.spyOn(window, 'Blob').mockImplementation((parts, options) => new BlobClass(parts, options));
  fireEvent.click(Array.from(container.querySelectorAll('button')).find(button => button.textContent === 'JSON出力'));
  expect(createObjectURL).toHaveBeenCalledTimes(1);
  const exported = JSON.parse(blob.mock.calls[0][0][0]);
  expect(exported.xp).toBe('556');
  expect(exported.spells[1].spell_items).toHaveLength(14);
  expect(exported.actions[1].attack_bonus).toBe('+5');
  blob.mockRestore();
  click.mockRestore();

  upload(beyondApiResponse);
  await waitFor(() => expect(document.getElementById('Sheet1Name').value).toBe('Lander'));
  expect(document.getElementById('BasicInfoPlayerName').value).toBe('Player');
  expect(document.getElementById('ArmorClassValue').value).toBe('18');
  expect(document.getElementById('spell_name1_0').value).toBe('Cure Wounds');
});

test('reports invalid JSON without replacing the current character', async () => {
  const alert = jest.spyOn(window, 'alert').mockImplementation(() => {});
  const error = jest.spyOn(console, 'error').mockImplementation(() => {});
  const { container } = render(<App />);
  const input = container.querySelector('input[type="file"]');
  document.getElementById('Sheet1Name').value = 'Existing';
  fireEvent.change(input, {
    target: { files: [new File(['{'], 'invalid.json', { type: 'application/json' })] },
  });
  await waitFor(() => expect(alert).toHaveBeenCalledWith(expect.stringContaining('読み込みに失敗')));
  expect(document.getElementById('Sheet1Name').value).toBe('Existing');
  alert.mockRestore();
  error.mockRestore();
});
