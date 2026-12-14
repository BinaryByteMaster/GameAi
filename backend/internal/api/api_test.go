package api_test

// Integration tests against a real Postgres. Set TEST_DATABASE_URL to run them;
// the schema of that database is dropped and recreated.

import (
	"bytes"
	"context"
	"encoding/json"
	"image"
	"image/color"
	"image/png"
	"io"
	"log/slog"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"

	"github.com/binarybytemaster/gameai/backend/internal/ai"
	"github.com/binarybytemaster/gameai/backend/internal/api"
	"github.com/binarybytemaster/gameai/backend/internal/auth"
	"github.com/binarybytemaster/gameai/backend/internal/config"
	"github.com/binarybytemaster/gameai/backend/internal/media"
	"github.com/binarybytemaster/gameai/backend/internal/store"
)

const secret = "test-secret-test-secret-test-secret-123"

type env struct {
	dir string
	t   *testing.T
	srv *httptest.Server
	v   *auth.Verifier
	st  *store.Store
}

func setup(t *testing.T) *env {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL not set")
	}
	ctx := context.Background()
	st, err := store.Open(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(st.Close)
	if _, err := st.DB.Exec(ctx, `DROP SCHEMA public CASCADE; CREATE SCHEMA public;`); err != nil {
		t.Fatal(err)
	}
	if err := st.Migrate(ctx, true); err != nil {
		t.Fatal(err)
	}
	if err := st.Migrate(ctx, true); err != nil { // re-running is a no-op
		t.Fatal(err)
	}
	v, _ := auth.NewVerifier(ctx, "", secret, "test-issuer", "authenticated")
	cfg := config.Config{Env: "test", CORSOrigins: []string{"http://localhost:3000"}, BodyLimit: 1 << 20}
	photos := media.Local{Dir: t.TempDir()}
	st.MediaURL = photos.URL
	s := &api.Server{Cfg: cfg, Store: st, Auth: v, AI: ai.Mock{}, Log: slog.New(slog.NewTextHandler(io.Discard, nil)), Media: photos}
	srv := httptest.NewServer(s.Router())
	t.Cleanup(srv.Close)
	return &env{t: t, srv: srv, v: v, st: st, dir: photos.Dir}
}

func (e *env) token(name string) string {
	tok, err := e.v.Sign(auth.User{ID: uuid.New(), Name: name, Email: strings.ToLower(name) + "@example.com"}, time.Hour)
	if err != nil {
		e.t.Fatal(err)
	}
	return tok
}

func (e *env) do(method, path, tok string, body any) (int, map[string]any) {
	e.t.Helper()
	var r io.Reader
	if body != nil {
		b, _ := json.Marshal(body)
		r = bytes.NewReader(b)
	}
	req, _ := http.NewRequest(method, e.srv.URL+"/api/v1"+path, r)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if tok != "" {
		req.Header.Set("Authorization", "Bearer "+tok)
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		e.t.Fatal(err)
	}
	defer res.Body.Close()
	out := map[string]any{}
	_ = json.NewDecoder(res.Body).Decode(&out)
	return res.StatusCode, out
}

func expect(t *testing.T, got, want int, body map[string]any) {
	t.Helper()
	if got != want {
		t.Fatalf("status %d, want %d (body %v)", got, want, body)
	}
}

func TestHealthAndGames(t *testing.T) {
	e := setup(t)
	code, body := e.do("GET", "/health/ready", "", nil)
	expect(t, code, 200, body)

	code, body = e.do("GET", "/games?per_page=10", "", nil)
	expect(t, code, 200, body)
	data := body["data"].([]any)
	if len(data) < 2 || data[0].(map[string]any)["slug"] != "league-of-legends" {
		t.Fatalf("League of Legends should be listed first: %v", data)
	}
	// Factorio and Satisfactory were swapped for Counter-Strike 2 and Delta Force.
	for _, gone := range []string{"factorio", "satisfactory"} {
		code, body = e.do("GET", "/games/"+gone, "", nil)
		expect(t, code, 404, body)
	}
	code, body = e.do("GET", "/games/counter-strike-2/items?category=Rifles&q=ak", "", nil)
	expect(t, code, 200, body)
	if body["total"].(float64) != 1 {
		t.Fatalf("want the AK-47: %v", body)
	}
	code, body = e.do("GET", "/games/delta-force/characters?per_page=50", "", nil)
	expect(t, code, 200, body)
	if body["total"].(float64) != 11 {
		t.Fatalf("want 11 Delta Force operators: %v", body)
	}

	code, body = e.do("GET", "/games/league-of-legends/items?q=infinity", "", nil)
	expect(t, code, 200, body)
	items := body["data"].([]any)
	if len(items) != 1 {
		t.Fatalf("want 1 item, got %v", items)
	}
	it := items[0].(map[string]any)
	if it["verification_status"] != "unverified" || it["provider"] != "lol-fandom-wiki" || it["patch"] == "" || it["source_url"] == nil {
		t.Fatalf("item must carry provenance: %v", it)
	}
	if it["section"] != "Shop items" || it["category"] != "Legendary" {
		t.Fatalf("item must carry its category: %v", it)
	}

	// Categories come in display order with counts; Minecraft keeps blocks and items apart.
	code, body = e.do("GET", "/games/league-of-legends/item-categories", "", nil)
	expect(t, code, 200, body)
	cats := body["data"].([]any)
	if len(cats) < 7 || cats[0].(map[string]any)["name"] != "Starter" || cats[0].(map[string]any)["count"].(float64) < 1 {
		t.Fatalf("league categories: %v", cats)
	}
	code, body = e.do("GET", "/games/minecraft/items?section=Blocks&category=Lumber&per_page=50", "", nil)
	expect(t, code, 200, body)
	for _, x := range body["data"].([]any) {
		if m := x.(map[string]any); m["section"] != "Blocks" || m["category"] != "Lumber" {
			t.Fatalf("section/category filter leaked: %v", m)
		}
	}
	if body["total"].(float64) != 8 {
		t.Fatalf("want 8 lumber blocks, got %v", body["total"])
	}
	code, body = e.do("GET", "/games/minecraft/items?section=Items&q=planks", "", nil)
	expect(t, code, 200, body)
	if body["total"].(float64) != 0 {
		t.Fatalf("planks is a block, not an item: %v", body["data"])
	}

	code, body = e.do("GET", "/games/nope", "", nil)
	expect(t, code, 404, body)
	if body["code"] != "not_found" || body["request_id"] == "" {
		t.Fatalf("error shape: %v", body)
	}
}

