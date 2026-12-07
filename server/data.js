// Mock data that powers the site until live game data sources are connected.
// Game names, champions and items are referenced by name only. Artwork is
// generated in the browser (see public/js/art.js); drop your own licensed
// images into public/img and set the `image` field to use them instead.

export const games = [
  { id: 'lol', name: 'League of Legends', short: 'LoL', genre: 'MOBA', studio: 'Riot Games', players: '12.5M+', version: 'Patch 14.24',
    platforms: ['windows', 'apple'], tags: ['hot'], hue: 268, glyph: 'L', scene: 'mage',
    description: 'A competitive 5v5 MOBA with a diverse roster of champions, deep strategy and ever-changing meta.' },
  { id: 'cod', name: 'Call of Duty', short: 'CoD', genre: 'FPS', studio: 'Activision', players: '100M+', version: 'Season 6',
    platforms: ['windows', 'playstation', 'xbox'], hue: 210, glyph: 'COD', scene: 'soldier',
    description: 'A fast-paced shooter franchise with a wide range of weapons, attachments and loadout customization.' },
  { id: 'minecraft', name: 'Minecraft', short: 'Minecraft', genre: 'Sandbox', studio: 'Mojang Studios', players: '300M+', version: '1.21.4',
    platforms: ['windows', 'apple', 'xbox', 'switch'], hue: 120, glyph: 'M', scene: 'blocks',
    description: 'A creative sandbox game for building, exploring and automating anything you can imagine.' },
  { id: 'valorant', name: 'Valorant', short: 'Valorant', genre: 'Tactical FPS', category: 'FPS', studio: 'Riot Games', players: '25M+', version: 'Patch 10.08',
    platforms: ['windows'], tags: ['hot'], hue: 352, glyph: 'V', scene: 'agent',
    description: 'A 5v5 tactical shooter with unique agents, abilities and precise gunplay.' },
  { id: 'dota2', name: 'Dota 2', short: 'Dota 2', genre: 'MOBA', studio: 'Valve', players: '20M+', version: 'Patch 7.37',
    platforms: ['windows', 'steam'], hue: 8, glyph: 'D', scene: 'warrior',
    description: 'A complex and strategic MOBA with a massive hero pool, item combinations and high skill depth.' },
  { id: 'factorio', name: 'Factorio', short: 'Factorio', genre: 'Automation', studio: 'Wube Software', players: '4M+', version: 'v2.0',
    platforms: ['windows', 'steam'], hue: 32, glyph: 'F', scene: 'factory',
    description: 'Build, automate and scale massive factories with deep logistics and production systems.' },
  { id: 'satisfactory', name: 'Satisfactory', short: 'Satisfactory', genre: 'Automation', studio: 'Coffee Stain Studios', players: '5M+', version: 'v1.0',
    platforms: ['windows'], hue: 200, glyph: 'S', scene: 'alienfactory',
    description: 'A first-person factory builder focused on exploration, resource processing and large-scale production.' },
];

