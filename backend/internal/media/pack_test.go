package media

import (
	"archive/zip"
	"bytes"
	"testing"
)

func pack(files map[string]string) []byte {
	var b bytes.Buffer
	z := zip.NewWriter(&b)
	for n, s := range files {
		w, _ := z.Create(n)
		_, _ = w.Write([]byte(s))
	}
	_ = z.Close()
	return b.Bytes()
}

func TestCheckPack(t *testing.T) {
	const m = `{"header":{"uuid":"69d99ce0-832a-4421-b3dc-925557c21ea4"}}`
	for name, c := range map[string]struct {
		data []byte
		ok   bool
	}{
		"pack":            {pack(map[string]string{"manifest.json": m, "structures/a/door.mcstructure": "x"}), true},
		"in a folder":     {pack(map[string]string{"Door/manifest.json": m, "Door/pack_icon.png": "x"}), true},
		"not a zip":       {[]byte("hello"), false},
		"no manifest":     {pack(map[string]string{"structures/door.mcstructure": "x"}), false},
		"empty manifest":  {pack(map[string]string{"manifest.json": "{}"}), false},
		"program inside":  {pack(map[string]string{"manifest.json": m, "run.exe": "x"}), false},
		"script inside":   {pack(map[string]string{"manifest.json": m, "scripts/main.js": "x"}), false},
		"path escape":     {pack(map[string]string{"manifest.json": m, "../evil.json": "x"}), false},
		"absolute path":   {pack(map[string]string{"manifest.json": m, "/etc/evil.json": "x"}), false},
		"windows path":    {pack(map[string]string{"manifest.json": m, `..\evil.json`: "x"}), false},
		"unpacks too big": {pack(map[string]string{"manifest.json": m, "a.txt": string(make([]byte, maxPackUnpacked))}), false},
	} {
		if err := CheckPack(c.data); (err == nil) != c.ok {
			t.Errorf("%s: %v", name, err)
		}
	}
}

func TestPackName(t *testing.T) {
	for in, want := range map[string]string{
		"Door5x5-compact-v2.mcpack": "Door5x5-compact-v2.mcpack",
		`C:\x\My door.MCPACK`:       "My door.mcpack",
		"a\"b\r\n;c.exe":            "abc.exe.mcpack",
		"":                          "pack.mcpack",
		"../..":                     "pack.mcpack",
	} {
		if got := PackName(in); got != want {
			t.Errorf("%q: got %q, want %q", in, got, want)
		}
	}
}
