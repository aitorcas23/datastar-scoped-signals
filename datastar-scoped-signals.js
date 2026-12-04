// Scoped signals for Datastar.
//
// A block marks itself as a scope with `data-scope` (it must have an id).
// Everything inside reads and writes signals by short names; they are stored
// as `_scoped.<id>.<name>`, so Datastar never sends them to the server (the
// leading `_`), and they are deleted when the scope element is removed.

import { action, attribute, getPath, mergePaths } from "datastar";

const ROOT = "_scoped";

/**
 * Attribute modifiers as Datastar parses them: `__case.kebab` becomes
 * `Map { "case" => Set { "kebab" } }`.
 * @typedef {Map<string, Set<string>>} Modifiers
 */

/**
 * The `error` function Datastar passes to plugins: builds an Error for a
 * reason (e.g. "ScopedNoScope") with extra context for the error page.
 * @typedef {(reason: string, metadata?: Record<string, any>) => Error} ErrorFn
 */

/**
 * Key casing functions, by `__case` name. Kebab has none: it leaves the key
 * as is.
 * @type {Record<string, (key: string) => string>}
 */
const caseFns = {
  camel: (key) => key.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase()),
  snake: (key) => key.replace(/-/g, "_"),
  pascal: (key) => key[0].toUpperCase() + caseFns.camel(key.slice(1)),
};

/**
 * Key casing, like Datastar does for `data-signals:my-key`: camelCase by
 * default (HTML lowercases attribute names, so keys arrive as kebab-case),
 * or as `__case.camel|kebab|snake|pascal` asks.
 * @param {string} key The attribute key, e.g. `my-count`.
 * @param {Modifiers} mods The attribute's modifiers.
 * @returns {string} The signal name, e.g. `myCount`.
 */
const modifyCasing = (key, mods) => {
  for (const c of mods.get("case") || ["camel"]) key = caseFns[c]?.(key) ?? key;
  return key;
};

/**
 * Checks that a scope element has a valid id (present, with no dots).
 * @param {Element} scope The `data-scope` element.
 * @param {ErrorFn} error
 * @returns {string} The scope id.
 * @throws {Error} `ScopedScopeNeedsId` or `ScopedInvalidId`.
 */
const checkScope = (scope, error) => {
  if (!scope.id) throw error("ScopedScopeNeedsId");
  if (scope.id.includes(".")) throw error("ScopedInvalidId", { id: scope.id });
  return scope.id;
};

/**
 * The scope id for `el`: the given scopeId (which must be a data-scope element
 * on the page), or else the closest data-scope element above `el`.
 * @param {Element} el The element using the scope.
 * @param {ErrorFn} error
 * @param {string} [scopeId] A specific scope's id, as in `@$('scope-id')`.
 * @returns {string} The scope id.
 * @throws {Error} `ScopedUnknownScope`, `ScopedNoScope`, or an error from `checkScope`.
 */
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

/**
 * The full signal path for a scoped signal: `_scoped.<scope-id>.<name>`.
 * @param {Element} el The element using the scope.
 * @param {string} name The signal name (may contain dots for nested signals).
 * @param {ErrorFn} error
 * @param {string} [scopeId] A specific scope's id; defaults to the closest scope.
 * @returns {string}
 */
const scopedPath = (el, name, error, scopeId) => {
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
// Same as data-signals: `__case` changes the key casing, and `__ifmissing`
// only sets values that don't exist yet.
attribute({
  name: "scoped-signals",
  requirement: { value: "must" },
  returnsValue: true,
  apply({ el, key, mods, rx, error }) {
    const ifMissing = mods.has("ifmissing");
    if (key) {
      mergePaths([[scopedPath(el, modifyCasing(key, mods), error), rx()]], { ifMissing });
      return;
    }
    const values = rx();
    if (values == null || typeof values !== "object") {
      throw error("ScopedSignalsExpectedObject");
    }
    const id = scopeIdFor(el, error);
    mergePaths(
      Object.entries(values).map(([name, value]) => [`${ROOT}.${id}.${name}`, value]),
      { ifMissing },
    );
  },
});

/**
 * Registers `data-<name>`, which adds the built-in `data-<builtin>` attribute
 * pointing at the full scoped path, so it behaves exactly like the original.
 * Used for data-scoped-bind and data-scoped-indicator. Both accept `:name`
 * (camelCased, or as `__case` asks) or `="name"` (used as written).
 * @param {string} name The plugin's attribute name, e.g. `scoped-bind`.
 * @param {string} builtin The built-in attribute it adds, e.g. `bind`.
 * @returns {void}
 */
const delegate = (name, builtin) =>
  attribute({
    name,
    requirement: "exclusive",
    apply({ el, key, mods, value, error }) {
      const path = scopedPath(el, key != null ? modifyCasing(key, mods) : value.trim(), error);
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
    const path = `${ROOT}.${scopeIdFor(el, error, scopeId)}`;
    // Create the scope object if it doesn't exist yet.
    if (getPath(path) === undefined) mergePaths([[path, {}]], { ifMissing: true });
    return getPath(path);
  },
});
