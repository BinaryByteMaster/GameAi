"""Item names and categories for the non-League games, copied (names and costs
only) from the public pages listed in SOURCES. Edit here, then run gen.py."""

MINECRAFT_BLOCK_URL = "https://minecraft.wiki/w/Block"
MINECRAFT_ITEM_URL = "https://minecraft.wiki/w/Item"

# (category, names) in the order the Minecraft Wiki "Blocks" navbox lists them.
MINECRAFT_BLOCKS = [
    ("Lumber", "Log, Stripped Log, Wood, Stripped Wood, Block of Bamboo, Block of Stripped Bamboo, Bamboo Mosaic, Planks"),
    ("Stone & deepslate", "Stone, Cobblestone, Mossy Cobblestone, Smooth Stone, Stone Bricks, Chiseled Stone Bricks, Cracked Stone Bricks, Mossy Stone Bricks, Granite, Polished Granite, Diorite, Polished Diorite, Andesite, Polished Andesite, Deepslate, Chiseled Deepslate, Cobbled Deepslate, Polished Deepslate, Deepslate Bricks, Cracked Deepslate Bricks, Deepslate Tiles, Cracked Deepslate Tiles, Tuff, Chiseled Tuff, Polished Tuff, Tuff Bricks, Chiseled Tuff Bricks"),
    ("Overworld building blocks", "Bricks, Packed Mud, Mud Bricks, Resin Bricks, Chiseled Resin Bricks, Sandstone, Chiseled Sandstone, Cut Sandstone, Smooth Sandstone, Red Sandstone, Chiseled Red Sandstone, Cut Red Sandstone, Smooth Red Sandstone, Cinnabar, Chiseled Cinnabar, Polished Cinnabar, Cinnabar Bricks, Sulfur, Chiseled Sulfur, Polished Sulfur, Sulfur Bricks, Packed Ice Bricks, Chiseled Packed Ice, Snow Bricks, Calcite, Polished Calcite, Polished Calcite Bricks, Calcite Pillar, Prismarine, Prismarine Bricks, Dark Prismarine"),
    ("Nether building blocks", "Netherrack, Nether Bricks, Chiseled Nether Bricks, Cracked Nether Bricks, Red Nether Bricks, Blackstone, Polished Blackstone, Chiseled Polished Blackstone, Polished Blackstone Bricks, Cracked Polished Blackstone Bricks, Basalt, Polished Basalt, Smooth Basalt"),
    ("End building blocks", "End Stone, End Stone Bricks, Purpur Block, Purpur Pillar"),
    ("Mineral blocks", "Block of Quartz, Quartz Bricks, Chiseled Quartz Block, Quartz Pillar, Smooth Quartz Block, Block of Copper, Chiseled Copper, Cut Copper, Copper Grate, Block of Iron, Block of Gold, Block of Amethyst, Block of Coal, Block of Diamond, Block of Emerald, Block of Lapis Lazuli, Block of Netherite, Block of Redstone"),
    ("Decorative", "Crying Obsidian, Gilded Blackstone, Reinforced Deepslate, Chiseled Soulshale"),
    ("Partial blocks", "Bars, Iron Bars, Copper Bars, Chain, Iron Chain, Copper Chain, Fence, Wooden Fence, Nether Brick Fence, Slab, Cut Copper Slab, Wooden Slab, Stairs, Cut Copper Stairs, Wooden Stairs, Wall"),
    ("Dyeable & dyed", "Wool, Wool Slab, Wool Stairs, Carpet, Terracotta, Stained Terracotta, Glazed Terracotta, Concrete, Concrete Slab, Concrete Stairs, Concrete Powder, Glass, Glass Pane, Tinted Glass, Stained Glass, Stained Glass Pane"),
    ("Lighting", "Candle, End Rod, Froglight, Glowstone, Jack o'Lantern, Lantern, Copper Lantern, Soul Lantern, Sea Lantern, Torch, Copper Torch, Soul Torch"),
    ("Sediment & soil", "Clay, Dirt, Coarse Dirt, Dirt Path, Grass Block, Mycelium, Podzol, Rooted Dirt, Gravel, Mud, Crimson Nylium, Warped Nylium, Sand, Red Sand, Soul Sand, Soul Soil"),
    ("Other rock", "Bedrock, Magma Block, Obsidian, Sulfur Spike, Potent Sulfur, Pointed Dripstone, Dripstone Block"),
    ("Ores & minerals", "Amethyst Bud, Amethyst Cluster, Budding Amethyst, Ancient Debris, Coal Ore, Deepslate Coal Ore, Copper Ore, Deepslate Copper Ore, Block of Raw Copper, Diamond Ore, Deepslate Diamond Ore, Emerald Ore, Deepslate Emerald Ore, Gold Ore, Deepslate Gold Ore, Nether Gold Ore, Block of Raw Gold, Iron Ore, Deepslate Iron Ore, Block of Raw Iron, Lapis Lazuli Ore, Deepslate Lapis Lazuli Ore, Nether Quartz Ore, Redstone Ore, Deepslate Redstone Ore"),
    ("Plants", "Azalea, Flowering Azalea, Bamboo, Big Dripleaf, Small Dripleaf, Bush, Cactus, Creaking Heart, Dead Bush, Fern, Large Fern, Firefly Bush, Hanging Roots, Leaf Litter, Leaves, Oak Leaves, Spruce Leaves, Birch Leaves, Jungle Leaves, Acacia Leaves, Dark Oak Leaves, Mangrove Leaves, Cherry Leaves, Pale Oak Leaves, Azalea Leaves, Poplar Leaves, Mangrove Propagule, Mangrove Roots, Muddy Mangrove Roots, Moss Block, Moss Carpet, Pale Moss Block, Pale Moss Carpet, Pale Hanging Moss, Red Shrub, Resin Clump, Block of Resin, Sapling, Short Dry Grass, Tall Dry Grass, Short Grass, Tall Grass, Vines"),
    ("Flowers", "Allium, Azure Bluet, Blue Orchid, Cactus Flower, Cornflower, Dandelion, Golden Dandelion, Eyeblossom, Closed Eyeblossom, Open Eyeblossom, Lilac, Lily of the Valley, Oxeye Daisy, Peony, Pink Petals, Pitcher Plant, Pitcher Pod, Poppy, Rose Bush, Spore Blossom, Sunflower, Torchflower, Torchflower Seeds, Tulip, Wildflowers, Wither Rose"),
    ("Crops", "Beetroot Seeds, Carrot, Glow Berries, Chorus Plant, Chorus Flower, Cocoa Beans, Melon, Melon Seeds, Potato, Pumpkin, Carved Pumpkin, Pumpkin Seeds, Sugar Cane, Sweet Berries, Wheat Seeds, Hay Bale"),
    ("Fungi", "Brown Mushroom, Red Mushroom, Shelf Mushroom, Mushroom Blocks, Glow Lichen, Crimson Fungus, Warped Fungus, Nether Wart, Nether Sprouts, Crimson Roots, Warped Roots, Nether Wart Block, Warped Wart Block, Shroomlight, Twisting Vines, Weeping Vines"),
    ("Fauna-related", "Bee Nest, Honeycomb Block, Bone Block, Cobweb, Dragon Egg, Dried Ghast, Infested Block, Sniffer Egg, Turtle Egg"),
    ("Aquatic", "Coral, Dead Coral, Coral Block, Dead Coral Block, Coral Fan, Dead Coral Fan, Frogspawn, Kelp, Dried Kelp Block, Lily Pad, Sea Pickle, Seagrass"),
    ("Sculk", "Sculk, Sculk Catalyst, Sculk Sensor, Calibrated Sculk Sensor, Sculk Shrieker, Sculk Vein"),
    ("Fluids, ice & snow", "Lava, Water, Bubble Column, Ice, Blue Ice, Packed Ice, Brittle Ice, Ice Crystal, Icicle, Snow, Powder Snow, Snow Block"),
    ("Interactable", "Anvil, Barrel, Beacon, Brewing Stand, Cartography Table, Chest, Ender Chest, Copper Chest, Crafting Table, Enchanting Table, Furnace, Blast Furnace, Smoker, Grindstone, Lectern, Loom, Shulker Box, Sign, Hanging Sign, Smithing Table, Stonecutter"),
    ("Utility", "Banner, Ominous Banner, Beehive, Bed, Straw Bed, Bell, Bookshelf, Cake, Campfire, Soul Campfire, Cauldron, Chiseled Bookshelf, Composter, Conduit, Copper Golem Statue, Decorated Pot, End Gateway, End Portal, End Portal Frame, Farmland, Fletching Table, Flower Pot, Frosted Ice, Head, Skeleton Skull, Wither Skeleton Skull, Zombie Head, Creeper Head, Piglin Head, Dragon Head, Player Head, Heavy Core, Jukebox, Ladder, Lodestone, Monster Spawner, Nether Portal, Respawn Anchor, Scaffolding, Shelf, Sponge, Wet Sponge, Suspicious Gravel, Suspicious Sand, TNT, Trial Spawner, Ominous Trial Spawner, Vault, Ominous Vault"),
    ("Redstone & mechanical", "Button, Wooden Button, Stone Button, Polished Blackstone Button, Copper Bulb, Crafter, Daylight Detector, Dispenser, Dropper, Door, Copper Door, Iron Door, Wooden Door, Honey Block, Hopper, Lever, Lightning Rod, Note Block, Observer, Piston, Sticky Piston, Pressure Plate, Wooden Pressure Plate, Stone Pressure Plate, Polished Blackstone Pressure Plate, Heavy Weighted Pressure Plate, Light Weighted Pressure Plate, Rail, Activator Rail, Detector Rail, Powered Rail, Redstone Lamp, Redstone Dust, Redstone Comparator, Redstone Repeater, Redstone Torch, Slime Block, Target, Trapped Chest, Trapdoor, Copper Trapdoor, Iron Trapdoor, Wooden Trapdoor, Fence Gate, Tripwire Hook, String"),
    ("Creative or commands only", "Barrier, Command Block, Chain Command Block, Repeating Command Block, Jigsaw Block, Light, Petrified Oak Slab, Structure Block, Structure Void"),
]

