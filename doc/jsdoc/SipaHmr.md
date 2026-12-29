<a name="SipaHmr"></a>

## SipaHmr
SipaHmr

Hot Live Reload (HMR) client engine for `SipaElement` custom elements.
Integrates with `sipa-live-server` via `window.__sipaLiveServer` to patch
modified element classes in-place while preserving runtime state, DOM nodes,
slots and workaround modding. Falls back to a full page reload whenever a
change cannot be safely hot-swapped.

* [SipaHmr](#SipaHmr)
    * _instance_
        * [.defaultConfig](#SipaHmr+defaultConfig) : <code>Object</code>
    * _static_
        * [.configure([partial])](#SipaHmr.configure) &rarr; <code>Object</code>
        * [.getConfig()](#SipaHmr.getConfig) &rarr; <code>Object</code>
        * [.init([serverApi])](#SipaHmr.init) &rarr; <code>boolean</code>
        * [.handleChanges(payload)](#SipaHmr.handleChanges) &rarr; <code>Promise.&lt;boolean&gt;</code>
        * [.reloadElementFile(urlPath, [timestamp], [sourceOverride])](#SipaHmr.reloadElementFile) &rarr; <code>Promise.&lt;boolean&gt;</code>
        * [.clearError()](#SipaHmr.clearError)

<a name="SipaHmr+defaultConfig"></a>

### sipaHmr.defaultConfig : <code>Object</code>
Default HMR client configuration (matches `sipa.json` -> `development_server.hot_reload`).
<a name="SipaHmr.configure"></a>

### SipaHmr.configure([partial]) &rarr; <code>Object</code>
Merge partial HMR configuration options.

| Param | Type | Default |
| --- | --- | --- |
| [partial] | <code>Object</code> | <code>{}</code> | 

<a name="SipaHmr.getConfig"></a>

### SipaHmr.getConfig() &rarr; <code>Object</code>
Return a shallow copy of the active HMR configuration.
<a name="SipaHmr.init"></a>

### SipaHmr.init([serverApi]) &rarr; <code>boolean</code>
Connect idempotently to the `sipa-live-server` client API.

**Returns**: <code>boolean</code> - True if connected to a valid server API  

| Param | Type | Default |
| --- | --- | --- |
| [serverApi] | <code>Object</code> \| <code>null</code> | <code></code> | 

<a name="SipaHmr.handleChanges"></a>

### SipaHmr.handleChanges(payload) &rarr; <code>Promise.&lt;boolean&gt;</code>
Handle a batch of non-CSS file changes from `sipa-live-server`.
Returns `true` when every file was handled via HMR (or held on error overlay),
or `false` to request a full browser reload.

| Param | Type |
| --- | --- |
| payload | <code>Object</code> | 

<a name="SipaHmr.reloadElementFile"></a>

### SipaHmr.reloadElementFile(urlPath, [timestamp], [sourceOverride]) &rarr; <code>Promise.&lt;boolean&gt;</code>
Fetch (or accept overridden source), re-evaluate in an isolated scope and
atomically patch all `SipaElement` classes defined in the given file.

**Returns**: <code>Promise.&lt;boolean&gt;</code> - `true` if handled (incl. error overlay hold), `false` to trigger full reload  

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| urlPath | <code>string</code> |  |  |
| [timestamp] | <code>number</code> | <code>Date.now()</code> |  |
| [sourceOverride] | <code>string</code> \| <code>null</code> | <code>null</code> | Optional raw JS source (used by tests) |

<a name="SipaHmr.clearError"></a>

### SipaHmr.clearError()
Remove the dev error overlay if present.
