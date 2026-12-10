package media

import (
	"bytes"
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"testing"
)

func TestPrepare(t *testing.T) {
	big := image.NewNRGBA(image.Rect(0, 0, 3200, 1000))
	for x := 0; x < 3200; x += 7 {
		big.Set(x, x%1000, color.NRGBA{255, 0, 0, 255})
	}
	var pngBuf bytes.Buffer
	if err := png.Encode(&pngBuf, big); err != nil {
		t.Fatal(err)
	}
	p, err := Prepare(pngBuf.Bytes())
	if err != nil {
		t.Fatal(err)
	}
	if p.Width != MaxEdge || p.Height != 500 {
		t.Fatalf("want 1600x500, got %dx%d", p.Width, p.Height)
	}
	if _, err := jpeg.Decode(bytes.NewReader(p.Data)); err != nil {
		t.Fatalf("output is not a JPEG: %v", err)
	}

	small := image.NewRGBA(image.Rect(0, 0, 40, 30))
	var jpgBuf bytes.Buffer
	_ = jpeg.Encode(&jpgBuf, small, nil)
	p, err = Prepare(jpgBuf.Bytes())
	if err != nil || p.Width != 40 || p.Height != 30 {
		t.Fatalf("small JPEG: %+v %v", p, err)
	}

	for _, bad := range [][]byte{nil, []byte("hello"), []byte("<svg xmlns='http://www.w3.org/2000/svg'/>"), append([]byte{0xFF, 0xD8, 0xFF}, "junk"...)} {
		if _, err := Prepare(bad); err == nil {
			t.Fatalf("%q should be rejected", bad)
		}
	}
}
