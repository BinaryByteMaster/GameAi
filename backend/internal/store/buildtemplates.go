package store

// Build templates say what a "build" is in each game: which groups of items it
// has (a League item build, a Valorant loadout, a Factorio factory setup...),
// how many items each group holds, which item sections/categories fit, and
// whether a group records a quantity. The API validates builds against them
// and the website draws the Build Lab form from them, so a game's build shape
// lives in one place. Section and category names match item_categories.

// Quantity kinds a slot can record. Empty means the slot has no quantity.
const (
	QtyCount  = "count"   // how many (blocks, machines)
	QtyPerMin = "per_min" // a rate in items per minute
)

type BuildSlot struct {
	Key   string `json:"key"`
	Label string `json:"label"`
	Hint  string `json:"hint,omitempty"`
	Max   int    `json:"max"`
	// Ordered slots show their items numbered in the order they were picked.
	Ordered bool `json:"ordered"`
	// An item fits when its section is in Sections or its category is in
	// Categories. Both empty means any item of the game fits.
	Sections   []string `json:"sections"`
	Categories []string `json:"categories"`
	// DefaultCategory is what the picker shows before the user searches.
	DefaultCategory string `json:"default_category,omitempty"`
	Quantity        string `json:"quantity,omitempty"`
}

type BuildTemplate struct {
	Kind string `json:"kind"` // e.g. "Item build", "Loadout"
	Noun string `json:"noun"` // lower-case word for one build: "build", "loadout", "setup"
	// Character is the label for the game's playable character ("Champion"),
	// empty when the game's builds have none.
	Character string      `json:"character,omitempty"`
	Slots     []BuildSlot `json:"slots"`
	// DefaultSlot receives items sent as bare names, and items saved before
	// builds had slots.
	DefaultSlot string `json:"default_slot"`
}

// MaxBuildEntries is the most items one build can hold across all its slots
// (build_items.position allows 0..99).
const MaxBuildEntries = 100

var buildTemplates = map[string]BuildTemplate{
	"league-of-legends": {
		Kind: "Item build", Noun: "build", Character: "Champion", DefaultSlot: "core",
		Slots: []BuildSlot{
			{Key: "starter", Label: "Starting items", Max: 3, Categories: []string{"Starter", "Potions & consumables", "Trinkets"}, DefaultCategory: "Starter"},
			{Key: "core", Label: "Core items", Hint: "In the order you buy them.", Max: 6, Ordered: true, Sections: []string{"Shop items"}, DefaultCategory: "Legendary"},
		},
	},
	"dota-2": {
		Kind: "Item build", Noun: "build", Character: "Hero", DefaultSlot: "core",
		Slots: []BuildSlot{
			{Key: "starter", Label: "Starting items", Max: 6, Sections: []string{"Basics"}, DefaultCategory: "Consumables"},
			{Key: "core", Label: "Core items", Hint: "In the order you buy them.", Max: 6, Ordered: true, Sections: []string{"Basics", "Upgrades"}, DefaultCategory: "Weapons"},
			{Key: "neutral", Label: "Neutral item", Max: 1, Sections: []string{"Neutral items"}, DefaultCategory: "Tier 1"},
		},
	},
	"valorant": {
		Kind: "Loadout", Noun: "loadout", Character: "Agent", DefaultSlot: "primary",
		Slots: []BuildSlot{
			{Key: "primary", Label: "Primary weapon", Max: 1, Categories: []string{"SMGs", "Shotguns", "Rifles", "Sniper rifles", "Machine guns"}, DefaultCategory: "Rifles"},
			{Key: "sidearm", Label: "Sidearm", Max: 1, Categories: []string{"Sidearms"}},
			{Key: "shield", Label: "Shield", Max: 1, Categories: []string{"Armor & shields"}},
		},
	},
	"call-of-duty": {
		Kind: "Loadout", Noun: "loadout", DefaultSlot: "primary",
		Slots: []BuildSlot{
			{Key: "primary", Label: "Primary weapon", Max: 1, Sections: []string{"Primary weapons"}, DefaultCategory: "Assault rifles"},
			{Key: "secondary", Label: "Secondary weapon", Max: 1, Sections: []string{"Secondary weapons"}, DefaultCategory: "Pistols"},
			{Key: "lethal", Label: "Lethal", Max: 1, Categories: []string{"Lethal"}},
			{Key: "tactical", Label: "Tactical", Max: 1, Categories: []string{"Tactical"}},
			{Key: "field_upgrade", Label: "Field upgrade", Max: 1, Categories: []string{"Field upgrades"}},
		},
	},
	"minecraft": {
		Kind: "Build setup", Noun: "setup", DefaultSlot: "materials",
		Slots: []BuildSlot{
			{Key: "materials", Label: "Materials", Hint: "Blocks and items the build needs, with how many.", Max: 40, Quantity: QtyCount, DefaultCategory: "Lumber"},
			{Key: "gear", Label: "Tools & gear", Max: 12, Categories: []string{"Tools", "Weapons", "Armor", "Animal gear"}, DefaultCategory: "Tools"},
		},
	},
	"factorio": {
		Kind: "Factory setup", Noun: "setup", DefaultSlot: "machines",
		Slots: []BuildSlot{
			{Key: "machines", Label: "Machines & logistics", Hint: "How many of each building.", Max: 30, Quantity: QtyCount, Categories: []string{"Production", "Logistics"}, DefaultCategory: "Production"},
			{Key: "inputs", Label: "Inputs", Hint: "Items per minute going in.", Max: 12, Quantity: QtyPerMin, DefaultCategory: "Intermediate products"},
			{Key: "outputs", Label: "Outputs", Hint: "Items per minute coming out.", Max: 12, Quantity: QtyPerMin, DefaultCategory: "Intermediate products"},
		},
	},
	"satisfactory": {
		Kind: "Factory setup", Noun: "setup", DefaultSlot: "outputs",
		Slots: []BuildSlot{
			{Key: "inputs", Label: "Inputs", Hint: "Items per minute going in.", Max: 12, Quantity: QtyPerMin, DefaultCategory: "Ores"},
			{Key: "outputs", Label: "Outputs", Hint: "Items per minute coming out. Describe the machines in the notes.", Max: 12, Quantity: QtyPerMin, DefaultCategory: "Standard parts"},
			{Key: "equipment", Label: "Equipment", Max: 6, Categories: []string{"Equipment"}},
		},
	},
}

// TemplateFor returns the game's build template, or nil when the game has none.
func TemplateFor(slug string) *BuildTemplate {
	t, ok := buildTemplates[slug]
	if !ok {
		return nil
	}
	return &t
}

func (t *BuildTemplate) slot(key string) *BuildSlot {
	for i := range t.Slots {
		if t.Slots[i].Key == key {
			return &t.Slots[i]
		}
	}
	return nil
}

// fits reports whether an item with this section and category may go in the slot.
func (s *BuildSlot) fits(section, category string) bool {
	if len(s.Sections) == 0 && len(s.Categories) == 0 {
		return true
	}
	for _, x := range s.Sections {
		if x == section {
			return true
		}
	}
	for _, x := range s.Categories {
		if x == category {
			return true
		}
	}
	return false
}
