# SipaElement — Integration, Test-Strategie & Roadmap

> Zurück zur Übersicht: [01-overview.md](./01-overview.md) | Vorherige: [04-slots-and-lifecycle.md](./04-slots-and-lifecycle.md) | Migrations-Guide: [migration-sipa-component-to-sipa-element.md](../../../doc/migration-sipa-component-to-sipa-element.md)

---

## 1. Ist-Zustand (Baseline auf `feature/sipa-element`)

Zum Zeitpunkt der Erstellung dieser Spezifikation existiert ein früher Prototyp aus einer einzelnen PoC-Session:

- **`src/sipa/core/sipa-element.js`** (73 Zeilen): Minimaler Prototyp mit `setState()`, Top-Level `new eta.Eta()`, anonymen `change`/`input`-Listenern ohne Cleanup und einfachem `morphdom(this, ..., { childrenOnly: true })` ohne Kind-Grenze, Slots oder Modding-Schutz.
- **`src/playground/assets/elements/sipa-checkbox/`**: Funktionierender PoC mit `observedAttributes` (`checked`, `disabled`), Tastatur- & ARIA-Support, CSS-Variablen, totem `onInternalChange()`-Code und doppeltem `_syncFromAttributes()`-Aufruf in `setChecked()`.
- **`src/playground/assets/elements/list-element/`**: Statischer Platzhalter (`.css` leer).
- **`src/playground.html`**: Lädt `eta@4.4.0` und `morphdom@2.7.2` aktuell noch extern über jsDelivr-CDN.
- **`spec/_test_data/sipa-element-test-stub.js`** & **`spec/sipa/core/sipa-checkbox-spec.js`**: 5 bestehende Checkbox-Specs gegen einen vereinfachten Stub (der `{ childrenOnly: true }` ignoriert). Keine eigenen Specs für `SipaElement`.
- **Hinweis zur Baseline:**
  - In `src/views/pages/other/other.html` existiert eine uncommittete Teständerung mit dem Tippfehler `<sipa-checkboxs></sipa-checkboxs>`.
  - In der vollständigen Karma-Suite schlagen unabhängig von `SipaElement` bereits bestehende `SipaComponent`-Tests in `spec/sipa/core/sipa-component-parent-spec.js` fehl (`Error: Missing alias for component.` im `afterAll`).

---

## 2. Dependencies & lokales Bundling

`SipaElement` darf nicht von CDN-Links abhängen:

1. `eta` **exakt auf `4.4.0`** (`"eta": "4.4.0"` — letztes 4.x-Release mit Browser-UMD-Bundle `dist/core.umd.js`; ab `4.4.1` nur noch ESM/CJS) und `morphdom@^2.7.8` in `package.json` aufnehmen.
2. In `bin/build.mjs` über `copy_static_files` die Browser-UMD/Dist-Bundles lokal in beide Projekt-Templates kopieren:
   - `lib/templates/project/desktop/app/assets/lib/eta/{eta.js,LICENSE}`
   - `lib/templates/project/desktop/app/assets/lib/morphdom/{morphdom.js,LICENSE}`
   - `lib/templates/project/mobile/app/assets/lib/eta/{eta.js,LICENSE}`
   - `lib/templates/project/mobile/app/assets/lib/morphdom/{morphdom.js,LICENSE}`
3. Im Playground relative Symlinks (analog zu `ejs`, `jquery`, `lodash`) anlegen:
   - `src/playground/assets/lib/eta` → `../../../../lib/templates/project/desktop/app/assets/lib/eta`
   - `src/playground/assets/lib/morphdom` → `../../../../lib/templates/project/desktop/app/assets/lib/morphdom`
4. In `src/playground.html` die jsDelivr-CDN-Skripte durch die lokalen Pfade ersetzen; in den `index.html`-Templates (`desktop` & `mobile`) `eta/eta.js` und `morphdom/morphdom.js` direkt nach `ejs/ejs.js` einbinden.
5. In `spec/support/jasmine-browser.json` den vereinfachten `spec/_test_data/sipa-element-test-stub.js` entfernen und stattdessen die echten lokalen Bundles von `eta` und `morphdom` laden.