// League of Legends items (Patch 14.23)
const lolItems = [
  { id: 'infinity-edge', name: 'Infinity Edge', cost: 3400, tier: 'Legendary', role: 'Marksman', icon: 'sword', hue: 42,
    stats: [['ad', '+70 Attack Damage'], ['crit', '+25% Crit Chance'], ['critdmg', '+40% Crit Damage']],
    unique: { name: 'Perfection', text: 'Increases your critical strike damage by 40%, for a total of 215% (up from 175%).' },
    buildsFrom: [['B. F. Sword', 1300, 'sword'], ['Pickaxe', 875, 'pickaxe'], ['Cloak of Agility', 600, 'cloak']], tags: ['Damage'] },
  { id: 'kraken-slayer', name: 'Kraken Slayer', cost: 3100, tier: 'Legendary', role: 'Marksman', icon: 'harpoon', hue: 200,
    stats: [['ad', '+40 Attack Damage'], ['as', '+30% Attack Speed'], ['ms', '+7% Move Speed']],
    unique: { name: 'Bring It Down', text: 'Every third attack deals bonus physical damage on-hit.' },
    buildsFrom: [['Noonquiver', 1300, 'bow'], ['Recurve Bow', 700, 'bow'], ['Cloak of Agility', 600, 'cloak']], tags: ['Damage'] },
  { id: 'the-collector', name: 'The Collector', cost: 3200, tier: 'Legendary', role: 'Marksman', icon: 'gun', hue: 170,
    stats: [['ad', '+60 Attack Damage'], ['crit', '+20% Crit Chance'], ['leth', '+18 Lethality']],
    unique: { name: 'Death', text: 'Damage that would leave an enemy champion below 5% health executes them.' },
    buildsFrom: [['Serrated Dirk', 1100, 'dagger'], ['Pickaxe', 875, 'pickaxe'], ['Cloak of Agility', 600, 'cloak']], tags: ['Damage'] },
  { id: 'lord-dominiks-regards', name: "Lord Dominik's Regards", cost: 3000, tier: 'Legendary', role: 'Marksman', icon: 'greatsword', hue: 330,
    stats: [['ad', '+40 Attack Damage'], ['pen', '+30% Armor Pen'], ['crit', '+25% Crit Chance']],
    unique: { name: 'Giant Slayer', text: 'Deal bonus physical damage against champions with more maximum health than you.' },
    buildsFrom: [['Last Whisper', 1450, 'sword'], ['Cloak of Agility', 600, 'cloak']], tags: ['Damage'] },
  { id: 'deaths-dance', name: "Death's Dance", cost: 3300, tier: 'Legendary', role: 'Fighter', icon: 'blade', hue: 14,
    stats: [['ad', '+55 Attack Damage'], ['ah', '+15 Ability Haste'], ['armor', '+50 Armor']],
    unique: { name: 'Ignore Pain', text: 'Part of the damage you take is dealt to you over time instead.' },
    buildsFrom: [['Pickaxe', 875, 'pickaxe'], ['Chain Vest', 800, 'shield'], ['Caulfield\'s Warhammer', 1100, 'hammer']], tags: ['Damage', 'Defense'] },
  { id: 'steraks-gage', name: "Sterak's Gage", cost: 3000, tier: 'Legendary', role: 'Fighter', icon: 'gauntlet', hue: 0,
    stats: [['hp', '+400 Health'], ['ad', '+50 Attack Damage'], ['shield', 'Lifeline Shield']],
    unique: { name: 'Lifeline', text: 'Taking damage that would drop you low grants a decaying shield.' },
    buildsFrom: [['Giant\'s Belt', 900, 'belt'], ['Jaurim\'s Fist', 1200, 'gauntlet']], tags: ['Defense'] },
  { id: 'trinity-force', name: 'Trinity Force', cost: 3333, tier: 'Mythic', role: 'Fighter', icon: 'triforce', hue: 48,
    stats: [['ad', '+45 Attack Damage'], ['as', '+33% Attack Speed'], ['hp', '+300 Health']],
    unique: { name: 'Spellblade', text: 'After using an ability, your next attack deals bonus damage.' },
    buildsFrom: [['Sheen', 900, 'orb'], ['Phage', 1100, 'hammer'], ['Stinger', 1100, 'dagger']], tags: ['Damage'] },
  { id: 'black-cleaver', name: 'Black Cleaver', cost: 3000, tier: 'Legendary', role: 'Fighter', icon: 'axe', hue: 350,
    stats: [['ad', '+55 Attack Damage'], ['hp', '+400 Health'], ['ah', '+30 Ability Haste']],
    unique: { name: 'Carve', text: 'Dealing physical damage to a champion reduces their armor, stacking.' },
    buildsFrom: [['Phage', 1100, 'hammer'], ['Caulfield\'s Warhammer', 1100, 'hammer']], tags: ['Damage'] },
  { id: 'essence-reaver', name: 'Essence Reaver', cost: 3200, tier: 'Legendary', role: 'Marksman', icon: 'scythe', hue: 190,
    stats: [['ad', '+60 Attack Damage'], ['ah', '+20 Ability Haste'], ['crit', '+25% Crit Chance']],
    unique: { name: 'Essence Drain', text: 'After using an ability, your next attack restores mana.' },
    buildsFrom: [['Sheen', 900, 'orb'], ['B. F. Sword', 1300, 'sword']], tags: ['Damage'] },
  { id: 'rapid-firecannon', name: 'Rapid Firecannon', cost: 2600, tier: 'Epic', role: 'Marksman', icon: 'cannon', hue: 6,
    stats: [['ad', '+30 Attack Damage'], ['as', '+30% Attack Speed'], ['crit', '+20% Crit Chance']],
    unique: { name: 'Sharpshooter', text: 'Energized attacks gain bonus range and magic damage.' },
    buildsFrom: [['Kircheis Shard', 700, 'dagger'], ['Cloak of Agility', 600, 'cloak']], tags: ['Damage'] },
  { id: 'berserkers-greaves', name: "Berserker's Greaves", cost: 1100, tier: 'Epic', role: 'Marksman', icon: 'boots', hue: 28,
    stats: [['as', '+35% Attack Speed'], ['ms', '+45 Move Speed']],
    unique: { name: 'Swiftness', text: 'Boots: permanently increases movement speed.' },
    buildsFrom: [['Boots', 300, 'boots'], ['Dagger', 300, 'dagger']], tags: ['Movement'] },
  { id: 'phantom-dancer', name: 'Phantom Dancer', cost: 2800, tier: 'Legendary', role: 'Marksman', icon: 'spirit', hue: 175,
    stats: [['as', '+60% Attack Speed'], ['crit', '+25% Crit Chance'], ['ms', '+12% Move Speed']],
    unique: { name: 'Spectral Waltz', text: 'Attacking a champion grants ghosting and bonus movement speed.' },
    buildsFrom: [['Zeal', 1050, 'dagger'], ['Dagger', 300, 'dagger']], tags: ['Damage'] },
  { id: 'ludens-companion', name: "Luden's Companion", cost: 2900, tier: 'Legendary', role: 'Mage', icon: 'orb', hue: 215,
    stats: [['ap', '+95 Ability Power'], ['ah', '+20 Ability Haste'], ['mana', '+600 Mana']],
    unique: { name: 'Fire', text: 'Damaging abilities fire bonus shots at the target and nearby enemies.' },
    buildsFrom: [['Lost Chapter', 1200, 'book'], ['Blasting Wand', 850, 'wand']], tags: ['Magic'] },
  { id: 'shadowflame', name: 'Shadowflame', cost: 3200, tier: 'Legendary', role: 'Mage', icon: 'flame', hue: 280,
    stats: [['ap', '+110 Ability Power'], ['pen', '+15 Magic Pen']],
    unique: { name: 'Cinderbloom', text: 'Magic and true damage crit against low-health champions.' },
    buildsFrom: [['Needlessly Large Rod', 1200, 'wand'], ['Hextech Alternator', 1100, 'orb']], tags: ['Magic'] },
  { id: 'rabadons-deathcap', name: "Rabadon's Deathcap", cost: 3600, tier: 'Legendary', role: 'Mage', icon: 'hat', hue: 330,
    stats: [['ap', '+130 Ability Power']],
    unique: { name: 'Magical Opus', text: 'Increases your total ability power by 30%.' },
    buildsFrom: [['Needlessly Large Rod', 1200, 'wand'], ['Needlessly Large Rod', 1200, 'wand']], tags: ['Magic'] },
  { id: 'void-staff', name: 'Void Staff', cost: 3000, tier: 'Legendary', role: 'Mage', icon: 'staff', hue: 255,
    stats: [['ap', '+95 Ability Power'], ['pen', '+40% Magic Pen']],
    unique: { name: 'Dissolve', text: 'Grants 40% magic penetration.' },
    buildsFrom: [['Blighting Jewel', 1250, 'orb'], ['Blasting Wand', 850, 'wand']], tags: ['Magic'] },
  { id: 'zhonyas-hourglass', name: "Zhonya's Hourglass", cost: 3250, tier: 'Legendary', role: 'Mage', icon: 'hourglass', hue: 45,
    stats: [['ap', '+105 Ability Power'], ['armor', '+50 Armor'], ['ah', '+15 Ability Haste']],
    unique: { name: 'Time Stop', text: 'Active: become invulnerable and untargetable for 2.5 seconds.' },
    buildsFrom: [['Seeker\'s Armguard', 1600, 'shield'], ['Stopwatch', 750, 'hourglass']], tags: ['Magic', 'Defense'] },
  { id: 'sorcerers-shoes', name: "Sorcerer's Shoes", cost: 1100, tier: 'Epic', role: 'Mage', icon: 'boots', hue: 240,
    stats: [['pen', '+12 Magic Pen'], ['ms', '+45 Move Speed']],
    unique: { name: 'Swiftness', text: 'Boots: permanently increases movement speed.' },
    buildsFrom: [['Boots', 300, 'boots']], tags: ['Magic', 'Movement'] },
];

