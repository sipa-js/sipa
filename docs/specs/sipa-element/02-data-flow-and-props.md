# SipaElement — Datenfluss, Attribute, Props & Events

> Zurück zur Übersicht: [01-overview.md](./01-overview.md) | Weiter: [03-rendering-and-morphdom.md](./03-rendering-and-morphdom.md)

---

## 1. Kernprinzip: „Data Down, Events Up“

Bei `SipaComponent` waren Eltern- und Kind-Daten über `_synchronizeDataToParent()` ↔ `_synchronizeDataToChildren()` bidirektional gekoppelt. Bei verschachtelten oder dynamischen Komponenten (Listen, `if/else`, `destroy()`) konnten DOM, `_meta.sipa.children` und `_data` auseinanderlaufen.

`SipaElement` trennt die Richtungen strikt:

- **Top-Down (Parent → Child):** Der Parent hält den fachlichen Zustand in `this.state` und reicht Werte explizit über sein `template()` an Kinder weiter (skalare Attribute oder `prop(...)`-Referenzen).
- **Bottom-Up (Child → Parent):** Das Kind mutiert niemals den State des Parents. Es meldet Änderungen per `this.emit(eventName, detail)` als normales DOM-`CustomEvent`.
- **On-Demand-Inspektion:** Wenn Kinder eigenen lokalen State verwalten, kann der Parent jederzeit live über `this.dataTree()` einen Snapshot aus dem DOM lesen.

---

## 2. State & Defaults (`static defaults`)

Jede Subklasse definiert ihre Anfangswerte und Typen deklarativ über **`static defaults`** — ein eigener `constructor()` ist im Normalfall **nicht** mehr nötig:

```js
class CounterBadge extends SipaElement {
    static defaults = {
        label: 'Anzahl',   // String
        count: 0,          // Number
        active: false,     // Boolean
        config: null,      // Object / Array (statisches JSON oder prop(...))
    };
}
```

### Wichtige Eigenschaften

- **Automatischer Deep-Clone im Basiskonstruktor:** `SipaElement`'s `constructor(initialData = {})` klont `this.constructor.defaults` pro Instanz tief (`structuredClone` / `_.cloneDeep`) und merged `initialData` darüber. Zwei Instanzen teilen sich niemals versehentlich dasselbe Array oder Objekt (kein Shared-Reference-Bug).
- **Programmatische Instanziierung:** `new CounterBadge({ label: 'Treffer', count: 3 })` funktioniert direkt. Der Default-Parameter `initialData = {}` bleibt Pflicht, da der Browser beim HTML-Parsing den Konstruktor ohne Argumente aufruft.
- **Optionale eigene Constructor-Logik:** Wenn eine Subklasse interne Hilfsfelder braucht, ruft sie einfach `super(initialData)` auf (`constructor(initialData = {}) { super(initialData); this._temp = ''; }`).
- **Automatische `observedAttributes`-Ableitung:** Ein geerbter `static get observedAttributes()`-Getter leitet aus `static defaults` automatisch sowohl `kebab-case`- als auch `snake_case`-Attributnamen ab (z. B. `first-name` und `first_name` für `first_name`). Externe `setAttribute()`-Aufrufe und Live-Änderungen in den DevTools funktionieren damit ohne doppelte Pflege. Für zusätzliche native Attribute (wie `disabled` bei `SipaCheckbox`) kann optional `static extraAttributes = ['disabled']` angegeben werden.
- **Kein DOM-Zugriff im Constructor:** Gemäß Web-Components-Spezifikation werden Attribute, `childNodes` und das erste Rendering erst in `connectedCallback()` gelesen bzw. ausgeführt (siehe [04-slots-and-lifecycle.md](./04-slots-and-lifecycle.md)).
- **Typ-Quelle:** Der Datentyp jedes Default-Wertes in `static defaults` steuert die automatische Konvertierung deklarativer HTML-Attribute (z. B. `count="5"` → `5`, `label="01234"` → `'01234'`). Dynamische Keys außerhalb von `static defaults` können jederzeit über `this.update({ temp_flag: true })` gesetzt werden.

---

