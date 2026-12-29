package api_test

import (
	"archive/zip"
	"bytes"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func testPack(extra string) []byte {
	var b bytes.Buffer
	z := zip.NewWriter(&b)
	for _, f := range []string{"manifest.json", "structures/door/door.mcstructure", extra} {
		if f != "" {
			w, _ := z.Create(f)
			_, _ = w.Write([]byte(`{"header":{"uuid":"69d99ce0-832a-4421-b3dc-925557c21ea4"}}`))
		}
	}
	_ = z.Close()
	return b.Bytes()
}

func TestPostPacks(t *testing.T) {
	e := setup(t)
	alice, bob := e.token("Alice"), e.token("Bob")
	code, body := e.do("POST", "/posts", alice, map[string]any{"kind": "build", "title": "Doors", "game": "minecraft"})
	expect(t, code, 201, body)
	if len(body["files"].([]any)) != 0 {
		t.Fatalf("new post has files: %v", body)
	}
	post := body["id"].(string)
	path := "/posts/" + post + "/files?name=Door5x5.mcpack"
	const ct = "application/octet-stream"

	code, body = e.uploadVideo(path, bob, ct, testPack(""))
	expect(t, code, 403, body)
	code, body = e.uploadVideo(path, "", ct, testPack(""))
	expect(t, code, 401, body)
	code, body = e.uploadVideo(path, alice, ct, []byte("not a pack"))
	expect(t, code, 422, body)
	code, body = e.uploadVideo(path, alice, ct, testPack("scripts/main.js"))
	expect(t, code, 422, body)
	code, body = e.uploadVideo(path, alice, ct, make([]byte, 5<<20+1))
	expect(t, code, 413, body)

	for i := 0; i < 3; i++ {
		code, body = e.uploadVideo(path, alice, ct, testPack(""))
		expect(t, code, 201, body)
	}
	code, body = e.uploadVideo(path, alice, ct, testPack(""))
	expect(t, code, 422, body)

	// Anyone can download it, under its own name and never shown in the browser.
	code, body = e.do("GET", "/posts/"+post, "", nil)
	expect(t, code, 200, body)
	files := body["files"].([]any)
	f := files[0].(map[string]any)
	if len(files) != 3 || f["name"] != "Door5x5.mcpack" {
		t.Fatalf("files: %v", files)
	}
	res, err := http.Get(e.srv.URL + f["url"].(string))
	if err != nil {
		t.Fatal(err)
	}
	res.Body.Close()
	if res.StatusCode != 200 || res.Header.Get("Content-Type") != ct || !strings.Contains(res.Header.Get("Content-Disposition"), `attachment; filename=Door5x5.mcpack`) {
		t.Fatalf("download: %d %v", res.StatusCode, res.Header)
	}

	// Removing one, then the post, removes the files too.
	disk := func() int {
		m, _ := filepath.Glob(filepath.Join(e.dir, "posts", post, "*.mcpack"))
		return len(m)
	}
	code, body = e.do("DELETE", "/posts/"+post+"/files/"+f["id"].(string), bob, nil)
	expect(t, code, 403, body)
	code, body = e.do("DELETE", "/posts/"+post+"/files/"+f["id"].(string), alice, nil)
	expect(t, code, 200, body)
	if len(body["files"].([]any)) != 2 || disk() != 2 {
		t.Fatalf("after delete: %v, %d on disk", body["files"], disk())
	}
	code, body = e.do("DELETE", "/posts/"+post, alice, nil)
	expect(t, code, 204, body)
	if disk() != 0 {
		t.Fatal("deleted post's packs kept")
	}

	// Deleting the account removes them as well.
	code, body = e.do("POST", "/posts", alice, map[string]any{"kind": "build", "title": "Again"})
	expect(t, code, 201, body)
	post = body["id"].(string)
	code, body = e.uploadVideo("/posts/"+post+"/files", alice, ct, testPack(""))
	expect(t, code, 201, body)
	code, body = e.do("DELETE", "/me", alice, map[string]any{"confirm": "DELETE"})
	if code >= 300 {
		t.Fatalf("delete account: %d %v", code, body)
	}
	if _, err := os.Stat(e.dir); err != nil || disk() != 0 {
		t.Fatal("deleted account's packs kept")
	}
}
