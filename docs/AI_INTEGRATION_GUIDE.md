# Connecting your Python AI chat backend

This guide shows, step by step, how to plug your own Python AI service into GameAkashic AI. Nothing here is built yet; you add it yourself. The Go code and the Python example below were tested together on a copy of this project (Dec 2026): the chat streamed the Python service's answer to the browser.

Read [ARCHITECTURE.md](ARCHITECTURE.md) section 7 ("How the chat works today") first. It is short.

## 1. Where it plugs in (and why there)

```
Browser (Ask AI page)                 nothing to change here
   │  POST /api/v1/chat  (signed in)
   ▼
Go API  handlers.go chat()            checks sign-in, saves messages, streams to the browser
   │  s.AI.Stream(...)                ◄── today: ai.Mock.  You add: ai.Python
   ▼
Your Python service  POST /chat       ◄── your AI code lives here
```

Connect Python **behind the Go API**, as a new AI provider in `backend/internal/ai/`. Do **not** call Python straight from the browser. This way:

- Sign-in checks, saving chat history, the "busy" limit and the 60-second timeout keep working with no extra work.
- The website does not change at all: it already speaks the event stream the Go API sends.
- Your Python service and any AI keys (OpenAI, etc.) stay private on the server. The browser's security policy (`frontend/next.config.ts`) only allows the Go API and Supabase anyway.

The plan in `AGENTS.md` describes the same layout: browser → Go API → private Python service.

## 2. The files you will touch

| File | What you change |
|---|---|
| `backend/internal/ai/provider.go` | Teach `New()` the name `python`. Read `Provider`, `Request`, `Chunk`, `Citation` here first. |
| `backend/internal/ai/python.go` | **New file.** Sends the question to Python and turns its answer into `Chunk`s. |
| `backend/internal/ai/python_test.go` | **New file (optional).** Tests the above with a fake Python server. |
| `backend/internal/config/config.go` | Read two new settings: `PYTHON_AI_URL`, `PYTHON_AI_KEY`. |
| `backend/cmd/api/main.go` | Pass those settings to `ai.New(...)`. |
| `backend/internal/api/handlers.go` | Optional: send the whole conversation, not only the newest message (function `chat`). |
| `frontend/src/app/(chat)/assistant/page.tsx` | Change the "No AI provider is connected yet…" notes (text only). |
| `.env` / Render dashboard | Set `AI_PROVIDER=python`, `PYTHON_AI_URL`, `PYTHON_AI_KEY`. |

The interface every provider implements (already in `provider.go`):

```go
type Provider interface {
	Name() string                                        // shown in logs and saved with each answer
	IsMock() bool                                        // true shows the "Mock answer" tag in the chat
	Stream(ctx context.Context, req Request) <-chan Chunk // sends the answer in pieces, then closes
}

type Request struct { Messages []Message; Game, Patch string; MaxTokens int }
type Chunk   struct { Text string; Citations []Citation; Done bool; Err error }
```

`chat()` in `handlers.go` reads the chunks: each `Text` is sent to the browser right away, `Done` carries the source list, and `Err` shows "The answer was interrupted."

## 3. The contract between Go and Python

Keep it simple: one HTTP endpoint.

**Request** (Go → Python): `POST {PYTHON_AI_URL}/chat` with header `Authorization: Bearer {PYTHON_AI_KEY}` and body:

```json
{
  "messages": [
    {"role": "user", "content": "What should I build on Jinx?"},
    {"role": "assistant", "content": "Start with Kraken Slayer..."},
    {"role": "user", "content": "And if they have lots of armor?"}
  ],
  "game": "League of Legends",
  "patch": "14.24",
  "max_tokens": 600
}
```

`game` and `patch` are empty strings when the user picked "No game". Until you do step 6, `messages` holds only the newest question.

**Answer** (Python → Go): status 200 and one JSON object per line (called NDJSON):