# (category, names) in the order the Minecraft Wiki "Items" navbox lists them.
MINECRAFT_ITEMS = [
    ("Tools", "Axe, Brush, Fishing Rod, Carrot on a Stick, Warped Fungus on a Stick, Flint and Steel, Hoe, Pickaxe, Shears, Shield, Shovel"),
    ("Weapons", "Bow, Crossbow, Mace, Spear, Sword, Trident"),
    ("Armor", "Helmet, Chestplate, Leggings, Boots, Turtle Shell, Elytra"),
    ("Animal gear", "Harness, Horse Armor, Nautilus Armor, Saddle, Wolf Armor"),
    ("Display & storage", "Armor Stand, Item Frame, Glow Item Frame, Painting"),
    ("Buckets", "Bucket, Water Bucket, Lava Bucket, Milk Bucket, Powder Snow Bucket, Bucket of Axolotl, Bucket of Cod, Bucket of Pufferfish, Bucket of Salmon, Bucket of Sulfur Cube, Bucket of Tadpole, Bucket of Tropical Fish"),
    ("Bottles & potions", "Glass Bottle, Water Bottle, Honey Bottle, Potion, Splash Potion, Lingering Potion, Bottle o' Enchanting, Ominous Bottle"),
    ("Informational", "Book and Quill, Written Book, Clock, Compass, Lodestone Compass, Recovery Compass, Eye of Ender, Map, Empty Map, Explorer Map, Spyglass"),
    ("Plant food", "Apple, Beetroot, Carrot, Chorus Fruit, Glow Berries, Melon Slice, Sweet Berries"),
    ("Golden food", "Golden Apple, Enchanted Golden Apple, Golden Carrot"),
    ("Raw food", "Raw Beef, Raw Chicken, Raw Mutton, Raw Porkchop, Raw Rabbit, Raw Cod, Raw Salmon, Potato, Tropical Fish"),
    ("Cooked food", "Steak, Cooked Chicken, Cooked Mutton, Cooked Porkchop, Cooked Rabbit, Cooked Cod, Cooked Salmon, Baked Potato, Dried Kelp"),
    ("Crafted food", "Bread, Cookie, Mushroom Stew, Rabbit Stew, Suspicious Stew, Beetroot Soup, Pumpkin Pie"),
    ("Poisonous food", "Pufferfish, Rotten Flesh, Spider Eye, Poisonous Potato"),
    ("Seeds", "Beetroot Seeds, Cocoa Beans, Melon Seeds, Nether Wart, Pitcher Pod, Pumpkin Seeds, Torchflower Seeds, Wheat Seeds"),
    ("Raw materials", "Amethyst Shard, Armadillo Scute, Blaze Rod, Bone, Breeze Rod, Clay Ball, Coal, Diamond, Disc Fragment, Dragon's Breath, Echo Shard, Egg, Blue Egg, Brown Egg, Emerald, Feather, Flint, Ghast Tear, Glowstone Dust, Gunpowder, Heart of the Sea, Honeycomb, Ink Sac, Glow Ink Sac, Kelp, Lapis Lazuli, Leather, Magma Cream, Nautilus Shell, Nether Quartz, Nether Star, Phantom Membrane, Prismarine Shard, Prismarine Crystals, Rabbit Hide, Rabbit's Foot, Raw Copper, Raw Gold, Raw Iron, Redstone Dust, Resin Clump, Shulker Shell, Slimeball, Snowball, Stick, String, Turtle Scute, Wheat"),
    ("Dyes", "White Dye, Light Gray Dye, Gray Dye, Black Dye, Brown Dye, Red Dye, Orange Dye, Yellow Dye, Lime Dye, Green Dye, Cyan Dye, Light Blue Dye, Blue Dye, Purple Dye, Magenta Dye, Pink Dye"),
    ("Banner patterns", "Bordure Indented Banner Pattern, Creeper Charge Banner Pattern, Field Masoned Banner Pattern, Flow Banner Pattern, Flower Charge Banner Pattern, Globe Banner Pattern, Guster Banner Pattern, Skull Charge Banner Pattern, Snout Banner Pattern, Thing Banner Pattern"),
    ("Pottery sherds", "Angler Pottery Sherd, Archer Pottery Sherd, Arms Up Pottery Sherd, Blade Pottery Sherd, Brewer Pottery Sherd, Burn Pottery Sherd, Danger Pottery Sherd, Explorer Pottery Sherd, Flow Pottery Sherd, Friend Pottery Sherd, Guster Pottery Sherd, Heart Pottery Sherd, Heartbreak Pottery Sherd, Howl Pottery Sherd, Miner Pottery Sherd, Mourner Pottery Sherd, Plenty Pottery Sherd, Prize Pottery Sherd, Scrape Pottery Sherd, Sheaf Pottery Sherd, Shelter Pottery Sherd, Skull Pottery Sherd, Snort Pottery Sherd"),
    ("Smithing templates", "Bolt Armor Trim, Coast Armor Trim, Dune Armor Trim, Eye Armor Trim, Flow Armor Trim, Host Armor Trim, Raiser Armor Trim, Rib Armor Trim, Sentry Armor Trim, Shaper Armor Trim, Silence Armor Trim, Snout Armor Trim, Spire Armor Trim, Tide Armor Trim, Vex Armor Trim, Ward Armor Trim, Wayfinder Armor Trim, Wild Armor Trim, Netherite Upgrade"),
]

