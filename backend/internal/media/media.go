// Package media stores build photos. In production they go to a public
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

// Bucket is the Supabase Storage bucket for build photos.
const Bucket = "build-photos"

type Store interface {
	Put(ctx context.Context, path string, data []byte, contentType string) error
	Delete(ctx context.Context, paths []string) error
	// URL is where browsers load the object. Local URLs start with "/" and are
	// relative to the API's origin.
	URL(path string) string
}

// SafePath matches the object paths this API makes: builds/<uuid>/<uuid>.jpg
// for build photos and posts/<uuid>/<uuid>.jpg for community post photos.
var SafePath = regexp.MustCompile(`^(builds|posts)/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$`)

// ---------- Supabase Storage ----------

type Supabase struct {
	BaseURL, Key string
	HTTP         *http.Client
}

func NewSupabase(baseURL, key string) *Supabase {
	return &Supabase{BaseURL: strings.TrimRight(baseURL, "/"), Key: key, HTTP: &http.Client{Timeout: 20 * time.Second}}
}

func (s *Supabase) do(ctx context.Context, method, path string, body io.Reader, contentType string) (int, []byte, error) {
	req, err := http.NewRequestWithContext(ctx, method, s.BaseURL+"/storage/v1/"+path, body)
	if err != nil {
		return 0, nil, err
	}
	req.Header.Set("apikey", s.Key)
	req.Header.Set("Authorization", "Bearer "+s.Key)
	if contentType != "" {
		req.Header.Set("Content-Type", contentType)
	}
	res, err := s.HTTP.Do(req)
	if err != nil {
		return 0, nil, err
	}
	defer res.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(res.Body, 4096))
	return res.StatusCode, b, nil
}

// EnsureBucket creates the public photo bucket if it does not exist yet.
func (s *Supabase) EnsureBucket(ctx context.Context) error {
	body, _ := json.Marshal(map[string]any{
		"id": Bucket, "name": Bucket, "public": true,
		"file_size_limit": MaxStoredBytes, "allowed_mime_types": []string{"image/jpeg"},
	})
	code, msg, err := s.do(ctx, http.MethodPost, "bucket", bytes.NewReader(body), "application/json")
	if err != nil {
		return err
	}
	if code == http.StatusOK || code == http.StatusCreated || bytes.Contains(bytes.ToLower(msg), []byte("already exists")) || code == http.StatusConflict {
		return nil
	}
	return fmt.Errorf("create bucket: status %d", code)
}

func (s *Supabase) Put(ctx context.Context, path string, data []byte, contentType string) error {
	if !SafePath.MatchString(path) {
		return errors.New("unsafe media path")
	}
	code, _, err := s.do(ctx, http.MethodPost, "object/"+Bucket+"/"+path, bytes.NewReader(data), contentType)
	if err != nil {
		return err
	}
	if code != http.StatusOK && code != http.StatusCreated {
		return fmt.Errorf("upload photo: status %d", code)
	}
	return nil
}

func (s *Supabase) Delete(ctx context.Context, paths []string) error {
	if len(paths) == 0 {
		return nil
	}
	body, _ := json.Marshal(map[string]any{"prefixes": paths})
	code, _, err := s.do(ctx, http.MethodDelete, "object/"+Bucket, bytes.NewReader(body), "application/json")
	if err != nil {
		return err
	}
	if code != http.StatusOK {
		return fmt.Errorf("delete photos: status %d", code)
	}
	return nil
}

func (s *Supabase) URL(path string) string {
	return s.BaseURL + "/storage/v1/object/public/" + Bucket + "/" + path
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
