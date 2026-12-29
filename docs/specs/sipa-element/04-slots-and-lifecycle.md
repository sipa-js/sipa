# SipaElement — Slots, Lifecycle & DOM-API

> Zurück zur Übersicht: [01-overview.md](./01-overview.md) | Vorherige: [03-rendering-and-morphdom.md](./03-rendering-and-morphdom.md) | Weiter: [05-integration-and-roadmap.md](./05-integration-and-roadmap.md)

---

## 1. Light-DOM-Slotting

Da `SipaElement` im **Light DOM** arbeitet, stellt der Browser keinen nativen Shadow-DOM-`<slot>`-Mechanismus bereit. `SipaElement` bildet `<slot>`-Komposition deshalb leichtgewichtig mit **echten Live-DOM-Knoten** nach.

### CSS-Basis (Strategie 3C: Template-CSS + smarter Auto-Fallback)

```css
slot {
    display: contents;
}
```

Dadurch werden `<slot>`-Tags im Layout (Flexbox/Grid) nicht als eigene Box gerendert.

- **Regulär in Projekt-Templates & Playground:** Die Regel ist direkt in `app.scss` / `app.css` der Projekt-Templates (`desktop` & `mobile`) sowie in `src/playground/assets/style/app.css` enthalten (100 % CSP-konform, kein Inline-`<style>`).
- **Smarter Auto-Fallback:** Rendert `SipaElement` erstmals einen `<slot>`, prüft es per `getComputedStyle(slotEl).display`. Ist der Wert bereits `'contents'`, geschieht nichts. Andernfalls (z. B. in einem älteren Bestandsprojekt, Standalone-HTML oder Unit-Test ohne Basis-CSS) injiziert es einmalig `<style id="sipa-element-base-style">slot { display: contents; }</style>` in `document.head` (niedrigste Spezifität, also jederzeit im eigenen CSS überschreibbar).

### Verwendung im Template

```html
<!-- Nutzung in einer Page oder einem Parent-Element -->
<sipa-panel title="Einstellungen">
    <span slot="header">Profil von <%= it.username %></span>
    <p>Zähler: <%= it.count %></p>
    <sipa-checkbox checked onchange="instance(this).parent().onToggle(event)"></sipa-checkbox>
</sipa-panel>
```

```js
class SipaPanel extends SipaElement {
    static defaults = {
        title: '',
    };

    template() {
        return `
            <div class="panel">
                <div class="panel-header">
                    <h3><%= it.title %></h3>
                    <slot name="header">Default Header</slot>
                </div>
                <div class="panel-body">
                    <slot>Fallback-Inhalt</slot>
                </div>
            </div>
        `;
    }
}
SipaElement.define(SipaPanel);
```

### Technischer Ablauf

1. **Initiales Capturen (vor dem ersten Render in `connectedCallback()`):**
   Die ursprünglichen `this.childNodes` werden nach ihrem `slot`-Attribut gruppiert (unbenannte Knoten → `'default'`) und **als echte Live-DOM-Knoten** (kein `cloneNode(true)`!) zwischengespeichert — so bleiben Event-Listener, `<video>`-States und bereits erzeugte Kind-Instanzen erhalten.
2. **Einhängen nach dem ersten Render:**
   Für jedes **eigene** `<slot>`-Element (nur bis zur nächsten Kind-`SipaElement`-Grenze selektieren, damit Slots verschachtelter Kinder nicht verwechselt werden!) werden passende erfasste Knoten verschoben. Gibt es keine Knoten für einen Slot, bleibt sein Default-/Fallback-Inhalt stehen.
3. **Schutz bei Eigen-Re-Render des Slotting-Elements (`SipaPanel.update()`):**
   In `onBeforeElUpdated(fromEl, toEl)` erkennt `SipaElement`, wenn `fromEl` ein eigenes, befülltes `<slot>`-Element ist → **`return false`**. Der Slot-Inhalt wird nicht überschrieben.
4. **Dynamische Slot-Updates vom Parent:**
   Rendert der Parent von `<sipa-panel>` neu (z. B. `count` ändert sich von `1` auf `2`), gruppiert das Parent-`morphdom` innerhalb von `onBeforeElUpdated(fromEl, toEl)` die `toEl.childNodes` nach ihrem `slot`-Attribut und patcht gezielt jeden passenden eigenen `<slot>` in `fromEl` via:
   ```js
   morphdom(slotEl, slotWrapper, { childrenOnly: true, ...sharedHooks });
   ```
   Dadurch aktualisiert sich `<p>Zähler: 2</p>`, während `<div class="panel">` und `<sipa-checkbox>` unangetastet bleiben.

