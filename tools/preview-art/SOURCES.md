# Where the game banners come from

Files are in `frontend/public/img/preview/`. Rules were checked on 2026-12-29 and assume the site is free, with no ads.

| File | Source | Rule |
| --- | --- | --- |
| lol.jpg | Riot Data Dragon, `cdn/img/champion/splash/Ahri_0.jpg`, cropped | [Riot fan policy](https://www.riotgames.com/en/legal). The site must be registered on the [Riot Developer Portal](https://developer.riotgames.com/) and show Riot's notice |
| valorant.jpg | Riot Public Content Catalog 08.09: Jett portrait placed over the Ascent map picture | Same as above |
| minecraft.jpg | Rendered by `render.py` from the cottage in the [/minecraft animation skill](https://github.com/artemnovitckii/claude-animation-skills) (MIT). Its textures are drawn by code, not taken from the game | It copies Minecraft's blocky look, so follow the [Minecraft Usage Guidelines](https://www.minecraft.net/en-us/usage-guidelines) and keep the "not official" notice |
| dota2.jpg, cs2.jpg, cod.jpg, deltaforce.jpg | Original block scenes in `scenes.js`, rendered by `render.py` with the same skill. No game characters, maps, logos or textures | None needed |

Don't add official Dota 2, Counter-Strike 2, Delta Force or Call of Duty pictures without written permission.