## 3. Die 3 Attribut-Kategorien (ohne `attr-`-Präfix)

Da bei Custom Elements das Tag selbst im DOM verbleibt, unterscheiden wir klar zwischen nativen HTML-Attributen, kleinen skalaren State-Attributen und großen Objekten/Referenzen:

### Kategorie 1: Native HTML-Attribute

Standard-Attribute bleiben **ohne `attr-`-Präfix** unverändert im DOM und werden **nicht** in `this.state` gezogen:

- `id`, `class`, `style`, `slot`, `hidden`, `disabled`, `title`, `tabindex`, `role`
- Alle `aria-*`-Attribute
- Alle `on*`-Event-Attribute (`onclick`, `onchange`, `oninput`, …)
- Interne/Standard-`data-*`-Attribute (`data-alias`, `data-key`, `data-ignore`, `data-keep`, benutzerdefinierte `data-*`)

> Hinweis: Will eine Komponente gezielt auf `disabled` reagieren (z. B. `SipaCheckbox`), beobachtet sie es explizit über `observedAttributes` / Attribut-Abfrage `this.hasAttribute('disabled')`.

### Kategorie 2: Skalare State-Attribute

Kleine primitive Werte können ganz normal als HTML-Attribut geschrieben werden — **ohne `eval()`**, **ohne XSS-Risiko** und **ohne doppelte Anführungszeichen** wie `label="'Hallo'"`:

```html
<user-profile first-name="Max" last-name="Mustermann" age="32" active></user-profile>
```

#### Namens-Mapping (`kebab-case` & `snake_case`)

Attribute werden flexibel auf vorhandene `state`-Keys gemappt (via `LuckyCase`):

- `first-name="Max"` → `state.first_name` (falls `first_name` in den Defaults existiert)
- `first_name="Max"` → `state.first_name`
- `firstName` → `state.firstName` (wenn ein CamelCase-Key in den Defaults steht)

#### Automatische Typ-Inferenz anhand des Default-Wertes

| Default in `this.state` | HTML-Attribut | Ergebnis in `this.state` |
|---|---|---|
| `String` (z. B. `''`) | `zip="01234"` | `'01234'` (bleibt String!) |
| `Number` (z. B. `0`) | `count="5"` | `5` (Number; bei `NaN` Fallback auf Default) |
| `Boolean` (z. B. `false`) | `done` oder `done=""` | `true` |
| `Boolean` (z. B. `false`) | `done="false"` | `false` |
| `Boolean` (z. B. `true`) | Attribut fehlt | `false` (wenn entfernt) bzw. Default bei Initialisierung |
| `BigInt` (z. B. `0n`) | `big-id="9007199254740993"` | `9007199254740993n` |
| `Object` / `Array` / `null` | `config='{"a":123}'` | `{ a: 123 }` via `JSON.parse()` (optional direkt vom DOM entfernt) |
| Unbekannt / kein Default | `foo="bar"` | `'bar'` (nur wenn explizit in `observedAttributes` / `defaults`) |

Skalare State-Attribute bleiben bewusst im DOM sichtbar — ideal für CSS-Selektoren wie `sipa-checkbox[checked]` und einfaches Debugging in den DevTools.

### Kategorie 3: Komplexe Objekte, Arrays & Referenzen via `prop(...)`

Große Objekte, Arrays, `Date`-Instanzen oder Callbacks werden **niemals** als JSON in das DOM serialisiert. Stattdessen stellt `SipaElement` in Eta-Templates die Hilfsfunktion **`prop(value)`** bereit (über Eta's `functionHeader: 'const prop = SipaElement._registerProp;'`, ohne `window`-Verschmutzung und ohne Konflikt mit Eta's internem `this`).

#### Funktionsweise