---

## 2. Lifecycle-Ablauf

```mermaid
flowchart TD
    A["constructor(initialData = {})"] --> B["connectedCallback()"]
    B --> C["Initial-Attribute & __sipaPendingProps / Registry-Props einlesen"]
    C --> D["Light-DOM childNodes nach slot gruppieren (nur beim 1. Mount)"]
    D --> E["Initiales _renderSync() mit Eta + morphdom"]
    E --> F{"Bereits initialisiert?"}
    F -- "Nein" --> G["Slots befüllen, _initialized = true, onInit()"]
    F -- "Ja (Re-Attach)" --> H["onConnect()"]
    G --> I["Aktiv im DOM"]
    H --> I
    I --> J["update(data) / setAttribute() / Parent-Prop-Update"]
    J --> K["Batching: Microtask / rAF / Throttle (oder sync: true)"]
    K --> L["onBeforeRender() -> morphdom -> onAfterRender()"]
    L --> I
    I --> M["disconnectedCallback()"]
    M --> N["Timer / rAF / Pending-Promises bereinigen"]
    N --> O["queueMicrotask: if (!this.isConnected) onDestroy()"]
```

### Details zu den Lifecycle-Hooks

- **`constructor(initialData = {})`:**
  Klont `this.constructor.defaults` tief (`structuredClone` / `_.cloneDeep`), merged `initialData` darüber nach `this.state` und initialisiert interne Flags (`_initialized`, `_destroyed`, Render-Scheduler). **Keine** DOM-Attribute oder `childNodes` im Constructor lesen/verändern.
- **`connectedCallback()`:**
  1. Prüft `this.__sipaPendingProps` sowie direkte `§sipa-prop:`-Attribute gegen die aktive `SipaElement`-Prop-Registry.
  2. Liest initiale skalare State-Attribute (inkl. Typ-Inferenz) ein.
  3. Beim allerersten Mount (`!this._initialized`): sichert `this.childNodes` für Slots, führt das erste Rendering aus, setzt Slots ein, setzt `_initialized = true` und ruft `onInit()` auf.
  4. Bei späterem Wiedereinhängen (z. B. nach DOM-Move): ruft optional `onConnect()` auf.
- **`attributeChangedCallback(name, oldValue, newValue)`:**
  Synchronisiert externe `setAttribute()`- / `removeAttribute()`-Aufrufe in `this.state` (mit Typ-Inferenz und Gleichheitsprüfung `Object.is`, um überflüssige Re-Renders zu vermeiden). Die beobachteten Attribute werden automatisch vom geerbten `static get observedAttributes()`-Getter aus `static defaults` (sowohl `kebab-case` als auch `snake_case`) plus optional `static extraAttributes` (z. B. `['disabled']`) erzeugt.
- **`onBeforeRender()` / `onAfterRender()`:**
  Optionale Hooks direkt vor und nach jedem `morphdom`-Durchlauf (z. B. für Messungen oder Integration externer Bibliotheken).
- **`disconnectedCallback()`:**
  Bricht laufende Render-Timer/`requestAnimationFrame`-Callbacks sofort ab. Erst nach einem `queueMicrotask` wird geprüft `if (!this.isConnected)` — nur dann gilt das Element als wirklich entfernt und ruft `onDestroy()` auf. Bloße DOM-Verschiebungen (`parentA.appendChild(el)`) lösen **kein** fälschliches `onDestroy()` aus.

---

## 3. DOM-basierte Hilfsmethoden-API

### Übersicht

