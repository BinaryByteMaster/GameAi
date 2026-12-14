package api

import (
	"errors"
	"io"
	"net/http"
	"os"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/binarybytemaster/gameai/backend/internal/httpx"
	"github.com/binarybytemaster/gameai/backend/internal/media"
	"github.com/binarybytemaster/gameai/backend/internal/store"
)

// Videos are sent as the raw request body (Content-Type video/mp4, video/quicktime
// or video/webm), with the size the browser read in ?width=&height= and, for
// WebM, the length in ?duration_ms=. The API never decodes or transcodes a
// video: it spools the file to disk, checks its type and length from the
// file's headers, and passes it on to storage.

// videoSize reads the declared upload size, answering the request when it is missing or too large.
func videoSize(c *gin.Context) (int64, bool) {
	n := c.Request.ContentLength
	if n <= 0 {
		httpx.Fail(c, http.StatusLengthRequired, "invalid_request", "Send the video file as the request body.")
		return 0, false
	}
	if n > media.MaxVideoBytes {
		httpx.Fail(c, http.StatusRequestEntityTooLarge, "too_large", "Videos can be at most 30 MB.")
		return 0, false
	}
	return n, true
}

// spoolVideo saves the request body to a temporary file and checks it. The
// caller must call cleanup. On failure it has already answered the request.
func (s *Server) spoolVideo(c *gin.Context, size int64) (f *os.File, v media.Video, vin store.VideoInput, cleanup func(), ok bool) {
	cleanup = func() {}
	f, err := os.CreateTemp("", "gak-video-*")
	if err != nil {
		httpx.Internal(c, s.Log, err)
		return nil, v, vin, cleanup, false
	}
	cleanup = func() { f.Close(); os.Remove(f.Name()) }
	n, err := io.Copy(f, io.LimitReader(c.Request.Body, media.MaxVideoBytes+1))
	if err != nil || n != size {
		var tooBig *http.MaxBytesError
		if errors.As(err, &tooBig) || n > media.MaxVideoBytes {
			httpx.Fail(c, http.StatusRequestEntityTooLarge, "too_large", "Videos can be at most 30 MB.")
		} else {
			httpx.Fail(c, http.StatusBadRequest, "invalid_request", "The upload was cut off. Try again.")
		}
		return nil, v, vin, cleanup, false
	}
	v, err = media.CheckVideo(f, n)
	if err != nil {
		httpx.Fail(c, http.StatusUnprocessableEntity, "validation_failed", err.Error())
		return nil, v, vin, cleanup, false
	}
	vin = store.VideoInput{Width: queryInt(c, "width", 1280), Height: queryInt(c, "height", 720), Bytes: n}
	switch {
	case v.DurationMs >= 0:
		d := v.DurationMs
		vin.DurationMs = &d
	case c.Query("duration_ms") != "":
		d := queryInt(c, "duration_ms", 0)
		if d > media.MaxVideoMillis {
			httpx.Fail(c, http.StatusUnprocessableEntity, "validation_failed", "videos can be at most 60 seconds long")
			return nil, v, vin, cleanup, false
		}
		vin.DurationMs = &d
	}
	return f, v, vin, cleanup, true
}

// queryInt reads a whole number from the query, kept within 1..MaxVideoEdge
// for sizes (0..MaxVideoMillis+1 for duration_ms).
func queryInt(c *gin.Context, key string, def int) int {
	n, err := strconv.Atoi(c.Query(key))
	if err != nil {
		return def
	}
	if key == "duration_ms" {
		return max(0, min(n, media.MaxVideoMillis+1))
	}
	return max(1, min(n, media.MaxVideoEdge))
}

// storeVideo writes a checked video under a new path in parent ("builds" or
// "posts"), then records it with add. It answers the request on failure.
func (s *Server) storeVideo(c *gin.Context, parent string, id uuid.UUID, size int64, add func(store.VideoInput) error, fail func(error)) bool {
	f, v, vin, cleanup, ok := s.spoolVideo(c, size)
	defer cleanup()
	if !ok {
		return false
	}
	ctx := c.Request.Context()
	vin.Path = store.NewVideoPath(parent, id, v.Ext)
	if err := s.Media.PutFile(ctx, vin.Path, f, vin.Bytes, v.ContentType); err != nil {
		httpx.Internal(c, s.Log, err)
		return false
	}
	if err := add(vin); err != nil {
		_ = s.Media.Delete(ctx, []string{vin.Path})
		fail(err)
		return false
	}
	s.Log.Info("audit", "action", parent+".video_add", "user", viewerID(c), "id", id, "bytes", vin.Bytes)
	return true
}

func (s *Server) videosOff(c *gin.Context) bool {
	if s.Media == nil {
		httpx.Fail(c, http.StatusServiceUnavailable, "videos_unavailable", "Video uploads are not set up on this server yet.")
		return true
	}
	return false
}

// uploadVideo adds one video (raw request body) to the user's build.
func (s *Server) uploadVideo(c *gin.Context) {
	id, ok := parseID(c)
	if !ok || s.videosOff(c) {
		return
	}
	size, ok := videoSize(c)
	if !ok {
		return
	}
	ctx := c.Request.Context()
	owner := viewerID(c)
	if err := s.Store.CanAddVideo(ctx, id, owner, size); err != nil {
		s.storeErr(c, err)
		return
	}
	add := func(v store.VideoInput) error { return s.Store.AddVideo(ctx, id, owner, v) }
	if !s.storeVideo(c, "builds", id, size, add, func(err error) { s.storeErr(c, err) }) {
		return
	}
	b, err := s.Store.GetBuild(ctx, id, owner)
	if err != nil {
		s.storeErr(c, err)
		return
	}
	c.JSON(http.StatusCreated, b)
}

// uploadPostVideo adds one video (raw request body) to the user's post.
func (s *Server) uploadPostVideo(c *gin.Context) {
	id, ok := parseID(c)
	if !ok || s.videosOff(c) {
		return
	}
	size, ok := videoSize(c)
	if !ok {
		return
	}
	ctx := c.Request.Context()
	user := viewerID(c)
	if err := s.Store.CanAddPostVideo(ctx, id, user, size); err != nil {
		s.postErr(c, err)
		return
	}
	add := func(v store.VideoInput) error { return s.Store.AddPostVideo(ctx, id, user, v) }
	if !s.storeVideo(c, "posts", id, size, add, func(err error) { s.postErr(c, err) }) {
		return
	}
	s.answerPost(c, http.StatusCreated, id)
}
