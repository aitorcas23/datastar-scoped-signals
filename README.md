# datastar-scoped-signals

A [Datastar](https://data-star.dev) plugin that adds scoped signals.

## Installation

Datastar and this plugin must share **one** Datastar instance, so load both through an import map. Do not also load Datastar with a plain `<script>` tag.

```html
<script type="importmap">
  {
    "imports": {
      "datastar": "https://cdn.jsdelivr.net/gh/starfederation/datastar@1.0.5/bundles/datastar.js"
    }
  }
</script>
<script type="module" src="https://cdn.jsdelivr.net/gh/aitorcas23/datastar-scoped-signals@v0.1.1/datastar-scoped-signals.min.js"></script>
```

Or self host the files.
Find the latest file in the [releases](https://github.com/aitorcas23/datastar-scoped-signals/releases) page.

## Usage

```html
<div id="card-1" data-scope data-scoped-signals:counter="0">
    <button data-on:click="@$().counter++">Add</button>
    <div data-text="@$().counter"></div>
</div>
<div id="card-2" data-scope data-scoped-signals:counter="0">
    <button data-on:click="@$().counter++">Add</button>
    <div data-text="@$().counter"></div>
</div>
```

Create a scope with `data-scope`.
Create signals with `data-scoped-signals`, `data-scoped-indicator` or `data-scoped-bind`.
Use the signal with `@$()`.

Here is a brief table of the plugin features:

| Feature | Usage | Description |
| ------- | ----- | ----------- |
| `data-scope` | `<div id="scope-id" data-scope>` |  Define a scope (required for evertything else to work). Scoped elements must have an `id`. |
| `data-scoped-signals` | `<div data-scoped-signals:foo="0">` (same as `data-signals`) |  Define a scoped signal |
| `data-scoped-indicator` | `<div data-scoped-indicator:foo data-init="@get('/endpoint')">` (same as `data-indicator`) |  Define a scoped indicator signal |
| `data-scoped-bind` | `<input data-scoped-bind:foo />` (same as `data-bind`) |  Define a scoped bind signal |
| `@$()` | Closest scope `@$().foo` or specific scope `@$('scope-id').foo` |  Access a scoped signal |

### Attributes

- **data-scope**
Create a where the signals will live.
The element with `data-scope` must have an `id`.
Scopes can be used inside other scopes too.

```html
<div
    id="scope"
    data-scope
></div>
```

- **data-scoped-signals**
Create a scoped signal.
Uses the same syntax as `data-signals`.
Must be inside a `data-scope`.

```html
<div
    id="scoped-signal"
    data-scope
    data-scoped-signals:count="0"
></div>
```

- **data-scoped-indicator**
Same as `data-indicator` but using scoped signals.
Must be inside a `data-scope`.

```html
<div
    id="scoped-indicator"
    data-scope
    data-scoped-indicator:loading
    data-init="@get('/endpoitnt')"
></div>
```

- **data-scoped-bind**
Same as `data-bind` but using scoped signals.
Must be inside a `data-scope`.

```html
<input
    id="scoped-input"
    data-scope
    data-scoped-bind:text
></input>
```

### Action

- **@$()**
Read the current scope.
The action is called `$` to be as close as possible to accessing a regular signal.
```html
<div
    id="scoped-counter"
    data-scope
    data-scoped-signals:count="0"
>
    <button data-on:click="@$().count++">Add 1</button>
    <span data-text="@$().count"></span>
</div>
```

Signal can also be accessed with bracket. `[]`.
```html
<div
    id="scoped-counter-bracket"
    data-scope
    data-scoped-signals:count="0"
>
    <button data-on:click="@$()['count']++">Add 1</button>
    <span data-text="@$()['count']"></span>
</div>
```

`$` can also reference signals from specific scopes.
```html
<div
    id="outer-scope"
    data-scope
    data-scoped-signals:count="0"
>
    <div id="inner-scope" data-scope>
        <button data-on:click="@$('outer-scope').count++">Add 1</button>
        <span data-text="@$('outer-scope').count"></span>
    </div>
</div>
```

### Advanced usage

**data-scoped-signals** signals are still global signals under the hood.
They are prefixed with the scope element name to make then unique.

A scoped signal looks like this:
```
_scoped.<scope-id>.<signal-name>
```

This means that scoped signals can also be **edited manually**:
```javascript
$_scoped.<scope-id>.<signal-name> = 'new value'
```

Or even **patched from the server**:
```
event: datastar-patch-signals
data: signals { "_scoped": { "<scope-id>": { "<signal-name>": "new value" } } }
```

It is also possible to get the `data-json-signals` of a given scope:
```html
<pre data-json-signals="{include: /_scoped\.<scope-id>/}>"
```

Signals are removed when the scope element is deleted.

## Errors

| Error | Cause |
| ----- | ----- |
| `ScopedScopeNeedsId` | Thrown when a element with `data-scope` doesn't have an `id` |
| `ScopedInvalidId` | Thrown when a scopes `id` is invalid (e.g. `id="invalid.id"`) |
| `ScopedUnknownScope` | Thrown when the provided `@$('<scope-id>')` isn't found |
| `ScopedNoScope` | Thrown when `@$()` is called without being in a scope |

## Examples

Check the [examples](./examples/) folder to see this plugin in action.

The example folder is a small go project.
Execute `go run .` in the examples folder.
This should start a web server in `localhost:8080`.
The examples page is served in the root path `http://localhost:8080/`.
