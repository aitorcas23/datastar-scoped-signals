// Example server for datastar-scoped-signals: serves the examples page and
// the endpoints the examples call.
//
//	cd examples
//	go run .
//	open http://localhost:8080
package main

import (
	"flag"
	"log"
	"net/http"
	"regexp"
	"sync/atomic"
	"time"

	"github.com/starfederation/datastar-go/datastar"
)

// Same rule as the plugin: an id, and no dots in it.
var validScopeID = regexp.MustCompile(`^[^.\s]+$`)

// Counter owned by the server, for the "patched from the server" example.
var serverCount atomic.Int64

func main() {
	addr := flag.String("addr", ":8080", "listen address")
	root := flag.String("root", "..", "repo root to serve (must contain examples/ and data-scoped-signals.js)")
	flag.Parse()

	mux := http.NewServeMux()

	// Static files: the page lives at /examples/ and loads ../data-scoped-signals.js.
	mux.Handle("/", http.FileServer(http.Dir(*root)))
	mux.HandleFunc("GET /{$}", func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, "/examples/", http.StatusFound)
	})

	// Indicator examples: a slow request, then a scoped signal for the given scope.
	mux.HandleFunc("GET /api/slow", handleSlow)
	// Signal patched from the server, after a delay.
	mux.HandleFunc("GET /api/server-patch", handleServerPatch)
	// Puts the removed scope of the "signals are removed" example back.
	mux.HandleFunc("GET /api/restore-scope", handleRestoreScope)

	log.Printf("listening on http://localhost%s", *addr)
	log.Fatal(http.ListenAndServe(*addr, mux))
}

// GET /api/slow?scope=<scope-id>
// Waits 2 seconds (so the indicator is visible), then patches
// _scoped.<scope-id>.loadedAt.
func handleSlow(w http.ResponseWriter, r *http.Request) {
	scope := r.URL.Query().Get("scope")
	if !validScopeID.MatchString(scope) {
		http.Error(w, "missing or invalid scope", http.StatusBadRequest)
		return
	}

	sse := datastar.NewSSE(w, r)
	select {
	case <-time.After(2 * time.Second):
	case <-r.Context().Done():
		return
	}
	sse.MarshalAndPatchSignals(map[string]any{
		"_scoped": map[string]any{
			scope: map[string]any{"loadedAt": time.Now().Format("15:04:05")},
		},
	})
}

// GET /api/server-patch
// Waits 2 seconds, then patches _scoped.server-scope.{count,patchedAt}.
func handleServerPatch(w http.ResponseWriter, r *http.Request) {
	sse := datastar.NewSSE(w, r)
	select {
	case <-time.After(2 * time.Second):
	case <-r.Context().Done():
		return
	}
	sse.MarshalAndPatchSignals(map[string]any{
		"_scoped": map[string]any{
			"server-scope": map[string]any{
				"count":     serverCount.Add(1),
				"patchedAt": time.Now().Format("15:04:05"),
			},
		},
	})
}

// GET /api/restore-scope
// Patches the removable scope back into its container. Its signals are
// created again by data-scoped-signals.
func handleRestoreScope(w http.ResponseWriter, r *http.Request) {
	sse := datastar.NewSSE(w, r)
	sse.PatchElements(`<div id="removable" data-scope data-scoped-signals:count="0">
  <button data-on:click="@$().count++">Count: <span data-text="@$().count"></span></button>
</div>`, datastar.WithSelectorID("removable-container"), datastar.WithModeInner())
}
