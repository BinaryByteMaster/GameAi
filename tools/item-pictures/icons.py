"""Which game-icons.net symbol (CC BY 3.0) and colour stands for each item.

These are general symbols (a sword, a ring, a cloak), picked from what the item
is called. They are not the games' own icons."""
import colorsys

import glyphs

R, O, G, Y, T, B, V, P, S, W = "#e5533d", "#ee8a3a", "#59b566", "#f0c04a", "#3fc1b0", "#4d9be8", "#9a7bf0", "#e874b8", "#a9b8cc", "#b98a5a"

DOTA = {
    "Consumables": {"Aghanim's Shard": ("crystal-shine", B), "Blood Grenade": ("grenade", R), "Bottle": ("round-bottom-flask", B), "Clarity": ("potion-ball", B), "Dust of Appearance": ("powder", V), "Enchanted Mango": ("peach", O), "Faerie Fire": ("fairy", G),
                    "Healing Salve": ("health-potion", G), "Observer Ward": ("eyestalk", Y), "Sentry Ward": ("eye-target", B), "Smoke of Deceit": ("smoke-bomb", V), "Tango": ("tree-branch", G), "Town Portal Scroll": ("scroll-unfurled", Y)},
    "Attributes": {"Band of Elvenskin": ("ringed-beam", G), "Belt of Strength": ("belt", R), "Blade of Alacrity": ("curvy-knife", G), "Circlet": ("tiara", Y), "Crown": ("crown", Y), "Diadem": ("jewel-crown", P), "Gauntlets of Strength": ("gauntlet", R), "Iron Branch": ("wood-stick", W),
                   "Mantle of Intelligence": ("cape", B), "Ogre Axe": ("battered-axe", R), "Robe of the Magi": ("robe", B), "Slippers of Agility": ("slippers", G), "Staff of Wizardry": ("wizard-staff", B)},
    "Equipment": {"Blades of Attack": ("crossed-swords", S), "Blight Stone": ("stone-sphere", G), "Blitz Knuckles": ("brass-knuckles", Y), "Broadsword": ("broadsword", S), "Chainmail": ("chain-mail", S), "Claymore": ("two-handed-sword", S), "Gloves of Haste": ("gloves", O), "Helm of Iron Will": ("visored-helm", S),
                  "Infused Raindrops": ("droplets", B), "Javelin": ("spears", Y), "Mithril Hammer": ("flat-hammer", T), "Orb of Venom": ("poison", G), "Quelling Blade": ("hatchet", W), "Ring of Protection": ("ring", B)},
    "Miscellaneous": {"Blink Dagger": ("plain-dagger", T), "Boots of Speed": ("boots", W), "Cloak": ("cloak", V), "Fluffy Hat": ("winter-hat", W), "Gem of True Sight": ("emerald", G), "Ghost Scepter": ("skull-staff", T), "Morbid Mask": ("ceremonial-mask", R), "Regular Stick": ("bo", W), "Ring of Health": ("diamond-ring", R),
                      "Ring of Regen": ("big-diamond-ring", G), "Ring of Tarrasque": ("skull-ring", O), "Sage's Mask": ("curly-mask", B), "Shadow Amulet": ("gem-pendant", V), "Tiara of Selemene": ("queen-crown", B), "Voodoo Mask": ("tribal-mask", V), "Wind Lace": ("feather-necklace", T)},
    "Secret Shop": {"Cornucopia": ("cornucopia", O), "Demon Edge": ("bloody-sword", R), "Eaglesong": ("flute", G), "Energy Booster": ("energise", B), "Hyperstone": ("floating-crystal", T), "Mystic Staff": ("lunar-wand", B), "Platemail": ("breastplate", S), "Point Booster": ("gems", V), "Reaver": ("reaper-scythe", R),
                    "Sacred Relic": ("relic-blade", Y), "Talisman of Evasion": ("tribal-pendant", G), "Ultimate Orb": ("concentration-orb", V), "Vitality Booster": ("glass-heart", R), "Void Stone": ("rune-stone", V)},
    "Accessories": {"Falcon Blade": ("winged-sword", O), "Hand of Midas": ("glowing-hands", Y), "Helm of the Dominator": ("horned-helm", R), "Helm of the Overlord": ("overlord-helm", R), "Magic Wand": ("crystal-wand", G), "Mask of Madness": ("devil-mask", R), "Moon Shard": ("moon", B), "Oblivion Staff": ("crescent-staff", V),
                    "Orb of Corrosion": ("acid-blob", G), "Perseverance": ("heart-shield", P), "Phase Boots": ("wingfoot", R), "Soul Ring": ("fire-ring", R)},
    "Support": {"Arcane Boots": ("sonic-shoes", B), "Boots of Bearing": ("steeltoe-boots", Y), "Buckler": ("round-shield", W), "Drum of Endurance": ("drum", W), "Guardian Greaves": ("greaves", Y), "Headdress": ("war-bonnet", G), "Holy Locket": ("heart-necklace", Y), "Mekansm": ("gear-hammer", T), "Parasma": ("winged-scepter", V),
                "Pavise": ("roman-shield", B), "Pipe of Insight": ("smoking-pipe", T), "Ring of Basilius": ("skull-signet", B), "Spirit Vessel": ("soul-vessel", T), "Tranquil Boots": ("leather-boot", G), "Urn of Shadows": ("amphora", V), "Vladmir's Offering": ("chalice-drops", R)},
    "Magical": {"Aether Lens": ("magnifying-glass", B), "Aghanim's Scepter": ("orb-wand", B), "Eul's Scepter of Divinity": ("tornado", T), "Force Staff": ("bird-scepter", O), "Gleipnir": ("crossed-chains", Y), "Glimmer Cape": ("wing-cloak", P), "Octarine Core": ("extraction-orb", P), "Orchid Malevolence": ("lotus-flower", P),
                "Refresher Orb": ("clockwise-rotation", G), "Rod of Atos": ("rod-of-asclepius", G), "Scythe of Vyse": ("scythe", V), "Solar Crest": ("heraldic-sun", Y), "Veil of Discord": ("hood", V), "Wind Waker": ("whirlwind", T), "Witch Blade": ("rune-sword", G)},
    "Armor": {"Aeon Disk": ("time-trap", T), "Assault Cuirass": ("spiked-armor", R), "Black King Bar": ("mace-head", Y), "Blade Mail": ("scale-mail", S), "Bloodstone": ("fire-gem", R), "Crimson Guard": ("checked-shield", R), "Eternal Shroud": ("hooded-figure", V), "Heart of Tarrasque": ("heart-organ", R), "Hurricane Pike": ("barbed-spear", T),
              "Linken's Sphere": ("orbital", B), "Lotus Orb": ("lotus", P), "Manta Style": ("crossed-sabres", B), "Shiva's Guard": ("ice-shield", B), "Soul Booster": ("soul", V), "Vanguard": ("bordered-shield", S)},
    "Weapons": {"Abyssal Blade": ("shard-sword", V), "Armlet of Mordiggian": ("bracers", R), "Battle Fury": ("battle-axe", O), "Bloodthorn": ("thorn-helix", R), "Butterfly": ("butterfly", G), "Crystalys": ("crystal-cluster", R), "Daedalus": ("pocket-bow", R), "Desolator": ("dripping-blade", R), "Disperser": ("energy-sword", V),
                "Divine Rapier": ("sword-hilt", Y), "Ethereal Blade": ("spinning-sword", T), "Khanda": ("saber-slash", B), "Meteor Hammer": ("burning-meteor", O), "Monkey King Bar": ("sai", Y), "Nullifier": ("spiked-mace", T), "Radiance": ("shining-sword", Y), "Revenant's Brooch": ("skull-shield", V), "Shadow Blade": ("sacrificial-dagger", V), "Silver Edge": ("gladius", S), "Skull Basher": ("bone-mace", W)},
    "Artifacts": {"Arcane Blink": ("dripping-knife", B), "Diffusal Blade": ("katana", V), "Dragon Lance": ("dragon-head", R), "Echo Sabre": ("echo-ripples", B), "Eye of Skadi": ("ice-iris", B), "Harpoon": ("harpoon-chain", S), "Heaven's Halberd": ("sharp-halberd", Y), "Kaya": ("fairy-wand", B), "Kaya and Sange": ("sword-clash", P), "Maelstrom": ("thor-hammer", B),
                  "Mage Slayer": ("pointy-sword", V), "Mjollnir": ("lightning-storm", Y), "Overwhelming Blink": ("bowie-knife", R), "Phylactery": ("skull-in-jar", T), "Sange": ("rusty-sword", R), "Sange and Yasha": ("swords-emblem", O), "Satanic": ("daemon-skull", R), "Swift Blink": ("diving-dagger", G), "Yasha": ("scabbard", G), "Yasha and Kaya": ("sword-spin", T)},
    "Tier 1": {"Arcane Ring": ("power-ring", B), "Broom Handle": ("broom", W), "Duelist Gloves": ("mailed-fist", R), "Faded Broach": ("gem-chain", S), "Lance of Pursuit": ("spear-hook", Y), "Occult Bracelet": ("bracer", V), "Pig Pole": ("pig", P), "Royal Jelly": ("honey-jar", Y), "Safety Bubble": ("bubbles", T), "Seeds of Serenity": ("plant-seed", G), "Spark of Courage": ("spark-spirit", O), "Trusty Shovel": ("spade", W)},
    "Tier 2": {"Bullwhip": ("whip", W), "Dragon Scale": ("dorsal-scales", R), "Eye of the Vizier": ("eye-of-horus", Y), "Gossamer Cape": ("spider-web", S), "Grove Bow": ("bow-arrow", G), "Light Collector": ("light-bulb", Y), "Orb of Destruction": ("unstable-orb", R), "Philosopher's Stone": ("minerals", Y), "Pupil's Gift": ("present", B), "Specialist's Array": ("arrow-cluster", O), "Vampire Fangs": ("fangs", R), "Whisper of the Dread": ("dread-skull", V)},
    "Tier 3": {"Ceremonial Robe": ("kimono", V), "Cloak of Flames": ("flame", O), "Craggy Coat": ("rock-golem", W), "Dandelion Amulet": ("dandelion-flower", Y), "Defiant Shell": ("turtle-shell", G), "Doubloon": ("two-coins", Y), "Elven Tunic": ("leather-vest", G), "Enchanted Quiver": ("quiver", T), "Nemesis Curse": ("cursed-star", R), "Ogre Seal Totem": ("totem", B), "Paladin Sword": ("winged-shield", Y), "Psychic Headband": ("psychic-waves", P), "Vindicator's Axe": ("sharp-axe", S)},
    "Tier 4": {"Ancient Guardian": ("golem-head", T), "Ascetic's Cap": ("pilgrim-hat", W), "Aviana's Feather": ("feather", B), "Havoc Hammer": ("warhammer", R), "Martyr's Plate": ("lamellar", Y), "Mind Breaker": ("brainstorm", P), "Ninja Gear": ("ninja-mask", S), "Rattlecage": ("ribcage", S), "Stormcrafter": ("lightning-trio", B), "Telescope": ("spyglass", Y), "Timeless Relic": ("hourglass", T), "Trickster Cloak": ("cloak-dagger", V)},
    "Tier 5": {"Apex": ("mountaintop", R), "Arcanist's Armor": ("abdominal-armor", B), "Book of Shadows": ("evil-book", V), "Book of the Dead": ("book-cover", G), "Force Boots": ("fur-boot", O), "Giant's Ring": ("engagement-ring", O), "Magic Lamp": ("magic-lamp", Y), "Mirror Shield": ("shield-reflect", T), "Pirate Hat": ("pirate-hat", R), "Seer Stone": ("crystal-ball", V), "Stygian Desolator": ("zeus-sword", R), "Unwavering Condition": ("muscle-up", O)},
    "Roshan & Tormentor drops": {"Aegis of the Immortal": ("griffin-shield", Y), "Aghanim's Blessing - Roshan": ("star-swirl", B), "Cheese": ("cheese-wedge", Y), "Refresher Shard": ("crystal-growth", G), "Roshan's Banner": ("vertical-banner", R), "Aghanim's Shard - Roshan": ("crystal-shine", V)},
}
COD = {
    "FSS Carbon Edge 1095": ("bowie-knife", S), "Frag Grenade": ("grenade", G), "Sticky Grenade": ("sparky-bomb", O), "Drill Charge": ("drill", Y), "Proximity Mine": ("land-mine", R), "Zip Gun": ("pistol-gun", S), "Trip Wire": ("tripwire", R), "Thermite": ("fire-ring", O),
    "Molotov Cocktail": ("molotov", O), "Claymore": ("claymore-explosive", G), "C4": ("time-dynamite", Y), "Throwing Knife": ("thrown-knife", S), "Flash Grenade": ("flash-grenade", Y), "Smoke Grenade": ("smoke-bomb", S), "Snapshot Grenade": ("photo-camera", T), "Concussion Grenade": ("stun-grenade", B),
    "Heartbeat Sensor": ("heart-beats", T), "Shock Stick": ("telescopic-baton", B), "Decoy Grenade": ("sonic-boom", V), "Stim": ("syringe", G), "Screamer Mine": ("sonic-screech", O), "Portable Radar": ("radar-sweep", G), "DDOS": ("wifi-router", R), "Munitions Box": ("ammo-box", Y),
    "SAM Airburst Turret": ("missile-pod", O), "Riot Shield": ("riot-shield", B), "Trophy System": ("laser-turret", T), "Seeker Drone": ("spider-bot", R), "Inflatable Decoy": ("target-dummy", O), "Smoke Wall": ("fog", S), "Recon Drone": ("delivery-drone", B), "Razor Wire Trap": ("barbed-wire", S), "Tactical Insertion": ("position-marker", R),
}
CS2 = {
    "Flashbang": ("flash-grenade", Y), "Smoke Grenade": ("smoke-bomb", S), "HE Grenade": ("grenade", G), "Molotov": ("molotov", O), "Incendiary Grenade": ("fire-bomb", R), "Decoy Grenade": ("sonic-boom", V),
    "Kevlar Vest": ("kevlar-vest", B), "Kevlar + Helmet": ("light-helm", T), "Zeus x27": ("ray-gun", Y), "Defuse Kit": ("pincers", G),
}


def shade(c, dl, ds=0.0):
    h, l, s = colorsys.rgb_to_hls(*(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)))
    return "#%02x%02x%02x" % tuple(round(255 * v) for v in colorsys.hls_to_rgb(h, max(0, min(1, l + dl)), max(0, min(1, s + ds))))


def svg(icon, color):
    """The symbol with a metal-like colour fade, a lit top edge and a dark rim."""
    d = "".join(f'<path d="{x}"/>' for x in glyphs.body(icon))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-14 -14 540 540"><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="120" y1="20" x2="392" y2="500">'
            f'<stop offset="0" stop-color="{shade(color, .24)}"/><stop offset=".5" stop-color="{color}"/><stop offset="1" stop-color="{shade(color, -.26)}"/></linearGradient></defs>'
            f'<g fill="#0a0f18" stroke="#0a0f18" stroke-width="22" stroke-linejoin="round">{d}</g>'
            f'<g fill="{shade(color, .36)}" transform="translate(-3 -5)">{d}</g><g fill="url(#g)">{d}</g></svg>')