DOTA_URL = "https://dota2.fandom.com/wiki/Items"
# (section, category, "Name=cost; ...") from the wiki's item data (shop type field).
DOTA = [
    ("Basics", "Consumables", "Aghanim's Shard=1400; Blood Grenade=50; Bottle=675; Clarity=50; Dust of Appearance=80; Enchanted Mango=65; Faerie Fire=65; Healing Salve=100; Observer Ward=0; Sentry Ward=50; Smoke of Deceit=50; Tango=90; Town Portal Scroll=100"),
    ("Basics", "Attributes", "Band of Elvenskin=450; Belt of Strength=450; Blade of Alacrity=1000; Circlet=155; Crown=450; Diadem=1000; Gauntlets of Strength=140; Iron Branch=50; Mantle of Intelligence=140; Ogre Axe=1000; Robe of the Magi=450; Slippers of Agility=140; Staff of Wizardry=1000"),
    ("Basics", "Equipment", "Blades of Attack=450; Blight Stone=300; Blitz Knuckles=1000; Broadsword=1000; Chainmail=550; Claymore=1350; Gloves of Haste=450; Helm of Iron Will=975; Infused Raindrops=225; Javelin=900; Mithril Hammer=1600; Orb of Venom=250; Quelling Blade=100; Ring of Protection=175"),
    ("Basics", "Miscellaneous", "Blink Dagger=2250; Boots of Speed=500; Cloak=800; Fluffy Hat=250; Gem of True Sight=900; Ghost Scepter=1500; Morbid Mask=900; Regular Stick=322; Ring of Health=700; Ring of Regen=175; Ring of Tarrasque=1800; Sage's Mask=175; Shadow Amulet=1000; Tiara of Selemene=1800; Voodoo Mask=700; Wind Lace=250"),
    ("Basics", "Secret Shop", "Cornucopia=1200; Demon Edge=2200; Eaglesong=2800; Energy Booster=800; Hyperstone=2000; Mystic Staff=2800; Platemail=1400; Point Booster=1200; Reaver=2800; Sacred Relic=3400; Talisman of Evasion=1300; Ultimate Orb=2800; Vitality Booster=1000; Void Stone=700"),
    ("Upgrades", "Accessories", "Falcon Blade=1125; Hand of Midas=2200; Helm of the Dominator=2625; Helm of the Overlord=5725; Magic Wand=572; Mask of Madness=1900; Moon Shard=4000; Oblivion Staff=1625; Orb of Corrosion=900; Perseverance=1400; Phase Boots=1500; Soul Ring=805"),
    ("Upgrades", "Support", "Arcane Boots=1300; Boots of Bearing=4275; Buckler=425; Drum of Endurance=1650; Guardian Greaves=4950; Headdress=425; Holy Locket=2350; Mekansm=1775; Parasma=5975; Pavise=1400; Pipe of Insight=3725; Ring of Basilius=425; Spirit Vessel=2780; Tranquil Boots=925; Urn of Shadows=880; Vladmir's Offering=2200"),
    ("Upgrades", "Magical", "Aether Lens=2275; Aghanim's Scepter=4200; Eul's Scepter of Divinity=2625; Force Staff=2200; Gleipnir=5450; Glimmer Cape=2150; Octarine Core=4800; Orchid Malevolence=3275; Refresher Orb=5000; Rod of Atos=2250; Scythe of Vyse=5200; Solar Crest=2700; Veil of Discord=1725; Wind Waker=6825; Witch Blade=2775"),
    ("Upgrades", "Armor", "Aeon Disk=3000; Assault Cuirass=5125; Black King Bar=4050; Blade Mail=2100; Bloodstone=4400; Crimson Guard=3725; Eternal Shroud=3600; Heart of Tarrasque=5200; Hurricane Pike=4450; Linken's Sphere=4800; Lotus Orb=3850; Manta Style=4550; Shiva's Guard=5175; Soul Booster=3000; Vanguard=1700"),
    ("Upgrades", "Weapons", "Abyssal Blade=5525; Armlet of Mordiggian=2500; Battle Fury=4100; Bloodthorn=6625; Butterfly=5450; Crystalys=2000; Daedalus=5100; Desolator=3500; Disperser=6100; Divine Rapier=5600; Ethereal Blade=5375; Khanda=5400; Meteor Hammer=2850; Monkey King Bar=4700; Nullifier=4375; Radiance=4700; Revenant's Brooch=4900; Shadow Blade=3000; Silver Edge=5450; Skull Basher=2875"),
    ("Upgrades", "Artifacts", "Arcane Blink=6800; Diffusal Blade=2500; Dragon Lance=1900; Echo Sabre=2700; Eye of Skadi; Harpoon=4700; Heaven's Halberd=3550; Kaya=2100; Kaya and Sange=4050; Maelstrom=2950; Mage Slayer=2825; Mjollnir=5500; Overwhelming Blink=6800; Phylactery=2400; Sange=2100; Sange and Yasha=4200; Satanic=5050; Swift Blink=6800; Yasha=2100; Yasha and Kaya=4000"),
    ("Neutral items", "Tier 1", "Arcane Ring; Broom Handle; Duelist Gloves; Faded Broach; Lance of Pursuit; Occult Bracelet; Pig Pole; Royal Jelly; Safety Bubble; Seeds of Serenity; Spark of Courage; Trusty Shovel"),
    ("Neutral items", "Tier 2", "Bullwhip; Dragon Scale; Eye of the Vizier; Gossamer Cape; Grove Bow; Light Collector; Orb of Destruction; Philosopher's Stone; Pupil's Gift; Specialist's Array; Vampire Fangs; Whisper of the Dread"),
    ("Neutral items", "Tier 3", "Ceremonial Robe; Cloak of Flames; Craggy Coat; Dandelion Amulet; Defiant Shell; Doubloon; Elven Tunic; Enchanted Quiver; Nemesis Curse; Ogre Seal Totem; Paladin Sword; Psychic Headband; Vindicator's Axe"),
    ("Neutral items", "Tier 4", "Ancient Guardian; Ascetic's Cap; Aviana's Feather; Havoc Hammer; Martyr's Plate; Mind Breaker; Ninja Gear; Rattlecage; Stormcrafter; Telescope; Timeless Relic; Trickster Cloak"),
    ("Neutral items", "Tier 5", "Apex; Arcanist's Armor; Book of Shadows; Book of the Dead; Force Boots; Giant's Ring; Magic Lamp; Mirror Shield; Pirate Hat; Seer Stone; Stygian Desolator; Unwavering Condition"),
    ("Special", "Roshan & Tormentor drops", "Aegis of the Immortal; Aghanim's Blessing - Roshan; Cheese; Refresher Shard; Roshan's Banner; Aghanim's Shard - Roshan"),
]

