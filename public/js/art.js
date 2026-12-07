// Original generated artwork (SVG). No official logos, champion art or item
// images are used. To use your own licensed images instead, give a game,
// build or item an `image` field (e.g. "/img/games/lol.jpg").

let uid = 0;
const id = (p) => `${p}${++uid}`;
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

export function brandMark(size = 56) {
  const g = id('bm');
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true" class="brandmark">
  <defs><radialGradient id="${g}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#9ff3ff"/><stop offset=".45" stop-color="#2f9bff"/><stop offset="1" stop-color="#1b2a8f"/></radialGradient></defs>
  <g fill="none" stroke="#5fd8ff" stroke-width="1.6" stroke-linecap="round" opacity=".9">
    <path d="M32 4v6M32 54v6M4 32h6M54 32h6M12 12l4 4M48 48l4 4M52 12l-4 4M16 48l-4 4"/>
    <circle cx="32" cy="32" r="24" stroke-dasharray="3 4" opacity=".55"/>
  </g>
  <path d="M6 33c7-10 16-15 26-15s19 5 26 15c-7 10-16 15-26 15S13 43 6 33z" fill="#081a44" stroke="#7ce6ff" stroke-width="2"/>
  <circle cx="32" cy="33" r="10" fill="url(#${g})"/><circle cx="32" cy="33" r="4" fill="#04102c"/><circle cx="35" cy="30" r="2" fill="#e8fbff"/>
  </svg>`;
}

export function gameBadge(game, size = 28) {
  if (!game) return '';
  const h = game.hue ?? 220;
  const g = id('gb');
  const txt = game.glyph || game.name[0];
  const fs = txt.length > 2 ? 11 : txt.length > 1 ? 14 : 18;
  return `<svg class="gbadge" width="${size}" height="${size}" viewBox="0 0 32 32" aria-label="${game.name}">
  <defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hsl(h, 85, 62)}"/><stop offset="1" stop-color="${hsl(h + 25, 80, 34)}"/></linearGradient></defs>
  <path d="M16 1l13 7.5v15L16 31 3 23.5v-15z" fill="url(#${g})" stroke="${hsl(h, 90, 80, .8)}" stroke-width="1"/>
  <text x="16" y="${16 + fs * 0.36}" text-anchor="middle" font-family="Rajdhani,Segoe UI,sans-serif" font-weight="800" font-size="${fs}" fill="#fff">${txt}</text></svg>`;
}

// ---------- Scenes for game cards / build thumbnails ----------
function sky(h, g) {
  return `<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hsl(h, 70, 22)}"/><stop offset=".6" stop-color="${hsl(h + 20, 60, 12)}"/><stop offset="1" stop-color="#050b1a"/></linearGradient>
  <radialGradient id="${g}r" cx=".7" cy=".3" r=".6"><stop offset="0" stop-color="${hsl(h, 95, 65, .65)}"/><stop offset="1" stop-color="${hsl(h, 95, 50, 0)}"/></radialGradient></defs>
  <rect width="400" height="240" fill="url(#${g})"/><rect width="400" height="240" fill="url(#${g}r)"/>`;
}
const stars = (n, h) => Array.from({ length: n }, (_, i) => `<circle cx="${(i * 97) % 400}" cy="${(i * 53) % 140}" r="${(i % 3) * 0.5 + 0.5}" fill="${hsl(h, 90, 85, .7)}"/>`).join('');
const mountains = (h, y = 170) => `<path d="M0 ${y}l60-50 40 30 70-70 60 60 50-40 60 50 60-30v120H0z" fill="${hsl(h, 50, 10)}" opacity=".9"/>
  <path d="M0 ${y + 30}l80-30 60 25 70-40 80 45 60-25 50 20v60H0z" fill="${hsl(h, 55, 6)}"/>`;

const SCENES = {
  mage: (h) => `${stars(30, h)}${mountains(h)}
    <circle cx="140" cy="120" r="34" fill="${hsl(h - 60, 100, 60, .35)}"/><circle cx="140" cy="120" r="18" fill="${hsl(h - 60, 100, 75, .9)}"/>
    <path d="M250 240c-10-60 0-120 40-150 20-15 50-15 70 5 20 25 10 70 0 100-5 20 5 35 15 45z" fill="${hsl(h, 60, 30)}"/>
    <path d="M285 70c15-20 40-25 60-10l10-30 6 34c10 10 12 25 6 38-12-10-30-14-50-12-15 2-30-6-32-20z" fill="${hsl(h + 30, 70, 45)}"/>
    <circle cx="315" cy="105" r="26" fill="${hsl(25, 50, 72)}"/><path d="M290 95c10-25 45-30 55-5-15-8-35-8-55 5z" fill="${hsl(h + 30, 70, 40)}"/>
    <circle cx="305" cy="106" r="2.5" fill="${hsl(195, 100, 70)}"/><circle cx="325" cy="106" r="2.5" fill="${hsl(195, 100, 70)}"/>
    <path d="M300 60l-8-26 18 20zM340 60l12-24-4 28z" fill="${hsl(h + 30, 70, 45)}"/>`,
  soldier: (h) => `<rect width="400" height="240" fill="url(#cod_haze)"/>
    <defs><linearGradient id="cod_haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2a44"/><stop offset=".55" stop-color="#3b4a5e"/><stop offset=".8" stop-color="#c46a2a"/><stop offset="1" stop-color="#2a1a12"/></linearGradient>
    <radialGradient id="cod_glow" cx=".25" cy=".75" r=".5"><stop offset="0" stop-color="#ff9a3a" stop-opacity=".7"/><stop offset="1" stop-color="#ff9a3a" stop-opacity="0"/></radialGradient></defs>
    <rect width="400" height="240" fill="url(#cod_glow)"/>
    <g fill="#0e1520" opacity=".95"><path d="M0 200V160h18v-20h14v28h10v-40h22v30h12v-12h16v36h14v-50h8l6-10 6 10v50h16v-24h20v34h12V150h18v50z"/></g>
    <g fill="#1d2735" opacity=".8"><ellipse cx="70" cy="150" rx="60" ry="22"/><ellipse cx="110" cy="128" rx="40" ry="20"/><ellipse cx="60" cy="118" rx="30" ry="16"/></g>
    <g fill="#0b111a"><path d="M40 52h46l8-4h22v4l-22 6H86l-6 6H60l4-6H40z"/><path d="M58 46h50" stroke="#0b111a" stroke-width="2"/><path d="M118 44l2 14" stroke="#0b111a" stroke-width="2"/>
      <path d="M150 30h34l6-3h16v3l-16 4h-12l-4 4h-14l3-4h-13z" opacity=".8"/><path d="M162 26h38" stroke="#0b111a" stroke-width="1.5"/></g>
    <path d="M200 240c-4-44 12-80 52-96 14-6 30-8 44-6 34 6 56 34 60 102z" fill="#283444"/>
    <path d="M230 160l40-8 30 6 24 24-90 10z" fill="#1d2633"/>
    <path d="M300 168l26 8 6 64h-22z" fill="#1a222d"/>
    <path d="M252 96c0-26 18-42 42-42s42 16 42 42v14h-84z" fill="#3a4656"/>
    <path d="M246 104h96v8h-96z" fill="#2a3442"/>
    <path d="M256 112h76v34c-8 14-22 22-38 22s-30-8-38-22z" fill="#1b232e"/>
    <path d="M262 118h64v14h-64z" fill="#0a0f16"/><circle cx="280" cy="125" r="6" fill="${hsl(h - 170, 95, 60)}" opacity=".9"/><circle cx="308" cy="125" r="6" fill="${hsl(h - 170, 95, 60)}" opacity=".9"/>
    <path d="M266 140h56l-6 16h-44z" fill="#d9dee6" opacity=".25"/>
    <path d="M150 196l150-44 8 10-150 46z" fill="#121922"/><path d="M196 190l18-6 4 18-18 6z" fill="#0c1218"/><path d="M286 156l30-8 2 8-30 8z" fill="#222c38"/>
    <g fill="#ffb060" opacity=".7"><circle cx="60" cy="210" r="1.5"/><circle cx="120" cy="190" r="1"/><circle cx="90" cy="176" r="1.2"/><circle cx="170" cy="214" r="1"/></g>`,
  blocks: (h) => `<defs><linearGradient id="mc_sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f7fd8"/><stop offset="1" stop-color="#9fd0ff"/></linearGradient></defs>
    <rect width="400" height="240" fill="url(#mc_sky)"/>
    <rect x="300" y="22" width="34" height="34" fill="#fff3b0"/><rect x="306" y="28" width="22" height="22" fill="#ffe46a"/>
    <g fill="#fff" opacity=".9"><rect x="30" y="30" width="60" height="12"/><rect x="42" y="22" width="30" height="10"/><rect x="170" y="44" width="70" height="12"/><rect x="186" y="36" width="34" height="10"/></g>
    <g>${Array.from({ length: 20 }, (_, i) => { const y = 150 + [0, 10, 10, 20, 0, -10, -10, 0, 10, 20, 20, 10, 0, 0, 10, 0, -10, 0, 10, 10][i]; return `<rect x="${i * 20}" y="${y}" width="20" height="${240 - y}" fill="#7a5230"/><rect x="${i * 20}" y="${y}" width="20" height="6" fill="#5dbb3a"/><rect x="${i * 20}" y="${y + 6}" width="20" height="3" fill="#4a9a2c"/><rect x="${i * 20 + 4}" y="${y + 30}" width="6" height="6" fill="#6a4524"/><rect x="${i * 20}" y="${y + 50}" width="20" height="${Math.max(0, 190 - y)}" fill="#7d7d7d"/><rect x="${i * 20 + 8}" y="${y + 64}" width="6" height="6" fill="#5f5f5f"/>`; }).join('')}</g>
    <rect x="58" y="96" width="12" height="54" fill="#6b4a2a"/><rect x="34" y="60" width="60" height="40" fill="#3f8f2a"/><rect x="44" y="50" width="40" height="12" fill="#4fa534"/><rect x="40" y="70" width="10" height="10" fill="#2f7020"/><rect x="74" y="84" width="10" height="10" fill="#2f7020"/>
    <rect x="368" y="104" width="10" height="42" fill="#6b4a2a"/><rect x="348" y="76" width="50" height="32" fill="#3f8f2a"/><rect x="358" y="68" width="30" height="10" fill="#4fa534"/>
    <g transform="translate(232 70)">
      <rect x="10" y="0" width="40" height="40" fill="#d8a77a"/><rect x="8" y="-4" width="44" height="14" fill="#8a8f98"/><rect x="8" y="-4" width="44" height="4" fill="#a6abb4"/>
      <rect x="16" y="18" width="8" height="6" fill="#fff"/><rect x="20" y="18" width="4" height="6" fill="#3a2a8a"/><rect x="36" y="18" width="8" height="6" fill="#fff"/><rect x="40" y="18" width="4" height="6" fill="#3a2a8a"/><rect x="22" y="30" width="16" height="4" fill="#8a5a3a"/>
      <rect x="8" y="40" width="44" height="46" fill="#e2762a"/><rect x="8" y="58" width="44" height="6" fill="#5a3a20"/><rect x="26" y="58" width="8" height="6" fill="#d9b04a"/>
      <rect x="-8" y="40" width="16" height="44" fill="#c9631f"/><rect x="52" y="40" width="16" height="40" fill="#c9631f"/><rect x="-8" y="78" width="16" height="10" fill="#d8a77a"/>
      <rect x="10" y="86" width="20" height="44" fill="#4a5060"/><rect x="30" y="86" width="20" height="44" fill="#3e4452"/><rect x="10" y="122" width="40" height="10" fill="#2a2a30"/>
      <g transform="translate(64 30) rotate(30)"><rect x="0" y="0" width="6" height="56" fill="#7a5230"/><rect x="-14" y="-6" width="34" height="8" fill="#9ad8e6"/><rect x="-14" y="-6" width="8" height="14" fill="#9ad8e6"/><rect x="12" y="-6" width="8" height="14" fill="#9ad8e6"/></g>
    </g>`,
  warrior: (h) => `<defs><linearGradient id="dt_sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a0a10"/><stop offset=".6" stop-color="#7a1a12"/><stop offset="1" stop-color="#ff6a1a"/></linearGradient>
    <radialGradient id="dt_glow" cx=".72" cy=".55" r=".45"><stop offset="0" stop-color="#ffb04a" stop-opacity=".55"/><stop offset="1" stop-color="#ff6a1a" stop-opacity="0"/></radialGradient></defs>
    <rect width="400" height="240" fill="url(#dt_sky)"/><rect width="400" height="240" fill="url(#dt_glow)"/>
    <path d="M0 190l40-50 30 20 40-60 34 50 30-24 40 40 30-30 40 34 50-40 46 40v70H0z" fill="#1a0806"/>
    <path d="M0 210c40-6 70 6 110 0s70-10 110-2 90 8 180-4v36H0z" fill="#ff7a1a" opacity=".85"/><path d="M0 222c60-4 120 6 200 0s140-4 200 0v18H0z" fill="#ffc04a" opacity=".6"/>
    <g fill="#ffcf6a">${Array.from({ length: 22 }, (_, i) => `<circle cx="${(i * 73) % 400}" cy="${40 + ((i * 47) % 150)}" r="${(i % 3) * 0.6 + 0.6}" opacity="${0.4 + (i % 4) / 6}"/>`).join('')}</g>
    <path d="M196 240c-6-50 10-92 54-108 20-8 44-8 64 0 42 16 56 58 50 108z" fill="#2a1210"/>
    <path d="M214 150l-26-14 6 22zM346 150l26-14-6 22z" fill="#5a2a1a"/><path d="M200 140c14-6 30-4 40 6l-30 20zM360 140c-14-6-30-4-40 6l30 20z" fill="#7a3a22"/>
    <path d="M246 66c-14-24-8-46 6-58-2 18 4 30 16 38zM314 66c14-24 8-46-6-58 2 18-4 30-16 38z" fill="#d8c8a8"/>
    <ellipse cx="280" cy="96" rx="34" ry="38" fill="#8a2a1a"/><path d="M248 86c10-24 54-28 64 0v10h-64z" fill="#3a1410"/>
    <path d="M258 96l14 4M302 96l-14 4" stroke="#ffd34a" stroke-width="4" stroke-linecap="round"/>
    <path d="M254 112c8 22 44 22 52 0v20c-10 16-42 16-52 0z" fill="#2a0e0a"/><path d="M262 118l4 10 4-10 4 10 4-10 4 10 4-10 4 10 4-10" stroke="#e8d8b8" stroke-width="2" fill="none"/>
    <path d="M120 230L236 92" stroke="#3a2416" stroke-width="7" stroke-linecap="round"/>
    <path d="M212 76c26-10 50 2 56 26-14-10-32-10-46 0-6-10-10-18-10-26z" fill="#c8ccd4"/><path d="M212 76c-6 20-2 40 10 52 4-12 10-20 22-24-18-4-28-14-32-28z" fill="#9aa0aa"/>`,
  alienfactory: (h) => `<defs><linearGradient id="sf_sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c1d4a"/><stop offset=".7" stop-color="#2a6aa8"/><stop offset="1" stop-color="#7ec8e8"/></linearGradient>
    <radialGradient id="sf_planet" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#ffd9a0"/><stop offset=".6" stop-color="#d87a4a"/><stop offset="1" stop-color="#7a2e3a"/></radialGradient></defs>
    <rect width="400" height="240" fill="url(#sf_sky)"/>${stars(18, 210)}
    <circle cx="300" cy="62" r="42" fill="url(#sf_planet)"/><ellipse cx="300" cy="64" rx="74" ry="12" fill="none" stroke="#ffe0b0" stroke-width="3" opacity=".75" transform="rotate(-14 300 64)"/>
    <path d="M0 180l30-30 24 16 30-40 26 30 20-14 30 26 40-36 30 30 40-44 40 40 40-24 50 30v76H0z" fill="#1d3f6a"/>
    <g fill="#0e2a44">${Array.from({ length: 14 }, (_, i) => `<path d="M${i * 30 + 6} 200l8-30 8 30z"/>`).join('')}</g>
    <path d="M150 200V70h22v-14h16v14h22v130z" fill="#8a96a8"/><path d="M150 70h60v10h-60z" fill="#ff9a2a"/><path d="M156 90h48v6h-48zM156 110h48v6h-48zM156 130h48v6h-48z" fill="#5a6678"/>
    <rect x="170" y="150" width="20" height="50" fill="#2a3444"/><path d="M174 40h12v16h-12z" fill="#5a6678"/><circle cx="180" cy="36" r="5" fill="#ffd34a"/>
    <path d="M60 200V140h60v60z" fill="#a6b0bf"/><path d="M60 140h60l-8-12H68z" fill="#ff9a2a"/><rect x="74" y="160" width="32" height="40" fill="#3a4456"/>
    <path d="M250 200v-48h70v48z" fill="#97a2b2"/><path d="M262 152v-26h12v26zM294 152v-36h12v36z" fill="#7a8698"/><path d="M262 120h12M294 110h12" stroke="#ff9a2a" stroke-width="4"/>
    <path d="M0 214h400" stroke="#2a3444" stroke-width="10"/><path d="M0 214h400" stroke="#ffb04a" stroke-width="2" stroke-dasharray="10 8"/>
    <path d="M120 176h30M210 176h40" stroke="#2a3444" stroke-width="8"/><path d="M120 176h30M210 176h40" stroke="#7ce6ff" stroke-width="1.5" stroke-dasharray="6 6"/>`,
  rifle: (h) => `<path d="M40 130h230l20-10h70v20h-60l-10 14H200l-20 40h-30l15-40H40z" fill="#1c2531" stroke="${hsl(h, 80, 60, .6)}"/>
    <path d="M120 112h70v14h-70z" fill="#2c3846"/><path d="M60 136h80" stroke="${hsl(h, 90, 65, .8)}" stroke-width="2"/>`,
  agent: (h) => `${stars(20, h)}${mountains(h - 140)}
    <path d="M220 240c0-60 20-100 70-110 45 10 70 50 70 110z" fill="#24324a"/>
    <circle cx="290" cy="100" r="30" fill="${hsl(25, 40, 75)}"/>
    <path d="M255 95c0-35 70-45 72 0 10-10 15-35-5-50-20-14-55-10-65 10-8 14-6 30-2 40z" fill="#dfe6ef"/>
    <path d="M320 60l30-20-20 30z" fill="#dfe6ef"/>`,
  factory: (h) => `<rect width="400" height="240" fill="${hsl(h, 40, 12)}"/>
    ${Array.from({ length: 6 }, (_, i) => `<rect x="${20 + i * 65}" y="${90 + (i % 2) * 20}" width="50" height="${110 - (i % 2) * 20}" fill="${hsl(h, 25, 18)}" stroke="${hsl(h, 80, 55, .5)}"/><rect x="${32 + i * 65}" y="${60 + (i % 2) * 20}" width="10" height="32" fill="${hsl(h, 20, 22)}"/>`).join('')}
    <path d="M0 210c80-30 160 30 240 0s120-20 160-10" stroke="${hsl(42, 95, 55)}" stroke-width="10" fill="none"/>
    <path d="M0 210c80-30 160 30 240 0s120-20 160-10" stroke="#3a2a10" stroke-width="2" stroke-dasharray="6 6" fill="none"/>`,
};

// opts: { image, pos, overlay }. The generated art always renders underneath,
// so it shows through if an image fails to load or is a transparent overlay.
export function scene(kind, hue = 220, opts = {}) {
  const g = id('sc');
  const art = `<svg class="scene" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${sky(hue, g)}${opts.image && opts.overlay ? stars(30, hue) : (SCENES[kind] || SCENES.mage)(hue)}</svg>`;
  if (!opts.image) return art;
  return `${art}<img src="${opts.image}" alt="" class="scene-img ${opts.overlay ? 'overlay' : ''}" loading="lazy" referrerpolicy="no-referrer" style="object-position:${opts.pos || '50% 30%'}" onload="this.classList.add('loaded')" onerror="this.remove()">`;
}

// ---------- Item icons ----------
const GLYPH = {
  sword: '<path d="M34 6l8 0 0 8-18 18-4-4z" fill="#f5f0e0"/><path d="M34 6l8 0-20 22-2-2z" fill="#fff"/><path d="M12 30l6 6-3 3 4 4-3 3-4-4-3 3-3-3 3-3-4-4 3-3 4 4z" fill="#c8a24a"/>',
  greatsword: '<path d="M38 4l6 6-22 22-6-6z" fill="#e8e3f5"/><path d="M14 28l6 6-8 8-6-6z" fill="#b03a6a"/><path d="M10 22l16 16-3 3L7 25z" fill="#d6c38a"/>',
  blade: '<path d="M40 6c-4 14-12 24-24 30l-4-4c6-12 16-20 28-26z" fill="#ffd7a0"/><path d="M12 32l4 4-6 8-6-2 2-6z" fill="#7a2a1a"/>',
  axe: '<path d="M30 8c10 2 14 10 12 18l-10-2-6-6z" fill="#d8d8e8"/><path d="M8 42L30 14l4 4L12 46z" fill="#5a2a2a"/>',
  harpoon: '<path d="M8 40L36 12" stroke="#d0e8ff" stroke-width="4"/><path d="M36 6l6 6-8 2 2-8z" fill="#fff"/><circle cx="14" cy="34" r="6" fill="none" stroke="#7fd0ff" stroke-width="3"/>',
  gun: '<path d="M6 20h30l6-4v10H22l-4 14h-8l3-14H6z" fill="#d8c27a"/><path d="M10 22h20" stroke="#7a5a1a" stroke-width="2"/>',
  cannon: '<path d="M6 30l26-20 8 8-26 20z" fill="#e05a3a"/><circle cx="14" cy="36" r="7" fill="#3a1a12" stroke="#ffb070" stroke-width="2"/>',
  gauntlet: '<path d="M14 12h20v14l-4 16H18l-4-16z" fill="#c03030"/><path d="M14 18h20M14 24h20" stroke="#ffd0a0" stroke-width="2"/>',
  triforce: '<path d="M24 6l8 14H16zM16 20l8 14H8zM32 20l8 14H24z" fill="#ffd34a" stroke="#fff3c0" stroke-width="1"/>',
  scythe: '<path d="M10 42L34 10" stroke="#9adfff" stroke-width="3"/><path d="M34 10c-14 0-22 8-24 16 8-6 16-8 24-6z" fill="#e8fbff"/>',
  boots: '<path d="M14 8h12v18l12 6v8H10V30z" fill="#b07a3a"/><path d="M10 36h28" stroke="#ffd08a" stroke-width="2"/>',
  spirit: '<path d="M24 6c10 8 14 18 8 28-4 6-12 8-18 4 8-2 10-8 6-14-4-8-2-14 4-18z" fill="#8ff8e8"/><circle cx="24" cy="24" r="3" fill="#fff"/>',
  orb: '<circle cx="24" cy="24" r="13" fill="#7fb8ff"/><circle cx="20" cy="20" r="5" fill="#fff" opacity=".8"/><path d="M8 38l8-6M40 38l-8-6" stroke="#c8e0ff" stroke-width="2"/>',
  flame: '<path d="M24 4c6 10 14 14 14 24a14 14 0 01-28 0c0-6 4-10 6-14 2 4 4 6 6 6-2-6 0-12 2-16z" fill="#c070ff"/><path d="M24 22c3 4 6 6 6 10a6 6 0 01-12 0c0-3 3-6 6-10z" fill="#ffd0ff"/>',
  hat: '<path d="M8 36h32l-6-6-6-22-14 14-4 14z" fill="#9a3a8a"/><path d="M6 36h36v4H6z" fill="#3a1a3a"/><circle cx="28" cy="10" r="3" fill="#ffd34a"/>',
  staff: '<path d="M14 44L32 16" stroke="#c8b0ff" stroke-width="3"/><circle cx="34" cy="12" r="8" fill="#6a4aff"/><circle cx="34" cy="12" r="3" fill="#e8e0ff"/>',
  hourglass: '<path d="M14 6h20M14 42h20" stroke="#ffd34a" stroke-width="3"/><path d="M16 8c0 10 16 10 16 16s-16 6-16 16h16c0-10-16-10-16-16S32 18 32 8z" fill="#7fd8ff" opacity=".85"/>',
  bow: '<path d="M14 6c18 6 18 30 0 36" stroke="#d8b080" stroke-width="3" fill="none"/><path d="M14 6v36M8 24h30" stroke="#fff" stroke-width="1.5"/>',
  dagger: '<path d="M36 8l4 4-16 16-4-4z" fill="#e8f0ff"/><path d="M14 30l4 4-6 6-4-4z" fill="#8a5a2a"/><path d="M12 26l10 10" stroke="#d0b060" stroke-width="3"/>',
  pickaxe: '<path d="M8 14c10-8 22-8 32 0-10-2-22-2-32 0z" fill="#d8d8e8" stroke="#fff"/><path d="M24 12v30" stroke="#8a5a2a" stroke-width="4"/>',
  cloak: '<path d="M16 8h16l6 34H10z" fill="#6a3aa0"/><path d="M16 8l8 10 8-10" fill="#c0a0ff"/>',
  shield: '<path d="M24 6l14 5v10c0 9-6 15-14 19-8-4-14-10-14-19V11z" fill="#5a8ad0" stroke="#d0e4ff" stroke-width="2"/>',
  hammer: '<path d="M10 12h22v12H10z" fill="#b0b8c8"/><path d="M20 24v18" stroke="#7a4a2a" stroke-width="4"/>',
  belt: '<path d="M6 20h36v10H6z" fill="#9a5a2a"/><rect x="19" y="17" width="10" height="16" fill="none" stroke="#ffd34a" stroke-width="3"/>',
  book: '<path d="M10 8h24v32H10z" fill="#3a6ad0"/><path d="M14 8v32" stroke="#a0c4ff" stroke-width="2"/><circle cx="24" cy="22" r="5" fill="#ffd34a"/>',
  wand: '<path d="M10 40L32 14" stroke="#e0c8ff" stroke-width="4"/><path d="M34 6l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#fff"/>',
  optic: '<rect x="8" y="18" width="32" height="12" rx="4" fill="#5a6a7a"/><circle cx="12" cy="24" r="5" fill="#7fd0ff"/>',
  barrel: '<rect x="4" y="21" width="40" height="6" fill="#9aa4b0"/><rect x="30" y="18" width="10" height="12" fill="#5a6470"/>',
  muzzle: '<rect x="10" y="16" width="28" height="16" rx="3" fill="#7a8490"/><path d="M16 16v16M22 16v16M28 16v16" stroke="#2a3038" stroke-width="2"/>',
  stock: '<path d="M6 18h24l12 10v6H22l-6-8H6z" fill="#6a7480"/>',
  grip: '<path d="M18 8h12v8l-2 26h-8l-2-26z" fill="#7a8490"/><path d="M20 22h8M20 28h8M20 34h8" stroke="#2a3038" stroke-width="2"/>',
  block: '<path d="M24 6l16 8v20l-16 8-16-8V14z" fill="#8a8a8a"/><path d="M24 6l16 8-16 8-16-8z" fill="#b0b0b0"/>',
  hopper: '<path d="M8 8h32l-8 18h-16z" fill="#5a5a5a"/><rect x="20" y="26" width="8" height="14" fill="#3a3a3a"/>',
  chest: '<rect x="8" y="14" width="32" height="24" fill="#b07a2a"/><rect x="8" y="14" width="32" height="8" fill="#d09a3a"/><rect x="21" y="20" width="6" height="6" fill="#ddd"/>',
  poppy: '<circle cx="24" cy="18" r="9" fill="#e02a2a"/><circle cx="24" cy="18" r="3" fill="#2a1a1a"/><path d="M24 26v16" stroke="#2a9a3a" stroke-width="3"/>',
  crate: '<rect x="8" y="8" width="32" height="32" fill="#c08a3a"/><path d="M8 8l32 32M40 8L8 40" stroke="#7a5020" stroke-width="3"/>',
};

export function itemIcon(item, size = 56) {
  if (item?.image) {
    return `<span class="itemicon-wrap" style="width:${size}px;height:${size}px">${itemIcon({ ...item, image: null }, size)}<img class="itemicon real" src="${item.image}" width="${size}" height="${size}" alt="" loading="lazy" referrerpolicy="no-referrer" onload="this.classList.add('loaded')" onerror="this.remove()"></span>`;
  }
  const h = item?.hue ?? 220;
  const g = id('ii');
  const glyph = GLYPH[item?.icon] || GLYPH[item] || GLYPH.orb;
  return `<svg class="itemicon" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">
  <defs><radialGradient id="${g}" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="${hsl(h, 85, 45)}"/><stop offset=".7" stop-color="${hsl(h + 20, 70, 16)}"/><stop offset="1" stop-color="#060a18"/></radialGradient></defs>
  <rect x="1" y="1" width="46" height="46" rx="7" fill="url(#${g})" stroke="${hsl(h, 80, 65, .8)}" stroke-width="1.5"/>
  <g transform="translate(0 0)">${glyph}</g></svg>`;
}

// ---------- Large hero banners ----------
export function heroArt(kind = 'home') {
  const g = id('hero');
  const castle = `<g fill="#06102a" opacity=".95">
    <path d="M520 260V150l12-30 12 30v40h20V110l14-40 14 40v80h18V140l10-25 10 25v120z"/>
    <path d="M780 260V170l10-25 10 25v-40l14-45 14 45v135z"/></g>`;
  const ring = (cx, cy, r) => `<g fill="none" stroke="#5fd8ff" opacity=".7"><circle cx="${cx}" cy="${cy}" r="${r}" stroke-width="2"/><circle cx="${cx}" cy="${cy}" r="${r * 0.78}" stroke-dasharray="4 6"/><circle cx="${cx}" cy="${cy}" r="${r * 1.15}" stroke-width=".8" opacity=".6"/>
    <path d="M${cx - r} ${cy}h${r * 2}M${cx} ${cy - r}v${r * 2}" stroke-width=".6" opacity=".5"/></g>`;
  const crystal = (x, y, s, h = 200) => `<path d="M${x} ${y - 60 * s}l${18 * s} ${40 * s}-${18 * s} ${70 * s}-${18 * s}-${70 * s}z" fill="${hsl(h, 95, 60, .85)}" stroke="#d8fbff" stroke-width="1"/><path d="M${x} ${y - 60 * s}l${18 * s} ${40 * s}-${18 * s} ${70 * s}z" fill="${hsl(h, 95, 75, .5)}"/>`;
  const figure = `<g><path d="M960 260c-20-60-10-120 30-150 10-30 40-40 60-30 20 10 30 30 30 60 30 30 40 80 30 120z" fill="#0a1638"/>
    <path d="M985 110c5-30 30-45 55-38 20 6 28 26 25 48-20-12-50-16-80-10z" fill="#122459"/>
    <path d="M1000 125l14 6 14-6" stroke="#7ce6ff" stroke-width="3" fill="none"/></g>`;
  const extras = {
    home: `${ring(820, 120, 80)}${castle}${figure}<path d="M780 120l40-24 40 24-40 24z" fill="#4fd8ff" opacity=".8"/>`,
    ask: `${ring(900, 70, 70)}${crystal(1060, 170, 1.1, 200)}<path d="M700 0c80 40 120 120 300 140" stroke="#5fd8ff" stroke-width="1.5" fill="none" opacity=".4"/>`,
    hub: `${castle}<ellipse cx="1000" cy="80" rx="110" ry="22" fill="none" stroke="#7ce6ff" stroke-width="3"/><ellipse cx="1000" cy="80" rx="80" ry="14" fill="none" stroke="#5fd8ff" opacity=".6"/>
      <path d="M1000 0v260" stroke="#7ce6ff" stroke-width="6" opacity=".55"/><path d="M1000 0v260" stroke="#fff" stroke-width="1.5"/>`,
    items: `${castle}${ring(960, 90, 60)}${crystal(960, 150, 1, 205)}`,
  };
  return `<svg class="hero-art" viewBox="0 0 1200 260" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
  <defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d2a6b"/><stop offset="1" stop-color="#050b1a"/></linearGradient>
  <radialGradient id="${g}g" cx=".8" cy=".35" r=".5"><stop offset="0" stop-color="#2f8bff" stop-opacity=".55"/><stop offset="1" stop-color="#2f8bff" stop-opacity="0"/></radialGradient></defs>
  <rect width="1200" height="260" fill="url(#${g})"/><rect width="1200" height="260" fill="url(#${g}g)"/>
  ${Array.from({ length: 60 }, (_, i) => `<circle cx="${(i * 137) % 1200}" cy="${(i * 71) % 200}" r="${(i % 3) * 0.6 + 0.4}" fill="#bfe9ff" opacity="${0.3 + (i % 5) / 10}"/>`).join('')}
  <path d="M0 260l120-90 80 50 130-110 110 90 120-70 140 100 120-80 130 70 140-90 110 60 100-40v110z" fill="#0a1a44" opacity=".85"/>
  ${extras[kind] || ''}
  <path d="M0 260l160-50 120 30 160-60 140 50 160-40 180 50 140-30 140 30v20z" fill="#050d24"/>
  </svg>`;
}