---

## 3. Build-, Doku- & CLI-Integration

| Bereich | Datei(en) | Änderung |
|---|---|---|
| **Framework-Build** | `bin/build.mjs` | `./src/sipa/core/sipa-element.js` in `default_build.source_files` und `onsenui_build.source_files` aufnehmen; `eta` & `morphdom` in `copy_static_files`. |
| **JSDoc-Generierung** | `bin/doc.mjs` | `./src/sipa/core/sipa-element.js` in `files_to_doc` ergänzen; alle öffentlichen Methoden mit JSDoc (Sipa-Stil) dokumentieren. |
| **CLI-Generator** | `bin/cli/tasks/_generate.js` | Neuen Asset-Typ `element` (Alias `e`) analog zu `component` (`c`) anlegen (`assets/elements/<name>/<name>.{js,css,scss}`). |
| **Index-Manager** | `bin/cli/_index-manager.js` | Erkennung und Auto-Einbindung für `assets/elements/**/*.{js,css}` (`ELEMENT-JS`, `ELEMENT-CSS`). |
| **Asset-Template** | `lib/templates/assets/default/element/` | Minimales Starter-Template für neue `SipaElement`-Klassen inkl. `SipaElement.define(...)`. |
| **Basis-CSS** | Projekt-Templates / Playground | Globale Regel `slot { display: contents; }` (siehe Abschnitt 6). |

---

## 4. Test-Strategie

### Grundsatz

Alle Tests laufen als **echte Browser-Specs** (**Vitest Browser Mode** mit Playwright + lokalem Chromium/Chrome; migriert von Karma/Jasmine) gegen das **echte `eta` und `morphdom`** — ohne nachgebaute Stubs. Elemente werden real in den Test-Container (`document.body` / Sandbox-`<div>`) gemountet und über echte DOM-Events getestet.

> Hinweis: Die beiden vorbestehenden Alt-Fehler in `spec/sipa/core/sipa-component-parent-spec.js` (bidirektionaler Sync in Legacy-`SipaComponent`) sind mit `it.fails(...)` markiert, damit `SipaComponent` unverändert bleibt und `vitest run` vollständig grün durchläuft.

### Geplante Test-Suiten unter `spec/sipa/core/`

1. **`sipa-element-spec.js` (Core & Lifecycle):**
   - `SipaElement.define()` (Auto-Tag-Name, expliziter Tag-Name, Idempotenz)
   - `constructor(initialData)` → `connectedCallback()` → einmaliges `onInit()` (auch bei Re-Attach)
   - `disconnectedCallback()` (kein fälschliches `onDestroy()` bei DOM-Move, echtes `onDestroy()` nach Entfernen)
   - `onBeforeRender()` / `onAfterRender()`
   - DOM-API: `show`/`hide`/`isHidden`/`isVisible`, `addClass`/`removeClass`/`hasClass`, `appendTo`/`prependTo`/`replace`, `parent`/`parentTop`, `childElements`, `destroy`
   - `instance(el)` auf Host, innerem HTML-Element und geschachtelten `SipaElement`s
2. **`sipa-element-props-spec.js` (Datenfluss & Props):**
   - Typ-Inferenz (`String`, `Number`, `Boolean`, `BigInt`, statisches `JSON.parse`)
   - `kebab-case` ↔ `snake_case`-Mapping
   - `prop(...)` für Objekte/Arrays (Referenzgleichheit `===`, Entfernung des Token-Attributs vom DOM, Registry-Cleanup nach Render, `__sipaPendingProps` für noch nicht geupgradete Custom Elements)
   - Loop-Freiheit bei Child-`emit('change')` → Parent-`update()` → unverändertem Child-Prop
   - `data-alias`, `child(alias)` und `dataTree()` (inkl. Trennung `{ state, children }` und `includeUnaliased: true/false`)