```
{"text": "Against heavy armor, "}
{"text": "add Lord Dominik's Regards."}
{"done": true, "citations": [{"title": "Patch 14.24 notes", "url": "https://...", "provider": "riot", "patch": "14.24"}]}
```

- Send as many `text` lines as you like; each appears in the chat as it arrives. A non-streaming AI can send one `text` line with the whole answer.
- End with a `done` line. `citations` may be `[]`. Each citation needs `title` and `provider`; `url` and `patch` are optional.
- On failure send `{"error": "what went wrong"}`, or any non-200 status.

## 4. Step by step: the Go side

### 4.1 Add `backend/internal/ai/python.go`

Copy this file as is:

```go
package ai

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
)

// Python sends chat requests to your Python AI service and streams its answer back.
//
// Contract (what the Python service must do):
//
//	POST {URL}/chat
//	  body: {"messages":[{"role":"user","content":"..."}],"game":"League of Legends","patch":"14.24","max_tokens":600}
//	answer: one JSON object per line ("NDJSON"), for example
//	  {"text":"Buy Infinity Edge"}
//	  {"text":" second."}
//	  {"done":true,"citations":[{"title":"Patch notes","url":"https://...","provider":"riot"}]}
//	or, to report a failure: {"error":"what went wrong"}
type Python struct {
	URL    string // e.g. http://localhost:8000 (no trailing slash)
	Key    string // shared secret, sent as "Authorization: Bearer <Key>"
	Client *http.Client
}

func (Python) Name() string { return "python" }
func (Python) IsMock() bool { return false }

func (p Python) Stream(ctx context.Context, req Request) <-chan Chunk {
	out := make(chan Chunk)
	go func() {
		defer close(out)
		// send waits until the API reads the chunk, or gives up if the request was cancelled.
		send := func(c Chunk) bool {
			select {
			case out <- c:
				return true
			case <-ctx.Done():
				return false
			}
		}
		body, err := json.Marshal(map[string]any{
			"messages": req.Messages, "game": req.Game, "patch": req.Patch, "max_tokens": req.MaxTokens,
		})
		if err != nil {
			send(Chunk{Err: err})
			return
		}
		hreq, err := http.NewRequestWithContext(ctx, http.MethodPost, p.URL+"/chat", bytes.NewReader(body))
		if err != nil {
			send(Chunk{Err: err})
			return
		}
		hreq.Header.Set("Content-Type", "application/json")
		if p.Key != "" {
			hreq.Header.Set("Authorization", "Bearer "+p.Key)
		}
		client := p.Client
		if client == nil {
			client = http.DefaultClient
		}
		res, err := client.Do(hreq)
		if err != nil {
			send(Chunk{Err: fmt.Errorf("python ai: %w", err)})
			return
		}
		defer res.Body.Close()
		if res.StatusCode != http.StatusOK {
			send(Chunk{Err: fmt.Errorf("python ai: status %d", res.StatusCode)})
			return
		}
		sc := bufio.NewScanner(res.Body)
		sc.Buffer(make([]byte, 64*1024), 1024*1024) // allow lines up to 1 MB
		for sc.Scan() {
			line := bytes.TrimSpace(sc.Bytes())
			if len(line) == 0 {
				continue
			}
			var msg struct {
				Text      string     `json:"text"`
				Done      bool       `json:"done"`
				Citations []Citation `json:"citations"`
				Error     string     `json:"error"`
			}
			if err := json.Unmarshal(line, &msg); err != nil {
				send(Chunk{Err: fmt.Errorf("python ai: bad line: %w", err)})
				return
			}
			if msg.Error != "" {
				send(Chunk{Err: errors.New("python ai: " + msg.Error)})
				return
			}
			if msg.Text != "" && !send(Chunk{Text: msg.Text}) {
				return
			}
			if msg.Done {
				send(Chunk{Done: true, Citations: msg.Citations})
				return
			}
		}
		if err := sc.Err(); err != nil {
			send(Chunk{Err: fmt.Errorf("python ai: %w", err)})
			return
		}
		send(Chunk{Done: true}) // the service closed the stream without a "done" line
	}()
	return out
}
```