VALORANT_WEAPONS_URL = "https://valorant.fandom.com/wiki/Weapons"
VALORANT_SHIELDS_URL = "https://valorant.fandom.com/wiki/Armor_and_Shield"
VALORANT = [
    ("Weapons", "Sidearms", "Classic=0; Shorty=300; Frenzy=450; Ghost=500; Bandit=600; Sheriff=800", VALORANT_WEAPONS_URL),
    ("Weapons", "SMGs", "Stinger=1100; Spectre=1600", VALORANT_WEAPONS_URL),
    ("Weapons", "Shotguns", "Bucky=850; Judge=1850", VALORANT_WEAPONS_URL),
    ("Weapons", "Rifles", "Bulldog=2050; Guardian=2250; Phantom=2900; Vandal=2900", VALORANT_WEAPONS_URL),
    ("Weapons", "Sniper rifles", "Marshal=950; Outlaw=2400; Operator=4700", VALORANT_WEAPONS_URL),
    ("Weapons", "Machine guns", "Ares=1600; Odin=3200", VALORANT_WEAPONS_URL),
    ("Weapons", "Melee", "Melee=0", VALORANT_WEAPONS_URL),
    ("Armor & shields", "Armor & shields", "Light Armor=400; Regen Shield=650; Heavy Armor=1000", VALORANT_SHIELDS_URL),
]