func TestAuthRejections(t *testing.T) {
	e := setup(t)
	nb := map[string]any{"game": "league-of-legends", "title": "x"}
	code, body := e.do("POST", "/builds", "", nb)
	expect(t, code, 401, body)
	code, body = e.do("POST", "/builds", "garbage", nb)
	expect(t, code, 401, body)

	sign := func(mut func(*jwt.RegisteredClaims), key string) string {
		c := jwt.RegisteredClaims{Subject: uuid.NewString(), Issuer: "test-issuer", Audience: jwt.ClaimStrings{"authenticated"},
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour))}
		mut(&c)
		s, _ := jwt.NewWithClaims(jwt.SigningMethodHS256, c).SignedString([]byte(key))
		return s
	}
	bad := map[string]string{
		"wrong issuer":   sign(func(c *jwt.RegisteredClaims) { c.Issuer = "evil" }, secret),
		"wrong audience": sign(func(c *jwt.RegisteredClaims) { c.Audience = jwt.ClaimStrings{"anon"} }, secret),
		"expired":        sign(func(c *jwt.RegisteredClaims) { c.ExpiresAt = jwt.NewNumericDate(time.Now().Add(-time.Hour)) }, secret),
		"no expiry":      sign(func(c *jwt.RegisteredClaims) { c.ExpiresAt = nil }, secret),
		"wrong key":      sign(func(c *jwt.RegisteredClaims) {}, "another-secret-another-secret-12345"),
		"bad subject":    sign(func(c *jwt.RegisteredClaims) { c.Subject = "admin" }, secret),
	}
	for name, tok := range bad {
		code, body := e.do("GET", "/me", tok, nil)
		if code != 401 {
			t.Errorf("%s: status %d, want 401 (%v)", name, code, body)
		}
	}
}

func TestBuildOwnership(t *testing.T) {
	e := setup(t)
	alice, bob := e.token("Alice"), e.token("Bob")

	// Validation.
	code, body := e.do("POST", "/builds", alice, map[string]any{"game": "league-of-legends", "title": "Bad", "items": []string{"Not A Real Item"}})
	expect(t, code, 422, body)
	code, body = e.do("POST", "/builds", alice, map[string]any{"game": "league-of-legends", "title": "Bad", "owner_id": uuid.NewString()})
	expect(t, code, 400, body) // unknown fields (like owner_id) are rejected
	code, body = e.do("POST", "/builds", alice, map[string]any{"game": "minecraft", "title": "No items here", "items": []string{"Infinity Edge"}})
	expect(t, code, 422, body)

	code, body = e.do("POST", "/builds", alice, map[string]any{
		"game": "league-of-legends", "character": "Jinx", "title": "Crit Jinx",
		"items": []string{"Kraken Slayer", "infinity edge"}, "assumptions": map[string]any{"enemy_armor": 80},
	})
	expect(t, code, 201, body)
	id := body["id"].(string)
	if body["visibility"] != "private" || body["character"] != "Jinx" || len(body["items"].([]any)) != 2 {
		t.Fatalf("unexpected build: %v", body)
	}
	if body["items"].([]any)[1].(map[string]any)["name"] != "Infinity Edge" {
		t.Fatalf("item names should be normalized: %v", body["items"])
	}

	// Private: invisible to Bob and to anonymous users.
	code, body = e.do("GET", "/builds/"+id, bob, nil)
	expect(t, code, 404, body)
	code, body = e.do("GET", "/builds/"+id, "", nil)
	expect(t, code, 404, body)
	code, body = e.do("PATCH", "/builds/"+id, bob, map[string]any{"title": "Mine now"})
	expect(t, code, 404, body)
	code, body = e.do("DELETE", "/builds/"+id, bob, nil)
	expect(t, code, 404, body)
	code, body = e.do("POST", "/builds/"+id+"/publish", bob, nil)
	expect(t, code, 404, body)
	code, body = e.do("POST", "/builds/"+id+"/duplicate", bob, nil)
	expect(t, code, 404, body)
	code, body = e.do("GET", "/builds", "", nil)
	expect(t, code, 200, body)
	if len(body["data"].([]any)) != 0 {
		t.Fatalf("private builds must not be listed: %v", body)
	}
	code, body = e.do("GET", "/me/builds", bob, nil)
	expect(t, code, 200, body)
	if len(body["data"].([]any)) != 0 {
		t.Fatalf("Bob should have no builds: %v", body)
	}

	// Owner edits: an item change saves version 2.
	code, body = e.do("PATCH", "/builds/"+id, alice, map[string]any{"items": []string{"Kraken Slayer", "Infinity Edge", "The Collector"}})
	expect(t, code, 200, body)
	if body["version"].(float64) != 2 || len(body["items"].([]any)) != 3 {
		t.Fatalf("want version 2 with 3 items: %v", body)
	}

	// Published: readable by anyone, still only editable by Alice.
	code, body = e.do("POST", "/builds/"+id+"/publish", alice, nil)
	expect(t, code, 200, body)
	code, body = e.do("GET", "/builds/"+id, "", nil)
	expect(t, code, 200, body)
	if body["is_owner"] != false {
		t.Fatalf("anonymous viewer is not the owner: %v", body)
	}
	code, body = e.do("PATCH", "/builds/"+id, bob, map[string]any{"title": "Mine now"})
	expect(t, code, 403, body)
	code, body = e.do("DELETE", "/builds/"+id, bob, nil)
	expect(t, code, 403, body)

	// Bob copies it into his own private build.
	code, body = e.do("POST", "/builds/"+id+"/duplicate", bob, nil)
	expect(t, code, 201, body)
	if body["visibility"] != "private" || body["is_owner"] != true || len(body["items"].([]any)) != 3 || body["forked_from"] != id {
		t.Fatalf("bad copy: %v", body)
	}
	copyID := body["id"].(string)
	code, body = e.do("GET", "/builds/"+copyID, alice, nil)
	expect(t, code, 404, body)

	// Unpublish and delete.
	code, body = e.do("POST", "/builds/"+id+"/publish", alice, map[string]any{"public": false})
	expect(t, code, 200, body)
	code, body = e.do("GET", "/builds/"+id, bob, nil)
	expect(t, code, 404, body)
	code, body = e.do("DELETE", "/builds/"+id, alice, nil)
	expect(t, code, 204, body)
	code, body = e.do("GET", "/builds/"+id, alice, nil)
	expect(t, code, 404, body)
}