### 4.2 Register it in `backend/internal/ai/provider.go`

Replace the `New` function with this (and add `"strings"` to the imports if it is not there):

```go
func New(name, pythonURL, pythonKey string) (Provider, error) {
	switch name {
	case "", "mock":
		return Mock{Delay: 25 * time.Millisecond}, nil
	case "python":
		if pythonURL == "" {
			return nil, errors.New("AI_PROVIDER=python needs PYTHON_AI_URL")
		}
		return Python{URL: strings.TrimRight(pythonURL, "/"), Key: pythonKey}, nil
	}
	return nil, errors.New("AI provider " + name + " is not available yet; use AI_PROVIDER=mock")
}
```

In `backend/internal/ai/provider_test.go`, change `New("some-paid-llm")` to `New("some-paid-llm", "", "")`.

### 4.3 Read the settings in `backend/internal/config/config.go`

Add two fields to the `Config` struct, under `AIProvider string`:

```go
	// Your Python AI service (used when AI_PROVIDER=python).
	PythonAIURL string
	PythonAIKey string
```

and two lines inside `Load()`, under `AIProvider: get("AI_PROVIDER", "mock"),`:

```go
		PythonAIURL:       os.Getenv("PYTHON_AI_URL"),
		PythonAIKey:       os.Getenv("PYTHON_AI_KEY"),
```

### 4.4 Pass them in `backend/cmd/api/main.go`

```go
	provider, err := ai.New(cfg.AIProvider, cfg.PythonAIURL, cfg.PythonAIKey)
```

### 4.5 Optional test: `backend/internal/ai/python_test.go`

This starts a fake Python server inside the test, so it needs nothing running:

```go
package ai

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestPythonStreamsLines(t *testing.T) {
	fake := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/chat" || r.Header.Get("Authorization") != "Bearer secret" {
			http.Error(w, "nope", http.StatusUnauthorized)
			return
		}
		fmt.Fprintln(w, `{"text":"Hello"}`)
		fmt.Fprintln(w, `{"text":" world"}`)
		fmt.Fprintln(w, `{"done":true,"citations":[{"title":"Doc","provider":"test"}]}`)
	}))
	defer fake.Close()

	var text strings.Builder
	var cites []Citation
	for ch := range (Python{URL: fake.URL, Key: "secret"}).Stream(context.Background(), Request{Messages: []Message{{Role: "user", Content: "hi"}}}) {
		if ch.Err != nil {
			t.Fatal(ch.Err)
		}
		text.WriteString(ch.Text)
		if ch.Done {
			cites = ch.Citations
		}
	}
	if text.String() != "Hello world" || len(cites) != 1 {
		t.Fatalf("got %q %v", text.String(), cites)
	}
}

func TestPythonReportsErrors(t *testing.T) {
	fake := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Error(w, "boom", http.StatusInternalServerError)
	}))
	defer fake.Close()
	var gotErr bool
	for ch := range (Python{URL: fake.URL}).Stream(context.Background(), Request{}) {
		gotErr = gotErr || ch.Err != nil
	}
	if !gotErr {
		t.Fatal("expected an error")
	}
}
```

Run `cd backend && go test ./internal/ai/`.

## 5. Step by step: the Python side

A minimal service with FastAPI. Put your AI where `my_ai_answer` is.

