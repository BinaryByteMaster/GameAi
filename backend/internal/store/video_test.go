package store

import (
	"errors"
	"testing"
)

func TestParseVideo(t *testing.T) {
	ok := []struct {
		in, provider, id, url string
		start                 int
	}{
		{"https://www.youtube.com/watch?v=dQw4w9WgXcQ", "youtube", "dQw4w9WgXcQ", "https://www.youtube.com/watch?v=dQw4w9WgXcQ", 0},
		{"youtu.be/dQw4w9WgXcQ?t=90", "youtube", "dQw4w9WgXcQ", "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=90s", 90},
		{"https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=1m30s&list=x", "youtube", "dQw4w9WgXcQ", "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=90s", 90},
		{"https://youtube.com/shorts/dQw4w9WgXcQ", "youtube", "dQw4w9WgXcQ", "https://www.youtube.com/watch?v=dQw4w9WgXcQ", 0},
		{"https://www.twitch.tv/videos/123456789?t=1h0m5s", "twitch_video", "123456789", "https://www.twitch.tv/videos/123456789?t=3605s", 3605},
		{"https://clips.twitch.tv/FunnyClipSlug-abc_123", "twitch_clip", "FunnyClipSlug-abc_123", "https://clips.twitch.tv/FunnyClipSlug-abc_123", 0},
		{"https://www.twitch.tv/somechannel/clip/FunnyClipSlug", "twitch_clip", "FunnyClipSlug", "https://clips.twitch.tv/FunnyClipSlug", 0},
		{"https://vimeo.com/76979871", "vimeo", "76979871", "https://vimeo.com/76979871", 0},
		{"https://vimeo.com/76979871/abc123def0", "vimeo", "76979871", "https://vimeo.com/76979871/abc123def0", 0},
	}
	for _, c := range ok {
		v, err := ParseVideo(c.in)
		if err != nil || v.Provider != c.provider || v.ID != c.id || v.URL != c.url || v.Start != c.start {
			t.Errorf("%s: got %+v, %v", c.in, v, err)
		}
		// The stored canonical link parses back to the same video.
		if again, err := ParseVideo(v.URL); err != nil || again != v {
			t.Errorf("%s: canonical %s does not round-trip: %+v, %v", c.in, v.URL, again, err)
		}
	}
	bad := []string{
		"", "not a link", "https://evil.example.com/watch?v=dQw4w9WgXcQ", "https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ",
		"javascript:alert(1)", "https://www.youtube.com/watch?v=short", "https://www.youtube.com/@channel",
		"https://www.twitch.tv/somechannel", "https://vimeo.com/channels/staffpicks", "https://user:pw@youtube.com/watch?v=dQw4w9WgXcQ",
		"https://youtube.com:8443/watch?v=dQw4w9WgXcQ", "ftp://youtube.com/watch?v=dQw4w9WgXcQ",
	}
	for _, in := range bad {
		if _, err := ParseVideo(in); !errors.Is(err, ErrInvalid) {
			t.Errorf("%q should be rejected, got %v", in, err)
		}
	}
}