// Generate filler LoL items so pagination matches "168 items / 17 pages".
const fillerNames = ['Bloodthirster', 'Guardian Angel', 'Mercurial Scimitar', 'Navori Flickerblade', 'Statikk Shiv', 'Runaan\'s Hurricane',
  'Wit\'s End', 'Blade of the Ruined King', 'Guinsoo\'s Rageblade', 'Youmuu\'s Ghostblade', 'Edge of Night', 'Serylda\'s Grudge',
  'Maw of Malmortius', 'Ravenous Hydra', 'Titanic Hydra', 'Spear of Shojin', 'Eclipse', 'Hubris', 'Opportunity', 'Profane Hydra',
  'Sundered Sky', 'Hullbreaker', 'Iceborn Gauntlet', 'Sunfire Aegis', 'Thornmail', 'Randuin\'s Omen', 'Frozen Heart', 'Force of Nature',
  'Spirit Visage', 'Warmog\'s Armor', 'Kaenic Rookern', 'Abyssal Mask', 'Jak\'Sho, The Protean', 'Heartsteel', 'Unending Despair',
  'Liandry\'s Torment', 'Rylai\'s Crystal Scepter', 'Morellonomicon', 'Cosmic Drive', 'Lich Bane', 'Nashor\'s Tooth', 'Riftmaker',
  'Stormsurge', 'Malignance', 'Horizon Focus', 'Archangel\'s Staff', 'Seraph\'s Embrace', 'Banshee\'s Veil', 'Mejai\'s Soulstealer',
  'Blackfire Torch', 'Cryptbloom', 'Moonstone Renewer', 'Redemption', 'Mikael\'s Blessing', 'Locket of the Iron Solari', 'Knight\'s Vow',
  'Zeke\'s Convergence', 'Shurelya\'s Battlesong', 'Staff of Flowing Water', 'Ardent Censer', 'Echoes of Helia', 'Dawncore'];