1. Während `this._render()` ruft das Parent-Template `prop(value)` auf.
2. `SipaElement._registerProp(value)` speichert die echte JS-Referenz in einer kurzlebigen statischen Registry-`Map` unter einem winzigen Token-String (z. B. `§sipa-prop:1`) und gibt dieses Token zurück.
3. Im erzeugten Zwischen-HTML steht lediglich `user="§sipa-prop:1"`.
4. Während des `morphdom`-Laufs wird das Token sofort erkannt, aufgelöst und das Token-Attribut umgehend **vom DOM entfernt**:
   - **Bestehendes Kind-`SipaElement` (`onBeforeElUpdated`):** Das Token wird aufgelöst und per Referenzvergleich (`Object.is(child.state[key], nextVal)`) direkt in das Kind übergeben.
   - **Neu eingefügtes Element (`onNodeAdded` / `connectedCallback`):** Weil Custom Elements synchron während `appendChild`/`insertBefore` aufgewertet werden können, prüft `connectedCallback()` sowohl `el.__sipaPendingProps` (falls der Node noch nicht geupgradet war) als auch direkte `§sipa-prop:`-Attribute gegen die aktive Registry.
5. Im `finally`-Block unmittelbar nach dem `morphdom`-Durchlauf wird die statische Registry-`Map` vollständig geleert — kein Memory-Leak.

**Vorteile:**

- Keine riesigen JSON-Strings im DOM-Inspector
- Keine `JSON.stringify`/`JSON.parse`-Kosten pro Render
- Echte JS-Objektidentität (`===`-Check in `O(1)`)
- Kein `eval()`, null XSS-Risiko

---

## 4. Vollständige End-to-End-Beispiele

### Beispiel A: Parent → Child mit `prop(...)` (`UserDashboard` + `UserCard`)

```js
class UserDashboard extends SipaElement {
    static defaults = {
        // Diese beiden Properties gehören dem Parent (UserDashboard)
        users: [
            { id: 1, name: 'Anna', roles: ['admin', 'editor'] },
            { id: 2, name: 'Ben', roles: ['viewer'] },
        ],
        allTags: ['vip', 'beta', 'internal'],
    };

    template() {
        // Hier drin ist `it` === this.state von UserDashboard!
        // `it.users` und `it.allTags` stammen also aus dem State des Parents.
        return `
            <h2>Team (<%= it.users.length %>)</h2>

            <% it.users.forEach((user) => { %>
                <!-- `user` ist die Schleifenvariable aus it.users -->
                <!-- `it.allTags` kommt direkt aus dem State des Parents -->
                <user-card
                    data-key="user-<%= user.id %>"
                    title="Mitglied"
                    user="<%= prop(user) %>"
                    tags="<%= prop(it.allTags) %>">
                </user-card>
            <% }) %>
        `;
    }
}
SipaElement.define(UserDashboard);
```

```js
class UserCard extends SipaElement {
    static defaults = {
        // Die Attributnamen vom Parent-Tag mappen auf die State-Keys des Kindes:
        title: '',    // empfängt title="Mitglied" (skalarer String, bleibt im DOM)
        user: null,   // empfängt user="<%= prop(user) %>" (echtes JS-Objekt)
        tags: [],     // empfängt tags="<%= prop(it.allTags) %>" (echtes JS-Array)
    };

    template() {
        // Hier drin ist `it` === this.state von UserCard!
        return `
            <div class="card">
                <small><%= it.title %></small>
                <h3><%= it.user?.name %></h3>
                <span>Rollen: <%= it.user?.roles.join(', ') %></span>
                <span>Tags verfügbar: <%= it.tags.length %></span>
            </div>
        `;
    }
}
SipaElement.define(UserCard);
```

Resultierendes DOM nach dem Rendern (keine Objekte im HTML):

```html
<user-dashboard>
    <h2>Team (2)</h2>
    <user-card data-key="user-1" title="Mitglied">
        <div class="card">...</div>
    </user-card>
    <user-card data-key="user-2" title="Mitglied">
        <div class="card">...</div>
    </user-card>
</user-dashboard>
```

*(Bei programmatischer Erstellung — `new UserCard({ title: 'Gast', user, tags })` — werden die Werte direkt über den Konstruktor in `this.state` übergeben.)*

---

### Beispiel B: Deklarativer Aufbau, Top-Down-Update & Bottom-Up-Event (`UserProfile` + `EditableLabel`)

Deklarative Verwendung im HTML:

```html
<user-profile first-name="Max" last-name="Mustermann"></user-profile>
```

