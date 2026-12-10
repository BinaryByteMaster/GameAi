// Package httpx has the shared HTTP pieces: request IDs, the error shape
// {code, message, request_id}, pagination and body limits.
package httpx

import (
	"crypto/rand"
	"encoding/hex"
	"log/slog"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
)

const RequestIDKey = "request_id"

type ErrorBody struct {
	Code      string `json:"code"`
	Message   string `json:"message"`
	RequestID string `json:"request_id"`
}

func newID() string {
	b := make([]byte, 12)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

// RequestID gives every request an id (or keeps a sane incoming one) and logs it.
func RequestID(log *slog.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		id := c.GetHeader("X-Request-ID")
		if len(id) < 8 || len(id) > 64 {
			id = newID()
		}
		c.Set(RequestIDKey, id)
		c.Header("X-Request-ID", id)
		start := time.Now()
		c.Next()
		log.Info("request", "id", id, "method", c.Request.Method, "path", c.FullPath(),
			"status", c.Writer.Status(), "ms", time.Since(start).Milliseconds())
	}
}

func Fail(c *gin.Context, status int, code, msg string) {
	c.AbortWithStatusJSON(status, ErrorBody{Code: code, Message: msg, RequestID: c.GetString(RequestIDKey)})
}

func BadRequest(c *gin.Context, msg string) { Fail(c, http.StatusBadRequest, "invalid_request", msg) }
func NotFound(c *gin.Context)               { Fail(c, http.StatusNotFound, "not_found", "Not found") }
func Internal(c *gin.Context, log *slog.Logger, err error) {
	log.Error("internal error", "id", c.GetString(RequestIDKey), "err", err)
	Fail(c, http.StatusInternalServerError, "internal", "Something went wrong")
}

// BodyLimit caps request bodies. Routes in larger (by gin route pattern, such
// as "/api/v1/builds/:id/photos") get their own, higher cap.
func BodyLimit(def int64, larger map[string]int64) gin.HandlerFunc {
	return func(c *gin.Context) {
		n := def
		if v, ok := larger[c.FullPath()]; ok {
			n = v
		}
		if c.Request.ContentLength > n {
			Fail(c, http.StatusRequestEntityTooLarge, "too_large", "Request body is too large")
			return
		}
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, n)
		c.Next()
	}
}

// SecurityHeaders sets conservative headers for an API.
func SecurityHeaders() gin.HandlerFunc {
	return func(c *gin.Context) {
		h := c.Writer.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("X-Frame-Options", "DENY")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
		c.Next()
	}
}

// CORS allows only the configured origins. Auth is a bearer token, not a cookie,
// so there is no CSRF exposure.
func CORS(origins []string) gin.HandlerFunc {
	allowed := map[string]bool{}
	for _, o := range origins {
		allowed[o] = true
	}
	return func(c *gin.Context) {
		if o := c.GetHeader("Origin"); o != "" && allowed[o] {
			h := c.Writer.Header()
			h.Set("Access-Control-Allow-Origin", o)
			h.Set("Vary", "Origin")
			h.Set("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Request-ID, Idempotency-Key")
			h.Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
			h.Set("Access-Control-Expose-Headers", "X-Request-ID")
			h.Set("Access-Control-Max-Age", "600")
		}
		if c.Request.Method == http.MethodOptions {
			c.AbortWithStatus(http.StatusNoContent)
			return
		}
		c.Next()
	}
}

type Page struct {
	Page, PerPage, Offset int
}

func Paging(c *gin.Context) Page {
	p, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	n, _ := strconv.Atoi(c.DefaultQuery("per_page", "20"))
	if p < 1 {
		p = 1
	}
	if n < 1 || n > 100 {
		n = 20
	}
	return Page{Page: p, PerPage: n, Offset: (p - 1) * n}
}

type List[T any] struct {
	Data    []T `json:"data"`
	Page    int `json:"page"`
	PerPage int `json:"per_page"`
	Total   int `json:"total"`
}

func NewList[T any](data []T, p Page, total int) List[T] {
	if data == nil {
		data = []T{}
	}
	return List[T]{Data: data, Page: p.Page, PerPage: p.PerPage, Total: total}
}
