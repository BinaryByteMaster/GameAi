package api_test

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestPosts(t *testing.T) {
	e := setup(t)
	alice, bob := e.token("Alice"), e.token("Bob")

	// Signed out: can read, cannot write.
	code, body := e.do("GET", "/posts", "", nil)
	expect(t, code, 200, body)
	code, body = e.do("POST", "/posts", "", map[string]any{"kind": "tip", "title": "x"})
	expect(t, code, 401, body)

	// Validation.
	code, body = e.do("POST", "/posts", alice, map[string]any{"kind": "rant", "title": "x"})
	expect(t, code, 422, body)
	code, body = e.do("POST", "/posts", alice, map[string]any{"kind": "tip", "title": "  "})
	expect(t, code, 422, body)
	code, body = e.do("POST", "/posts", alice, map[string]any{"kind": "tip", "title": "x", "game": "no-such-game"})
	expect(t, code, 422, body)
	code, body = e.do("POST", "/posts", alice, map[string]any{"kind": "tip", "title": "x", "author_id": "someone"})
	expect(t, code, 400, body)

	// A private build of Alice's; Bob can't attach it.
	code, body = e.do("POST", "/builds", alice, map[string]any{"game": "minecraft", "title": "Castle"})
	expect(t, code, 201, body)
	build := body["id"].(string)
	code, body = e.do("POST", "/posts", bob, map[string]any{"kind": "build", "title": "Stolen", "build": build})
	expect(t, code, 422, body)

	// Alice shares it: the post takes the build's game and the build becomes public.
	code, body = e.do("POST", "/posts", alice, map[string]any{"kind": "build", "title": "My castle", "body": "Took 3 hours", "build": build})
	expect(t, code, 201, body)
	post := body["id"].(string)
	if body["game"].(map[string]any)["slug"] != "minecraft" || body["build"].(map[string]any)["id"] != build || body["is_owner"] != true {
		t.Fatalf("unexpected post: %v", body)
	}
	code, body = e.do("GET", "/builds/"+build, bob, nil)
	expect(t, code, 200, body)

	// A general question with no game.
	code, body = e.do("POST", "/posts", bob, map[string]any{"kind": "question", "title": "Best starter game?"})
	expect(t, code, 201, body)
	bobPost := body["id"].(string)
	if body["game"] != nil || body["build"] != nil {
		t.Fatalf("unexpected post: %v", body)
	}

	// Feed: newest first, filters work.
	code, body = e.do("GET", "/posts", "", nil)
	expect(t, code, 200, body)
	if body["total"] != 2.0 || body["data"].([]any)[0].(map[string]any)["id"] != bobPost {
		t.Fatalf("unexpected feed: %v", body)
	}
	code, body = e.do("GET", "/posts?game=minecraft", "", nil)
	if body["total"] != 1.0 {
		t.Fatalf("game filter: %v", body)
	}
	code, body = e.do("GET", "/posts?kind=question&q=starter", "", nil)
	if body["total"] != 1.0 {
		t.Fatalf("kind/q filter: %v", body)
	}
	code, body = e.do("GET", "/me/posts", alice, nil)
	expect(t, code, 200, body)
	if body["total"] != 1.0 || body["data"].([]any)[0].(map[string]any)["id"] != post {
		t.Fatalf("my posts: %v", body)
	}

	// Only the author may edit or delete.
	code, body = e.do("PATCH", "/posts/"+post, bob, map[string]any{"title": "Mine now"})
	expect(t, code, 403, body)
	code, body = e.do("DELETE", "/posts/"+post, bob, nil)
	expect(t, code, 403, body)
	code, body = e.do("PATCH", "/posts/"+post, alice, map[string]any{"title": "My stone castle", "kind": "tip", "build": ""})
	expect(t, code, 200, body)
	if body["title"] != "My stone castle" || body["kind"] != "tip" || body["build"] != nil || body["edited_at"] == nil || body["body"] != "Took 3 hours" {
		t.Fatalf("edit: %v", body)
	}

	// Likes: one per user, repeatable, counted.
	for i := 0; i < 2; i++ {
		code, body = e.do("PUT", "/posts/"+post+"/like", bob, nil)
		expect(t, code, 200, body)
	}
	if body["likes"] != 1.0 || body["liked"] != true {
		t.Fatalf("like: %v", body)
	}
	code, body = e.do("GET", "/posts/"+post, alice, nil)
	if body["likes"] != 1.0 || body["liked"] != false {
		t.Fatalf("like as seen by alice: %v", body)
	}
	code, body = e.do("DELETE", "/posts/"+post+"/like", bob, nil)
	if body["likes"] != 0.0 {
		t.Fatalf("unlike: %v", body)
	}

	// Comments: the commenter or the post's author can delete one; nobody else.
	carol := e.token("Carol")
	code, body = e.do("POST", "/posts/"+post+"/comments", bob, map[string]any{"body": " "})
	expect(t, code, 422, body)
	code, body = e.do("POST", "/posts/"+post+"/comments", bob, map[string]any{"body": "Nice walls"})
	expect(t, code, 201, body)
	c1 := body["id"].(string)
	code, body = e.do("POST", "/posts/"+post+"/comments", carol, map[string]any{"body": "How many blocks?"})
	expect(t, code, 201, body)
	c2 := body["id"].(string)
	code, body = e.do("DELETE", "/posts/"+post+"/comments/"+c1, carol, nil)
	expect(t, code, 403, body)
	code, body = e.do("DELETE", "/posts/"+post+"/comments/"+c1, bob, nil)
	expect(t, code, 204, body)
	code, body = e.do("DELETE", "/posts/"+post+"/comments/"+c2, alice, nil)
	expect(t, code, 204, body)
	code, body = e.do("POST", "/posts/"+post+"/comments", carol, map[string]any{"body": "Still here"})
	expect(t, code, 201, body)
	code, body = e.do("GET", "/posts/"+post+"/comments", "", nil)
	expect(t, code, 200, body)
	if len(body["data"].([]any)) != 1 {
		t.Fatalf("comments: %v", body)
	}
	code, body = e.do("GET", "/posts/"+post, "", nil)
	if body["comments"] != 1.0 {
		t.Fatalf("comment count: %v", body)
	}

	// Photos: author only, at most 4, files removed with the post.
	code, body = e.uploadTo("/posts/"+post+"/photos", bob, testPNG(10, 10))
	expect(t, code, 403, body)
	for i := 0; i < 4; i++ {
		code, body = e.uploadTo("/posts/"+post+"/photos", alice, testPNG(20, 20))
		expect(t, code, 201, body)
	}
	code, body = e.uploadTo("/posts/"+post+"/photos", alice, testPNG(20, 20))
	expect(t, code, 422, body)
	code, body = e.do("GET", "/posts/"+post, "", nil)
	ph := body["photos"].([]any)
	first := ph[0].(map[string]any)
	if len(ph) != 4 || !strings.HasPrefix(first["url"].(string), "/api/v1/media/posts/"+post+"/") {
		t.Fatalf("photos: %v", ph)
	}
	file := filepath.Join(e.dir, strings.TrimPrefix(first["url"].(string), "/api/v1/media/"))
	code, body = e.do("DELETE", "/posts/"+post+"/photos/"+first["id"].(string), alice, nil)
	expect(t, code, 200, body)
	if len(body["photos"].([]any)) != 3 {
		t.Fatalf("photo delete: %v", body)
	}
	if _, err := os.Stat(file); !os.IsNotExist(err) {
		t.Fatalf("deleted photo file still there: %v", err)
	}
	second := filepath.Join(e.dir, strings.TrimPrefix(body["photos"].([]any)[0].(map[string]any)["url"].(string), "/api/v1/media/"))

	code, body = e.do("DELETE", "/posts/"+post, alice, nil)
	expect(t, code, 204, body)
	code, body = e.do("GET", "/posts/"+post, "", nil)
	expect(t, code, 404, body)
	if _, err := os.Stat(second); !os.IsNotExist(err) {
		t.Fatalf("post photo file kept after delete: %v", err)
	}
	// The build itself is untouched by deleting the post.
	code, body = e.do("GET", "/builds/"+build, alice, nil)
	expect(t, code, 200, body)

	// Deleting a build leaves its posts without it.
	code, body = e.do("POST", "/posts", alice, map[string]any{"kind": "build", "title": "Again", "build": build})
	expect(t, code, 201, body)
	again := body["id"].(string)
	code, body = e.do("DELETE", "/builds/"+build, alice, nil)
	expect(t, code, 204, body)
	code, body = e.do("GET", "/posts/"+again, "", nil)
	expect(t, code, 200, body)
	if body["build"] != nil {
		t.Fatalf("deleted build still attached: %v", body)
	}
}
