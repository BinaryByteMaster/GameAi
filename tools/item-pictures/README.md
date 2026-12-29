# Item pictures

`gen.py` makes one picture per item for the Item Explorer, in `frontend/public/img/items/<game>/`. How to run it is at the top of the file.

| Game | Items | Picture | Licence or rule |
| --- | --- | --- | --- |
| League of Legends | 217 | Riot's official item icons (Data Dragon) | [Riot fan policy](https://www.riotgames.com/en/legal): free site, registered on the [Riot Developer Portal](https://developer.riotgames.com/), Riot notice shown |
| Valorant | 23 | Riot's official weapon and shield pictures (Public Content Catalog 12.11) | Same as above |
| Minecraft | 688 | Fan-made: [Pixel Perfection CE](https://github.com/Athemis/PixelPerfectionCE), rendered, recoloured and extended in `minecraft.py` | CC BY-SA 4.0: credit shown, and these pictures stay under CC BY-SA 4.0. Some symbols from [game-icons.net](https://game-icons.net), CC BY 3.0, artists in `SYMBOLS.md` |

Don't add textures from Minecraft's game files without written permission.
Keep the credit line (`PictureCredit` in `frontend/src/components/ItemPicture.tsx`) next to the pictures.