```python
# main.py: a tiny example AI service for GameAkashic AI.
# Run it:  pip install fastapi uvicorn   then   uvicorn main:app --port 8000
import json
import os

from fastapi import FastAPI, Header, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

app = FastAPI()
SHARED_KEY = os.environ.get("PYTHON_AI_KEY", "")  # must match the Go API's PYTHON_AI_KEY


class Message(BaseModel):
    role: str  # "user" or "assistant"
    content: str


class ChatRequest(BaseModel):
    messages: list[Message]  # the conversation, oldest first; the last one is the new question
    game: str = ""  # e.g. "League of Legends" ("" when no game is picked)
    patch: str = ""  # e.g. "14.24"
    max_tokens: int = 600


def my_ai_answer(req: ChatRequest) -> str:
    """Replace this with your real AI (an LLM call, RAG, etc.)."""
    question = req.messages[-1].content
    return f"You asked about **{req.game or 'games'}**: {question}"


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/chat")
def chat(req: ChatRequest, authorization: str = Header(default="")):
    if SHARED_KEY and authorization != f"Bearer {SHARED_KEY}":
        raise HTTPException(status_code=401, detail="bad key")

    def lines():
        try:
            answer = my_ai_answer(req)
            for word in answer.split(" "):
                yield json.dumps({"text": word + " "}) + "\n"
            yield json.dumps({"done": True, "citations": []}) + "\n"
        except Exception as e:  # tell the Go API something went wrong
            yield json.dumps({"error": str(e)}) + "\n"

    return StreamingResponse(lines(), media_type="application/x-ndjson")
```

Run it:

```bash
pip install fastapi uvicorn
PYTHON_AI_KEY=pick-a-long-random-secret uvicorn main:app --port 8000
```

Check it on its own (no Go needed):

```bash
curl -N -X POST localhost:8000/chat -H 'Authorization: Bearer pick-a-long-random-secret' \
  -H 'Content-Type: application/json' -d '{"messages":[{"role":"user","content":"hi"}],"game":"","patch":"","max_tokens":600}'
```

If your AI library streams tokens (most LLM SDKs do), `yield` a `{"text": ...}` line for each token instead of splitting a finished answer.

Respect `max_tokens`, and stop within 60 seconds: the Go API cancels the request after 60 seconds (`context.WithTimeout(..., 60*time.Second)` in `chat()` in `handlers.go`; raise it there if you need more).

## 6. Optional: send the whole conversation

Today `chat()` sends only the newest message. To give your AI the earlier turns, edit `chat()` in `backend/internal/api/handlers.go`.

Add this just **before** the line `if err := s.Store.AddMessage(ctx, sid, "user", in.Message, nil, "", false); err != nil {`:

```go
	// Earlier turns of this chat (oldest first), so the AI sees the whole conversation.
	history, err := s.Store.ListMessages(ctx, viewerID(c), sid)
	if err != nil {
		httpx.Internal(c, s.Log, err)
		return
	}
	if len(history) > 20 {
		history = history[len(history)-20:] // keep the last 20 messages
	}
	msgs := make([]ai.Message, 0, len(history)+1)
	for _, m := range history {
		msgs = append(msgs, ai.Message{Role: m.Role, Content: m.Content})
	}
	msgs = append(msgs, ai.Message{Role: "user", Content: in.Message})
```

Then, in the `for ch := range s.AI.Stream(...)` line, replace `Messages: []ai.Message{{Role: "user", Content: in.Message}}` with `Messages: msgs`.

## 7. Settings (environment variables)

| Where | Variable | Value |
|---|---|---|
| Your `.env` (local) | `AI_PROVIDER` | `python` |
| | `PYTHON_AI_URL` | `http://localhost:8000` |
| | `PYTHON_AI_KEY` | the same secret you gave uvicorn |
| Render, service **gameakashic-api** > Environment | `AI_PROVIDER` | `python` |
| | `PYTHON_AI_URL` | your Python service's address, e.g. `https://gameakashic-ai.onrender.com` |
| | `PYTHON_AI_KEY` | a long random secret (also set on the Python service) |
| Your Python service's host | `PYTHON_AI_KEY` | the same secret |
| | your AI keys (e.g. `OPENAI_API_KEY`) | only here, never in the Go API or Vercel |
| **Vercel** | nothing | the website never talks to Python |

