# SipaElement — Rendering, Batching & morphdom

> Zurück zur Übersicht: [01-overview.md](./01-overview.md) | Vorherige: [02-data-flow-and-props.md](./02-data-flow-and-props.md) | Weiter: [04-slots-and-lifecycle.md](./04-slots-and-lifecycle.md)

---

## 1. Eta-Konfiguration & Template-Caching

Im frühen PoC wurde `new eta.Eta()` auf Top-Level ausgeführt (crasht mit `ReferenceError`, falls `eta` noch nicht geladen ist) und jedes Template pro Instanz neu kompiliert.

### Ziel-Design

- **Lazy-Initialisierung:** Die gemeinsame `Eta`-Instanz wird erst beim ersten Rendern erstellt (über einen statischen Getter `SipaElement._getEta()`).
- **Konfiguration:**
  ```js
  new window.eta.Eta({
      useWith: false, // explizites `it.*`, schneller & kein `with`-Magic
      functionHeader: 'const prop = SipaElement._registerProp;',
  });
  ```
- **Caching pro Subklasse:** Kompilierte Template-Funktionen werden einmalig pro Konstruktor in einer `WeakMap<Function, Function>` gecacht (`this.constructor`), nicht pro Element-Instanz.
- **Sicherheit:** `functionHeader` enthält ausschließlich statischen Framework-Code (niemals User-Input).

---

## 2. Render-Batching & Throttling (`update()`, `render()`, `renderPeriod`)

### API

```js
// Gibt ein Promise zurück, das auflöst, sobald der geplante Render abgeschlossen ist
this.update(data = {}, options = {});
// options: { sync = false, reset = false, render = true }

// Erzwingt sofortiges synchrones Rendering (z. B. nach { render: false })
this.render();
```

### Warum `{ sync: true }` / `await this.update(...)` existiert

Durch asynchrones Batching wird das DOM erst **nach** dem aktuellen Call-Stack aktualisiert:

```js
// Problemfall ohne sync:
enterEditMode() {
    this.update({ editing: true });
    const input = this.querySelector('input'); // <-- wäre hier noch `null`!
    input.focus();
}

// Lösung 1: synchron erzwingen
enterEditMode() {
    this.update({ editing: true }, { sync: true });
    this.querySelector('input').focus();
}

// Lösung 2: mit async/await
async enterEditMode() {
    await this.update({ editing: true });
    this.querySelector('input').focus();
}
```

Alternativ kann nach `update()` auch direkt `this.render()` aufgerufen werden, um sofort synchron zu patchen.

### Die 3 Modi von `renderPeriod`

Jede Subklasse (oder Instanz) kann `renderPeriod` konfigurieren:

```js
class LiveTicker extends SipaElement {
    static renderPeriod = 100; // oder 'frame' oder 0 (Default)
}
```

| Wert | Strategie | Synchrone 100.000×-Schleife | Async Event-Sturm (1.000×/s) | Hintergrund-Tab | Latenz bei Klick |
|---|---|---|---|---|---|
| `0` *(Default)* | `queueMicrotask` | **1 Render** | 1.000 Renders/s | Aktiv (test-deterministisch) | ~0 ms |
| `'frame'` | `requestAnimationFrame` | **1 Render** | **Max. 60 Renders/s** (~16 ms) | Pausiert (0 % CPU) | ≤ 16 ms |
| `<ms>` *(z. B. `100`)* | Safe Trailing-Edge Throttle | **1 Render** (vorgeschalteter Microtask verhindert Früh-Render!) | **Max. 10 Renders/s** | Aktiv | 0–100 ms |

### Sicherheitsgarantien beim Trailing-Edge-Throttle (`<ms>`)

- **Kein verlorener State:** Geht während einer aktiven Cooldown-Phase ein weiteres `update()` ein, wird ein Trailing-Timer geplant, der am Ende der Periode garantiert den neuesten `this.state` rendert.
- **Vorgeschalteter Microtask:** Eine synchrone Schleife (`for (let i = 0; i < 100000; i++) el.update({ i })`) sammelt erst alle synchronen Updates und rendert nicht schon bei `i = 0`.
- **Sauberes Cleanup:** In `disconnectedCallback()` werden offene `setTimeout`- bzw. `cancelAnimationFrame`-Handles abgebrochen und ausstehende Promises aufgelöst, um Memory-Leaks und Renders auf entfernten Knoten zu verhindern.

---

## 3. Kind-Komponenten-Grenze in `morphdom`

Im **Light DOM** liegt eine zentrale Falle: Im Template eines Parents steht `<todo-item label="A"></todo-item>` **ohne Innenleben**. Im echten DOM hat `<todo-item>` aber bereits sein eigenes gerendertes Innenleben (`<sipa-checkbox>`, `<span>`, `<button>`).

Ein naives `morphdom(this, ...)` im Parent würde das leere Tag aus dem Template als Zielzustand nehmen und das gesamte Innenleben des Kindes löschen.

### Lösung in `onBeforeElUpdated(fromEl, toEl)`

Sobald `fromEl !== this && fromEl instanceof SipaElement`:

