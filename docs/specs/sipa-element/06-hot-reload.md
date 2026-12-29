# SipaElement — Hot Live Reload (HMR)

> Status: Architektur-Spezifikation (Branch `feature/sipa-element`)
> Hinweis: Gilt ausschließlich für **`SipaElement`**. `SipaComponent` bleibt unverändert. Änderungen an Pages, Layouts, Services oder Config-Dateien lösen weiterhin einen sauberen Full-Page-Reload aus.

---

## 1. Ziel & Design-Prinzipien

Beim Entwickeln von `SipaElement`-Komponenten sollen Template-, Methoden-, Getter/Setter-, Default- und CSS-Änderungen **ohne Browser-Reload** direkt im laufenden DOM wirksam werden:

- **Voller State-Erhalt:** `this.state`, Formular-Eingaben, Scroll-Positionen, Slots, Kind-Komponenten und temporäres Workaround-Modding (`data-ignore`, `data-keep`, externe Klassen/Attribute/Styles) bleiben beim Hot Reload erhalten.
- **Zero-Config & Zero-Bundler:** Funktioniert mit den klassischen `<script>`-Tags von Sipa, ohne Vite/Webpack/Build-Schritt im Dev-Modus.
- **Framework-agnostischer Dev-Server:** `sipa-live-server` kennt weder `SipaElement` noch `Eta`, sondern liefert strukturierte Änderungs-Batches und einen generischen Client-Hook (`window.__sipaLiveServer`).
- **Sicher im Fehlerfall:** Tippfehler/Syntaxfehler/Template-Fehler zerstören nie die laufende App — es gibt ein atomares Rollback und ein wegklickbares Shadow-DOM-Error-Overlay, das beim nächsten validen Speichern automatisch verschwindet.
- **Inaktiv in Produktion:** Im Production-Build (`sipa build`) existiert `window.__sipaLiveServer` nicht; HMR bleibt dort vollständig inaktiv.

---

## 2. Konfiguration (`sipa.json`)

In den Projekt-Templates (`desktop` und `mobile`) wird `development_server.hot_reload` bereitgestellt (alle Optionen per Default `true`):

```json
{
  "development_server": {
    "host": "0.0.0.0",
    "port": "7000",
    "mount": "/",
    "open": true,
    "open_url": "/?example=value",
    "hot_reload": {
      "enabled": true,
      "highlight": true,
      "error_overlay": true
    },
    "sass_watch_paths": [
      "assets/style",
      "assets/components",
      "assets/elements",
      "views"
    ]
  }
}
```

| Option | Default | Wirkung |
|---|---|---|
| `enabled` | `true` | Aktiviert/deaktiviert JS-Hot-Reload für `SipaElement` (bei `false` erfolgt Full-Reload). |
| `highlight` | `true` | Kurzer Outline-Glow per Web Animations API auf aktualisierten Elementen (ohne DOM-Mutation). |
| `error_overlay` | `true` | Zeigt ein Shadow-DOM-Fehler-Overlay bei JS-/Template-/Render-Fehlern statt Full-Reload. |

**Übergabe in den Browser:**
`sipa server` (`bin/cli/tasks/_server.js`) liest `development_server.hot_reload`, füllt fehlende Keys mit `true` auf und übergibt die Konfiguration über `--client-config='<json>'` (sowie `--no-hot-reload`, wenn `enabled === false`) an `sipa-live-server`. Der Server injiziert sie direkt in `injected.html` als `window.__sipaLiveServer.config`.

- Kein zusätzlicher HTTP-Request beim Laden der Seite.
- `sipa.json` muss nicht über HTTP erreichbar sein.
- Bei direktem Aufruf von `sipa-live-server` (z. B. `yarn playground`) greifen automatisch die Defaults (`enabled: true`, `highlight: true`, `error_overlay: true`).

---

## 3. `sipa-live-server`-Protokoll & Client-Hook

### 3.1 Strukturierte WebSocket-Events mit Batching