const icons = ['sword', 'axe', 'orb', 'staff', 'shield', 'blade', 'flame', 'hammer', 'spirit', 'bow', 'gauntlet', 'book'];
const statPool = { Marksman: [['ad', '+50 Attack Damage'], ['as', '+25% Attack Speed'], ['crit', '+25% Crit Chance']],
  Fighter: [['ad', '+45 Attack Damage'], ['hp', '+350 Health'], ['ah', '+20 Ability Haste']],
  Tank: [['hp', '+450 Health'], ['armor', '+45 Armor'], ['mr', '+45 Magic Resist']],
  Mage: [['ap', '+90 Ability Power'], ['ah', '+15 Ability Haste'], ['mana', '+500 Mana']],
  Support: [['ap', '+45 Ability Power'], ['ah', '+20 Ability Haste'], ['regen', '+100% Mana Regen']] };
const roles = Object.keys(statPool);
let seq = 0;
while (lolItems.length < 168) {
  const base = fillerNames[seq % fillerNames.length];
  const round = Math.floor(seq / fillerNames.length);
  const role = roles[seq % roles.length];
  const tier = seq % 9 === 0 ? 'Mythic' : seq % 4 === 0 ? 'Epic' : 'Legendary';
  lolItems.push({
    id: base.toLowerCase().replace(/[^a-z0-9]+/g, '-') + (round ? `-${round + 1}` : ''),
    name: round ? `${base} (Arena ${round + 1})` : base,
    cost: tier === 'Epic' ? 1100 + (seq % 7) * 200 : 2600 + (seq % 9) * 100,
    tier, role, icon: icons[seq % icons.length], hue: (seq * 47) % 360,
    stats: statPool[role],
    unique: { name: 'Passive', text: 'Details for this item will appear once live data is connected.' },
    buildsFrom: [['Component', 1100, 'orb'], ['Component', 900, 'dagger']], tags: [role === 'Mage' ? 'Magic' : role === 'Tank' ? 'Defense' : 'Damage'],
  });
  seq++;
}
lolItems.forEach((it, i) => { it.game = 'lol'; it.popularity = 1000 - i; it.patch = '14.23'; });

export const items = lolItems;

export const trendingBuilds = [
  { id: 'ahri-burst', game: 'lol', title: 'Ahri – Burst Mage (Patch 14.24)', winRate: '92% WR', views: '12.4K', viewIcon: 'crown', scene: 'mage', hue: 268,
    items: ['ludens-companion', 'shadowflame', 'zhonyas-hourglass', 'rabadons-deathcap', 'void-staff'] },
  { id: 'mcw-low-recoil', game: 'cod', title: 'MCW – Low Recoil Control', winRate: '88% WR', views: '8.7K', viewIcon: 'eye', scene: 'rifle', hue: 210,
    items: ['optic', 'barrel', 'muzzle', 'stock', 'grip'] },
  { id: 'iron-farm-v3', game: 'minecraft', title: 'Iron Farm v3.2 (1.21+)', winRate: '4.2M', winIcon: 'eye', views: '9.8', viewIcon: 'star', scene: 'blocks', hue: 120,
    items: ['block', 'hopper', 'chest', 'poppy', 'crate'] },
];