FACTORIO_URL = "https://wiki.factorio.com/Materials_and_recipes"
FACTORIO = [
    ("Logistics", "Wooden chest, Iron chest, Steel chest, Storage tank, Transport belt, Fast transport belt, Express transport belt, Turbo transport belt, Underground belt, Fast underground belt, Express underground belt, Turbo underground belt, Splitter, Fast splitter, Express splitter, Turbo splitter, Burner inserter, Inserter, Long-handed inserter, Fast inserter, Bulk inserter, Stack inserter, Small electric pole, Medium electric pole, Big electric pole, Substation, Pipe, Pipe to ground, Pump, Rail, Rail ramp, Rail support, Train stop, Rail signal, Rail chain signal, Locomotive, Cargo wagon, Fluid wagon, Artillery wagon, Car, Tank, Spidertron, Spidertron remote, Logistic robot, Construction robot, Active provider chest, Passive provider chest, Storage chest, Buffer chest, Requester chest, Roboport, Lamp, Red wire, Green wire, Arithmetic combinator, Decider combinator, Selector combinator, Constant combinator, Power switch, Programmable speaker, Display panel, Stone brick, Concrete, Hazard concrete, Refined concrete, Refined hazard concrete, Landfill, Artificial yumako soil, Overgrowth yumako soil, Artificial jellynut soil, Overgrowth jellynut soil, Ice platform, Foundation, Cliff explosives"),
    ("Production", "Repair pack, Blueprint, Deconstruction planner, Upgrade planner, Blueprint book, Boiler, Steam engine, Solar panel, Accumulator, Nuclear reactor, Heat pipe, Heat exchanger, Steam turbine, Fusion reactor, Fusion generator, Burner mining drill, Electric mining drill, Big mining drill, Offshore pump, Pumpjack, Stone furnace, Steel furnace, Electric furnace, Foundry, Recycler, Agricultural tower, Biochamber, Captive biter spawner, Assembling machine 1, Assembling machine 2, Assembling machine 3, Oil refinery, Chemical plant, Centrifuge, Electromagnetic plant, Cryogenic plant, Lab, Biolab, Lightning rod, Lightning collector, Heating tower, Beacon, Speed module, Speed module 2, Speed module 3, Efficiency module, Efficiency module 2, Efficiency module 3, Productivity module, Productivity module 2, Productivity module 3, Quality module, Quality module 2, Quality module 3"),
    ("Intermediate products", "Wood, Coal, Stone, Iron ore, Copper ore, Uranium ore, Raw fish, Ice, Iron plate, Copper plate, Steel plate, Solid fuel, Plastic bar, Sulfur, Battery, Explosives, Carbon, Water barrel, Crude oil barrel, Petroleum gas barrel, Light oil barrel, Heavy oil barrel, Lubricant barrel, Sulfuric acid barrel, Fluoroketone (hot) barrel, Fluoroketone (cold) barrel, Iron gear wheel, Iron stick, Copper cable, Barrel, Electronic circuit, Advanced circuit, Processing unit, Engine unit, Electric engine unit, Flying robot frame, Low density structure, Rocket fuel, Uranium-235, Uranium-238, Uranium fuel cell, Depleted uranium fuel cell, Nuclear fuel, Calcite, Tungsten ore, Tungsten carbide, Tungsten plate, Scrap, Holmium ore, Holmium plate, Superconductor, Supercapacitor, Yumako seed, Jellynut seed, Yumako, Jellynut, Iron bacteria, Copper bacteria, Spoilage, Nutrients, Bioflux, Yumako mash, Jelly, Carbon fiber, Biter egg, Pentapod egg, Tree seed, Lithium, Lithium plate, Quantum processor, Fusion power cell, Automation science pack, Logistic science pack, Military science pack, Chemical science pack, Production science pack, Utility science pack, Space science pack, Metallurgic science pack, Electromagnetic science pack, Agricultural science pack, Cryogenic science pack, Promethium science pack"),
    ("Space", "Rocket silo, Rocket part, Cargo landing pad, Cargo bay, Space platform foundation, Space platform hub, Asteroid collector, Crusher, Thruster, Satellite, Space platform starter pack, Metallic asteroid chunk, Carbonic asteroid chunk, Oxide asteroid chunk, Promethium asteroid chunk"),
    ("Combat", "Pistol, Submachine gun, Railgun, Tesla gun, Shotgun, Combat shotgun, Rocket launcher, Flamethrower, Firearm magazine, Piercing rounds magazine, Uranium rounds magazine, Shotgun shells, Piercing shotgun shells, Cannon shell, Explosive cannon shell, Uranium cannon shell, Explosive uranium cannon shell, Artillery shell, Rocket, Explosive rocket, Atomic bomb, Capture bot rocket, Flamethrower ammo, Railgun ammo, Tesla ammo, Grenade, Cluster grenade, Poison capsule, Slowdown capsule, Defender capsule, Distractor capsule, Destroyer capsule, Light armor, Heavy armor, Modular armor, Power armor, Power armor MK2, Mech armor, Portable solar panel, Portable fission reactor, Portable fusion reactor, Personal battery, Personal battery MK2, Personal battery MK3, Belt immunity equipment, Exoskeleton, Personal roboport, Personal roboport MK2, Nightvision, Toolbelt equipment, Energy shield, Energy shield MK2, Personal laser defense, Discharge defense, Discharge defense remote, Wall, Gate, Radar, Land mine, Gun turret, Laser turret, Flamethrower turret, Artillery turret, Artillery targeting remote, Rocket turret, Tesla turret, Railgun turret"),
]

