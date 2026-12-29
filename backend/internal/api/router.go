// Package api wires the public HTTP API (/api/v1).
package api

import (
	"errors"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/binarybytemaster/gameai/backend/internal/ai"
	"github.com/binarybytemaster/gameai/backend/internal/auth"
	"github.com/binarybytemaster/gameai/backend/internal/config"
	"github.com/binarybytemaster/gameai/backend/internal/httpx"
	"github.com/binarybytemaster/gameai/backend/internal/media"
	"github.com/binarybytemaster/gameai/backend/internal/store"
)

type Server struct {
	Cfg   config.Config
	Store *store.Store
	Auth  *auth.Verifier
	AI    ai.Provider
	// Media stores build and post photos and videos; nil turns uploads off.
	Media    media.Store
	Log      *slog.Logger
	chatSlot chan struct{} // bounds concurrent AI streams
}

func (s *Server) Router() *gin.Engine {
	if s.Cfg.Env != "development" {
		gin.SetMode(gin.ReleaseMode)
	}
	s.chatSlot = make(chan struct{}, 32)
	r := gin.New()
	r.Use(gin.Recovery(), httpx.RequestID(s.Log), httpx.SecurityHeaders(), httpx.CORS(s.Cfg.CORSOrigins), httpx.BodyLimit(s.Cfg.BodyLimit, map[string]int64{
		"/api/v1/builds/:id/photos": media.MaxUploadBytes + 64<<10, // the photo plus multipart overhead
		"/api/v1/posts/:id/photos":  media.MaxUploadBytes + 64<<10,
		"/api/v1/builds/:id/videos": media.MaxVideoBytes,
		"/api/v1/posts/:id/videos":  media.MaxVideoBytes,
		"/api/v1/posts/:id/files":   media.MaxPackBytes,
	}))
	r.NoRoute(func(c *gin.Context) { httpx.NotFound(c) })

	v1 := r.Group("/api/v1")
	v1.GET("/health/live", func(c *gin.Context) { c.JSON(http.StatusOK, gin.H{"status": "ok"}) })
	v1.GET("/health/ready", s.ready)

	v1.Use(s.Auth.Optional())
	v1.GET("/config", s.publicConfig)
	if s.Cfg.DevLogin {
		v1.POST("/dev/login", s.devLogin)
	}

	// Public reads.
	v1.GET("/games", s.listGames)
	v1.GET("/games/:id", s.getGame)
	v1.GET("/games/:id/items", s.listItems)
	v1.GET("/games/:id/item-categories", s.listItemCategories)
	v1.GET("/games/:id/characters", s.listCharacters)
	v1.GET("/games/:id/patches", s.listPatches)
	v1.GET("/guides", s.listGuides)
	v1.GET("/analytics", s.analytics)
	v1.GET("/builds", s.listBuilds)
	v1.GET("/builds/:id", s.getBuild)
	v1.GET("/posts", s.listPosts)
	v1.GET("/posts/:id", s.getPost)
	v1.GET("/posts/:id/comments", s.listComments)
	if local, ok := s.Media.(media.Local); ok {
		v1.GET("/media/*path", s.serveLocalMedia(local))
	}

	// Signed-in only.
	me := v1.Group("", auth.Required(), s.ensureProfile)
	me.GET("/me", s.getMe)
	me.PATCH("/me", s.patchMe)
	me.DELETE("/me", s.deleteMe)
	me.GET("/me/builds", s.myBuilds)
	me.GET("/me/saved-builds", s.savedBuilds)
	me.PUT("/builds/:id/save", s.saveBuild)
	me.DELETE("/builds/:id/save", s.unsaveBuild)
	me.POST("/builds", s.createBuild)
	me.PATCH("/builds/:id", s.updateBuild)
	me.DELETE("/builds/:id", s.deleteBuild)
	me.POST("/builds/:id/publish", s.publishBuild)
	me.POST("/builds/:id/duplicate", s.duplicateBuild)
	me.POST("/builds/:id/photos", s.uploadPhoto)
	me.DELETE("/builds/:id/photos/:photo", s.deletePhoto) // photos and videos
	me.POST("/builds/:id/videos", s.uploadVideo)
	me.GET("/me/posts", s.myPosts)
	me.POST("/posts", s.createPost)
	me.PATCH("/posts/:id", s.updatePost)
	me.DELETE("/posts/:id", s.deletePost)
	me.POST("/posts/:id/photos", s.uploadPostPhoto)
	me.DELETE("/posts/:id/photos/:photo", s.deletePostPhoto) // photos and videos
	me.POST("/posts/:id/videos", s.uploadPostVideo)
	me.POST("/posts/:id/files", s.uploadPostFile) // Minecraft packs
	me.DELETE("/posts/:id/files/:file", s.deletePostFile)
	me.PUT("/posts/:id/like", s.likePost)
	me.DELETE("/posts/:id/like", s.unlikePost)
	me.POST("/posts/:id/comments", s.addComment)
	me.DELETE("/posts/:id/comments/:comment", s.deleteComment)
	me.POST("/chat", s.chat)
	me.GET("/chat/sessions", s.listSessions)
	me.GET("/chat/sessions/:id/messages", s.listMessages)
	me.PATCH("/chat/sessions/:id", s.renameSession)
	me.DELETE("/chat/sessions/:id", s.deleteSession)
	me.GET("/me/notifications", s.listNotifications)
	me.POST("/me/notifications/read-all", s.readAllNotifications)
	me.POST("/me/notifications/:id/read", s.readNotification)

	// Planned in P5: optimizer/simulator jobs. Answer honestly until then.
	notYet := func(c *gin.Context) {
		httpx.Fail(c, http.StatusNotImplemented, "not_implemented", "Optimization and simulation jobs arrive in phase P5.")
	}
	me.POST("/optimizations", notYet)
	me.POST("/simulations", notYet)
	me.GET("/jobs/:id", notYet)
	me.GET("/jobs/:id/events", notYet)
	me.POST("/jobs/:id/cancel", notYet)
	return r
}