3. **`sipa-element-morphdom-spec.js` (Performance & Workaround-Modding-Schutz):**
   - Kind-Komponenten-Grenze: Parent-Re-Render zerstört kein Kind-DOM
   - Template-Owned Diffing: extern hinzugefügte Klassen, Attribute und Inline-Styles überleben Re-Renders, Template-eigene Änderungen greifen weiterhin
   - `data-ignore` (Subtree unverändert) und `data-keep` (injiziertes Element nicht gelöscht)
   - Listen-Reordering & Löschen über `id` und `data-key`
   - Render-Batching (`queueMicrotask`: N synchrone Updates → 1 Render), `{ sync: true }`, `await update()`, `renderPeriod: 'frame'` und `renderPeriod: 100` (Trailing-Edge + Cleanup bei Disconnect)
4. **`sipa-element-slots-spec.js` (Light-DOM-Slotting):**
   - Default-Slot und benannte Slots als Live-Nodes (Event-Listener bleiben erhalten)
   - Fallback-Inhalt bei fehlendem Slot-Input
   - Eigen-Re-Render des Slotting-Elements lässt Slot-Inhalt unberührt
   - Dynamisches Slot-Update vom Parent patcht gezielt nur den Slot-Inhalt
   - Verschachtelte Elemente mit eigenen Slots
5. **`sipa-checkbox-spec.js` (überarbeitet):**
   - Echtes DOM-Mounting, echte `click`-/`keydown`-Events statt direkter Aufrufe privater Methoden, Test des `.checked`-Verhaltens, ARIA-Synchronisation und `disabled`.

---

## 5. Umsetzungs-Roadmap

- [x] **Phase 1 — Fundament & Dependencies**
  - `eta@4.4.0` (exakt) und `morphdom@^2.7.8` in `package.json` aufgenommen und lokal in die Projekt-Templates, per Symlink in `src/playground/assets/lib/` sowie in `src/playground.html` und `index.html` (`desktop` & `mobile`) eingebunden.
  - Basis-CSS `slot { display: contents; }` in beiden Projekt-Templates (`app.scss`/`app.css`) und im Playground hinterlegt.
  - `sipa-element-test-stub.js` entfernt und in `spec/support/jasmine-browser.json` durch die echten Bundles ersetzt.
  - `bin/build.mjs` um `sipa-element.js` (nach `sipa-component.js`) und die Kopierregeln für `eta` & `morphdom` erweitert.
- [x] **Phase 2 — `SipaElement`-Core gemäß Spec**
  - `src/sipa/core/sipa-element.js` vollständig auf Basis von [01](./01-overview.md)–[04](./04-slots-and-lifecycle.md) implementiert (`static defaults` Deep-Clone + automatisches `observedAttributes`, Lazy-Eta + Template-Cache + `functionHeader`, Render-Batching/`'frame'`/Trailing-Edge-Throttle mit Cancel-Token, `prop(...)`-Token-Scope-Stack + Detached-`__sipaPendingProps`, Kind-Grenze, Template-Owned Diffing, `data-ignore`/`data-keep`/`data-key`/`id`, Light-DOM-Slots inkl. Strategie 3C, DOM-API, schrittweises `instance(el)`).
  - Minimale Kompatibilitätsanpassung in `src/playground/assets/elements/sipa-checkbox/sipa-checkbox.js` (`update`, `emit`, `super.disconnectedCallback()`).
  - Alle Kernmechanismen im echten Headless-Chrome-Browser verifiziert (Smoke-Suite `7/7`, `SipaCheckbox` `5/5`, `SipaEvents` `28/28`, `SipaComponent.instanceOfElement` `9/9`).
