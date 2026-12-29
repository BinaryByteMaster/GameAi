// Package media stores build photos and videos. In production they go to a public
// Supabase Storage bucket, written only by this API with the server-only
// secret key (the browser never gets a write key). In development and tests
// they go to a local folder that the API serves itself.
package media

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

// Bucket is the Supabase Storage bucket for photos; VideoBucket holds
// uploaded videos and FileBucket Minecraft packs, with their own size and type limits.
const (
	Bucket      = "build-photos"
	VideoBucket = "build-videos"
	FileBucket  = "post-files"
)

type Store interface {
	Put(ctx context.Context, path string, data []byte, contentType string) error
	// PutFile stores an already checked file of size bytes (videos).
	PutFile(ctx context.Context, path string, f *os.File, size int64, contentType string) error
	Delete(ctx context.Context, paths []string) error
	// URL is where browsers load the object. Local URLs start with "/" and are
	// relative to the API's origin.
	URL(path string) string
}

// SafePath matches the object paths this API makes: builds/<uuid>/<uuid>.jpg
// for build photos and posts/<uuid>/<uuid>.jpg for community post photos, or
// .mp4/.webm for videos and .mcpack for a post's Minecraft packs.
var SafePath = regexp.MustCompile(`^(builds|posts)/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|mp4|webm|mcpack)$`)

// IsVideo tells whether an object path names a video.
func IsVideo(path string) bool {
	return strings.HasSuffix(path, ".mp4") || strings.HasSuffix(path, ".webm")
}

// IsPack tells whether an object path names a Minecraft pack.
func IsPack(path string) bool { return strings.HasSuffix(path, ".mcpack") }

// ContentType is the type an object is served with, from its extension.
func ContentType(path string) string {
	switch {
	case strings.HasSuffix(path, ".mp4"):
		return "video/mp4"
	case strings.HasSuffix(path, ".webm"):
		return "video/webm"
	case IsPack(path):
		return PackType
	}
	return "image/jpeg"
}

func bucketFor(path string) string {
	if IsVideo(path) {
		return VideoBucket
	}
	if IsPack(path) {
		return FileBucket
	}
	return Bucket
}

// ---------- Supabase Storage ----------

type Supabase struct {
	BaseURL, Key string
	HTTP         *http.Client
	// Video uploads are larger, so they get more time.
	SlowHTTP *http.Client
}

func NewSupabase(baseURL, key string) *Supabase {
	return &Supabase{BaseURL: strings.TrimRight(baseURL, "/"), Key: key,
		HTTP: &http.Client{Timeout: 20 * time.Second}, SlowHTTP: &http.Client{Timeout: 3 * time.Minute}}
}

func (s *Supabase) do(ctx context.Context, method, path string, body io.Reader, contentType string) (int, []byte, error) {
	return s.send(ctx, s.HTTP, method, path, body, -1, contentType)
}

func (s *Supabase) send(ctx context.Context, client *http.Client, method, path string, body io.Reader, size int64, contentType string) (int, []byte, error) {
	req, err := http.NewRequestWithContext(ctx, method, s.BaseURL+"/storage/v1/"+path, body)
	if err != nil {
		return 0, nil, err
	}
	if size >= 0 {
		req.ContentLength = size
	}
	req.Header.Set("apikey", s.Key)
	req.Header.Set("Authorization", "Bearer "+s.Key)
	if contentType != "" {
		req.Header.Set("Content-Type", contentType)
	}
	res, err := client.Do(req)
	if err != nil {
		return 0, nil, err
	}
	defer res.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(res.Body, 4096))
	return res.StatusCode, b, nil
}

// EnsureBucket creates the public photo, video and pack buckets if they do not exist yet.
func (s *Supabase) EnsureBucket(ctx context.Context) error {
	if err := s.ensure(ctx, Bucket, MaxStoredBytes, []string{"image/jpeg"}); err != nil {
		return err
	}
	if err := s.ensure(ctx, VideoBucket, MaxVideoBytes, VideoTypes); err != nil {
		return err
	}
	return s.ensure(ctx, FileBucket, MaxPackBytes, []string{PackType})
}

