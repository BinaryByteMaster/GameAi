package api

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/binarybytemaster/gameai/backend/internal/ai"
	"github.com/binarybytemaster/gameai/backend/internal/auth"
	"github.com/binarybytemaster/gameai/backend/internal/httpx"
	"github.com/binarybytemaster/gameai/backend/internal/store"
)

// ---------- games ----------

func (s *Server) listGames(c *gin.Context) {
	p := httpx.Paging(c)
	support := c.Query("support")
	if support != "" && support != "full" && support != "partial" && support != "planned" {
		httpx.BadRequest(c, "support must be full, partial or planned")
		return
	}
	list, total, err := s.Store.ListGames(c.Request.Context(), c.Query("q"), support, p.PerPage, p.Offset)
	if err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}
	c.JSON(http.StatusOK, httpx.NewList(list, p, total))
}

func (s *Server) game(c *gin.Context) (store.Game, bool) {
	g, err := s.Store.GetGame(c.Request.Context(), c.Param("id"))
	if err != nil {
		s.storeErr(c, err)
		return g, false
	}
	return g, true
}

func (s *Server) getGame(c *gin.Context) {
	if g, ok := s.game(c); ok {
		c.JSON(http.StatusOK, g)
	}
}

func (s *Server) listItems(c *gin.Context) {
	g, ok := s.game(c)
	if !ok {
		return
	}
	p := httpx.Paging(c)
	f := store.ItemFilter{Q: c.Query("q"), Tag: c.Query("tag"), Sections: c.QueryArray("section"), Categories: c.QueryArray("category")}
	if len(f.Sections)+len(f.Categories) > 40 {
		httpx.Fail(c, http.StatusBadRequest, "bad_request", "Too many section or category filters")
		return
	}
	list, total, err := s.Store.ListItems(c.Request.Context(), g.ID, f, p.PerPage, p.Offset)
	if err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}
	c.JSON(http.StatusOK, httpx.NewList(list, p, total))
}

func (s *Server) listItemCategories(c *gin.Context) {
	g, ok := s.game(c)
	if !ok {
		return
	}
	cats, err := s.Store.ListItemCategories(c.Request.Context(), g.ID)
	if err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": cats})
}

func (s *Server) listCharacters(c *gin.Context) {
	g, ok := s.game(c)
	if !ok {
		return
	}
	p := httpx.Paging(c)
	list, total, err := s.Store.ListCharacters(c.Request.Context(), g.ID, c.Query("q"), p.PerPage, p.Offset)
	if err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}
	c.JSON(http.StatusOK, httpx.NewList(list, p, total))
}

func (s *Server) listPatches(c *gin.Context) {
	g, ok := s.game(c)
	if !ok {
		return
	}
	list, err := s.Store.ListPatches(c.Request.Context(), g.ID)
	if err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}
	if list == nil {
		list = []store.Patch{}
	}
	c.JSON(http.StatusOK, gin.H{"data": list})
}

func (s *Server) listGuides(c *gin.Context) {
	p := httpx.Paging(c)
	list, total, err := s.Store.ListGuides(c.Request.Context(), c.Query("game"), c.Query("patch"), c.Query("q"), p.PerPage, p.Offset)
	if err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}
	c.JSON(http.StatusOK, httpx.NewList(list, p, total))
}

// analytics returns no rates until licensed match data exists (AGENTS.md).
func (s *Server) analytics(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"available": false, "reason": "No licensed match data source is connected yet.", "data": []any{}})
}

// ---------- builds ----------

func (s *Server) listBuilds(c *gin.Context) {
	p := httpx.Paging(c)
	list, total, err := s.Store.ListPublicBuilds(c.Request.Context(), viewerID(c), c.Query("game"), c.Query("q"), p.PerPage, p.Offset)
	if err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}
	c.JSON(http.StatusOK, httpx.NewList(list, p, total))
}

func (s *Server) getBuild(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	b, err := s.Store.GetBuild(c.Request.Context(), id, viewerID(c))
	if err != nil {
		s.storeErr(c, err)
		return
	}
	c.JSON(http.StatusOK, b)
}

func (s *Server) myBuilds(c *gin.Context) {
	p := httpx.Paging(c)
	list, total, err := s.Store.ListMyBuilds(c.Request.Context(), viewerID(c), p.PerPage, p.Offset)
	if err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}
	c.JSON(http.StatusOK, httpx.NewList(list, p, total))
}

func (s *Server) savedBuilds(c *gin.Context) {
	p := httpx.Paging(c)
	list, total, err := s.Store.ListSavedBuilds(c.Request.Context(), viewerID(c), p.PerPage, p.Offset)
	if err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}
	c.JSON(http.StatusOK, httpx.NewList(list, p, total))
}