export const patches = [
  { game: 'lol', title: 'League of Legends – Patch 14.24', text: 'Item & champion balance changes.', badge: 'New', ago: '2h ago' },
  { game: 'cod', title: 'Call of Duty – Season 6', text: 'Weapon tuning and new attachments.', badge: 'New', ago: '5h ago' },
  { game: 'minecraft', title: 'Minecraft – 1.21.4', text: 'Bug fixes and performance improvements.', badge: 'Update', ago: '1d ago' },
  { game: 'valorant', title: 'Valorant – Patch 9.10', text: 'Agent balance and map adjustments.', badge: 'Update', ago: '2d ago' },
];

export const progress = {
  stats: [
    { icon: 'gamepad', value: '24', label: 'Builds Created' },
    { icon: 'flask', value: '18', label: 'Simulations' },
    { icon: 'bars', value: '+32%', label: 'Avg. Performance' },
    { icon: 'star', value: '12', label: 'Builds Saved' },
  ],
  chart: { labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'], values: [22, 38, 42, 58, 68, 82], highlight: '+32%' },
};

export const savedBuilds = [
  { id: 'ahri-my', title: 'Ahri – My Build', game: 'lol', scene: 'mage', hue: 268 },
  { id: 'ar-flex', title: 'AR Flex Loadout', game: 'cod', scene: 'soldier', hue: 210 },
  { id: 'gold-farm', title: 'Auto Gold Farm', game: 'minecraft', scene: 'blocks', hue: 120 },
];

export const recommendations = [
  { title: 'Optimize Your Ahri Build', text: 'Increase burst by 18% with the new item meta.', scene: 'mage', hue: 268, href: '/ask?q=Optimize%20my%20Ahri%20build' },
  { title: 'Try This MC Auto Farm', text: 'A more efficient iron farm for 1.21+.', scene: 'blocks', hue: 120, href: '/ask?q=Best%20iron%20farm%20for%20Minecraft%201.21' },
  { title: 'Meta Loadout for Season 6', text: 'The most stable and versatile AR build.', scene: 'rifle', hue: 210, href: '/ask?q=Best%20AR%20loadout%20Call%20of%20Duty%20Season%206' },
];

export const ahriBuild = {
  title: 'Ahri – Recommended Build (Patch 14.23)',
  tags: [['crown', 'Mid Lane'], ['bolt', 'Burst Damage'], ['bars', 'Carry Potential']],
  core: ['ludens-companion', 'sorcerers-shoes', 'shadowflame', 'rabadons-deathcap', 'void-staff', 'zhonyas-hourglass'],
  why: ['High burst to delete squishies.', 'Strong wave clear and lane control.', 'Scales well into mid-late game.', "Zhonya's adds survivability for team fights."],
  stats: [['wand', 'Ability Power', '+645'], ['hourglass', 'Ability Haste', '+45'], ['pen', 'Magic Pen', '38%'], ['heart', 'Health', '+350']],
  alternatives: [
    { name: 'Poke / Safe Lane', items: ['ludens-companion', 'sorcerers-shoes', 'zhonyas-hourglass', 'shadowflame', 'void-staff'] },
    { name: 'All-in Assassin', items: ['shadowflame', 'sorcerers-shoes', 'rabadons-deathcap', 'void-staff', 'zhonyas-hourglass'] },
  ],
  sources: [['R', 'Riot Games Patch 14.23', 'https://www.leagueoflegends.com/en-us/news/tags/patch-notes/'], ['U', 'U.GG – Ahri Build', 'https://u.gg/lol/champions/ahri/build'], ['bars', 'lolalytics.com – Stats', 'https://lolalytics.com/lol/ahri/build/']],
};

export const champions = { lol: ['Ahri', 'Jinx', 'Yasuo', 'Lux', 'Thresh', 'Lee Sin'], valorant: ['Jett', 'Sage', 'Reyna'], dota2: ['Invoker', 'Pudge', 'Axe'] };
export const topics = ['Build & Strategy', 'Counters & Matchups', 'Patch Notes', 'Mechanics', 'Farming & Automation'];
