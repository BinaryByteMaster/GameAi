import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
// Real game images from sources the publisher allows fan projects to use.
//
// League of Legends and Valorant are Riot Games titles. Riot's "Legal Jibber
// Jabber" policy (https://www.riotgames.com/en/legal) lets free fan projects
// use Riot's game assets as long as the site shows Riot's notice (see the
// footer on every page). League images come from Riot's own Data Dragon CDN;
// the Valorant agent portrait comes from valorant-api.com, a community mirror
// of the game's assets.
//
// Factorio: Wube's official press kit (https://factorio.com/presskit) says
// "You are welcome to use any of the assets, screenshots, and artwork, that
// you can find on our website", so the Factorio card uses an official screenshot.
//
// Activision (Call of Duty), Valve (Dota 2) and Coffee Stain (Satisfactory)
// have no policy that clearly covers this kind of site, so those games use
// original generated art. Mojang's usage guidelines allow screenshots you take
// yourself (with their disclaimer), but not their official art, so Minecraft
// also uses original art until you add your own screenshot.

export const DDRAGON = 'https://ddragon.leagueoflegends.com/cdn';
let version = '16.23.1';

// Item name -> Data Dragon item id (checked against Data Dragon 16.23.1).
const ITEM_IDS = {
  "Boots": '1001', "Giant's Belt": '1011', 'Cloak of Agility': '1018', 'Blasting Wand': '1026', 'Chain Vest': '1031', 'Pickaxe': '1037',
  'B. F. Sword': '1038', 'Dagger': '1042', 'Recurve Bow': '1043', 'Needlessly Large Rod': '1058', "Shurelya's Battlesong": '2065',
  "Seeker's Armguard": '2420', 'Unending Despair': '2502', 'Blackfire Torch': '2503', 'Kaenic Rookern': '2504', "Archangel's Staff": '3003',
  "Berserker's Greaves": '3006', "Sorcerer's Shoes": '3020', 'Guardian Angel': '3026', 'Infinity Edge': '3031', 'Last Whisper': '3035',
  "Lord Dominik's Regards": '3036', "Mejai's Soulstealer": '3041', 'Phage': '3044', 'Phantom Dancer': '3046', "Zeke's Convergence": '3050',
  "Sterak's Gage": '3053', 'Sheen': '3057', 'Spirit Visage': '3065', 'Sunfire Aegis': '3068', 'Black Cleaver': '3071', 'Bloodthirster': '3072',
  'Ravenous Hydra': '3074', 'Thornmail': '3075', 'Trinity Force': '3078', "Warmog's Armor": '3083', 'Heartsteel': '3084', "Runaan's Hurricane": '3085',
  'Zeal': '3086', 'Statikk Shiv': '3087', "Rabadon's Deathcap": '3089', "Wit's End": '3091', 'Rapid Firecannon': '3094', 'Lich Bane': '3100',
  "Banshee's Veil": '3102', 'Redemption': '3107', "Knight's Vow": '3109', 'Frozen Heart': '3110', "Nashor's Tooth": '3115',
  "Rylai's Crystal Scepter": '3116', 'Malignance': '3118', "Guinsoo's Rageblade": '3124', "Caulfield's Warhammer": '3133', 'Serrated Dirk': '3134',
  'Void Staff': '3135', 'Cryptbloom': '3137', 'Mercurial Scimitar': '3139', "Youmuu's Ghostblade": '3142', "Randuin's Omen": '3143',
  'Hextech Alternator': '3145', 'Maw of Malmortius': '3156', "Zhonya's Hourglass": '3157', 'Spear of Shojin': '3161', 'Morellonomicon': '3165',
  'Hullbreaker': '3181', 'Locket of the Iron Solari': '3190', "Mikael's Blessing": '3222', 'Ardent Censer': '3504', 'Essence Reaver': '3508',
  'Titanic Hydra': '3748', 'Lost Chapter': '3802', 'Edge of Night': '3814', 'Force of Nature': '4401', 'Horizon Focus': '4628', 'Cosmic Drive': '4629',
  'Blighting Jewel': '4630', 'Riftmaker': '4633', 'Shadowflame': '4645', 'Stormsurge': '4646', "Death's Dance": '6333', 'Sundered Sky': '6610',
  'Staff of Flowing Water': '6616', 'Moonstone Renewer': '6617', 'Echoes of Helia': '6620', 'Dawncore': '6621', "Liandry's Torment": '6653',
  "Luden's Companion": '6655', "Luden's Echo": '6655', 'Iceborn Gauntlet': '6662', "Jak'Sho, The Protean": '6665', 'Noonquiver': '6670',
  'Kraken Slayer': '6672', 'Navori Flickerblade': '6675', 'The Collector': '6676', 'Eclipse': '6692', "Serylda's Grudge": '6694', 'Hubris': '6697',
  'Profane Hydra': '6698', 'Abyssal Mask': '8020', 'Kircheis Shard': '2015', "Seraph's Embrace": '3040', 'Opportunity': '6701',
};