func TestProfile(t *testing.T) {
	e := setup(t)
	tok := e.token("Kat")
	code, body := e.do("GET", "/me", tok, nil)
	expect(t, code, 200, body)
	if body["profile"].(map[string]any)["display_name"] != "Kat" {
		t.Fatalf("profile: %v", body)
	}
	code, body = e.do("PATCH", "/me", tok, map[string]any{"display_name": ""})
	expect(t, code, 422, body)
	code, body = e.do("PATCH", "/me", tok, map[string]any{"display_name": "KatGG", "is_public": true})
	expect(t, code, 200, body)
	if body["profile"].(map[string]any)["display_name"] != "KatGG" {
		t.Fatalf("profile: %v", body)
	}
	if p := body["profile"].(map[string]any); p["plan"] != "free" || p["birth_date"] != nil {
		t.Fatalf("new profile should be free with no birth date: %v", p)
	}

	// Date of birth: validated, set once, then locked.
	code, body = e.do("PATCH", "/me", tok, map[string]any{"birth_date": "31-05-2004"})
	expect(t, code, 422, body)
	code, body = e.do("PATCH", "/me", tok, map[string]any{"birth_date": time.Now().AddDate(-5, 0, 0).Format("2006-01-02")})
	expect(t, code, 422, body)
	code, body = e.do("PATCH", "/me", tok, map[string]any{"birth_date": "2004-05-31"})
	expect(t, code, 200, body)
	if body["profile"].(map[string]any)["birth_date"] != "2004-05-31" {
		t.Fatalf("birth date: %v", body)
	}
	code, body = e.do("PATCH", "/me", tok, map[string]any{"birth_date": "2000-01-01", "display_name": "Changed"})
	expect(t, code, 409, body)
	code, body = e.do("GET", "/me", tok, nil)
	expect(t, code, 200, body)
	if p := body["profile"].(map[string]any); p["birth_date"] != "2004-05-31" || p["display_name"] != "KatGG" {
		t.Fatalf("locked update must change nothing: %v", p)
	}
	// Plan can't be set through the API.
	code, body = e.do("PATCH", "/me", tok, map[string]any{"plan": "plus"})
	expect(t, code, 400, body)
}