SATISFACTORY_URL = "https://satisfactory.wiki.gg/wiki/Category:Items"
SATISFACTORY = [
    ("Ores", "Bauxite, Caterium Ore, Coal, Copper Ore, Iron Ore, Limestone, Raw Quartz, SAM, Sulfur, Uranium"),
    ("Ingots", "Aluminum Ingot, Caterium Ingot, Copper Ingot, Ficsite Ingot, Iron Ingot, Steel Ingot"),
    ("Minerals & materials", "Aluminum Scrap, Black Powder, Cable, Concrete, Copper Powder, Dark Matter Crystal, Diamonds, Plastic, Polymer Resin, Quartz Crystal, Quickwire, Rubber, Silica, Smokeless Powder, Time Crystal, Wire"),
    ("Standard parts", "Alclad Aluminum Sheet, Aluminum Casing, Copper Sheet, Encased Industrial Beam, Ficsite Trigon, Fused Modular Frame, Heavy Modular Frame, Iron Plate, Iron Rod, Modular Frame, Reinforced Iron Plate, Screws, Steel Beam, Steel Pipe"),
    ("Industrial parts", "Cooling System, Heat Sink, Motor, Pressure Conversion Cube, Rotor, Stator, Turbo Motor"),
    ("Electronics", "AI Limiter, Circuit Board, Computer, Crystal Oscillator, High-Speed Connector, Neural-Quantum Processor, Radio Control Unit, SAM Fluctuator, Supercomputer, Superposition Oscillator"),
    ("Project Assembly parts", "Adaptive Control Unit, AI Expansion Server, Assembly Director System, Automated Wiring, Ballistic Warp Drive, Biochemical Sculptor, Magnetic Field Generator, Modular Engine, Nuclear Pasta, Smart Plating, Thermal Propulsion Rocket, Versatile Framework"),
    ("Fuels", "Battery, Compacted Coal, Packaged Fuel, Packaged Heavy Oil Residue, Packaged Ionized Fuel, Packaged Liquid Biofuel, Packaged Oil, Packaged Rocket Fuel, Packaged Turbofuel, Petroleum Coke"),
    ("Packaged fluids & containers", "Empty Canister, Empty Fluid Tank, Packaged Alumina Solution, Packaged Nitric Acid, Packaged Nitrogen Gas, Packaged Sulfuric Acid, Packaged Water"),
    ("Nuclear", "Electromagnetic Control Rod, Encased Plutonium Cell, Encased Uranium Cell, Ficsonium, Ficsonium Fuel Rod, Non-Fissile Uranium, Plutonium Fuel Rod, Plutonium Pellet, Plutonium Waste, Uranium Fuel Rod, Uranium Waste"),
    ("Biomass", "Alien DNA Capsule, Alien Protein, Alien Remains, Biomass, Fabric, Flower Petals, Leaves, Mycelia, Solid Biofuel, Vines, Wood"),
    ("Alien & special", "Alien Power Matrix, FICSIT Coupon, Hard Drive, Mercer Sphere, Power Shard, Power Slug, Reanimated SAM, Singularity Cell, Somersloop"),
    ("Equipment", "Beacon, Blade Runners, Boom Box, Chainsaw, Gas Mask, Hazmat Suit, Hoverpack, Jetpack, Nobelisk Detonator, Object Scanner, Parachute, Rebar Gun, Rifle, Xeno-Basher, Xeno-Zapper, Zipline"),
    ("Consumables", "Bacon Agaric, Beryl Nut, Medicinal Inhaler, Paleberry"),
]

