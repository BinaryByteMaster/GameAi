package media

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"path"
	"strings"
	"unicode"
)

const (
	// MaxPackBytes is the largest Minecraft pack we accept.
	MaxPackBytes = 5 << 20
	// PackType is how packs are stored and served: always a download, never shown.
	PackType = "application/octet-stream"

	maxPackEntries  = 1000
	maxPackUnpacked = 60 << 20
	maxManifest     = 64 << 10
)

// packFiles are the kinds of file a shared pack may hold. Scripts and programs
// are left out on purpose: other players install what they download here.
var packFiles = map[string]bool{
	".json": true, ".mcstructure": true, ".mcfunction": true, ".lang": true,
	".png": true, ".tga": true, ".jpg": true, ".jpeg": true, ".txt": true, ".md": true,
}

var ErrNotPack = errors.New("the file must be a Minecraft pack (.mcpack) with a manifest.json inside")

// CheckPack looks inside a .mcpack (a zip) without unpacking it to disk: it
// needs a manifest.json with a header, and may hold only packFiles.
func CheckPack(data []byte) error {
	z, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return ErrNotPack
	}
	if len(z.File) > maxPackEntries {
		return errors.New("the pack has too many files inside")
	}
	var manifest *zip.File
	var total uint64
	for _, f := range z.File {
		if strings.Contains(f.Name, `\`) || strings.HasPrefix(f.Name, "/") || path.Clean("/"+f.Name) != "/"+strings.TrimSuffix(f.Name, "/") {
			return errors.New("the pack has an unsafe file name inside")
		}
		if strings.HasSuffix(f.Name, "/") {
			continue
		}
		if f.UncompressedSize64 > maxPackUnpacked {
			return errors.New("the pack is too large when unpacked")
		}
		if total += f.UncompressedSize64; total > maxPackUnpacked {
			return errors.New("the pack is too large when unpacked")
		}
		if !packFiles[strings.ToLower(path.Ext(f.Name))] {
			return errors.New("packs can hold structures, functions, text and pictures only; this one also has " + path.Base(f.Name))
		}
		// At the top, or in the pack's one folder.
		if path.Base(f.Name) == "manifest.json" && strings.Count(f.Name, "/") <= 1 && manifest == nil {
			manifest = f
		}
	}
	if manifest == nil {
		return ErrNotPack
	}
	r, err := manifest.Open()
	if err != nil {
		return ErrNotPack
	}
	defer r.Close()
	raw, err := io.ReadAll(io.LimitReader(r, maxManifest))
	if err != nil {
		return ErrNotPack
	}
	var m struct {
		Header struct {
			UUID string `json:"uuid"`
		} `json:"header"`
	}
	if json.Unmarshal(bytes.TrimPrefix(raw, []byte("\xef\xbb\xbf")), &m) != nil || m.Header.UUID == "" {
		return ErrNotPack
	}
	return nil
}

// PackName cleans the file name a player's download will get. It always ends in .mcpack.
func PackName(name string) string {
	name = path.Base(strings.ReplaceAll(name, `\`, "/"))
	if len(name) >= 7 && strings.EqualFold(name[len(name)-7:], ".mcpack") {
		name = name[:len(name)-7]
	}
	name = strings.Map(func(r rune) rune {
		if unicode.IsLetter(r) || unicode.IsDigit(r) || strings.ContainsRune(" ._()+-", r) {
			return r
		}
		return -1
	}, name)
	name = strings.Trim(name, " .")
	if r := []rune(name); len(r) > 80 {
		name = strings.Trim(string(r[:80]), " .")
	}
	if name == "" {
		name = "pack"
	}
	return name + ".mcpack"
}
