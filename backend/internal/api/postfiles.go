package api

import (
	"io"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/binarybytemaster/gameai/backend/internal/httpx"
	"github.com/binarybytemaster/gameai/backend/internal/media"
	"github.com/binarybytemaster/gameai/backend/internal/store"
)

// uploadPostFile adds one Minecraft pack to the user's post. The pack is the
// raw request body; ?name= is what other players' downloads will be called.
func (s *Server) uploadPostFile(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	if s.Media == nil {
		httpx.Fail(c, http.StatusServiceUnavailable, "files_unavailable", "Pack uploads are not set up on this server yet.")
		return
	}
	if c.Request.ContentLength <= 0 {
		httpx.Fail(c, http.StatusLengthRequired, "invalid_request", "Send the pack as the request body.")
		return
	}
	if c.Request.ContentLength > media.MaxPackBytes {
		httpx.Fail(c, http.StatusRequestEntityTooLarge, "too_large", "Packs can be at most 5 MB.")
		return
	}
	ctx := c.Request.Context()
	user := viewerID(c)
	if err := s.Store.CanAddPostFile(ctx, id, user, int(c.Request.ContentLength)); err != nil {
		s.postErr(c, err)
		return
	}
	data, err := io.ReadAll(io.LimitReader(c.Request.Body, media.MaxPackBytes+1))
	if err != nil || int64(len(data)) != c.Request.ContentLength {
		httpx.Fail(c, http.StatusBadRequest, "invalid_request", "The upload was cut off. Try again.")
		return
	}
	if err := media.CheckPack(data); err != nil {
		httpx.Fail(c, http.StatusUnprocessableEntity, "validation_failed", err.Error())
		return
	}
	path := store.NewPostFilePath(id)
	if err := s.Media.Put(ctx, path, data, media.PackType); err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}
	if err := s.Store.AddPostFile(ctx, id, user, path, media.PackName(c.Query("name")), len(data)); err != nil {
		_ = s.Media.Delete(ctx, []string{path})
		s.postErr(c, err)
		return
	}
	s.Log.Info("audit", "action", "post.file_add", "user", user, "post", id, "bytes", len(data))
	s.answerPost(c, http.StatusCreated, id)
}

func (s *Server) deletePostFile(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	file, err := uuid.Parse(c.Param("file"))
	if err != nil {
		httpx.NotFound(c)
		return
	}
	path, err := s.Store.DeletePostFile(c.Request.Context(), id, viewerID(c), file)
	if err != nil {
		s.postErr(c, err)
		return
	}
	s.deleteMedia(c, []string{path})
	s.answerPost(c, http.StatusOK, id)
}