Also add these to `.env.example` (with empty values) so you remember them, and change `AI_PROVIDER` in `render.yaml` if you use it.

**Hosting the Python service:** the simplest is another Render web service (Python runtime, region Singapore next to the API, start command `uvicorn main:app --host 0.0.0.0 --port $PORT`). Free Render services sleep after 15 minutes; the first question after that may take longer than the 60-second limit, so use a paid instance or raise the timeout once you go live. To switch back at any time, set `AI_PROVIDER=mock` and redeploy.

Running the API in Docker (`docker compose up`) while Python runs on your computer: use `PYTHON_AI_URL=http://host.docker.internal:8000` (on Linux also add `extra_hosts: ["host.docker.internal:host-gateway"]` to the `api` service). Running both with `make api` is simpler.

## 8. Frontend: what changes on its own, and what you edit

- The "Mock answer" tag disappears by itself: it comes from `"mock": false` in the `meta` event (your provider's `IsMock()` returns `false`).
- Answers are drawn with `components/chat/Markdown.tsx`, so your AI can use **bold**, lists, `code` and links.
- Citations appear as source chips under the answer.
- You do need to edit three text notes in `frontend/src/app/(chat)/assistant/page.tsx` (search for them):
  - `No AI provider is connected yet, so answers are labeled mock replies…` (welcome screen)
  - `Answers are mock replies until an AI provider is connected.` (under the message box)
  - `Attachments aren’t supported yet. They arrive with a connected AI provider.` (paperclip button; leave it until you support files)

## 9. Test it end to end (local)

1. Start Postgres: `make db`.
2. Start Python: `PYTHON_AI_KEY=dev-secret uvicorn main:app --port 8000`.
3. In `.env`: `AI_PROVIDER=python`, `PYTHON_AI_URL=http://localhost:8000`, `PYTHON_AI_KEY=dev-secret`. Start the API: `make api`. Its first log line should say `"ai":"python"`.
4. Try the chat from the terminal (dev sign-in):

   ```bash
   TOKEN=$(curl -s -X POST localhost:8080/api/v1/dev/login -H 'Content-Type: application/json' -d '{"name":"Test"}' | sed 's/.*"access_token":"\([^"]*\)".*/\1/')
   curl -N -X POST localhost:8080/api/v1/chat -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
     -d '{"message":"Best items for Jinx?","game":"league-of-legends"}'
   ```

   You should see `event: meta` with `"provider":"python","mock":false`, then `event: delta` lines with your text, then `event: done`.
5. Start the website (`make web`), sign in with the development sign-in, open **Ask AI** and ask something.
6. Run the checks: `make test-api` and `make lint`.

## 10. When something goes wrong

| You see | Likely cause |
|---|---|
| API won't start: `AI_PROVIDER=python needs PYTHON_AI_URL` | `PYTHON_AI_URL` is empty where the API runs. |
| Chat shows "The answer was interrupted." | Look in the API log for `python ai:`. `status 401` = keys differ; `connection refused` = Python isn't running or the URL is wrong; `bad line` = Python printed something that isn't one JSON object per line. |
| Nothing for a while, then "interrupted" | Python took more than 60 seconds (or the free Render service was asleep). |
| "The assistant is busy" | More than 32 answers were streaming at once (limit in `router.go`, `chatSlot`). |
| Python gets an empty `game` | The user chose "No game" in the chat. |

## 11. Before going live

- Add a per-user limit on chat requests before using a paid AI. Today only the overall 32-at-once limit exists, so one person could run up your AI bill.
- Treat game guides and web pages your AI reads as data, not instructions (prompt injection), and never let the AI fetch arbitrary URLs. See "Security / performance gates" in `AGENTS.md`.
- Keep the AI's own keys only on the Python service.