Statt bei schnellen Mehrfach-Speicherungen (z. B. `.js` + `.css`) ältere Events über ein einzelnes `clearTimeout` zu verwerfen, sammelt `sipa-live-server` alle Dateiänderungen innerhalb von `wait` ms (Default `100ms`), dedupliziert sie pro Web-Pfad und sendet einen JSON-Batch:

```json
{
  "type": "changes",
  "files": [
    { "event": "change", "path": "/assets/elements/user-card/user-card.js", "ext": ".js" },
    { "event": "change", "path": "/assets/elements/user-card/user-card.css", "ext": ".css" }
  ],
  "timestamp": 1735501234567
}
```

Legacy-Nachrichten (`"connected"`, `"reload"`, `"refreshcss"`) bleiben im Client kompatibel.

### 3.2 Pfad-Mapping (`--mount` & `root`)

`LiveServer._resolveWebPath(changePath, rootDir, mountRules)` bildet Dateisystempfade deterministisch auf Web-URL-Pfade ab:

1. Alle Mount-Regeln werden absteigend nach Länge des aufgelösten Zielpfads sortiert (spezifischster Mount gewinnt).
2. Exakter Dateimount (`absChange === absTarget`) ergibt die normalisierte `route` (mit führendem `/`).
3. Verzeichnismount (`absChange.startsWith(absTarget + path.sep)`) ergibt `route + posixRelPath` (ohne doppelte Slashes).
4. Liegt die Datei unter `rootDir`, wird `'/' + posixRelPath` verwendet.
5. Fallback: `'/' + path.basename(absChange)`.

### 3.3 Gezieltes, flackerfreies CSS-HMR & `.scss`-Ignore

- `refreshCSS(changedPaths)` filtert alle Stylesheet-`<link>`-Tags anhand ihres normalisierten `pathname` (`new URL(link.href, window.location.href).pathname`). Treffen keine Links exakt zu (z. B. bei `@import`-Partials), wird auf alle Stylesheets zurückgefallen.
- Statt das alte `<link>` sofort zu entfernen, wird ein Klon mit `_cacheOverride=<ts>` direkt dahinter eingefügt; das Original wird erst bei `onload` / `onerror` (oder nach `2000ms` Fallback-Timeout) entfernt.
- `bin/cli/tasks/_server.js` startet `sipa-live-server` mit `--ignorePattern="\\.scss$"`, damit `.scss`-Speichervorgänge keinen vorzeitigen Full-Reload auslösen, bevor `sass --watch` die `.css`-Datei geschrieben hat.

### 3.4 Reihenfolge-unabhängiger Handshake

Da `sipa.js` im `<head>` und `injected.html` am `</body>` geladen wird, funktioniert die Registrierung in beiden Reihenfolgen:

- **API:** `window.__sipaLiveServer` bietet `version`, `hotReload`, `noCssInject`, `config`, `registerHandler(fn)`, `unregisterHandler(fn)` und `refreshCSS(paths)`.
- **Früh registriert (vor `injected.html`):** Bootstrap-Callbacks `function(api) { ... }` werden in `window.__sipaLiveServerHandlers` eingereiht und von `injected.html` sofort ausgeführt. Zusätzlich wird `new CustomEvent('sipa-live-server:ready', { detail: api })` auf `window` gefeuert.
- **Spät registriert (nach `injected.html`):** `SipaHmr._autoBootstrap()` ruft `SipaHmr.init(window.__sipaLiveServer)` direkt auf.

**Dispatch-Regel bei `type: "changes"`:**

1. Trennung in `cssFiles` (`ext === '.css' && event !== 'unlink' && !api.noCssInject`) und `otherFiles`.
2. Bei `otherFiles.length === 0`: nur `refreshCSS(cssFiles.map(f => f.path))`, kein Reload.
3. Bei `!api.hotReload` oder fehlenden Handlern: `window.location.reload()`.
4. Alle Handler laufen sequenziell mit `{ files: otherFiles, allFiles: payload.files, timestamp }`.
5. Löst ein Handler auf `true` auf: ggf. noch `refreshCSS(...)` für `cssFiles` ausführen, **kein** Reload.
6. Liefern alle Handler `false`/falsy oder werfen einen Fehler: `window.location.reload()`.

