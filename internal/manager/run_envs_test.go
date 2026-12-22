package manager

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/bitxeno/atvloadly/internal/app"
)

func envValue(env []string, key string) string {
	for _, kv := range env {
		if k, v, ok := strings.Cut(kv, "="); ok && k == key {
			return v
		}
	}
	return ""
}

// Debug mode forces the signing engine to log at debug level through RUST_LOG,
// overriding a RUST_LOG already present in the process environment.
func TestGetRunEnvsRustLogDebug(t *testing.T) {
	previous := app.Settings
	t.Cleanup(func() { app.Settings = previous })
	app.Settings = &app.SettingsConfiguration{}

	t.Setenv("RUST_LOG", "info")
	if got := envValue(GetRunEnvs(), "RUST_LOG"); got != "info" {
		t.Fatalf("RUST_LOG = %q without debug mode, want the inherited info", got)
	}

	app.Settings.Advanced.DebugMode = true
	if got := envValue(GetRunEnvs(), "RUST_LOG"); got != "debug" {
		t.Fatalf("RUST_LOG = %q with debug mode, want debug", got)
	}
}

// plumesign reports remote installation completion at INFO on stderr.
func TestStartAppleIDKeepsInstallProgress(t *testing.T) {
	const udid = "TEST-DEVICE-UDID"
	for _, tt := range []struct {
		name   string
		debug  bool
		silent bool
		want   string
	}{
		{name: "debug off", debug: false, want: "info"},
		{name: "debug on", debug: true, want: "debug"},
		{name: "missing confirmation", silent: true, want: "info"},
	} {
		t.Run(tt.name, func(t *testing.T) {
			dir := t.TempDir()
			record := filepath.Join(dir, "rustlog")
			script := "#!/bin/sh\n" +
				"if [ \"$1\" = sign ] || [ \"$1\" = sign-rsd ]; then\n" +
				"  printf '%s' \"$RUST_LOG\" > \"$ATVLOADLY_TEST_RECORD\"\n" +
				"  if [ \"$ATVLOADLY_TEST_SILENT\" = 1 ]; then exit 0; fi\n" +
				"  case $RUST_LOG in info|debug) echo 'Installation complete!' >&2 ;; esac\n" +
				"elif [ \"$1\" = check ]; then\n" +
				"  echo 'SUCCESS'\n" +
				"fi\n" +
				"exit 0\n"
			if err := os.WriteFile(filepath.Join(dir, "plumesign"), []byte(script), 0o755); err != nil {
				t.Fatal(err)
			}
			t.Setenv("PATH", dir+string(os.PathListSeparator)+os.Getenv("PATH"))
			t.Setenv("RUST_LOG", "warn")
			t.Setenv("ATVLOADLY_TEST_RECORD", record)
			if tt.silent {
				t.Setenv("ATVLOADLY_TEST_SILENT", "1")
			}

			setupAppleIDInstall(t, udid)
			app.Settings.Advanced.DebugMode = tt.debug

			mgr := NewInstallManager()
			defer mgr.Close()

			opts := InstallOptions{
				UDID:    udid,
				IP:      "192.0.2.10",
				Port:    49152,
				Account: "user@example.com",
				IpaPath: "app.ipa",
			}
			err := mgr.Start(context.Background(), opts)
			if tt.silent {
				if !errors.Is(err, errInstallUnconfirmed) || shouldRetryInstall(opts.SigningMode, err, nil) {
					t.Fatalf("expected a non-retryable missing confirmation, got %v", err)
				}
			} else if err != nil {
				t.Fatalf("install failed: %v", err)
			}

			data, err := os.ReadFile(record)
			if err != nil {
				t.Fatalf("the signing engine was not run: %v", err)
			}
			if got := string(data); got != tt.want {
				t.Fatalf("engine RUST_LOG = %q, want %q", got, tt.want)
			}
		})
	}
}