| Methode | Art | Beschreibung |
|---|---|---|
| `update(data, options)` | Instanz | Merged `data` in `this.state` (bei `reset: true` ersetzen) und plant Render (`{ sync, reset, render }`). Gibt ein `Promise` zurück. |
| `render()` | Instanz | Führt ein sofortiges synchrones Rendering aus. |
| `emit(name, detail, options)` | Instanz | Dispatcht ein `CustomEvent` (`bubbles: true` Default). |
| `show()` / `hide()` | Instanz | Steuert Sichtbarkeit über natives `this.hidden`. |
| `isHidden()` / `isVisible()` | Instanz | Liest den Sichtbarkeitsstatus (`this.hidden`). |
| `addClass(names)` / `removeClass(names)` / `hasClass(names)` | Instanz | Dünne Wrapper um `this.classList` (mit Leerzeichen getrennte Klassennamen wie in `SipaComponent`). Über Template-Owned Diffing bleiben manuell gesetzte Klassen beim Re-Render erhalten. |
| `parent()` | Instanz | Liefert das nächste übergeordnete `SipaElement` im DOM (oder `undefined`). |
| `parentTop(targetClass?)` | Instanz | Liefert das oberste `SipaElement` im DOM (oder das nächste passende Element einer Klasse). |
| `child(alias)` | Instanz | Liefert das erste direkte Kind-`SipaElement` mit `data-alias="<alias>"`. |
| `childElements()` | Instanz | Liefert ein Array aller direkten Kind-`SipaElement`s (rekursiver DOM-Walk bis zur nächsten `SipaElement`-Grenze). |
| `alias()` | Instanz | Gibt `this.getAttribute('data-alias') || undefined` zurück. |
| `slots()` | Instanz | Gibt ein Objekt `{ [slotName]: slotElement }` aller eigenen `<slot>`-Elemente zurück. |
| `dataTree(options)` | Instanz | Live-Snapshot `{ state, children }` aus dem DOM (`{ includeUnaliased = false }`). |
| `cloneData()` | Instanz | Tiefgekopierter Snapshot von `this.state` (`structuredClone` bzw. `_.cloneDeep`). |
| `value()` | Instanz | Von Subklassen überschreibbare Wert-Repräsentation (Default: `undefined` bzw. `this.state.value`). |
| `appendTo(target)` | Instanz | Hängt `this` an das Ziel (`Selector` oder `Element`) an und gibt `this` zurück. |
| `prependTo(target)` | Instanz | Hängt `this` an den Anfang des Ziels an und gibt `this` zurück. |
| `replace(target)` | Instanz | Ersetzt das Ziel (`Selector` oder `Element`) durch `this` und gibt `this` zurück. |
| `destroy()` | Instanz | Markiert die Instanz, ruft `onDestroy()` (falls nicht ohnehin durch Disconnect) und entfernt sie über `this.remove()`. |
| `SipaElement.define(cls, tagName?)` | Statisch | Registriert die Subklasse idempotent über `customElements.define`. |
| `SipaElement.tagName()` | Statisch | Liefert den Dash-Case-Tag-Namen (`LuckyCase.toDashCase(this.name)`). |
| `SipaElement.instanceOfElement(el)` | Statisch | Sucht ab `el` aufwärts das nächste Element dieser Klasse (bzw. beliebiges `SipaElement`). |
| `instance(el)` | Global | Shortcut-Funktion für Templates (siehe [02-data-flow-and-props.md](./02-data-flow-and-props.md)). |

### DOM-Walker für `childElements()`

`childElements()` pflegt kein Cache-Array, sondern traversiert direkt den echten DOM-Baum:

```js
childElements() {
    const result = [];
    const walk = (node) => {
        for (const el of node.children) {
            if (el instanceof SipaElement) {
                result.push(el);
                // Stopp: nicht in Enkel hineinabsteigen!
            } else {
                walk(el); // in normale Container (<div>, <slot>, ...) hineinschauen
            }
        }
    };
    walk(this);
    return result;
}
```

### Geschützte native `HTMLElement`-Properties & Methoden

Da `SipaElement` von `HTMLElement` erbt, dürfen die folgenden nativen APIs **nicht überschrieben** werden:

| Native `HTMLElement`-API | Native Bedeutung | `SipaElement`-Alternative |
|---|---|---|
| `children` | `HTMLCollection` aller direkten Kind-Elemente | **`childElements()`** |
| `append(...nodes)` | Hängt Nodes **in** `this` ein | **`appendTo(target)`** |
| `prepend(...nodes)` | Hängt Nodes an den Anfang **in** `this` | **`prependTo(target)`** |
| `replaceWith(...nodes)` | Ersetzt `this` durch übergebene Nodes | **`replace(target)`** |
| `remove()` | Entfernt `this` aus dem DOM | Weiterhin nativ (von `destroy()` genutzt) |
| `hidden`, `classList`, `dataset`, `style`, `id`, `slot` | Native Element-Eigenschaften | Direkt nativ nutzen (unverändert lassen) |
