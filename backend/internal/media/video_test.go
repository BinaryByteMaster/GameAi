package media

import (
	"encoding/binary"
	"os"
	"path/filepath"
	"testing"
)

func box(name string, body []byte) []byte {
	b := make([]byte, 8, 8+len(body))
	binary.BigEndian.PutUint32(b, uint32(8+len(body)))
	copy(b[4:], name)
	return append(b, body...)
}

func mvhd(scale, dur uint32) []byte {
	b := make([]byte, 100)
	binary.BigEndian.PutUint32(b[12:], scale)
	binary.BigEndian.PutUint32(b[16:], dur)
	return box("mvhd", b)
}

func tempFile(t *testing.T, data []byte) (*os.File, int64) {
	t.Helper()
	p := filepath.Join(t.TempDir(), "v")
	if err := os.WriteFile(p, data, 0o600); err != nil {
		t.Fatal(err)
	}
	f, err := os.Open(p)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { f.Close() })
	return f, int64(len(data))
}

func TestCheckVideo(t *testing.T) {
	ftyp := box("ftyp", []byte("isom\x00\x00\x02\x00isomiso2avc1mp41"))
	mdat := box("mdat", make([]byte, 500))
	// moov after mdat, as many phones write it.
	ok := append(append(append([]byte{}, ftyp...), mdat...), box("moov", mvhd(1000, 42_500))...)
	f, n := tempFile(t, ok)
	v, err := CheckVideo(f, n)
	if err != nil || v.Ext != "mp4" || v.DurationMs != 42_500 {
		t.Fatalf("mp4: %+v %v", v, err)
	}

	long := append(append([]byte{}, ftyp...), box("moov", mvhd(600, 600*301))...)
	f, n = tempFile(t, long)
	if _, err := CheckVideo(f, n); err == nil {
		t.Fatal("video over 5 minutes accepted")
	}

	f, n = tempFile(t, append([]byte{0x1A, 0x45, 0xDF, 0xA3}, make([]byte, 40)...))
	if v, err := CheckVideo(f, n); err != nil || v.Ext != "webm" {
		t.Fatalf("webm: %+v %v", v, err)
	}

	for _, bad := range [][]byte{[]byte("not a video at all"), append([]byte{}, ftyp...), {0xFF, 0xD8, 0xFF, 0xE0, 0, 0, 0, 0, 0, 0, 0, 0}} {
		f, n = tempFile(t, bad)
		if _, err := CheckVideo(f, n); err == nil {
			t.Fatalf("accepted %q", bad)
		}
	}
}
