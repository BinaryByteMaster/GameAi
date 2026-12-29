package api_test

import (
	"bytes"
	"encoding/binary"
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func mp4Box(name string, body []byte) []byte {
	b := make([]byte, 8, 8+len(body))
	binary.BigEndian.PutUint32(b, uint32(8+len(body)))
	copy(b[4:], name)
	return append(b, body...)
}

// testMP4 is a minimal MP4 header of the given length (no real frames: the
// API only reads the headers).
func testMP4(seconds uint32) []byte {
	mvhd := make([]byte, 100)
	binary.BigEndian.PutUint32(mvhd[12:], 1000)
	binary.BigEndian.PutUint32(mvhd[16:], seconds*1000)
	out := mp4Box("ftyp", []byte("isom\x00\x00\x02\x00isomavc1"))
	out = append(out, mp4Box("mdat", make([]byte, 2048))...)
	return append(out, mp4Box("moov", mp4Box("mvhd", mvhd))...)
}

func (e *env) uploadVideo(path, tok, ctype string, data []byte) (int, map[string]any) {
	e.t.Helper()
	req, _ := http.NewRequest("POST", e.srv.URL+"/api/v1"+path, bytes.NewReader(data))
	req.Header.Set("Content-Type", ctype)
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

func TestUploadedVideos(t *testing.T) {
	e := setup(t)
	alice, bob := e.token("Alice"), e.token("Bob")
	code, body := e.do("POST", "/builds", alice, map[string]any{"game": "counter-strike-2", "title": "Main bus"})
	expect(t, code, 201, body)
	id := body["id"].(string)
	path := "/builds/" + id + "/videos?width=1920&height=1080"

	// Not a video, too long, someone else's build.
	code, body = e.uploadVideo(path, alice, "video/mp4", testPNG(10, 10))
	expect(t, code, 422, body)
	code, body = e.uploadVideo(path, alice, "video/mp4", testMP4(301))
	expect(t, code, 422, body)
	code, body = e.uploadVideo(path, bob, "video/mp4", testMP4(10))
	if code != 403 && code != 404 {
		t.Fatalf("bob uploaded to alice's build: %d %v", code, body)
	}

	// A photo and a video share the list, in upload order.
	code, body = e.upload(id, alice, testPNG(20, 20))
	expect(t, code, 201, body)
	code, body = e.uploadVideo(path, alice, "video/quicktime", testMP4(42))
	expect(t, code, 201, body)
	media := body["photos"].([]any)
	if len(media) != 2 {
		t.Fatalf("want photo + video: %v", media)
	}
	v := media[1].(map[string]any)
	if v["kind"] != "video" || v["duration_ms"] != 42000.0 || v["width"] != 1920.0 || !strings.HasSuffix(v["url"].(string), ".mp4") {
		t.Fatalf("unexpected video: %v", v)
	}
	if media[0].(map[string]any)["kind"] != "photo" {
		t.Fatalf("first should be the photo: %v", media)
	}
	req, _ := http.NewRequest("GET", e.srv.URL+v["url"].(string), nil)
	req.Header.Set("Range", "bytes=0-9")
	res, err := http.DefaultClient.Do(req)
	if err != nil || res.StatusCode != 206 || res.Header.Get("Content-Type") != "video/mp4" {
		t.Fatalf("video not served with ranges: %v %v", res, err)
	}
	res.Body.Close()

	// One video per build; photos still fit.
	code, body = e.uploadVideo(path, alice, "video/mp4", testMP4(5))
	expect(t, code, 422, body)
	code, body = e.upload(id, alice, testPNG(20, 20))
	expect(t, code, 201, body)

	// WebM: the length comes from the browser.
	code, body = e.do("POST", "/builds", alice, map[string]any{"game": "counter-strike-2", "title": "Second"})
	expect(t, code, 201, body)
	id2 := body["id"].(string)
	webm := append([]byte{0x1A, 0x45, 0xDF, 0xA3}, make([]byte, 64)...)
	code, body = e.uploadVideo("/builds/"+id2+"/videos?duration_ms=301000", alice, "video/webm", webm)
	expect(t, code, 422, body)
	code, body = e.uploadVideo("/builds/"+id2+"/videos?duration_ms=12000", alice, "video/webm", webm)
	expect(t, code, 201, body)

	// Posts take a video too; deleting it removes the file.
	code, body = e.do("POST", "/posts", alice, map[string]any{"kind": "tip", "title": "Ratios", "body": "Watch this"})
	expect(t, code, 201, body)
	post := body["id"].(string)
	code, body = e.uploadVideo("/posts/"+post+"/videos", alice, "video/mp4", testMP4(20))
	expect(t, code, 201, body)
	pv := body["photos"].([]any)[0].(map[string]any)
	if pv["kind"] != "video" {
		t.Fatalf("post video: %v", pv)
	}
	file := filepath.Join(e.dir, strings.TrimPrefix(pv["url"].(string), "/api/v1/media/"))
	if _, err := os.Stat(file); err != nil {
		t.Fatal(err)
	}
	code, body = e.uploadVideo("/posts/"+post+"/videos", alice, "video/mp4", testMP4(20))
	expect(t, code, 422, body)
	code, body = e.do("DELETE", "/posts/"+post+"/photos/"+pv["id"].(string), alice, nil)
	expect(t, code, 200, body)
	if _, err := os.Stat(file); !os.IsNotExist(err) {
		t.Fatalf("deleted video's file kept: %v", err)
	}

	// Five videos per account: two builds have one, three more fill it up.
	for i := 0; i < 4; i++ {
		code, body = e.do("POST", "/builds", alice, map[string]any{"game": "counter-strike-2", "title": "More"})
		expect(t, code, 201, body)
		code, body = e.uploadVideo("/builds/"+body["id"].(string)+"/videos", alice, "video/mp4", testMP4(3))
		if i < 3 {
			expect(t, code, 201, body)
		}
	}
	expect(t, code, 422, body)
	if !strings.Contains(body["message"].(string), "5 videos") {
		t.Fatalf("want the per-account cap: %v", body)
	}

	// No body at all.
	code, body = e.uploadVideo(path, alice, "video/mp4", nil)
	if code != 411 && code != 400 {
		t.Fatalf("empty upload: %d %v", code, body)
	}
}
