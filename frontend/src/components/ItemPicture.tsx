'use client';

import { useState } from 'react';

/** The item's picture, made by tools/item-pictures. Shows nothing for an item that has none yet. */
export default function ItemPicture({ game, externalId }: { game: string; externalId: string }) {
  const src = `/img/items/${game}/${externalId}.webp`;
  const [missing, setMissing] = useState('');
  if (missing === src) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <span className="item-pic"><img src={src} alt="" loading="lazy" decoding="async" onError={() => setMissing(src)} /></span>;
}

const link = (href: string, text: string) => <a href={href} target="_blank" rel="noreferrer noopener">{text}</a>;

/** Where a game's item pictures come from. The two open licences require this credit next to the pictures. */
export function PictureCredit({ game, name }: { game: string; name: string }) {
  let text: React.ReactNode;
  if (game === 'league-of-legends' || game === 'valorant') {
    text = <>Item pictures: official {name} pictures, © Riot Games, used under Riot&rsquo;s {link('https://www.riotgames.com/en/legal', 'fan content policy')}.</>;
  } else if (game === 'minecraft') {
    text = (
      <>Item pictures: fan-made, not Mojang&rsquo;s. Based on {link('https://github.com/Athemis/PixelPerfectionCE', 'Pixel Perfection CE')} by XSSheep and
        contributors, with our changes, under {link('https://creativecommons.org/licenses/by-sa/4.0/', 'CC BY-SA 4.0')}. Some symbols
        from {link('https://game-icons.net', 'game-icons.net')} ({link('https://creativecommons.org/licenses/by/3.0/', 'CC BY 3.0')}).</>
    );
  } else if (game === 'delta-force') {
    text = <>Item pictures: our own drawings, not {name}&rsquo;s official pictures.</>;
  } else {
    text = (
      <>Item pictures: drawings, not {name}&rsquo;s official pictures. Symbols by Lorc, Delapouite and other artists
        at {link('https://game-icons.net', 'game-icons.net')}, recoloured, under {link('https://creativecommons.org/licenses/by/3.0/', 'CC BY 3.0')}.</>
    );
  }
  return <small className="item-credit">{text}</small>;
}