func (s *Supabase) ensure(ctx context.Context, name string, maxBytes int, types []string) error {
	body, _ := json.Marshal(map[string]any{
		"id": name, "name": name, "public": true,
		"file_size_limit": maxBytes, "allowed_mime_types": types,
	})
	code, msg, err := s.do(ctx, http.MethodPost, "bucket", bytes.NewReader(body), "application/json")
	if err != nil {
		return err
	}
	if code == http.StatusOK || code == http.StatusCreated || bytes.Contains(bytes.ToLower(msg), []byte("already exists")) || code == http.StatusConflict {
		return nil
	}
	return fmt.Errorf("create bucket %s: status %d", name, code)
}

func (s *Supabase) Put(ctx context.Context, path string, data []byte, contentType string) error {
	if !SafePath.MatchString(path) {
		return errors.New("unsafe media path")
	}
	code, _, err := s.do(ctx, http.MethodPost, "object/"+bucketFor(path)+"/"+path, bytes.NewReader(data), contentType)
	if err != nil {
		return err
	}
	if code != http.StatusOK && code != http.StatusCreated {
		return fmt.Errorf("upload photo: status %d", code)
	}
	return nil
}

func (s *Supabase) PutFile(ctx context.Context, path string, f *os.File, size int64, contentType string) error {
	if !SafePath.MatchString(path) {
		return errors.New("unsafe media path")
	}
	if _, err := f.Seek(0, io.SeekStart); err != nil {
		return err
	}
	code, _, err := s.send(ctx, s.SlowHTTP, http.MethodPost, "object/"+bucketFor(path)+"/"+path, f, size, contentType)
	if err != nil {
		return err
	}
	if code != http.StatusOK && code != http.StatusCreated {
		return fmt.Errorf("upload video: status %d", code)
	}
	return nil
}

func (s *Supabase) Delete(ctx context.Context, paths []string) error {
	byBucket := map[string][]string{}
	for _, p := range paths {
		byBucket[bucketFor(p)] = append(byBucket[bucketFor(p)], p)
	}
	for bucket, list := range byBucket {
		body, _ := json.Marshal(map[string]any{"prefixes": list})
		code, _, err := s.do(ctx, http.MethodDelete, "object/"+bucket, bytes.NewReader(body), "application/json")
		if err != nil {
			return err
		}
		if code != http.StatusOK {
			return fmt.Errorf("delete media: status %d", code)
		}
	}
	return nil
}

func (s *Supabase) URL(path string) string {
	return s.BaseURL + "/storage/v1/object/public/" + bucketFor(path) + "/" + path
}

// ---------- local folder (development, tests) ----------

type Local struct{ Dir string }

func (l Local) Put(_ context.Context, path string, data []byte, _ string) error {
	if !SafePath.MatchString(path) {
		return errors.New("unsafe media path")
	}
	full := filepath.Join(l.Dir, filepath.FromSlash(path))
	if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
		return err
	}
	return os.WriteFile(full, data, 0o644)
}

func (l Local) PutFile(_ context.Context, path string, f *os.File, _ int64, _ string) error {
	if !SafePath.MatchString(path) {
		return errors.New("unsafe media path")
	}
	if _, err := f.Seek(0, io.SeekStart); err != nil {
		return err
	}
	full := filepath.Join(l.Dir, filepath.FromSlash(path))
	if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
		return err
	}
	out, err := os.Create(full)
	if err != nil {
		return err
	}
	if _, err := io.Copy(out, f); err != nil {
		out.Close()
		return err
	}
	return out.Close()
}

func (l Local) Delete(_ context.Context, paths []string) error {
	for _, p := range paths {
		if !SafePath.MatchString(p) {
			continue
		}
		if err := os.Remove(filepath.Join(l.Dir, filepath.FromSlash(p))); err != nil && !errors.Is(err, os.ErrNotExist) {
			return err
		}
	}
	return nil
}

func (l Local) URL(path string) string { return "/api/v1/media/" + path }

// File returns the local file for a served path, or "" when it is not one of ours.
func (l Local) File(path string) string {
	if !SafePath.MatchString(path) {
		return ""
	}
	return filepath.Join(l.Dir, filepath.FromSlash(path))
}