func (s *Server) ready(c *gin.Context) {
	if err := s.Store.Ping(c.Request.Context()); err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"status": "unavailable", "database": "down"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": "ok", "database": "up"})
}

// publicConfig tells the UI which optional features are on. No secrets.
func (s *Server) publicConfig(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"ai_provider": s.AI.Name(), "ai_mock": s.AI.IsMock(), "dev_login": s.Cfg.DevLogin})
}

func (s *Server) ensureProfile(c *gin.Context) {
	u, _ := auth.FromContext(c)
	name := u.Name
	if name == "" && u.Email != "" {
		name = u.Email
		if i := strings.IndexByte(name, '@'); i > 0 {
			name = name[:i]
		}
	}
	if err := s.Store.EnsureProfile(c.Request.Context(), u.ID, name); err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}
	c.Next()
}

// devLogin is for local development only (DEV_LOGIN=true, refused in production).
func (s *Server) devLogin(c *gin.Context) {
	var in struct {
		Name string `json:"name"`
	}
	_ = c.ShouldBindJSON(&in)
	if in.Name == "" {
		in.Name = "Dev Gamer"
	}
	// A stable id per name, so signing in again returns the same account.
	id := uuid.NewSHA1(uuid.NameSpaceOID, []byte("gameakashic-dev:"+in.Name))
	tok, err := s.Auth.Sign(auth.User{ID: id, Name: in.Name}, 12*time.Hour)
	if err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"access_token": tok, "token_type": "bearer", "expires_in": 43200, "dev": true})
}

func viewerID(c *gin.Context) uuid.UUID {
	if u, ok := auth.FromContext(c); ok {
		return u.ID
	}
	return uuid.Nil
}

func parseID(c *gin.Context) (uuid.UUID, bool) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		httpx.NotFound(c)
		return uuid.Nil, false
	}
	return id, true
}

// storeErr maps data-layer errors to the API error shape.
func (s *Server) storeErr(c *gin.Context, err error) {
	switch {
	case errors.Is(err, store.ErrNotFound):
		httpx.NotFound(c)
	case errors.Is(err, store.ErrForbidden):
		httpx.Fail(c, http.StatusForbidden, "forbidden", "You can only change your own builds")
	case errors.Is(err, store.ErrInvalid):
		httpx.Fail(c, http.StatusUnprocessableEntity, "validation_failed", err.Error())
	default:
		httpx.Internal(c, s.Log, err)
	}
}
