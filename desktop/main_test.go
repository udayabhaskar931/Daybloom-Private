package main

import (
	"net/http/httptest"
	"testing"
)

func TestNoExternalAccess(t *testing.T) {
	for _, s := range []struct {
		url, method, origin string
		code                int
	}{
		{base + "/", "GET", "", 200}, {base + "/app.js", "GET", "", 200}, {base + "/api/media", "GET", "", 404},
		{base + "/", "GET", "https://example.com", 403}, {"http://example.net/", "GET", "", 403}, {base + "/", "POST", base, 405},
		{base + "/alive", "POST", base, 204}, {base + "/alive", "POST", "https://example.org", 403},
	} {
		req := httptest.NewRequest(s.method, s.url, nil)
		req.Header.Set("Origin", s.origin)
		w := httptest.NewRecorder()
		handler().ServeHTTP(w, req)
		if w.Code != s.code {
			t.Errorf("%s expected %d got %d", s.url, s.code, w.Code)
		}
	}
}