1. **Attribute & `prop(...)` synchronisieren:**
   - Skalare Attribute von `toEl` auf `fromEl` übertragen (und entfernte Template-Owned-Attribute bereinigen).
   - `prop(...)`-Tokens aus `toEl` auflösen, vom Attribut entfernen und per Referenzvergleich (`Object.is`) in `fromEl.state` übernehmen.
   - Hat sich mindestens ein State-Wert geändert, plant `fromEl` selbst sein Update (kein doppelter Render bei identischen Werten).
2. **Slot-Inhalte patchen (falls vorhanden):**
   - Hat `toEl` Kind-Knoten für Slots, werden diese gezielt in die jeweiligen eigenen `<slot>`-Container von `fromEl` gemorpht (Details in [04-slots-and-lifecycle.md](./04-slots-and-lifecycle.md)).
3. **`return false` zurückgeben:**
   - Das Parent-`morphdom` betritt den Subtree von `fromEl` niemals.

So behält jedes `SipaElement` die alleinige Hoheit über seinen eigenen DOM-Subtree.

---

## 4. Workaround-Modding-Schutz (3-Schichten-Modell)

Ein zentrales Ziel von `SipaElement` ist es, temporäre manuelle DOM-Manipulationen („Workaround-Modding on top“, z. B. durch Hotfixes, jQuery oder 3rd-Party-Plugins) über Re-Renders hinweg zu erhalten.

### Schicht 1: Automatisch — Template-Owned Diffing

`SipaElement` merkt sich pro vom Template erzeugtem/gepatchtem Element in einer `WeakMap<Element, TemplateSnapshot>`, welche Klassen, Attribute und Inline-Style-Properties beim **letzten Render vom Template selbst** gesetzt wurden:

```js
// TemplateSnapshot:
// {
//     classes: Set<string>,
//     attrs: Set<string>,
//     styles: Map<string, string>, // propertyName -> zuletzt vom Template gesetzter Wert
// }
```

#### Ablauf in `onBeforeElUpdated(fromEl, toEl)`

1. **Klassen:** Jede Klasse auf `fromEl`, die **nicht** in `prevSnapshot.classes` steht, wurde extern/per Workaround ergänzt → sie wird auf `toEl` übertragen, bevor `morphdom` vergleicht.
   - Beispiel:
     - Letztes Template: `class="label"` (`prevSnapshot.classes = { 'label' }`)
     - Workaround im DOM: `el.classList.add('temp-highlight')` → `class="label temp-highlight"`
     - Neues Template: `class="label is-done"`
     - Ergebnis im DOM: `class="label is-done temp-highlight"` (Template-Steuerung greift, Workaround überlebt!)
2. **Attribute:** Jedes Attribut auf `fromEl`, das **nicht** in `prevSnapshot.attrs` steht und nicht im neuen `toEl` vorkommt, bleibt auf `toEl` erhalten.
3. **Inline-Styles:** Jede CSS-Property auf `fromEl.style`, die nicht vom Template gesteuert wurde (oder entfernt werden müsste, weil sie neu hinzugefügt wurde), wird auf `toEl.style` übernommen.
4. Nach dem Vergleich wird `snapshotMap.set(fromEl, nextSnapshot)` aktualisiert.

### Schicht 2: Explizite Opt-out-Attribute (Standard-HTML `data-*`)

Für ganze DOM-Subtrees oder nachträglich eingehängte Fremdelemente:

- **`data-ignore` (Subtree schützen):**
  `onBeforeElUpdated(fromEl, toEl)` gibt sofort `false` zurück. Ideal für `<video>`, Charts, Maps, Editoren oder manuell umgebaute Container.
  ```html
  <div class="chart-wrapper" data-ignore></div>
  ```
- **`data-keep` (injiziertes Element vor dem Löschen schützen):**
  `onBeforeNodeDiscarded(node)` gibt `false` zurück, wenn `node.hasAttribute?.('data-keep')`.
  ```js
  const badge = document.createElement('span');
  badge.setAttribute('data-keep', '');
  badge.textContent = 'TEMP MOD';
  myElement.appendChild(badge);
  ```

### Schicht 3: Listen-Stabilität (`id` & `data-key`)

In `morphdom` wird `getNodeKey` konfiguriert:

```js
getNodeKey: (node) => {
    if (node.nodeType !== Node.ELEMENT_NODE) return undefined;
    return node.getAttribute('data-key') || node.id || undefined;
}
```

#### Beispiel: Dynamische Liste ohne `sipa-list`

```js
template() {
    return `
        <div class="list">
            <% it.items.forEach((item) => { %>
                <todo-item
                    data-key="item-<%= item.id %>"
                    item-id="<%= item.id %>"
                    label="<%= item.label %>"
                    <%= item.done ? 'done' : '' %>
                    onchange="instance(this).parent().onItemChange(event)">
                </todo-item>
            <% }) %>
        </div>
    `;
}
```

Werden Einträge umsortiert, vorne eingefügt oder gelöscht, ordnet `morphdom` die bestehenden `<todo-item>`-DOM-Knoten anhand von `data-key` (bzw. nativer `id`) wieder zu, statt sie unnötig neu zu erzeugen. Temporäre DOM-Mods und Fokus innerhalb der übrigen Einträge bleiben vollständig erhalten.