- [x] **Phase 3 — Tests**
  - Alle 5 Test-Suiten unter `spec/sipa/core/` umgesetzt (`sipa-element-spec.js`, `sipa-element-props-spec.js`, `sipa-element-morphdom-spec.js`, `sipa-element-slots-spec.js`, modernisiertes `sipa-checkbox-spec.js` mit echtem DOM-Mounting & echten Events) und im Headless Chrome grün (`SipaElement` `21/21`, `SipaCheckbox` `5/5`, `SipaEvents` `28/28`).
- [x] **Phase 4 — Demo-Elemente & Playground**
  - `SipaCheckbox` aufgeräumt (`static defaults` + `static extraAttributes`, totes `onInternalChange()` entfernt, doppelter `_syncFromAttributes()`-Aufruf beseitigt, `setAttribute`/`removeAttribute` statt `toggleAttribute` wegen OnsenUI-Polyfill, `.checked`-Getter/Setter + `value()`, CSS auf `sipa-checkbox` gescoped).
  - Playground-Beispiele unter `src/playground/assets/elements/` ergänzt und in `src/playground.html` & `src/views/pages/other/other.html` eingebunden: `UserProfile` + `EditableLabel`, `UserDashboard` + `UserCard` (`prop(...)`), dynamisches `ListElement` (`data-key`), `SipaPanel` (Slots) und `ModdingDemo` (Template-Owned Diffing, `data-ignore`, `data-keep`, dynamische Slot-Updates).
- [x] **Phase 5 — Doku & CLI**
  - `bin/doc.mjs` um `sipa-element.js` ergänzt, `doc/jsdoc/SipaElement.md` generiert und in `doc/developers.md` verlinkt.
  - CLI-Generator (`sipa g element` / `e`), `bin/cli/_index-manager.js` (`ELEMENT-JS`/`ELEMENT-CSS`, `assets/elements`), `lib/templates/assets/default/element/`, `ELEMENTS`-Sektionen in `index.html` und `assets/elements` in `sass_watch_paths` (`desktop` & `mobile`) hinzugefügt.

---

## 6. Getroffene Detail-Entscheidungen (finalisiert)

1. **Entscheidung 1A — `static defaults` für State-Defaults & automatische `observedAttributes`:**
   - Subklassen deklarieren `static defaults = { ... }` (kein Boilerplate-Constructor nötig; optional `constructor(initialData = {}) { super(initialData); ... }` für eigene Hilfsfelder).
   - Der `SipaElement`-Basiskonstruktor klont `this.constructor.defaults` pro Instanz tief (kein Shared-Reference-Bug bei Arrays/Objekten) und merged `initialData` darüber.
   - Ein geerbter `static get observedAttributes()`-Getter leitet daraus automatisch `kebab-case`- und `snake_case`-Attributnamen ab (+ optional `static extraAttributes` für native Attribute wie `disabled`).
2. **Entscheidung 2 — Schrittweises `instance(el)` für gemischte Verschachtelung:**
   - Die globale Funktion `instance(el)` in `sipa-element.js` prüft auf **jeder DOM-Ebene von innen nach außen** zuerst `el instanceof SipaElement` und dann `SipaComponent` (`sipa-id`), sodass selbst `SipaComponent` in `SipaElement` und umgekehrt korrekt aufgelöst werden.
   - In `bin/build.mjs` steht `sipa-element.js` daher explizit **hinter** `sipa-component.js`.
   - Performance-Overhead: vernachlässigbar (läuft nur bei User-Events, Nanosekunden-Bereich).
3. **Entscheidung 3C — `slot { display: contents; }` per Template-CSS + smartem Auto-Fallback:**
   - Die Regel wird regulär in den Projekt-Templates (`desktop` & `mobile` `app.scss`/`app.css`) und im Playground ausgeliefert (100 % CSP-konform).
   - Beim ersten Rendern eines `<slot>` prüft `SipaElement` per `getComputedStyle(slotEl).display` und injiziert `<style id="sipa-element-base-style">slot { display: contents; }</style>` nur dann einmalig in `document.head`, wenn die Regel noch fehlt (z. B. in Bestandsprojekten oder isolierten Unit-Tests).
