// Scoped signals for Datastar.
//
// A block marks itself as a scope with `data-scope` (it must have an id).
// Everything inside reads and writes signals by short names; they are stored
// as `_scoped.<id>.<name>`, so Datastar never sends them to the server (the
// leading `_`), and they are deleted when the scope element is removed.

import { action, attribute, getPath, mergePaths } from "datastar";

const ROOT = "_scoped";

// kebab-case → camelCase, like Datastar does for `data-signals:my-key`
// (HTML lowercases attribute names, so keys arrive as kebab-case).
const camel = (key) => key.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());

const checkScope = (scope, error) => {
  if (!scope.id) throw error("ScopedScopeNeedsId");
  if (scope.id.includes(".")) throw error("ScopedInvalidId", { id: scope.id });
  return scope.id;
};

// The scope id for `el`: the given scopeId (which must be a data-scope element
// on the page), or else the closest data-scope element above `el`.
const scopeIdFor = (el, error, scopeId) => {
  if (scopeId != null) {
    const scope = document.getElementById(scopeId);
    if (!scope || !scope.hasAttribute("data-scope")) {
      throw error("ScopedUnknownScope", { scopeId });
    }
    return checkScope(scope, error);
  }
  const scope = el.closest("[data-scope]");
  if (!scope) throw error("ScopedNoScope");
  return checkScope(scope, error);
};

const scopedPath = (el, name, error, scopeId) => {
  if (typeof name !== "string" || name === "") {
    throw error("ScopedInvalidName", { name });
  }
  return `${ROOT}.${scopeIdFor(el, error, scopeId)}.${name}`;
};

// data-scope: marks a scope. Its signals are deleted when it is removed.
attribute({
  name: "scope",
  requirement: "denied",
  apply({ el, error }) {
    const id = checkScope(el, error);
    return () => {
      // Wait a tick so the cleanups of child attributes (e.g. the indicator
      // resetting its signal to false) don't recreate the signals afterwards,
      // and skip the delete if the scope came back (e.g. a server morph).
      setTimeout(() => {
        const back = document.getElementById(id);
        if (back && back.hasAttribute("data-scope")) return;
        mergePaths([[`${ROOT}.${id}`, null]]);
      });
    };
  },
});

// data-scoped-signals:name="expr" or data-scoped-signals="{a: 1, b: 2}".
// Like data-signals, but only sets values that don't exist yet, so state set
// by the server or kept through a morph wins.
attribute({
  name: "scoped-signals",
  requirement: { value: "must" },
  returnsValue: true,
  apply({ el, key, rx, error }) {
    if (key) {
      mergePaths([[scopedPath(el, camel(key), error), rx()]], { ifMissing: true });
      return;
    }
    const values = rx();
    if (values == null || typeof values !== "object") {
      throw error("ScopedSignalsExpectedObject");
    }
    const id = scopeIdFor(el, error);
    mergePaths(
      Object.entries(values).map(([name, value]) => [`${ROOT}.${id}.${name}`, value]),
      { ifMissing: true },
    );
  },
});

// data-scoped-bind and data-scoped-indicator add the built-in attribute,
// pointing at the full scoped path, so they behave exactly like the
// originals. Both accept `:name` (camelCased) or `="name"` (used as written).
const delegate = (name, builtin) =>
  attribute({
    name,
    requirement: "exclusive",
    apply({ el, key, value, error }) {
      const path = scopedPath(el, key != null ? camel(key) : value.trim(), error);
      const attr = `data-${builtin}`;
      el.setAttribute(attr, path);
      return () => el.removeAttribute(attr);
    },
  });

delegate("scoped-bind", "bind");
delegate("scoped-indicator", "indicator");

// @$(scopeId?): gets the scope signals object. Access the signals from that object.
// Usage: @$().name = 5;
action({
  name: "$",
  apply({ el, error }, scopeId) {
    return getPath(`${ROOT}.${scopeIdFor(el, error, scopeId)}`);
  },
});