const baseName = (n) => n.replace(/ \(Arena \d+\)$/, '');
export const itemImage = (name) => { const id = ITEM_IDS[baseName(name)]; return id ? `${DDRAGON}/${version}/img/item/${id}.png` : null; };
export const championSplash = (champ, skin = 0) => `${DDRAGON}/img/champion/splash/${champ}_${skin}.jpg`;
export const championTile = (champ) => `${DDRAGON}/img/champion/tiles/${champ}_0.jpg`;
export const FACTORIO_SCREENSHOT = 'https://factorio.com/static/img/screenshots/screenshot-1.jpg';
export const VALORANT_JETT = 'https://media.valorant-api.com/agents/add6443a-41bd-e414-f6ad-e58d267f4e95/fullportrait.png';

// Apply image URLs to the mock data (mutates it).
export function applyImages(data) {
  const lol = data.games.find((g) => g.id === 'lol');
  if (lol) Object.assign(lol, { image: championSplash('Ahri'), imagePos: '72% 20%' });
  const fac = data.games.find((g) => g.id === 'factorio');
  if (fac) Object.assign(fac, { image: FACTORIO_SCREENSHOT, imagePos: '50% 40%' });
  const val = data.games.find((g) => g.id === 'valorant');
  if (val) Object.assign(val, { image: VALORANT_JETT, imageMode: 'overlay', imagePos: '50% 22%' });
  for (const it of data.items) {
    it.image = itemImage(it.name) || undefined;
    it.buildsFrom = it.buildsFrom.map(([n, c, ic]) => [n, c, ic, itemImage(n)]);
  }
  for (const list of [data.trendingBuilds, data.savedBuilds, data.recommendations]) {
    for (const b of list) if (b.scene === 'mage') Object.assign(b, { image: championSplash('Ahri'), imagePos: '70% 20%' });
  }
  data.ahriBuild.portrait = championTile('Ahri');
  applyPreviewImages(data);
}

// Local preview only: if public/img/preview/<game id>.jpg exists (images you
// supply yourself, kept out of git), use it for that game's cards. Replace them
// with licensed images before putting the site online.
const PREVIEW_DIR = fileURLToPath(new URL('../public/img/preview/', import.meta.url));
export function applyPreviewImages(data) {
  const has = (id) => existsSync(PREVIEW_DIR + id + '.jpg');
  const byId = {};
  for (const g of data.games) {
    if (!has(g.id)) continue;
    byId[g.id] = '/img/preview/' + g.id + '.jpg';
    Object.assign(g, { image: byId[g.id], imagePos: '50% 35%', imageMode: undefined });
  }
  for (const list of [data.trendingBuilds, data.savedBuilds, data.recommendations]) {
    for (const b of list) if (byId[b.game]) Object.assign(b, { image: byId[b.game], imagePos: '50% 35%' });
  }
}

// Use the newest Data Dragon version when the server can reach it.
export async function refreshVersion(data) {
  try {
    const res = await fetch('https://ddragon.leagueoflegends.com/api/versions.json', { signal: AbortSignal.timeout(4000) });
    const [latest] = await res.json();
    if (latest && latest !== version) { version = latest; applyImages(data); }
  } catch { /* offline: keep the pinned version */ }
}

export const RIOT_NOTICE = "GameAkashic AI was created under Riot Games' \"Legal Jibber Jabber\" policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project.";