---

## 4. `SipaElement` + `SipaHmr` Lifecycle

### 4.1 Source-Tracking bei `SipaElement.define()`

- `SipaElement` führt:
  - `_registry` (`Map<tagName, ElementClass>`)
  - `_sourceRegistry` (`Map<urlPathname, Set<tagName>>`)
  - `_classMeta` (`WeakMap<ElementClass, meta>`)
  - `_hmrContext` (nur während eines laufenden HMR-Re-Evals gesetzt)
- Beim regulären `SipaElement.define(ElementClass, tagName?)` wird über `document.currentScript?.src` der normalisierte `pathname` ermittelt und dem Tag zugeordnet.
- Für dynamische Skripte/Tests existiert `SipaElement.registerSource(tagName, urlPath)`.
- In `meta` werden gespeichert: `tagName`, `sourcePath`, `rawClassSource`, `initialObservedAttributes`, `addedObservedAttrs`, `lastDefaults`.

### 4.2 Isolierte Re-Evaluation

Bei einem `change`-Event auf eine bekannte `.js`-Datei lädt `SipaHmr.reloadElementFile(urlPath, timestamp, sourceOverride?)`:

1. Fetch via `fetch(urlPath + '?_hmr=' + timestamp, { cache: 'no-store' })` (oder direkt `sourceOverride` in Tests).
2. Ausführen mit gesetztem `SipaElement._hmrContext = { urlPath, defined: [] }` über:
   `new Function(source + '\n//# sourceURL=' + urlPath + '?hmr=' + timestamp)()`
   → Kein `Identifier '...' has already been declared`, korrekte DevTools-Stacktraces.
3. `SipaElement.define()` erkennt `_hmrContext` und sammelt `{ tagName, ElementClass }` statt erneut `customElements.define()` aufzurufen.
4. Bei JS-Parse- oder Laufzeitfehler während der Auswertung: Error-Overlay anzeigen und `true` zurückgeben (Seite & State bleiben unberührt).

### 4.3 Safety-Checks (Wann erfolgt ein automatischer Full-Reload?)

Bevor gepatcht wird, prüft `SipaHmr` für jede betroffene Klasse:

- Die Datei enthält keine registrierten Elemente mehr, ein Tag wurde umbenannt oder ein bisher registrierter Tag fehlt → **Full-Reload (`false`)**.
- **Superklasse geändert** (außer wenn die Parent-Klasse in derselben Datei neu definiert und auf die bestehende Parent-Klasse gemappt ist) → **Full-Reload (`false`)**.
- **Private `#fields`** in der neuen Klassendefinition (JS erlaubt keinen Zugriff neuer Methoden auf private Slots alter Instanzen) → **Full-Reload (`false`)**.
- **Signatur von `constructor()` oder Top-Level-Instanzfeldern geändert** (ermittelt durch lexikalischen Scanner, der Strings, Template-Literale inkl. `${...}` sowie Kommentare überspringt) → **Full-Reload (`false`)**.
- Datei-Event ist nicht `change` (z. B. `unlink`) oder Datei ist nicht in `_sourceRegistry` (z. B. Page/Layout/Service) → **Full-Reload (`false`)**.

### 4.4 Atomares In-Place-Patching & Rollback

1. **Snapshot sichern:** Alle eigenen Property-Descriptors von `ExistingClass.prototype`, alle eigenen statischen Descriptors von `ExistingClass`, die `meta`-Felder sowie Klone von `el.state` aller betroffenen Live-Instanzen.
2. **In-Place-Patch:**
   - Prototype-Descriptors (inkl. Symbols, außer `constructor`) ersetzen; entfernte Prototype-Keys löschen.
   - Statische Descriptors (inkl. Symbols, außer `length`, `name`, `prototype`) ersetzen; entfernte statische Keys löschen.
