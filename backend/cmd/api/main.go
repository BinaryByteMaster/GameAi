// Command api runs the GameAkashic AI public API.
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/binarybytemaster/gameai/backend/internal/ai"
	"github.com/binarybytemaster/gameai/backend/internal/api"
	"github.com/binarybytemaster/gameai/backend/internal/auth"
	"github.com/binarybytemaster/gameai/backend/internal/config"
	"github.com/binarybytemaster/gameai/backend/internal/store"
)

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	if err := run(log); err != nil {
		log.Error("fatal", "err", err)
		os.Exit(1)
	}
}

func run(log *slog.Logger) error {
	cfg, err := config.Load()
	if err != nil {
		return err
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	st, err := store.Open(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer st.Close()
	if cfg.AutoMigrate {
		if err := st.Migrate(ctx, cfg.SeedSamples); err != nil {
			return err
		}
	}
	verifier, err := auth.NewVerifier(ctx, cfg.SupabaseURL, cfg.SupabaseJWTSecret, cfg.JWTIssuer, cfg.JWTAudience)
	if err != nil {
		return err
	}
	provider, err := ai.New(cfg.AIProvider)
	if err != nil {
		return err
	}
	srv := &api.Server{Cfg: cfg, Store: st, Auth: verifier, AI: provider, Log: log}
	httpSrv := &http.Server{Addr: ":" + cfg.Port, Handler: srv.Router(), ReadHeaderTimeout: 10 * time.Second, IdleTimeout: 120 * time.Second}

	log.Info("api listening", "port", cfg.Port, "env", cfg.Env, "ai", provider.Name(), "dev_login", cfg.DevLogin)
	errc := make(chan error, 1)
	go func() { errc <- httpSrv.ListenAndServe() }()
	select {
	case err := <-errc:
		if !errors.Is(err, http.ErrServerClosed) {
			return err
		}
	case <-ctx.Done():
	}
	shutdown, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	return httpSrv.Shutdown(shutdown)
}