func TestChatStreamsMockAndIsPrivate(t *testing.T) {
	e := setup(t)
	alice, bob := e.token("Alice"), e.token("Bob")
	b, _ := json.Marshal(map[string]any{"message": "Best Jinx build?", "game": "league-of-legends"})
	req, _ := http.NewRequest("POST", e.srv.URL+"/api/v1/chat", bytes.NewReader(b))
	req.Header.Set("Authorization", "Bearer "+alice)
	req.Header.Set("Content-Type", "application/json")
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	raw, _ := io.ReadAll(res.Body)
	res.Body.Close()
	s := string(raw)
	for _, want := range []string{"event: meta", `"mock":true`, "event: delta", `"text":"[Mock"`, "event: done", "sample-fixture"} {
		if !strings.Contains(s, want) {
			t.Fatalf("stream missing %q:\n%s", want, s)
		}
	}
	code, body := e.do("GET", "/chat/sessions", alice, nil)
	expect(t, code, 200, body)
	sessions := body["data"].([]any)
	if len(sessions) != 1 {
		t.Fatalf("want 1 session: %v", body)
	}
	sid := sessions[0].(map[string]any)["id"].(string)
	code, body = e.do("GET", "/chat/sessions/"+sid+"/messages", alice, nil)
	expect(t, code, 200, body)
	msgs := body["data"].([]any)
	if len(msgs) != 2 || msgs[1].(map[string]any)["is_mock"] != true {
		t.Fatalf("want user + mock assistant message: %v", msgs)
	}
	code, body = e.do("GET", "/chat/sessions/"+sid+"/messages", bob, nil)
	expect(t, code, 404, body)
	code, body = e.do("GET", "/chat/sessions", bob, nil)
	expect(t, code, 200, body)
	if len(body["data"].([]any)) != 0 {
		t.Fatalf("Bob must not see Alice's chats: %v", body)
	}

	// Rename and delete: owner only.
	code, body = e.do("PATCH", "/chat/sessions/"+sid, bob, map[string]any{"title": "Mine"})
	expect(t, code, 404, body)
	code, body = e.do("PATCH", "/chat/sessions/"+sid, alice, map[string]any{"title": " "})
	expect(t, code, 422, body)
	code, body = e.do("PATCH", "/chat/sessions/"+sid, alice, map[string]any{"title": "Jinx crit build"})
	expect(t, code, 204, body)
	code, body = e.do("GET", "/chat/sessions", alice, nil)
	expect(t, code, 200, body)
	if body["data"].([]any)[0].(map[string]any)["title"] != "Jinx crit build" {
		t.Fatalf("rename failed: %v", body)
	}
	code, body = e.do("DELETE", "/chat/sessions/"+sid, bob, nil)
	expect(t, code, 404, body)
	code, body = e.do("DELETE", "/chat/sessions/"+sid, alice, nil)
	expect(t, code, 204, body)
	code, body = e.do("GET", "/chat/sessions/"+sid+"/messages", alice, nil)
	expect(t, code, 404, body)
}

func TestChatPatchValidation(t *testing.T) {
	e := setup(t)
	alice := e.token("Alice")
	post := func(body map[string]any) int {
		b, _ := json.Marshal(body)
		req, _ := http.NewRequest("POST", e.srv.URL+"/api/v1/chat", bytes.NewReader(b))
		req.Header.Set("Authorization", "Bearer "+alice)
		req.Header.Set("Content-Type", "application/json")
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		io.Copy(io.Discard, res.Body)
		res.Body.Close()
		return res.StatusCode
	}
	if c := post(map[string]any{"message": "hi", "game": "league-of-legends", "patch": "99.1"}); c != 422 {
		t.Fatalf("unknown patch: want 422, got %d", c)
	}
	if c := post(map[string]any{"message": "hi", "patch": "14.24-sample"}); c != 422 {
		t.Fatalf("patch without game: want 422, got %d", c)
	}
	if c := post(map[string]any{"message": "hi", "game": "league-of-legends", "patch": "14.24-sample"}); c != 200 {
		t.Fatalf("valid patch: want 200, got %d", c)
	}
	code, body := e.do("GET", "/chat/sessions", alice, nil)
	expect(t, code, 200, body)
	sess := body["data"].([]any)[0].(map[string]any)
	if sess["game"] != "league-of-legends" || sess["patch"] != "14.24-sample" {
		t.Fatalf("session should keep game and patch: %v", sess)
	}
}

func TestNotifications(t *testing.T) {
	e := setup(t)
	ctx := context.Background()
	alice, bob, cara := e.token("Alice"), e.token("Bob"), e.token("Cara")
	code, body := e.do("GET", "/me/notifications", cara, nil) // creates Cara's profile
	expect(t, code, 200, body)
	if body["unread"].(float64) != 0 || len(body["data"].([]any)) != 0 {
		t.Fatalf("new user has no notifications: %v", body)
	}
	code, body = e.do("POST", "/builds", alice, map[string]any{"game": "league-of-legends", "title": "Crit Jinx", "items": []string{"Infinity Edge"}})
	expect(t, code, 201, body)
	bid := body["id"].(string)
	code, body = e.do("POST", "/builds/"+bid+"/publish", alice, nil)
	expect(t, code, 200, body)
	code, body = e.do("PUT", "/builds/"+bid+"/save", bob, nil)
	expect(t, code, 204, body)

	g, err := e.st.GetGame(ctx, "league-of-legends")
	if err != nil {
		t.Fatal(err)
	}
	if err := e.st.NotifyPatchPublished(ctx, g.ID, "14.25"); err != nil {
		t.Fatal(err)
	}
	count := func(tok string) (int, []any) {
		code, body := e.do("GET", "/me/notifications", tok, nil)
		expect(t, code, 200, body)
		return int(body["unread"].(float64)), body["data"].([]any)
	}
	if n, _ := count(alice); n != 2 { // patch + her build affected
		t.Fatalf("Alice: want 2 unread, got %d", n)
	}
	n, list := count(bob)
	if n != 1 || list[0].(map[string]any)["target_path"] != "/games/league-of-legends" {
		t.Fatalf("Bob: want 1 patch notification: %v", list)
	}
	if n, _ := count(cara); n != 0 {
		t.Fatalf("Cara has no builds, so no notifications: %d", n)
	}
	// Bob can't mark Alice's notification read.
	_, al := count(alice)
	aid := al[0].(map[string]any)["id"].(string)
	code, body = e.do("POST", "/me/notifications/"+aid+"/read", bob, nil)
	expect(t, code, 404, body)
	code, body = e.do("POST", "/me/notifications/"+aid+"/read", alice, nil)
	expect(t, code, 204, body)
	if n, _ := count(alice); n != 1 {
		t.Fatalf("Alice: want 1 unread after reading one, got %d", n)
	}
	code, body = e.do("POST", "/me/notifications/read-all", alice, nil)
	expect(t, code, 204, body)
	if n, _ := count(alice); n != 0 {
		t.Fatalf("Alice: want 0 unread, got %d", n)
	}
	// Unsafe targets are refused.
	for _, p := range []string{"https://evil.example", "//evil.example", "/games/../../x", "javascript:alert(1)"} {
		if store.ValidTarget(p) {
			t.Fatalf("target %q should be rejected", p)
		}
	}
	if !store.ValidTarget("/builds/abc-123") || !store.ValidTarget("/games/league-of-legends") {
		t.Fatal("internal targets should be allowed")
	}
}