```js
class UserProfile extends SipaElement {
    static defaults = {
        first_name: '',
        last_name: '',
    };

    onFirstNameChange(e) {
        this.update({ first_name: e.detail.text });
        this.emit('change', { ...this.state });
    }

    onLastNameChange(e) {
        this.update({ last_name: e.detail.text });
        this.emit('change', { ...this.state });
    }

    template() {
        return `
            <div class="profile">
                <label>Vorname:</label>
                <editable-label
                    data-alias="first_name"
                    text="<%= it.first_name %>"
                    onchange="instance(this).parent().onFirstNameChange(event)">
                </editable-label>

                <label>Nachname:</label>
                <editable-label
                    data-alias="last_name"
                    text="<%= it.last_name %>"
                    onchange="instance(this).parent().onLastNameChange(event)">
                </editable-label>
            </div>
        `;
    }
}
SipaElement.define(UserProfile);
```

```js
class EditableLabel extends SipaElement {
    static defaults = {
        text: '',
        editing: false,
    };

    enterEditMode() {
        this.update({ editing: true }, { sync: true });
        this.querySelector('input')?.focus();
    }

    save(newText) {
        this.update({ text: newText, editing: false });
        this.emit('change', { text: newText });
    }

    template() {
        return `
            <% if (it.editing) { %>
                <input
                    type="text"
                    value="<%= it.text %>"
                    onkeydown="if (event.key === 'Enter') instance(this).save(this.value)">
            <% } else { %>
                <span onclick="instance(this).enterEditMode()"><%= it.text %></span>
            <% } %>
        `;
    }
}
SipaElement.define(EditableLabel);
```

#### Ablauf in allen 4 Situationen

1. **Initiales Laden:** `UserProfile` liest `first-name` & `last-name` in `this.state` und rendert zwei `<editable-label>`-Elemente mit `text="Max"` und `text="Mustermann"`.
2. **Top-Down-Update:** `profile.update({ first_name: 'Erika' })` → `morphdom` ändert nur beim ersten `<editable-label>` das Attribut `text` von `"Max"` auf `"Erika"`. Das zweite `<editable-label>` bleibt vollständig unberührt.
3. **Bottom-Up-Event & Loop-Freiheit:** Der Nutzer speichert `"Erika"` im Kind → Kind setzt `state.text = 'Erika'` und ruft `this.emit('change', { text: 'Erika' })` → Parent aktualisiert `state.first_name = 'Erika'` und patcht `text="Erika"` zurück → Kind prüft `Object.is(this.state.text, 'Erika') === true` und **unterlässt jedes doppelte Re-Render**.
4. **Imperative Aktion (optional über `data-alias`):** `profile.child('first_name').enterEditMode()` fokussiert direkt das Vorname-Feld.

---

## 5. Events & `instance(this)`

### `instance(el)` — immer Copy&Paste-sicher (und rückwärtskompatibel)

Weil der DOM-Knoten selbst die Instanz ist, schrumpft `instance(el)` auf wenige Zeilen. Während der Übergangsphase prüft `instance(el)` **auf jeder DOM-Ebene schrittweise von innen nach außen** sowohl `SipaElement` als auch `SipaComponent`:

```js
function instance(el, options = { console_error_if_not_found: true }) {
    let current = el;
    while (current) {
        if (current instanceof SipaElement) {
            return current;
        }
        if (typeof SipaComponent !== 'undefined' && current.getAttribute?.('sipa-id') !== null) {
            return SipaComponent.instanceOfElement(current, options);
        }
        current = current.parentElement;
    }
    return undefined;
}
```

#### Warum schrittweise pro Ebene?

So funktionieren selbst **gemischte, ineinander verschachtelte** Komponentenbäume korrekt:

```html
<!-- Fall 1: Neues SipaElement in alter SipaComponent -->
<panel-component sipa-id="1">
    <button onclick="instance(this).closePanel()">Panel zu</button>      <!-- -> PanelComponent -->
    <editable-label text="Titel">
        <span onclick="instance(this).enterEditMode()">Titel</span>        <!-- -> EditableLabel -->
    </editable-label>
</panel-component>

<!-- Fall 2: Alte SipaComponent in neuem SipaElement -->
<user-dashboard>
    <button onclick="instance(this).reload()">Reload</button>              <!-- -> UserDashboard -->
    <list-component sipa-id="2">
        <button onclick="instance(this).addItem()">Alt-Item</button>       <!-- -> ListComponent -->
    </list-component>
</user-dashboard>
```

