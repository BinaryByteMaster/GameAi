package api

import (
	"io"
	"mime"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/binarybytemaster/gameai/backend/internal/httpx"
	"github.com/binarybytemaster/gameai/backend/internal/media"
	"github.com/binarybytemaster/gameai/backend/internal/store"
)

// readPhoto reads the image in the multipart field "photo" and re-encodes it
// (media.Prepare). On failure it has already answered the request.
func readPhoto(c *gin.Context) (media.Photo, bool) {
	tooLarge := func() { httpx.Fail(c, http.StatusRequestEntityTooLarge, "too_large", "Photos can be at most 8 MB.") }
	f, _, err := c.Request.FormFile("photo")
	if err != nil {
		if strings.Contains(err.Error(), "too large") {
			tooLarge()
			return media.Photo{}, false
		}
		httpx.Fail(c, http.StatusBadRequest, "invalid_request", "Send the image in a form field named photo.")
		return media.Photo{}, false
	}
	defer f.Close()
	raw, err := io.ReadAll(io.LimitReader(f, media.MaxUploadBytes+1))
	if err != nil || len(raw) > media.MaxUploadBytes {
		tooLarge()
		return media.Photo{}, false
	}
	photo, err := media.Prepare(raw)
	if err != nil {
		httpx.Fail(c, http.StatusUnprocessableEntity, "validation_failed", err.Error())
		return media.Photo{}, false
	}
	return photo, true
}

// uploadPhoto adds one photo (multipart field "photo") to the user's build.
func (s *Server) uploadPhoto(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	if s.Media == nil {
		httpx.Fail(c, http.StatusServiceUnavailable, "photos_unavailable", "Photo uploads are not set up on this server yet.")
		return
	}
	ctx := c.Request.Context()
	owner := viewerID(c)
	if err := s.Store.CanAddPhoto(ctx, id, owner); err != nil {
		s.storeErr(c, err)
		return
	}
	photo, ok := readPhoto(c)
	if !ok {
		return
	}
	path := store.NewPhotoPath(id)
	if err := s.Media.Put(ctx, path, photo.Data, "image/jpeg"); err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}
	if _, err := s.Store.AddPhoto(ctx, id, owner, path, photo.Width, photo.Height, len(photo.Data)); err != nil {
		_ = s.Media.Delete(ctx, []string{path})
		s.storeErr(c, err)
		return
	}
	s.Log.Info("audit", "action", "build.photo_add", "user", owner, "build", id, "bytes", len(photo.Data))
	b, err := s.Store.GetBuild(ctx, id, owner)
	if err != nil {
		s.storeErr(c, err)
		return
	}
	c.JSON(http.StatusCreated, b)
}

func (s *Server) deletePhoto(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	photo, err := uuid.Parse(c.Param("photo"))
	if err != nil {
		httpx.NotFound(c)
		return
	}
	ctx := c.Request.Context()
	owner := viewerID(c)
	unused, err := s.Store.DeletePhoto(ctx, id, owner, photo)
	if err != nil {
		s.storeErr(c, err)
		return
	}
	s.deleteMedia(c, unused)
	b, err := s.Store.GetBuild(ctx, id, owner)
	if err != nil {
		s.storeErr(c, err)
		return
	}
	c.JSON(http.StatusOK, b)
}

// removeUnusedPhotos deletes the files among paths that no build uses any more
// (after a build or an account was deleted).
func (s *Server) removeUnusedPhotos(c *gin.Context, paths []string) {
	unused, err := s.Store.UnusedPhotoPaths(c.Request.Context(), paths)
	if err != nil {
		s.Log.Error("find unused photos", "id", c.GetString(httpx.RequestIDKey), "err", err)
		return
	}
	s.deleteMedia(c, unused)
}

func (s *Server) deleteMedia(c *gin.Context, paths []string) {
	if s.Media == nil || len(paths) == 0 {
		return
	}
	if err := s.Media.Delete(c.Request.Context(), paths); err != nil {
		s.Log.Error("delete photos", "id", c.GetString(httpx.RequestIDKey), "err", err, "count", len(paths))
	}
}

// serveLocalMedia serves photos and videos stored in the local folder (development).
func (s *Server) serveLocalMedia(l media.Local) gin.HandlerFunc {
	return func(c *gin.Context) {
		file := l.File(strings.TrimPrefix(c.Param("path"), "/"))
		if file == "" {
			httpx.NotFound(c)
			return
		}
		c.Header("Cross-Origin-Resource-Policy", "cross-origin")
		c.Header("Cache-Control", "public, max-age=86400")
		c.Header("Content-Type", media.ContentType(c.Param("path")))
		if media.IsPack(c.Param("path")) {
			c.Header("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": media.PackName(c.Query("download"))}))
		}
		c.File(file) // answers Range requests, so videos can seek
	}
}
