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