func TestSavedBuilds(t *testing.T) {
	e := setup(t)
	alice, bob := e.token("Alice"), e.token("Bob")
	code, body := e.do("POST", "/builds", alice, map[string]any{"game": "league-of-legends", "title": "Burst Ahri", "items": []string{"Void Staff"}})
	expect(t, code, 201, body)
	id := body["id"].(string)

	// Private build: Bob cannot save it, and an anonymous user cannot save at all.
	code, body = e.do("PUT", "/builds/"+id+"/save", bob, nil)
	expect(t, code, 404, body)
	code, body = e.do("PUT", "/builds/"+id+"/save", "", nil)
	expect(t, code, 401, body)

	code, body = e.do("POST", "/builds/"+id+"/publish", alice, nil)
	expect(t, code, 200, body)
	for i := 0; i < 2; i++ { // saving twice is fine
		code, body = e.do("PUT", "/builds/"+id+"/save", bob, nil)
		expect(t, code, 204, body)
	}
	code, body = e.do("GET", "/builds/"+id, bob, nil)
	expect(t, code, 200, body)
	if body["is_saved"] != true {
		t.Fatalf("expected is_saved for Bob: %v", body)
	}
	code, body = e.do("GET", "/me/saved-builds", bob, nil)
	expect(t, code, 200, body)
	if len(body["data"].([]any)) != 1 {
		t.Fatalf("expected one saved build: %v", body)
	}
	// Alice's saved list is separate.
	code, body = e.do("GET", "/me/saved-builds", alice, nil)
	expect(t, code, 200, body)
	if len(body["data"].([]any)) != 0 {
		t.Fatalf("Alice should have no saved builds: %v", body)
	}
	// Going private hides it from Bob's saved list.
	code, body = e.do("POST", "/builds/"+id+"/publish", alice, map[string]any{"public": false})
	expect(t, code, 200, body)
	code, body = e.do("GET", "/me/saved-builds", bob, nil)
	expect(t, code, 200, body)
	if len(body["data"].([]any)) != 0 {
		t.Fatalf("private build should drop out: %v", body)
	}
	code, body = e.do("DELETE", "/builds/"+id+"/save", bob, nil)
	expect(t, code, 204, body)
}