> **Performance-Hinweis:** `instance(this)` läuft ausschließlich bei Benutzer-Events (nicht in Render-Schleifen). Der Walk über wenige DOM-Ebenen liegt im Nanosekunden-Bereich (~50–100 ns) und hat gegenüber der Frame-Budget-Grenze (16 ms) praktisch **keinen messbaren Overhead**.

- Funktioniert **sowohl auf dem Host selbst** (`<my-el onclick="instance(this).run()">`) **als auch auf beliebigen Kind-HTML-Knoten** (`<button onclick="instance(this).run()">`).
- **Wichtig bei Events direkt auf einem Kind-`SipaElement` im Parent-Template:**
  ```html
  <!-- `this` ist <sipa-checkbox> -> instance(this) ist SipaCheckbox -> .parent() ist der Parent -->
  <sipa-checkbox onchange="instance(this).parent().onCheck(event)"></sipa-checkbox>
  ```

### `this.emit(name, detail, options)`

```js
emit(name, detail = undefined, options = {}) {
    const event = new CustomEvent(name, {
        detail,
        bubbles: options.bubbles ?? true,
        cancelable: options.cancelable ?? false,
        composed: options.composed ?? false,
    });
    this.dispatchEvent(event);
    return event;
}
```

- **Standard-Event-Namen** wie `change`, `input`, `click`, `toggle`, `close`, `cancel` lösen **nativ** HTML-Event-Attribute (`onchange="..."`, `oninput="..."`, …) aus.
- **Frei erfundene Event-Namen** (z. B. `item-selected`, `after-save`) kennen kein natives HTML-Attribut und werden klassisch in `onInit()` per `this.addEventListener('item-selected', ...)` abonniert (und bei Bedarf in `onDestroy()` entfernt).

---

## 6. Optionales `data-alias` & On-Demand `dataTree()`

### Wann `data-alias` gesetzt wird

`data-alias` ist **rein optional** (kein `MissingSipaAliasError` mehr). Es wird nur gesetzt für:

1. **Bequemen direkten Zugriff vom Parent:** `this.child('first_name')` (sucht nur bis zur nächsten `SipaElement`-Grenze, nicht in Enkel hinein).
2. **Einen sprechenden Key in `dataTree()`.**

*(Für dynamische Listen in Schleifen werden statt `data-alias` native `id`- oder `data-key`-Attribute genutzt — siehe [03-rendering-and-morphdom.md](./03-rendering-and-morphdom.md).)*

### `this.dataTree({ includeUnaliased = false } = {})`

`dataTree()` liest den aktuellen Zustand **live aus dem DOM** und trennt eigenen `state` strikt von `children`, um Namenskollisionen (wie `first_name` im `UserProfile`-Beispiel) auszuschließen:

```js
profile.dataTree();
// => {
//     state: { first_name: 'Max', last_name: 'Mustermann' },
//     children: {
//         first_name: { state: { text: 'Max', editing: false }, children: {} },
//         last_name:  { state: { text: 'Mustermann', editing: false }, children: {} },
//     }
// }
```

- **`includeUnaliased: false` (Default):** Reine UI-Unterelemente ohne `data-alias` (z. B. `<sipa-icon>`, `<info-badge>`) bleiben draußen und verrauschen den Baum nicht.
- **`includeUnaliased: true`:** Alle direkten Kind-`SipaElement`s werden aufgenommen — unaliaste Kinder erhalten einen deterministischen Fallback-Key (`<tag-name>#<index>`, z. B. `info-badge#0`).
- Da nichts zwischengespeichert oder zurückgesynct wird, spiegelt `dataTree()` auch nach `if/else`, `remove()` oder manuellen DOM-Modifikationen immer den tatsächlichen DOM-Zustand wider.
