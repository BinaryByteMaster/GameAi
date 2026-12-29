package media

import (
	"encoding/binary"
	"errors"
	"io"
	"os"
)

const (
	// MaxVideoBytes is the largest video file we accept. The free Supabase plan
	// has 1 GB of storage and limited monthly egress, so videos stay short.
	MaxVideoBytes = 30 << 20
	// MaxVideoMillis is the longest video we accept (checked for MP4/MOV;
	// WebM is held to it by the browser and by MaxVideoBytes).
	MaxVideoMillis = 5 * 60_000
	// MaxVideoEdge caps the size a browser may report for a video.
	MaxVideoEdge = 4000
)

// VideoTypes are the stored video types (a QuickTime .mov is stored as MP4:
// it is the same container).
var VideoTypes = []string{"video/mp4", "video/webm"}

var ErrNotVideo = errors.New("the file must be an MP4, MOV or WebM video")

// Video describes a checked video file.
type Video struct {
	Ext, ContentType string
	// DurationMs is -1 when the file does not say (WebM).
	DurationMs int
}

// CheckVideo looks at a video file's first bytes to learn its type, and for
// MP4/MOV reads its length. It never decodes the video.
func CheckVideo(f *os.File, size int64) (Video, error) {
	head := make([]byte, 12)
	if _, err := f.ReadAt(head, 0); err != nil {
		return Video{}, ErrNotVideo
	}
	switch {
	case string(head[4:8]) == "ftyp":
		ms, err := mp4Duration(f, size)
		if err != nil {
			return Video{}, ErrNotVideo
		}
		if ms > MaxVideoMillis {
			return Video{}, errors.New("videos can be at most 5 minutes long")
		}
		return Video{Ext: "mp4", ContentType: "video/mp4", DurationMs: ms}, nil
	case binary.BigEndian.Uint32(head[0:4]) == 0x1A45DFA3: // EBML (WebM)
		return Video{Ext: "webm", ContentType: "video/webm", DurationMs: -1}, nil
	}
	return Video{}, ErrNotVideo
}

// mp4Duration finds moov/mvhd in an ISO media file and returns its length.
func mp4Duration(r io.ReaderAt, size int64) (int, error) {
	moov, moovSize, err := findBox(r, 0, size, "moov")
	if err != nil {
		return 0, err
	}
	mvhd, _, err := findBox(r, moov, moov+moovSize, "mvhd")
	if err != nil {
		return 0, err
	}
	b := make([]byte, 32)
	if _, err := r.ReadAt(b, mvhd); err != nil && !errors.Is(err, io.EOF) {
		return 0, err
	}
	var scale, dur uint64
	if b[0] == 1 { // version 1: 64-bit times
		scale = uint64(binary.BigEndian.Uint32(b[20:24]))
		dur = binary.BigEndian.Uint64(b[24:32])
	} else {
		scale = uint64(binary.BigEndian.Uint32(b[12:16]))
		dur = uint64(binary.BigEndian.Uint32(b[16:20]))
	}
	if scale == 0 {
		return 0, errors.New("no time scale")
	}
	ms := dur * 1000 / scale
	if ms > 1<<31-1 {
		ms = 1<<31 - 1
	}
	return int(ms), nil
}

// findBox scans the boxes between start and end for one of type name and
// returns where its contents begin and how long they are.
func findBox(r io.ReaderAt, start, end int64, name string) (int64, int64, error) {
	hdr := make([]byte, 16)
	for pos, n := start, 0; pos+8 <= end && n < 10000; n++ {
		if _, err := r.ReadAt(hdr[:8], pos); err != nil {
			return 0, 0, err
		}
		size := int64(binary.BigEndian.Uint32(hdr[0:4]))
		head := int64(8)
		switch size {
		case 1:
			if _, err := r.ReadAt(hdr[8:16], pos+8); err != nil {
				return 0, 0, err
			}
			size = int64(binary.BigEndian.Uint64(hdr[8:16]))
			head = 16
		case 0:
			size = end - pos
		}
		if size < head || pos+size > end {
			return 0, 0, errors.New("bad box")
		}
		if string(hdr[4:8]) == name {
			return pos + head, size - head, nil
		}
		pos += size
	}
	return 0, 0, errors.New("box not found")
}