func TestDeleteAccount(t *testing.T) {
	e := setup(t)
	ctx := context.Background()
	aliceID := uuid.New()
	mint := func(issued time.Time) string {
		c := auth.Claims{Email: "alice@example.com", UserMetadata: map[string]any{"full_name": "Alice"}, RegisteredClaims: jwt.RegisteredClaims{
			Subject: aliceID.String(), Issuer: "test-issuer", Audience: jwt.ClaimStrings{"authenticated"},
			IssuedAt: jwt.NewNumericDate(issued), ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour)),
		}}
		s, _ := jwt.NewWithClaims(jwt.SigningMethodHS256, c).SignedString([]byte(secret))
		return s
	}
	fresh, stale := mint(time.Now()), mint(time.Now().Add(-30*time.Minute))
	bob := e.token("Bob")

	// Stand-in for Supabase's auth.users, to check the sign-in record goes too.
	if _, err := e.st.DB.Exec(ctx, `CREATE SCHEMA IF NOT EXISTS auth; CREATE TABLE IF NOT EXISTS auth.users (id uuid PRIMARY KEY)`); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = e.st.DB.Exec(context.Background(), `DROP SCHEMA auth CASCADE`) })
	if _, err := e.st.DB.Exec(ctx, `INSERT INTO auth.users (id) VALUES ($1)`, aliceID); err != nil {
		t.Fatal(err)
	}

	// Alice has a public build that Bob saved, a chat and a notification.
	code, body := e.do("POST", "/builds", fresh, map[string]any{"game": "league-of-legends", "character": "Jinx", "title": "Crit Jinx", "items": []string{"Infinity Edge"}})
	expect(t, code, 201, body)
	build := body["id"].(string)
	code, body = e.do("POST", "/builds/"+build+"/publish", fresh, nil)
	expect(t, code, 200, body)
	code, body = e.do("PUT", "/builds/"+build+"/save", bob, nil)
	expect(t, code, 204, body)
	if err := e.st.CreateNotification(ctx, aliceID, "announcement", "Hi", "", "/"); err != nil {
		t.Fatal(err)
	}

	// Needs the typed confirmation and a recent sign-in.
	code, body = e.do("DELETE", "/me", fresh, nil)
	expect(t, code, 422, body)
	code, body = e.do("DELETE", "/me", fresh, map[string]any{"confirm": "delete"})
	expect(t, code, 422, body)
	code, body = e.do("DELETE", "/me", stale, map[string]any{"confirm": "DELETE"})
	expect(t, code, 403, body)
	if body["code"] != "reauth_required" {
		t.Fatalf("want reauth_required: %v", body)
	}
	code, body = e.do("DELETE", "/me", "", map[string]any{"confirm": "DELETE"})
	expect(t, code, 401, body)

	code, body = e.do("DELETE", "/me", fresh, map[string]any{"confirm": "DELETE"})
	expect(t, code, 200, body)
	if body["deleted"] != true || body["sign_in_record_deleted"] != true {
		t.Fatalf("delete result: %v", body)
	}
	for _, q := range []string{
		`SELECT count(*) FROM profiles WHERE id = $1`,
		`SELECT count(*) FROM builds WHERE owner_id = $1`,
		`SELECT count(*) FROM notifications WHERE user_id = $1`,
		`SELECT count(*) FROM auth.users WHERE id = $1`,
		`SELECT count(*) FROM saved_builds s JOIN builds b ON b.id = s.build_id WHERE b.owner_id = $1`,
	} {
		var n int
		if err := e.st.DB.QueryRow(ctx, q, aliceID).Scan(&n); err != nil || n != 0 {
			t.Fatalf("%s: %d rows left (%v)", q, n, err)
		}
	}
	// Bob is unaffected, and Alice's public build is gone for him.
	code, body = e.do("GET", "/me/saved-builds", bob, nil)
	expect(t, code, 200, body)
	if len(body["data"].([]any)) != 0 {
		t.Fatalf("saved builds should be empty: %v", body)
	}
	code, body = e.do("GET", "/builds/"+build, bob, nil)
	expect(t, code, 404, body)
}

func TestBuildsForEveryGame(t *testing.T) {
	e := setup(t)
	alice := e.token("Alice")

	// Every catalog game exposes a build template and the builds capability.
	code, body := e.do("GET", "/games?per_page=50", "", nil)
	expect(t, code, 200, body)
	for _, g := range body["data"].([]any) {
		gm := g.(map[string]any)
		if gm["build_template"] == nil || gm["capabilities"].(map[string]any)["builds"] != true {
			t.Fatalf("%s has no build template or builds capability: %v", gm["slug"], gm)
		}
	}

	slot := func(s, n string) map[string]any { return map[string]any{"slot": s, "name": n} }
	qty := func(s, n string, q float64) map[string]any {
		return map[string]any{"slot": s, "name": n, "quantity": q}
	}
	ok := []struct {
		game  string
		items []any
	}{
		{"valorant", []any{slot("sidearm", "Classic"), slot("primary", "Guardian"), slot("shield", "Light Armor")}},
		{"call-of-duty", []any{slot("primary", "Axion"), slot("secondary", "Krait P68"), slot("lethal", "C4")}},
		{"dota-2", []any{slot("core", "Blades of Attack"), slot("neutral", "Arcane Ring")}},
		{"minecraft", []any{qty("materials", "Block of Bamboo", 64), slot("gear", "Axe")}},
		{"counter-strike-2", []any{slot("pistol", "Desert Eagle"), slot("primary", "AK-47"), slot("grenades", "Flashbang"), slot("grenades", "Smoke Grenade"), slot("gear", "Kevlar + Helmet")}},
		{"delta-force", []any{slot("secondary", "G17"), slot("primary", "M4A1")}},
		{"league-of-legends", []any{"Infinity Edge", slot("starter", "Cull")}},
	}
	for _, c := range ok {
		code, body = e.do("POST", "/builds", alice, map[string]any{"game": c.game, "title": c.game + " setup", "items": c.items})
		expect(t, code, 201, body)
		items := body["items"].([]any)
		if len(items) != len(c.items) {
			t.Fatalf("%s: want %d items: %v", c.game, len(c.items), items)
		}
		// Items come back grouped in the template's slot order.
		code, g := e.do("GET", "/games/"+c.game, "", nil)
		expect(t, code, 200, g)
		order := map[string]int{}
		for i, s := range g["build_template"].(map[string]any)["slots"].([]any) {
			order[s.(map[string]any)["key"].(string)] = i
		}
		for i := 1; i < len(items); i++ {
			a, b := items[i-1].(map[string]any), items[i].(map[string]any)
			if order[a["slot"].(string)] > order[b["slot"].(string)] || b["position"].(float64) != float64(i) {
				t.Fatalf("%s: items not grouped by slot: %v", c.game, items)
			}
		}
		if c.game == "minecraft" && items[0].(map[string]any)["quantity"] != 64.0 {
			t.Fatalf("quantity not kept: %v", items)
		}
		if c.game == "league-of-legends" && (items[0].(map[string]any)["slot"] != "starter" || items[1].(map[string]any)["slot"] != "core") {
			t.Fatalf("bare names go in the default slot: %v", items)
		}
	}

	bad := []struct {
		game  string
		items []any
	}{
		{"valorant", []any{slot("primary", "Classic")}},                              // a sidearm is not a primary
		{"valorant", []any{slot("primary", "Guardian"), slot("primary", "Bulldog")}}, // one primary only
		{"valorant", []any{qty("primary", "Guardian", 2)}},                           // no quantity here
		{"minecraft", []any{qty("materials", "Block of Bamboo", 1.5)}},               // counts are whole
		{"delta-force", []any{slot("reactors", "M4A1")}},                             // unknown slot
		{"minecraft", []any{qty("materials", "Block of Bamboo", -1)}},
		{"counter-strike-2", []any{slot("pistol", "AWP")}}, // a sniper is not a pistol
		{"counter-strike-2", []any{slot("grenades", "Flashbang"), slot("grenades", "Flashbang"), slot("grenades", "Decoy Grenade"),
			slot("grenades", "HE Grenade"), slot("grenades", "Molotov")}}, // 4 grenades at most
		{"league-of-legends", []any{slot("starter", "Infinity Edge")}},
	}
	for _, c := range bad {
		code, body = e.do("POST", "/builds", alice, map[string]any{"game": c.game, "title": "Bad", "items": c.items})
		expect(t, code, 422, body)
	}

	// Public builds of every game show up in the hub's per-game feed, and a copy keeps slots and quantities.
	code, body = e.do("POST", "/builds", alice, map[string]any{"game": "minecraft", "title": "Bamboo hut", "items": []any{qty("materials", "Block of Bamboo", 3)}})
	expect(t, code, 201, body)
	id := body["id"].(string)
	code, body = e.do("POST", "/builds/"+id+"/publish", alice, map[string]any{"public": true})
	expect(t, code, 200, body)
	code, body = e.do("GET", "/builds?game=minecraft", "", nil)
	expect(t, code, 200, body)
	if body["total"].(float64) != 1 {
		t.Fatalf("want 1 public minecraft build: %v", body)
	}
	code, body = e.do("POST", "/builds/"+id+"/duplicate", e.token("Bob"), nil)
	expect(t, code, 201, body)
	it := body["items"].([]any)[0].(map[string]any)
	if it["slot"] != "materials" || it["quantity"] != 3.0 {
		t.Fatalf("copy lost slot or quantity: %v", it)
	}

	// Editing only the notes keeps items; editing assumptions re-saves them as a new version.
	code, body = e.do("PATCH", "/builds/"+id, alice, map[string]any{"assumptions": map[string]any{"biome": "jungle"}})
	expect(t, code, 200, body)
	it = body["items"].([]any)[0].(map[string]any)
	if body["version"].(float64) != 2 || it["slot"] != "materials" || it["quantity"] != 3.0 {
		t.Fatalf("new version lost items: %v", body)
	}

	// The item list takes several categories at once (one build slot).
	code, body = e.do("GET", "/games/valorant/items?category=Rifles&category=Sidearms&per_page=100", "", nil)
	expect(t, code, 200, body)
	for _, x := range body["data"].([]any) {
		if c := x.(map[string]any)["category"]; c != "Rifles" && c != "Sidearms" {
			t.Fatalf("unexpected category %v", c)
		}
	}
}

