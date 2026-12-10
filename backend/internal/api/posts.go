package api

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/binarybytemaster/gameai/backend/internal/httpx"
	"github.com/binarybytemaster/gameai/backend/internal/store"
)

// ---------- community posts (Game Hub) ----------

func (s *Server) listPosts(c *gin.Context) {
	p := httpx.Paging(c)
	f := store.PostFilter{Game: c.Query("game"), Kind: c.Query("kind"), Q: c.Query("q")}
	s.writePosts(c, p, f)
}

func (s *Server) myPosts(c *gin.Context) {
	p := httpx.Paging(c)
	s.writePosts(c, p, store.PostFilter{Author: viewerID(c), Kind: c.Query("kind"), Q: c.Query("q")})
}

func (s *Server) writePosts(c *gin.Context, p httpx.Page, f store.PostFilter) {
	list, total, err := s.Store.ListPosts(c.Request.Context(), viewerID(c), f, p.PerPage, p.Offset)
	if err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}
	c.JSON(http.StatusOK, httpx.NewList(list, p, total))
}

func (s *Server) getPost(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	s.answerPost(c, http.StatusOK, id)
}

// answerPost replies with the post as the viewer sees it.
func (s *Server) answerPost(c *gin.Context, status int, id uuid.UUID) {
	post, err := s.Store.GetPost(c.Request.Context(), id, viewerID(c))
	if err != nil {
		s.postErr(c, err)
		return
	}
	c.JSON(status, post)
}

func (s *Server) createPost(c *gin.Context) {
	var in store.PostInput
	if !bindStrict(c, &in) {
		return
	}
	id, err := s.Store.CreatePost(c.Request.Context(), viewerID(c), in)
	if err != nil {
		s.postErr(c, err)
		return
	}
	s.Log.Info("audit", "action", "post.create", "user", viewerID(c), "post", id)
	s.answerPost(c, http.StatusCreated, id)
}

func (s *Server) updatePost(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	var in store.PostInput
	if !bindStrict(c, &in) {
		return
	}
	if err := s.Store.UpdatePost(c.Request.Context(), id, viewerID(c), in); err != nil {
		s.postErr(c, err)
		return
	}
	s.answerPost(c, http.StatusOK, id)
}

func (s *Server) deletePost(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	paths, err := s.Store.DeletePost(c.Request.Context(), id, viewerID(c))
	if err != nil {
		s.postErr(c, err)
		return
	}
	s.deleteMedia(c, paths)
	s.Log.Info("audit", "action", "post.delete", "user", viewerID(c), "post", id)
	c.Status(http.StatusNoContent)
}

func (s *Server) uploadPostPhoto(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	if s.Media == nil {
		httpx.Fail(c, http.StatusServiceUnavailable, "photos_unavailable", "Photo uploads are not set up on this server yet.")
		return
	}
	ctx := c.Request.Context()
	user := viewerID(c)
	if err := s.Store.CanAddPostPhoto(ctx, id, user); err != nil {
		s.postErr(c, err)
		return
	}
	photo, ok := readPhoto(c)
	if !ok {
		return
	}
	path := store.NewPostPhotoPath(id)
	if err := s.Media.Put(ctx, path, photo.Data, "image/jpeg"); err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}
	if err := s.Store.AddPostPhoto(ctx, id, user, path, photo.Width, photo.Height, len(photo.Data)); err != nil {
		_ = s.Media.Delete(ctx, []string{path})
		s.postErr(c, err)
		return
	}
	s.answerPost(c, http.StatusCreated, id)
}

func (s *Server) deletePostPhoto(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	photo, err := uuid.Parse(c.Param("photo"))
	if err != nil {
		httpx.NotFound(c)
		return
	}
	path, err := s.Store.DeletePostPhoto(c.Request.Context(), id, viewerID(c), photo)
	if err != nil {
		s.postErr(c, err)
		return
	}
	s.deleteMedia(c, []string{path})
	s.answerPost(c, http.StatusOK, id)
}

func (s *Server) likePost(c *gin.Context)   { s.setLike(c, true) }
func (s *Server) unlikePost(c *gin.Context) { s.setLike(c, false) }

func (s *Server) setLike(c *gin.Context, liked bool) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	if err := s.Store.SetPostLike(c.Request.Context(), id, viewerID(c), liked); err != nil {
		s.postErr(c, err)
		return
	}
	s.answerPost(c, http.StatusOK, id)
}

func (s *Server) listComments(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	list, err := s.Store.ListComments(c.Request.Context(), id, viewerID(c))
	if err != nil {
		s.postErr(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": list})
}

func (s *Server) addComment(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	var in struct {
		Body string `json:"body"`
	}
	if !bindStrict(c, &in) {
		return
	}
	cm, err := s.Store.AddComment(c.Request.Context(), id, viewerID(c), in.Body)
	if err != nil {
		s.postErr(c, err)
		return
	}
	c.JSON(http.StatusCreated, cm)
}

func (s *Server) deleteComment(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	cid, err := uuid.Parse(c.Param("comment"))
	if err != nil {
		httpx.NotFound(c)
		return
	}
	if err := s.Store.DeleteComment(c.Request.Context(), id, cid, viewerID(c)); err != nil {
		s.postErr(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// postErr is storeErr with wording for posts.
func (s *Server) postErr(c *gin.Context, err error) {
	if err == store.ErrForbidden {
		httpx.Fail(c, http.StatusForbidden, "forbidden", "You can only change your own posts and comments")
		return
	}
	s.storeErr(c, err)
}
