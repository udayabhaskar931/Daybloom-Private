// A loopback-only launcher. This server has no API for diary records or files.
package main

import (
	"embed"
	"flag"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync/atomic"
	"time"
)

//go:embed assets/*
var ui embed.FS

const addr = "127.0.0.1:47382"
const base = "http://" + addr

var last atomic.Int64
var closed atomic.Int64

func touch() { last.Store(time.Now().Unix()); closed.Store(0) }
func handler() http.Handler {
	root, _ := fs.Sub(ui, "assets")
	assets := http.FileServer(http.FS(root))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("X-Frame-Options", "DENY")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Cross-Origin-Resource-Policy", "same-origin")
		h.Set("Cache-Control", "no-store")
		h.Set("Content-Security-Policy", "frame-ancestors 'none'; object-src 'none'; base-uri 'none'")
		if r.Host != addr || (r.Header.Get("Origin") != "" && r.Header.Get("Origin") != base) {
			http.Error(w, "Local only", 403)
			return
		}
		if r.Method == "POST" && r.URL.Path == "/closed" && r.Header.Get("Origin") == base {
			closed.Store(time.Now().Unix())
			w.WriteHeader(204)
			return
		}
		if r.Method == "POST" && r.URL.Path == "/alive" && r.Header.Get("Origin") == base {
			touch()
			w.WriteHeader(204)
			return
		}
		if r.Method != "HEAD" && r.Method != "GET" {
			http.Error(w, "Read only", 405)
			return
		}
		if r.URL.Path == "/" {
			touch()
		}
		if strings.Contains(r.URL.Path, "..") {
			http.NotFound(w, r)
			return
		}
		switch filepath.Ext(r.URL.Path) {
		case ".js":
			h.Set("Content-Type", "text/javascript; charset=utf-8")
		case ".css":
			h.Set("Content-Type", "text/css")
		case ".woff":
			h.Set("Content-Type", "font/woff")
		case ".svg":
			h.Set("Content-Type", "image/svg+xml")
		case ".webp":
			h.Set("Content-Type", "image/webp")
		}
		assets.ServeHTTP(w, r)
	})
}
func launch() error {
	local := os.Getenv("LOCALAPPDATA")
	if local == "" {
		return fmt.Errorf("Windows local app data is unavailable.")
	}
	dir := filepath.Join(local, "DaybloomPrivate")
	if err := os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	marker := filepath.Join(dir, "browser.txt")
	chosen, _ := os.ReadFile(marker)
	for _, app := range []string{"Microsoft/Edge/Application/msedge.exe", "Google/Chrome/Application/chrome.exe"} {
		if len(chosen) > 0 && string(chosen) != app {
			continue
		}
		for _, baseDir := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles"), local} {
			if baseDir == "" {
				continue
			}
			path := filepath.Join(baseDir, app)
			if _, e := os.Stat(path); e == nil {
				cmd := exec.Command(path, "--app="+base+"/", "--user-data-dir="+filepath.Join(dir, "Profile"), "--no-first-run", "--no-default-browser-check", "--disable-sync", "--disable-background-networking", "--disable-extensions", "--disable-features=msEdgeSidebarV2")
				if e := cmd.Start(); e != nil {
					return e
				}
				os.WriteFile(marker, []byte(app), 0600)
				return nil
			}
		}
	}
	return fmt.Errorf("Install Microsoft Edge or Google Chrome. For an existing diary, restore the browser you first used.")
}
func main() {
	serve := flag.Bool("serve", false, "Serve app assets for local testing")
	flag.Parse()
	l, err := net.Listen("tcp4", addr)
	if err != nil {
		notify("Daybloom may already be open. Return to its window. If it has closed, wait a few seconds and retry.")
		return
	}
	touch()
	if !*serve {
		if err := launch(); err != nil {
			notify(err.Error())
			return
		}
		go func() {
			for {
				time.Sleep(time.Second)
				done := closed.Load()
				if (done > 0 && time.Now().Unix()-done >= 3) || time.Now().Unix()-last.Load() > 180 {
					if done == 0 {
						time.Sleep(20 * time.Second)
						if time.Now().Unix()-last.Load() < 180 {
							continue
						}
					}
					l.Close()
					return
				}
			}
		}()
	}
	server := http.Server{Handler: handler(), ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 45 * time.Second}
	server.Serve(l)
}