func TestBuildVideo(t *testing.T) {
	e := setup(t)
	alice, bob := e.token("Alice"), e.token("Bob")

	code, body := e.do("POST", "/builds", alice, map[string]any{"game": "league-of-legends", "title": "Bad video", "video_url": "https://evil.example.com/x.mp4"})
	expect(t, code, 422, body)

	code, body = e.do("POST", "/builds", alice, map[string]any{"game": "minecraft", "title": "Starter base", "video_url": "youtu.be/dQw4w9WgXcQ?t=75"})
	expect(t, code, 201, body)
	id := body["id"].(string)
	v := body["video"].(map[string]any)
	if v["provider"] != "youtube" || v["id"] != "dQw4w9WgXcQ" || v["start"] != 75.0 || v["url"] != "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=75s" {
		t.Fatalf("unexpected video: %v", v)
	}

	// Editing other fields keeps the video; a new link replaces it; "" removes it. None of this makes a new version.
	code, body = e.do("PATCH", "/builds/"+id, alice, map[string]any{"title": "Starter base v2"})
	expect(t, code, 200, body)
	if body["video"] == nil {
		t.Fatalf("video lost on edit: %v", body)
	}
	code, body = e.do("PATCH", "/builds/"+id, alice, map[string]any{"video_url": "https://clips.twitch.tv/SomeClipSlug"})
	expect(t, code, 200, body)
	if body["video"].(map[string]any)["provider"] != "twitch_clip" || body["version"].(float64) != 1 {
		t.Fatalf("video not replaced: %v", body)
	}
	code, body = e.do("PATCH", "/builds/"+id, bob, map[string]any{"video_url": "https://vimeo.com/76979871"})
	if code != 404 && code != 403 {
		t.Fatalf("someone else changed the video: %d %v", code, body)
	}

	// Published: others see the video, and a copy keeps it.
	code, body = e.do("POST", "/builds/"+id+"/publish", alice, map[string]any{"public": true})
	expect(t, code, 200, body)
	code, body = e.do("GET", "/builds?game=minecraft", "", nil)
	expect(t, code, 200, body)
	if body["data"].([]any)[0].(map[string]any)["video"] == nil {
		t.Fatalf("public feed misses the video: %v", body)
	}
	code, body = e.do("POST", "/builds/"+id+"/duplicate", bob, nil)
	expect(t, code, 201, body)
	if body["video"] == nil {
		t.Fatalf("copy lost the video: %v", body)
	}

	code, body = e.do("PATCH", "/builds/"+id, alice, map[string]any{"video_url": ""})
	expect(t, code, 200, body)
	if body["video"] != nil {
		t.Fatalf("video not removed: %v", body)
	}
}