func (s *Server) saveBuild(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	if err := s.Store.SaveBuild(c.Request.Context(), id, viewerID(c)); err != nil {
		s.storeErr(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

func (s *Server) unsaveBuild(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	if err := s.Store.UnsaveBuild(c.Request.Context(), id, viewerID(c)); err != nil {
		s.storeErr(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

func bindStrict(c *gin.Context, v any) bool {
	dec := json.NewDecoder(c.Request.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(v); err != nil {
		if err == io.EOF {
			httpx.BadRequest(c, "A JSON body is required")
		} else {
			httpx.BadRequest(c, "Invalid JSON: "+err.Error())
		}
		return false
	}
	return true
}

func (s *Server) createBuild(c *gin.Context) {
	var in store.BuildInput
	if !bindStrict(c, &in) {
		return
	}
	id, err := s.Store.CreateBuild(c.Request.Context(), viewerID(c), in)
	if err != nil {
		s.storeErr(c, err)
		return
	}
	b, err := s.Store.GetBuild(c.Request.Context(), id, viewerID(c))
	if err != nil {
		s.storeErr(c, err)
		return
	}
	c.JSON(http.StatusCreated, b)
}

func (s *Server) updateBuild(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	var in store.BuildInput
	if !bindStrict(c, &in) {
		return
	}
	if in.Game != "" {
		httpx.Fail(c, http.StatusUnprocessableEntity, "validation_failed", "A build's game cannot be changed")
		return
	}
	if err := s.Store.UpdateBuild(c.Request.Context(), id, viewerID(c), in); err != nil {
		s.storeErr(c, err)
		return
	}
	b, err := s.Store.GetBuild(c.Request.Context(), id, viewerID(c))
	if err != nil {
		s.storeErr(c, err)
		return
	}
	c.JSON(http.StatusOK, b)
}

func (s *Server) deleteBuild(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	paths, err := s.Store.PhotoPaths(c.Request.Context(), id, viewerID(c))
	if err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}
	if err := s.Store.DeleteBuild(c.Request.Context(), id, viewerID(c)); err != nil {
		s.storeErr(c, err)
		return
	}
	s.removeUnusedPhotos(c, paths)
	s.Log.Info("audit", "action", "build.delete", "user", viewerID(c), "build", id)
	c.Status(http.StatusNoContent)
}

func (s *Server) publishBuild(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	var in struct {
		Public *bool `json:"public"`
	}
	if c.Request.ContentLength != 0 {
		if !bindStrict(c, &in) {
			return
		}
	}
	public := in.Public == nil || *in.Public
	if err := s.Store.SetVisibility(c.Request.Context(), id, viewerID(c), public); err != nil {
		s.storeErr(c, err)
		return
	}
	s.Log.Info("audit", "action", "build.publish", "user", viewerID(c), "build", id, "public", public)
	b, err := s.Store.GetBuild(c.Request.Context(), id, viewerID(c))
	if err != nil {
		s.storeErr(c, err)
		return
	}
	c.JSON(http.StatusOK, b)
}

func (s *Server) duplicateBuild(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	nid, err := s.Store.DuplicateBuild(c.Request.Context(), id, viewerID(c))
	if err != nil {
		s.storeErr(c, err)
		return
	}
	b, err := s.Store.GetBuild(c.Request.Context(), nid, viewerID(c))
	if err != nil {
		s.storeErr(c, err)
		return
	}
	c.JSON(http.StatusCreated, b)
}

// ---------- me ----------

func (s *Server) getMe(c *gin.Context) {
	u, _ := auth.FromContext(c)
	p, err := s.Store.GetProfile(c.Request.Context(), u.ID)
	if err != nil {
		s.storeErr(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"profile": p, "email": u.Email})
}

func (s *Server) patchMe(c *gin.Context) {
	var in store.ProfilePatch
	if !bindStrict(c, &in) {
		return
	}
	if in.DisplayName != nil {
		n := strings.TrimSpace(*in.DisplayName)
		if n == "" || len([]rune(n)) > 40 {
			httpx.Fail(c, http.StatusUnprocessableEntity, "validation_failed", "Display name must be 1 to 40 characters")
			return
		}
		in.DisplayName = &n
	}
	if in.Bio != nil && len([]rune(*in.Bio)) > 500 {
		httpx.Fail(c, http.StatusUnprocessableEntity, "validation_failed", "Bio must be at most 500 characters")
		return
	}
	if in.Preferences != nil {
		var m map[string]any
		if json.Unmarshal(*in.Preferences, &m) != nil || len(*in.Preferences) > 4096 {
			httpx.Fail(c, http.StatusUnprocessableEntity, "validation_failed", "Preferences must be a small JSON object")
			return
		}
	}
	if in.BirthDate != nil {
		d, err := time.Parse("2006-01-02", *in.BirthDate)
		now := time.Now().UTC()
		switch {
		case err != nil:
			httpx.Fail(c, http.StatusUnprocessableEntity, "validation_failed", "Date of birth must be a date like 2004-05-31")
			return
		case d.Year() < 1900 || d.After(now):
			httpx.Fail(c, http.StatusUnprocessableEntity, "validation_failed", "Date of birth is not a real date")
			return
		case d.AddDate(13, 0, 0).After(now):
			httpx.Fail(c, http.StatusUnprocessableEntity, "too_young", "You must be at least 13 to use GameAkashic AI")
			return
		}
	}
	p, err := s.Store.UpdateProfile(c.Request.Context(), viewerID(c), in)
	if errors.Is(err, store.ErrLocked) {
		httpx.Fail(c, http.StatusConflict, "birth_date_locked", "Date of birth is already set and can't be changed")
		return
	}
	if err != nil {
		s.storeErr(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"profile": p})
}

// ---------- chat (SSE) ----------

func (s *Server) chat(c *gin.Context) {
	var in struct {
		SessionID *uuid.UUID `json:"session_id"`
		Message   string     `json:"message"`
		Game      string     `json:"game"`
		Patch     string     `json:"patch"`
	}
	if !bindStrict(c, &in) {
		return
	}
	in.Message = strings.TrimSpace(in.Message)
	if in.Message == "" || len([]rune(in.Message)) > 4000 {
		httpx.Fail(c, http.StatusUnprocessableEntity, "validation_failed", "Message must be 1 to 4000 characters")
		return
	}
	ctx := c.Request.Context()
	var gameID *uuid.UUID
	if in.Game != "" {
		g, err := s.Store.GetGame(ctx, in.Game)
		if err != nil {
			httpx.Fail(c, http.StatusUnprocessableEntity, "validation_failed", "Unknown game")
			return
		}
		gameID = &g.ID
		in.Game = g.Name
		if in.Patch == "" && g.CurrentVersion != nil {
			in.Patch = *g.CurrentVersion
		}
	}
	var patch *string
	if in.Patch != "" {
		if gameID == nil {
			httpx.Fail(c, http.StatusUnprocessableEntity, "validation_failed", "Pick a game to choose a patch")
			return
		}
		ok, err := s.Store.HasVersion(ctx, *gameID, in.Patch)
		if err != nil {
			httpx.Internal(c, s.Log, err)
			return
		}
		if !ok {
			httpx.Fail(c, http.StatusUnprocessableEntity, "validation_failed", "Unknown patch for this game")
			return
		}
		patch = &in.Patch
	}
	select {
	case s.chatSlot <- struct{}{}:
		defer func() { <-s.chatSlot }()
	default:
		httpx.Fail(c, http.StatusTooManyRequests, "busy", "The assistant is busy. Please try again in a moment.")
		return
	}
	sid, err := s.Store.OpenSession(ctx, viewerID(c), in.SessionID, gameID, patch, in.Message)
	if err != nil {
		s.storeErr(c, err)
		return
	}
	if err := s.Store.AddMessage(ctx, sid, "user", in.Message, nil, "", false); err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}

	c.Header("Content-Type", "text/event-stream")
	c.Header("Cache-Control", "no-cache")
	c.Header("X-Accel-Buffering", "no")
	send := func(event string, v any) {
		b, _ := json.Marshal(v)
		fmt.Fprintf(c.Writer, "event: %s\ndata: %s\n\n", event, b)
		c.Writer.Flush()
	}
	send("meta", gin.H{"session_id": sid, "provider": s.AI.Name(), "mock": s.AI.IsMock()})

	sctx, cancel := context.WithTimeout(c.Request.Context(), 60*time.Second)
	defer cancel()
	var full strings.Builder
	var cites []ai.Citation
	for ch := range s.AI.Stream(sctx, ai.Request{Messages: []ai.Message{{Role: "user", Content: in.Message}}, Game: in.Game, Patch: in.Patch, MaxTokens: 600}) {
		if ch.Err != nil {
			send("error", gin.H{"code": "ai_failed", "message": "The answer was interrupted."})
			break
		}
		if ch.Text != "" {
			full.WriteString(ch.Text)
			send("delta", gin.H{"text": ch.Text})
		}
		if ch.Done {
			cites = ch.Citations
		}
	}
	cj, _ := json.Marshal(cites)
	if full.Len() > 0 {
		if err := s.Store.AddMessage(c.Request.Context(), sid, "assistant", full.String(), cj, s.AI.Name(), s.AI.IsMock()); err != nil {
			s.Log.Error("save assistant message", "err", err)
		}
	}
	send("done", gin.H{"citations": cites})
}

func (s *Server) listSessions(c *gin.Context) {
	p := httpx.Paging(c)
	list, total, err := s.Store.ListSessions(c.Request.Context(), viewerID(c), p.PerPage, p.Offset)
	if err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}
	c.JSON(http.StatusOK, httpx.NewList(list, p, total))
}

func (s *Server) renameSession(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	var in struct {
		Title string `json:"title"`
	}
	if !bindStrict(c, &in) {
		return
	}
	in.Title = strings.TrimSpace(in.Title)
	if in.Title == "" || len([]rune(in.Title)) > 80 {
		httpx.Fail(c, http.StatusUnprocessableEntity, "validation_failed", "Title must be 1 to 80 characters")
		return
	}
	if err := s.Store.RenameSession(c.Request.Context(), viewerID(c), id, in.Title); err != nil {
		s.storeErr(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

func (s *Server) deleteSession(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	if err := s.Store.DeleteSession(c.Request.Context(), viewerID(c), id); err != nil {
		s.storeErr(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// ---------- notifications ----------

func (s *Server) listNotifications(c *gin.Context) {
	list, unread, err := s.Store.ListNotifications(c.Request.Context(), viewerID(c), 30)
	if err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": list, "unread": unread})
}

func (s *Server) readNotification(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	if err := s.Store.MarkNotificationRead(c.Request.Context(), viewerID(c), id); err != nil {
		s.storeErr(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

func (s *Server) readAllNotifications(c *gin.Context) {
	if err := s.Store.MarkAllNotificationsRead(c.Request.Context(), viewerID(c)); err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}
	c.Status(http.StatusNoContent)
}

func (s *Server) listMessages(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	list, err := s.Store.ListMessages(c.Request.Context(), viewerID(c), id)
	if err != nil {
		s.storeErr(c, err)
		return
	}
	if list == nil {
		list = []store.ChatMessage{}
	}
	c.JSON(http.StatusOK, gin.H{"data": list})
}

// reauthWindow is how recently a user must have signed in to delete their account.
const reauthWindow = 10 * time.Minute

// deleteMe deletes the signed-in user's account. It needs a recent sign-in (identity
// check) and the typed confirmation "DELETE". The user id comes only from the token.
func (s *Server) deleteMe(c *gin.Context) {
	u, _ := auth.FromContext(c)
	var body struct {
		Confirm string `json:"confirm"`
	}
	if err := c.ShouldBindJSON(&body); err != nil || body.Confirm != "DELETE" {
		httpx.Fail(c, http.StatusUnprocessableEntity, "confirmation_required", `Type DELETE to confirm`)
		return
	}
	if u.AuthTime.IsZero() || time.Since(u.AuthTime) > reauthWindow {
		httpx.Fail(c, http.StatusForbidden, "reauth_required", "For your safety, sign in again, then delete your account within 10 minutes.")
		return
	}
	photos, err := s.Store.PhotoPaths(c, uuid.Nil, u.ID)
	if err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}
	postPhotos, err := s.Store.PostPhotoPaths(c, u.ID)
	if err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}
	_, authDeleted, err := s.Store.DeleteAccount(c, u.ID)
	if err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}
	s.removeUnusedPhotos(c, photos)
	s.deleteMedia(c, postPhotos)
	if !authDeleted && s.Cfg.SupabaseSecretKey != "" && s.Cfg.SupabaseURL != "" {
		if err := s.deleteAuthUser(c, u.ID); err != nil {
			s.Log.Error("delete auth user", "id", c.GetString(httpx.RequestIDKey), "err", err)
		} else {
			authDeleted = true
		}
	}
	s.Log.Info("account deleted", "id", c.GetString(httpx.RequestIDKey), "sign_in_record_deleted", authDeleted)
	c.JSON(http.StatusOK, gin.H{"deleted": true, "sign_in_record_deleted": authDeleted})
}

// deleteAuthUser removes the Supabase Auth user with the server-only secret key.
func (s *Server) deleteAuthUser(c *gin.Context, id uuid.UUID) error {
	ctx, cancel := context.WithTimeout(c, 10*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodDelete, s.Cfg.SupabaseURL+"/auth/v1/admin/users/"+id.String(), nil)
	if err != nil {
		return err
	}
	req.Header.Set("apikey", s.Cfg.SupabaseSecretKey)
	req.Header.Set("Authorization", "Bearer "+s.Cfg.SupabaseSecretKey)
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK && res.StatusCode != http.StatusNotFound {
		return fmt.Errorf("supabase admin delete: status %d", res.StatusCode)
	}
	return nil
}
