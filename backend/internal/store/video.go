package store

import (
	"fmt"
	"net/url"
	"regexp"
	"strconv"
	"strings"
)

// A build can link one how-to video hosted on YouTube, Twitch (past
// broadcasts and clips) or Vimeo. We only store the link: the video plays in
// the host's own embedded player, so nothing is uploaded or stored by us.

type Video struct {
	Provider string `json:"provider"` // youtube | twitch_video | twitch_clip | vimeo
	ID       string `json:"id"`
	Hash     string `json:"hash,omitempty"`  // Vimeo unlisted-video hash
	Start    int    `json:"start,omitempty"` // seconds into the video
	URL      string `json:"url"`             // canonical watch link
}

var (
	ytID      = regexp.MustCompile(`^[A-Za-z0-9_-]{11}$`)
	digits    = regexp.MustCompile(`^[0-9]{1,12}$`)
	clipSlug  = regexp.MustCompile(`^[A-Za-z0-9_-]{1,100}$`)
	vimeoHash = regexp.MustCompile(`^[0-9a-f]{6,20}$`)
	tParts    = regexp.MustCompile(`^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$`)
)

const videoHelp = "use a YouTube, Twitch (video or clip) or Vimeo link"

// ParseVideo checks a pasted link and returns the video it points to.
func ParseVideo(raw string) (Video, error) {
	raw = strings.TrimSpace(raw)
	if len(raw) > 300 {
		return Video{}, fmt.Errorf("%w: the video link is too long", ErrInvalid)
	}
	if !strings.Contains(raw, "://") {
		raw = "https://" + raw
	}
	u, err := url.Parse(raw)
	if err != nil || (u.Scheme != "https" && u.Scheme != "http") || u.User != nil || u.Port() != "" {
		return Video{}, fmt.Errorf("%w: %s", ErrInvalid, videoHelp)
	}
	host := strings.TrimPrefix(strings.ToLower(u.Hostname()), "www.")
	host = strings.TrimPrefix(host, "m.")
	parts := strings.FieldsFunc(u.Path, func(r rune) bool { return r == '/' })
	q := u.Query()
	start := parseStart(q.Get("t"))
	if start == 0 {
		start = parseStart(q.Get("start"))
	}
	if start == 0 && strings.HasPrefix(u.Fragment, "t=") {
		start = parseStart(strings.TrimPrefix(u.Fragment, "t="))
	}

	switch host {
	case "youtube.com", "youtube-nocookie.com", "youtu.be":
		var id string
		switch {
		case host == "youtu.be" && len(parts) == 1:
			id = parts[0]
		case len(parts) == 1 && parts[0] == "watch":
			id = q.Get("v")
		case len(parts) == 2 && (parts[0] == "shorts" || parts[0] == "embed" || parts[0] == "live" || parts[0] == "v"):
			id = parts[1]
		}
		if ytID.MatchString(id) {
			v := Video{Provider: "youtube", ID: id, Start: start, URL: "https://www.youtube.com/watch?v=" + id}
			if start > 0 {
				v.URL += "&t=" + strconv.Itoa(start) + "s"
			}
			return v, nil
		}
	case "twitch.tv", "clips.twitch.tv":
		switch {
		case host == "twitch.tv" && len(parts) == 2 && parts[0] == "videos" && digits.MatchString(parts[1]):
			v := Video{Provider: "twitch_video", ID: parts[1], Start: start, URL: "https://www.twitch.tv/videos/" + parts[1]}
			if start > 0 {
				v.URL += "?t=" + strconv.Itoa(start) + "s"
			}
			return v, nil
		case host == "clips.twitch.tv" && len(parts) == 1 && clipSlug.MatchString(parts[0]):
			return Video{Provider: "twitch_clip", ID: parts[0], URL: "https://clips.twitch.tv/" + parts[0]}, nil
		case host == "twitch.tv" && len(parts) == 3 && parts[1] == "clip" && clipSlug.MatchString(parts[2]):
			return Video{Provider: "twitch_clip", ID: parts[2], URL: "https://clips.twitch.tv/" + parts[2]}, nil
		}
	case "vimeo.com", "player.vimeo.com":
		if host == "player.vimeo.com" && len(parts) == 2 && parts[0] == "video" {
			parts = parts[1:]
			if h := q.Get("h"); h != "" {
				parts = append(parts, h)
			}
		}
		if (len(parts) == 1 || len(parts) == 2) && digits.MatchString(parts[0]) {
			v := Video{Provider: "vimeo", ID: parts[0], Start: start, URL: "https://vimeo.com/" + parts[0]}
			if len(parts) == 2 {
				if !vimeoHash.MatchString(parts[1]) {
					break
				}
				v.Hash = parts[1]
				v.URL += "/" + parts[1]
			}
			if start > 0 {
				v.URL += "#t=" + strconv.Itoa(start) + "s"
			}
			return v, nil
		}
	}
	return Video{}, fmt.Errorf("%w: %s", ErrInvalid, videoHelp)
}

// parseStart reads "90", "90s" or "1h2m3s"; anything else is 0.
func parseStart(s string) int {
	if s == "" {
		return 0
	}
	m := tParts.FindStringSubmatch(s)
	if m == nil {
		return 0
	}
	n := 0
	for i, mul := range []int{3600, 60, 1} {
		if m[i+1] != "" {
			x, err := strconv.Atoi(m[i+1])
			if err != nil || x > 100000 {
				return 0
			}
			n += x * mul
		}
	}
	if n > 86400 {
		return 0
	}
	return n
}