func (e *env) upload(buildID, tok string, data []byte) (int, map[string]any) {
	e.t.Helper()
	return e.uploadTo("/builds/"+buildID+"/photos", tok, data)
}

// uploadTo sends a photo as multipart field "photo" to an /api/v1 path.
func (e *env) uploadTo(path, tok string, data []byte) (int, map[string]any) {
	e.t.Helper()
	var buf bytes.Buffer
	w := multipart.NewWriter(&buf)
	fw, _ := w.CreateFormFile("photo", "shot.png")
	_, _ = fw.Write(data)
	_ = w.Close()
	req, _ := http.NewRequest("POST", e.srv.URL+"/api/v1"+path, &buf)
	req.Header.Set("Content-Type", w.FormDataContentType())
	req.Header.Set("Authorization", "Bearer "+tok)
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		e.t.Fatal(err)
	}
	defer res.Body.Close()
	out := map[string]any{}
	_ = json.NewDecoder(res.Body).Decode(&out)
	return res.StatusCode, out
}

func testPNG(w, h int) []byte {
	img := image.NewRGBA(image.Rect(0, 0, w, h))
	for x := 0; x < w; x++ {
		img.Set(x, x%h, color.RGBA{0, 200, 255, 255})
	}
	var buf bytes.Buffer
	_ = png.Encode(&buf, img)
	return buf.Bytes()
}

func TestBuildPhotos(t *testing.T) {
	e := setup(t)
	alice, bob := e.token("Alice"), e.token("Bob")
	code, body := e.do("POST", "/builds", alice, map[string]any{"game": "minecraft", "title": "Castle"})
	expect(t, code, 201, body)
	id := body["id"].(string)
	if len(body["photos"].([]any)) != 0 {
		t.Fatalf("new build should have no photos: %v", body)
	}

	// Not an image, someone else's build, signed out.
	code, body = e.upload(id, alice, []byte("<svg/>"))
	expect(t, code, 422, body)
	code, body = e.upload(id, bob, testPNG(10, 10))
	if code != 404 && code != 403 {
		t.Fatalf("bob uploaded to alice's build: %d %v", code, body)
	}

	// A big PNG is shrunk to 1600px and stored as JPEG.
	code, body = e.upload(id, alice, testPNG(3200, 800))
	expect(t, code, 201, body)
	p := body["photos"].([]any)[0].(map[string]any)
	if p["width"] != 1600.0 || p["height"] != 400.0 || !strings.HasPrefix(p["url"].(string), "/api/v1/media/builds/"+id+"/") {
		t.Fatalf("unexpected photo: %v", p)
	}
	res, err := http.Get(e.srv.URL + p["url"].(string))
	if err != nil || res.StatusCode != 200 || res.Header.Get("Content-Type") != "image/jpeg" {
		t.Fatalf("photo not served: %v %v", res, err)
	}
	res.Body.Close()
	if res, _ := http.Get(e.srv.URL + "/api/v1/media/../../etc/passwd"); res.StatusCode != 404 {
		t.Fatalf("media path traversal: %d", res.StatusCode)
	}

	// At most 6 per build.
	for i := 0; i < 5; i++ {
		code, body = e.upload(id, alice, testPNG(20, 20))
		expect(t, code, 201, body)
	}
	code, body = e.upload(id, alice, testPNG(20, 20))
	expect(t, code, 422, body)

	// A copy shares the files; deleting the original's photo keeps the copy's file.
	code, body = e.do("POST", "/builds/"+id+"/publish", alice, map[string]any{"public": true})
	expect(t, code, 200, body)
	code, body = e.do("POST", "/builds/"+id+"/duplicate", bob, nil)
	expect(t, code, 201, body)
	copyID := body["id"].(string)
	if len(body["photos"].([]any)) != 6 {
		t.Fatalf("copy should have 6 photos: %v", body)
	}
	photoID := p["id"].(string)
	file := filepath.Join(e.dir, strings.TrimPrefix(p["url"].(string), "/api/v1/media/"))
	code, body = e.do("DELETE", "/builds/"+id+"/photos/"+photoID, bob, nil)
	if code != 403 && code != 404 {
		t.Fatalf("bob deleted alice's photo: %d", code)
	}
	code, body = e.do("DELETE", "/builds/"+id+"/photos/"+photoID, alice, nil)
	expect(t, code, 200, body)
	if len(body["photos"].([]any)) != 5 {
		t.Fatalf("want 5 photos left: %v", body)
	}
	if _, err := os.Stat(file); err != nil {
		t.Fatalf("file still used by the copy was deleted: %v", err)
	}
	code, body = e.do("DELETE", "/builds/"+copyID, bob, nil)
	if code != 204 {
		t.Fatalf("delete copy: %d %v", code, body)
	}
	if _, err := os.Stat(file); !os.IsNotExist(err) {
		t.Fatalf("unused file should be deleted: %v", err)
	}
}
