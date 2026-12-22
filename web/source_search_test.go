package web

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/bitxeno/atvloadly/internal/source"
)

func TestGitHubSearchRejectsEmptyKeyword(t *testing.T) {
	server, _ := newTestServer(t)
	resp, err := server.Test(httptest.NewRequest(http.MethodGet, "/api/sources/github/search?q=%20", nil))
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = resp.Body.Close() }()
	var result ApiResult
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		t.Fatal(err)
	}
	if resp.StatusCode != http.StatusOK || result.Code != -1 || result.Msg == "" {
		t.Errorf("unexpected search response %d %+v", resp.StatusCode, result)
	}
}

func TestSourceRateLimitRetryTime(t *testing.T) {
	reset := time.Now().Add(time.Hour)
	result := apiSourceError(&source.RateLimitError{Reset: reset})
	data, ok := result.Data.(map[string]any)
	if !ok || data["retry_at"] != reset || result.Code != -1 {
		t.Errorf("missing retry time: %+v", result)
	}
	if apiSourceError(source.ErrNoMatch).Data != nil {
		t.Error("a missing IPA should not prompt a retry")
	}
}