COD_URL = "https://www.callofduty.com/blog/2026/10/call-of-duty-modern-warfare-4-launch-multiplayer-operators-weapons-equipment-create-a-class"
COD = [
    ("Primary weapons", "Assault rifles", "Han 86, M4, Hyeon Burst, Patriot XMR, Kastov 762, Oden, Axion, Cronen Squall"),
    ("Primary weapons", "SMGs", "ISO Nightshade, VEL 46, Wz.55 Striga, PPSh-41, X-58 Nyx"),
    ("Primary weapons", "Shotguns", "Rezi 12, Warlord"),
    ("Primary weapons", "LMGs", "FiNN LMG, Type 73, APOC-338"),
    ("Primary weapons", "Marksman rifles", "MAR-9, Oris 8.6, Mosin-Nagant"),
    ("Primary weapons", "Sniper rifles", "KG-7 Vulcan, Astaroth .57, Signal 50"),
    ("Secondary weapons", "Pistols", "SANG 9mm, Krait P68, .50 GS, Mojave .357"),
    ("Secondary weapons", "Launchers", "PILA, RPG-8, JOKR, PM-40 Anvil"),
    ("Secondary weapons", "Melee", "FSS Carbon Edge 1095"),
    ("Equipment", "Lethal", "Frag Grenade, Sticky Grenade, Drill Charge, Proximity Mine, Zip Gun, Trip Wire, Thermite, Molotov Cocktail, Claymore, C4, Throwing Knife"),
    ("Equipment", "Tactical", "Flash Grenade, Smoke Grenade, Snapshot Grenade, Concussion Grenade, Heartbeat Sensor, Shock Stick, Decoy Grenade, Stim, Screamer Mine"),
    ("Equipment", "Field upgrades", "Portable Radar, DDOS, Munitions Box, SAM Airburst Turret, Riot Shield, Trophy System, Seeker Drone, Inflatable Decoy, Smoke Wall, Recon Drone, Razor Wire Trap, Tactical Insertion"),
]
