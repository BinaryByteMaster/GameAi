// Package ai is the server-side AI provider adapter. Only a clearly labeled mock
// exists until a hosted provider is approved (see AGENTS.md P4). Every provider
// streams, honors context cancellation/timeouts and has a token budget.
package ai

import (
	"context"
	"errors"
	"strings"
	"time"
)

type Message struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type Request struct {
	Messages  []Message
	Game      string
	Patch     string
	MaxTokens int
}

type Citation struct {
	Title    string `json:"title"`
	URL      string `json:"url,omitempty"`
	Provider string `json:"provider"`
	Patch    string `json:"patch,omitempty"`
}

type Chunk struct {
	Text      string
	Citations []Citation
	Done      bool
	Err       error
}

type Provider interface {
	Name() string
	IsMock() bool
	Stream(ctx context.Context, req Request) <-chan Chunk
}

func New(name string) (Provider, error) {
	switch name {
	case "", "mock":
		return Mock{Delay: 25 * time.Millisecond}, nil
	}
	return nil, errors.New("AI provider " + name + " is not available yet; use AI_PROVIDER=mock")
}

// Mock returns a fixed, clearly labeled answer word by word. It never claims
// game facts: it says what the real assistant will do once connected.
type Mock struct{ Delay time.Duration }

func (Mock) Name() string { return "mock" }
func (Mock) IsMock() bool { return true }

func (m Mock) Stream(ctx context.Context, req Request) <-chan Chunk {
	out := make(chan Chunk)
	go func() {
		defer close(out)
		q := ""
		if n := len(req.Messages); n > 0 {
			q = req.Messages[n-1].Content
		}
		ctxLine := "no game selected"
		if req.Game != "" {
			ctxLine = req.Game
			if req.Patch != "" {
				ctxLine += ", patch " + req.Patch
			}
		}
		text := "[Mock answer — no AI provider is connected yet.] You asked: \"" + trim(q, 160) + "\" (" + ctxLine + "). " +
			"When a hosted provider is approved, this assistant will answer using versioned game data and cited sources, " +
			"and calculations will come from the optimizer and simulator rather than the language model."
		words := strings.Fields(text)
		budget := req.MaxTokens
		if budget <= 0 {
			budget = 400
		}
		for i, w := range words {
			if i >= budget {
				break
			}
			sep := " "
			if i == 0 {
				sep = ""
			}
			if err := ctx.Err(); err != nil {
				out <- Chunk{Err: err}
				return
			}
			select {
			case <-ctx.Done():
				out <- Chunk{Err: ctx.Err()}
				return
			case out <- Chunk{Text: sep + w}:
			}
			if m.Delay > 0 {
				time.Sleep(m.Delay)
			}
		}
		out <- Chunk{Done: true, Citations: []Citation{{Title: "Sample guide: Itemization basics", Provider: "sample-fixture", Patch: req.Patch}}}
	}()
	return out
}

func trim(s string, n int) string {
	r := []rune(strings.TrimSpace(s))
	if len(r) <= n {
		return string(r)
	}
	return string(r[:n]) + "…"
}
