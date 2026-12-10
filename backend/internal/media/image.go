package media

import (
	"bytes"
	"errors"
	"image"
	"image/color"
	"image/draw"
	"image/jpeg"
	"image/png"

	xdraw "golang.org/x/image/draw"
	"golang.org/x/image/webp"
)

const (
	// MaxUploadBytes is the largest photo file we accept from a browser.
	MaxUploadBytes = 8 << 20
	// MaxStoredBytes caps a stored (re-encoded) photo.
	MaxStoredBytes = 2 << 20
	// MaxEdge is the longest side of a stored photo, in pixels.
	MaxEdge = 1600
	// maxPixels refuses huge images before decoding them (decompression bombs).
	maxPixels = 50_000_000
)

var ErrNotImage = errors.New("the file must be a JPEG, PNG or WebP image")

// Photo is a photo ready to store.
type Photo struct {
	Data          []byte
	Width, Height int
}

// Prepare checks an uploaded image, shrinks it to at most MaxEdge pixels on
// its longest side and re-encodes it as JPEG. Re-encoding drops metadata such
// as camera location, and anything that is not really an image fails here.
func Prepare(data []byte) (Photo, error) {
	var decode func([]byte) (image.Image, error)
	var cfg image.Config
	var err error
	switch {
	case bytes.HasPrefix(data, []byte{0xFF, 0xD8, 0xFF}):
		cfg, err = jpeg.DecodeConfig(bytes.NewReader(data))
		decode = func(b []byte) (image.Image, error) { return jpeg.Decode(bytes.NewReader(b)) }
	case bytes.HasPrefix(data, []byte("\x89PNG\r\n\x1a\n")):
		cfg, err = png.DecodeConfig(bytes.NewReader(data))
		decode = func(b []byte) (image.Image, error) { return png.Decode(bytes.NewReader(b)) }
	case len(data) > 12 && string(data[0:4]) == "RIFF" && string(data[8:12]) == "WEBP":
		cfg, err = webp.DecodeConfig(bytes.NewReader(data))
		decode = func(b []byte) (image.Image, error) { return webp.Decode(bytes.NewReader(b)) }
	default:
		return Photo{}, ErrNotImage
	}
	if err != nil || cfg.Width < 1 || cfg.Height < 1 {
		return Photo{}, ErrNotImage
	}
	if cfg.Width*cfg.Height > maxPixels || cfg.Width > 20000 || cfg.Height > 20000 {
		return Photo{}, errors.New("the image is too large (over 50 megapixels)")
	}
	src, err := decode(data)
	if err != nil {
		return Photo{}, ErrNotImage
	}
	w, h := cfg.Width, cfg.Height
	if w > MaxEdge || h > MaxEdge {
		if w >= h {
			h, w = max(1, h*MaxEdge/w), MaxEdge
		} else {
			w, h = max(1, w*MaxEdge/h), MaxEdge
		}
	}
	// Draw onto an opaque background so transparent PNGs don't turn black.
	dst := image.NewRGBA(image.Rect(0, 0, w, h))
	draw.Draw(dst, dst.Bounds(), &image.Uniform{C: bgColor}, image.Point{}, draw.Src)
	xdraw.CatmullRom.Scale(dst, dst.Bounds(), src, src.Bounds(), xdraw.Over, nil)
	for _, q := range []int{85, 70, 55} {
		var buf bytes.Buffer
		if err := jpeg.Encode(&buf, dst, &jpeg.Options{Quality: q}); err != nil {
			return Photo{}, err
		}
		if buf.Len() <= MaxStoredBytes {
			return Photo{Data: buf.Bytes(), Width: w, Height: h}, nil
		}
	}
	return Photo{}, errors.New("the image could not be made small enough")
}

// bgColor is the site's card color, behind transparent areas.
var bgColor = color.RGBA{0x0A, 0x20, 0x3B, 0xFF}