3. **Subklassen-Invalidierung:** Alle registrierten Klassen mit `Cls === ExistingClass || Cls.prototype instanceof ExistingClass` sammeln und aus `SipaElement._templateCache` entfernen.
4. **Smart-Default-Update** auf allen Live-Instanzen von `ExistingClass`:
   - **Neuer Key** (`!(k in oldDefaults)`): falls ein explizites HTML-Attribut am Element existiert (`key.toLowerCase()` oder `dash-case`), Wert daraus coercen; sonst `newDefaults[k]` tief geklont setzen, sofern `!(k in el.state)`.
   - **Geänderter Default** (`!_deepEqual(oldDefaults[k], newDefaults[k])`): nur aktualisieren, wenn `el.state[k]` noch deep-equal zu `oldDefaults[k]` ist **und** kein explizites HTML-Attribut gesetzt ist. Benutzer- oder Laufzeitänderungen bleiben unangetastet.
   - **Entfernter Default** (`!(k in newDefaults)`): Key aus `el.state` löschen, sofern `el.state[k]` noch deep-equal zu `oldDefaults[k]` ist und kein explizites HTML-Attribut gesetzt ist.
5. **Dev-`MutationObserver`-Shim für neue `observedAttributes`:**
   - Berechnet `addedObservedAttrs = newObserved \ initialNativeObserved`.
   - Durch den Differenzsatz werden nativ bereits beobachtete Attribute **nie doppelt** ausgelöst.
   - Bestehende und neu erzeugte Instanzen (über `connectedCallback()`) hängen bei `addedObservedAttrs.size > 0` einen `MutationObserver({ attributes: true, attributeOldValue: true, attributeFilter })` an, der Änderungen an `attributeChangedCallback(name, oldValue, newValue)` weiterreicht. In `_triggerDestroy()` wird der Observer sauber getrennt.
6. **Top-Down Re-Render:** Alle betroffenen Live-Instanzen in DOM-Reihenfolge (`document.querySelectorAll(tags.join(','))`) synchron via `el.render()` neu rendern.
7. **Atomares Rollback bei Fehler:** Wirft `eta.compile()` oder `el.render()`, werden Prototype, Statics, `meta`, Template-Cache und Instanz-States vollständig zurückgerollt, die Instanzen sicher neu gerendert, das Error-Overlay angezeigt und `true` zurückgegeben.
8. **Nach erfolgreichem Reload:** Error-Overlay schließen, optional `el.onHotReload({ tagName, urlPath, timestamp })` aufrufen, bei `highlight: true` visuell hervorheben und `[Sipa HMR] Hot-reloaded <tagName> (N instances) in Xms` loggen.

### 4.5 Visuelles Highlight (Web Animations API)

- Nutzt `el.animate(...)` für einen kurzen Outline-Glow (~750ms) — **keine** Mutation von `class` oder `style`, daher 100 % konfliktfrei mit `morphdom` und Workaround-Modding.
- Ist `getComputedStyle(el).display === 'contents'`, werden stattdessen die direkten Element-Kinder animiert.

### 4.6 Dev-Error-Overlay (Shadow DOM)

- Gerendert in einem gekapselten Shadow-DOM-Host `#sipa-hmr-error-overlay` (App-CSS kann das Overlay nicht beeinträchtigen).
- Zeigt Datei, Fehlermeldung und Stacktrace mit Aktionen **Schließen (`ESC`)** und **Full Reload**.
- Verschwindet automatisch beim nächsten fehlerfreien Speichern.

---

## 5. Grenzen

- **Änderungen an `constructor()`, Instanzfeldern oder `#private`-Feldern:** benötigen konstruktionsbedingt einen Full-Reload (automatisch erkannt).
- **Gebundene Listener im Constructor** (z. B. `this._onClick = this._onClick.bind(this)`): zeigen bei bereits montierten Instanzen auf die alte Referenz. Im normalen Sipa-Stil (`onclick="instance(this).fn()"`) tritt dies nicht auf; Ausnahmen können `onHotReload()` nutzen.
- **Globale Seiteneffekte außerhalb von `SipaElement.define()`:** Datei-lokale Konstanten/Helfer oberhalb der Klasse werden beim Re-Eval automatisch aktualisiert (neue Methoden schließen darüber); globale `window`-Mutation sollte vermieden werden.
