package ai

import (
	"context"
	"strings"
	"testing"
)

func TestMockIsLabeledAndBudgeted(t *testing.T) {
	var text strings.Builder
	var done bool
	for ch := range (Mock{}).Stream(context.Background(), Request{Messages: []Message{{Role: "user", Content: "hi"}}, MaxTokens: 5}) {
		text.WriteString(ch.Text)
		done = done || ch.Done
	}
	if !strings.HasPrefix(text.String(), "[Mock answer") {
		t.Fatalf("mock output must be labeled: %q", text.String())
	}
	if n := len(strings.Fields(text.String())); n != 5 {
		t.Fatalf("token budget not applied: %d words", n)
	}
	if !done {
		t.Fatal("stream must finish with Done")
	}
}

func TestMockStopsOnCancel(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	var gotErr bool
	for ch := range (Mock{}).Stream(ctx, Request{}) {
		gotErr = gotErr || ch.Err != nil
	}
	if !gotErr {
		t.Fatal("cancelled stream should report an error")
	}
}

func TestUnknownProviderRefused(t *testing.T) {
	if _, err := New("some-paid-llm"); err == nil {
		t.Fatal("unapproved providers must be refused")
	}
}
