# Migrations-Guide: `SipaComponent` → `SipaElement`

> **Empfehlung:** Für alle **neuen** Komponenten in Sipa wird ausdrücklich **`SipaElement`** empfohlen.
>
> **Status & Rückwärtskompatibilität:** `SipaComponent` bleibt bewusst unverändert erhalten, um keine Breaking Changes in Bestandsprojekten auszulösen (bekannte Alt-Probleme durch den bidirektionalen Parent↔Child-Sync werden dort nicht mehr grundsätzlich umgebaut). Dank des schrittweisen `instance(el)` können **`SipaComponent` und `SipaElement` nahtlos gemischt** auf derselben Seite und sogar **ineinander verschachtelt** betrieben werden.

---

## 1. Warum migrieren?

`SipaElement` löst die strukturellen Schwächen von `SipaComponent`:

- **Kein paralleler Schatten-Baum mehr:** Der DOM-Knoten *ist* direkt die Komponenten-Instanz (`HTMLElement`, Light DOM). Kein `sipa-id`, kein globales Registry-Array.
- **Unidirektionaler Datenfluss („Data Down, Events Up“):** Keine schwer nachvollziehbaren Sync-Bugs mehr zwischen `_synchronizeDataToParent()` und `_synchronizeDataToChildren()`.
- **`morphdom` statt `replaceWith()`:** Nur echte Änderungen werden gepatcht — `<video>`-States, Input-Fokus, Scroll-Positionen und temporäre DOM-Manipulationen („Workaround-Modding on top“) überleben Re-Renders.
- **Natives HTML & kein `eval()`:** Keine doppelten Anführungszeichen (`label="'Hallo'"`), kein `attr-`-Präfix für echte Attribute, keine riesigen Objekte im DOM (`prop(...)`).
- **Eta v4 (`it.*`) mit Template-Cache** statt EJS-Rendering pro Update.

---

## 2. Kompakte 1:1-Vergleichstabelle

| Bereich | Alt: `SipaComponent` | Neu: `SipaElement` |
|---|---|---|
| Basisklasse | `class X extends SipaComponent` | `class X extends SipaElement` |
| Registrierung | `SipaComponent.registerComponent(X)` | `SipaElement.define(X)` *(idempotent)* |
| State & Defaults | `data.foo ??= 'bar'; super(data, opts);` | `static defaults = { foo: 'bar' };` *(kein `constructor` nötig, automatisch tiefgeklont)* |
| Zugriff auf State | `this._data.foo` | `this.state.foo` |
| Template | `X.template = () => '<x><%= foo %></x>'` *(mit äußerem Tag)* | `template() { return '<%= it.foo %>'; }` *(nur Innenleben!)* |
| Echte HTML-Attribute | `attr-id="a" attr-class="b" attr-style="..."` | `id="a" class="b" style="..."` *(natives HTML, ohne `attr-`)* |
| Skalare Props | `label="'Hallo'"` *(JS-`eval()`)* | `label="Hallo"` *(Typ-Inferenz aus `static defaults`, kein `eval()`)* |
| Komplexe Props / Objekte | JS-Ausdruck im Attribut oder `parent._data` | `user="<%= prop(user) %>"` *(echte Referenz, Token sofort entfernt)* |
| Beobachten von Attributen | manuell / nicht nativ | Automatisch aus `static defaults` (+ optional `static extraAttributes = ['disabled']`) |
| Update & Render | `this.update({ a: 1 })` *(`FireOnce` 100 ms)* | `this.update({ a: 1 })` *(`queueMicrotask`, gibt `Promise` zurück; `{ sync: true }`, `renderPeriod`)* |
| Datenfluss | Bidirektionaler Auto-Sync (`parent ↔ child`) | Unidirektional: **Top-Down im Template**, **Bottom-Up via `emit()`** |
| Datenbaum lesen | Live in `parent._data[alias]` | On-Demand-Snapshot via `this.dataTree()` (`{ state, children }`) |
| Kind-Alias | Pflicht (`sipa-alias="..."`, sonst Fehler) | Optional (`data-alias="..."`), Zugriff via `this.child('alias')` |
| Dynamische Listen | `<div sipa-list="_items"></div>` + `new Item()` | Normale JS-Schleife `it.items.forEach(...)` + `data-key` / `id` |
| Events | `this.events().subscribe(...)` / `onclick="instance(this)..."` | `onclick="instance(this)..."` + `this.emit('change', detail)` |
| Slots | `<slot>` via `cloneNode(true)` | Light-DOM-`<slot>` mit Live-Nodes + dynamisches Parent-Slot-Patching |
| DOM-Zugriff | `this.element()` | `this` *(ist selbst das DOM-Element)* |
| Kinder / Einfügen | `children()`, `append()`, `prepend()`, `replaceWith()` | `childElements()`, `appendTo()`, `prependTo()`, `replace()` |
| Sichtbarkeit / Klassen | `show()`, `hide()`, `addClass()`, `removeClass()` | `show()`, `hide()`, `addClass()`, `removeClass()` *(über natives `hidden`/`classList`)* |
| Workaround-Schutz | Überschrieben bei `replaceWith()` | Template-Owned Diffing + `data-ignore` + `data-keep` + `data-key`/`id` |
| CLI-Generator | `sipa g component` (`assets/components/`) | `sipa g element` / `e` (`assets/elements/`) |

---

## 3. Vorher-/Nachher-Beispiele

### Beispiel 1: Interaktive Komponente mit Fokus (`EditableLabel`)

#### Vorher (`SipaComponent`)
```js
class EditableLabelComponent extends SipaComponent {
    constructor(data = {}, options = {}) {
        data.text ??= 'Editable Label';
        data.is_in_edit_mode ??= false;
        super(data, options);
        this._temp_text = '';
    }

    enterEditMode() {
        this._temp_text = this._data.text;
        this.update({ is_in_edit_mode: true });
        this.element().querySelector('input').focus();
    }

    save() {
        this.update({ text: this._temp_text, is_in_edit_mode: false });
    }
}

EditableLabelComponent.template = () => `
<editable-label-component>
    <% if (is_in_edit_mode) { %>
        <input type="text" value="<%= text %>"
               oninput="instance(this)._temp_text = this.value"
               onkeydown="if (event.key === 'Enter') instance(this).save()">
    <% } else { %>
        <span onclick="instance(this).enterEditMode()"><%= text %></span>
    <% } %>
</editable-label-component>
`;
SipaComponent.registerComponent(EditableLabelComponent);
```

#### Nachher (`SipaElement`)
```js
class EditableLabel extends SipaElement {
    static defaults = {
        text: 'Editable Label',
        editing: false,
    };

    constructor(initialData = {}) {
        super(initialData);
        this._temp_text = '';
    }

    enterEditMode() {
        this._temp_text = this.state.text;
        // Wichtig: update() ist asynchron gebatcht -> { sync: true } (oder await) vor .focus()!
        this.update({ editing: true }, { sync: true });
        this.querySelector('input')?.focus();
    }

    save() {
        const nextText = this._temp_text;
        const changed = nextText !== this.state.text;
        this.update({ text: nextText, editing: false });
        if (changed) {
            this.emit('change', { text: nextText });
        }
    }

    template() {
        // Kein äußeres <editable-label>-Tag!
        return `
            <% if (it.editing) { %>
                <input type="text" value="<%= it.text %>"
                       oninput="instance(this)._temp_text = this.value"
                       onkeydown="if (event.key === 'Enter') instance(this).save()">
            <% } else { %>
                <span onclick="instance(this).enterEditMode()"><%= it.text %></span>
            <% } %>
        `;
    }
}
SipaElement.define(EditableLabel);
```

---

### Beispiel 2: Parent mit Unterkomponenten (`UserProfile`)

#### Vorher (`SipaComponent`)
```html
<!-- Pflicht-sipa-alias, doppelte Quotes für Strings, versteckter bidirektionaler Sync -->
<profile-component first_name="{ text: 'Max' }" last_name="{ text: 'Mustermann' }"></profile-component>
```
```js
ProfileComponent.template = () => `
<profile-component>
    <editable-label-component sipa-alias="first_name"></editable-label-component>
    <editable-label-component sipa-alias="last_name"></editable-label-component>
</profile-component>
`;
// Update lief am Template vorbei direkt in parent._data[alias] <-> child._data:
profile.update({ first_name: { text: 'Erika' } });
```

#### Nachher (`SipaElement`)
```html
<!-- Normales HTML, keine doppelten Anführungszeichen -->
<user-profile first-name="Max" last-name="Mustermann"></user-profile>
```
```js
class UserProfile extends SipaElement {
    static defaults = {
        first_name: '',
        last_name: '',
    };

    onFirstNameChange(event) {
        this.update({ first_name: event.detail.text });
    }

    onLastNameChange(event) {
        this.update({ last_name: event.detail.text });
    }

    template() {
        return `
            <editable-label
                data-alias="first_name"
                text="<%= it.first_name %>"
                onchange="instance(this).parent().onFirstNameChange(event)">
            </editable-label>
            <editable-label
                data-alias="last_name"
                text="<%= it.last_name %>"
                onchange="instance(this).parent().onLastNameChange(event)">
            </editable-label>
        `;
    }
}
SipaElement.define(UserProfile);

// Top-Down-Update fließt transparent durchs Template (ohne doppeltes Kind-Re-Render):
profile.update({ first_name: 'Erika' });

// Optionaler direkter Zugriff dank data-alias:
profile.child('first_name').enterEditMode();

// Live-Snapshot (trennt state & children kollisionsfrei):
profile.dataTree();
```

---

### Beispiel 3: Dynamische Liste (`sipa-list` → `forEach` + `data-key` + `prop(...)`)

#### Vorher (`SipaComponent`)
```js
class ListComponent extends SipaComponent {
    constructor(data = {}, opts = {}) {
        data._clist = [];
        super(data, opts);
    }

    addItem() {
        const item = new ListItemComponent({ name: 'Neu' }, { sipa_alias: 'item_' + Date.now() });
        this._data._clist.push(item);
        this.update();
    }
}
ListComponent.template = () => `
<list-component>
    <button onclick="instance(this).addItem()">Add</button>
    <div sipa-list="_clist"></div>
</list-component>
`;
```

#### Nachher (`SipaElement`)
```js
class UserDashboard extends SipaElement {
    static defaults = {
        users: [
            { id: 1, name: 'Anna', roles: ['admin'] },
            { id: 2, name: 'Ben', roles: ['viewer'] },
        ],
        allTags: ['vip', 'beta'],
    };

    addUser() {
        const id = Date.now();
        this.update({ users: [...this.state.users, { id, name: 'Neu', roles: [] }] });
    }

    onCardChange(event) {
        if (event.detail.action === 'delete') {
            this.update({ users: this.state.users.filter((u) => u.id !== event.detail.id) });
        }
    }

    template() {
        return `
            <button onclick="instance(this).addUser()">Add</button>
            <% it.users.forEach((user) => { %>
                <user-card
                    data-key="user-<%= user.id %>"
                    title="Mitglied"
                    user="<%= prop(user) %>"
                    tags="<%= prop(it.allTags) %>"
                    onchange="instance(this).parent().onCardChange(event)">
                </user-card>
            <% }) %>
        `;
    }
}
SipaElement.define(UserDashboard);
```
> Die `prop(...)`-Tokens werden sofort als echte JS-Referenzen übergeben (`===`-Check) und umgehend aus dem DOM entfernt — keine JSON-Blobs im HTML.

---

### Beispiel 4: Slots (`PanelComponent` → `SipaPanel`)

#### Vorher (`SipaComponent`)
```js
PanelComponent.template = () => `
<panel-component>
    <h1><%= title %></h1>
    <h2><slot name="header">Default Header</slot></h2>
    <div class="body"><slot name="default"></slot></div>
</panel-component>
`;
```

#### Nachher (`SipaElement`)
```js
class SipaPanel extends SipaElement {
    static defaults = { title: 'Panel' };

    template() {
        return `
            <div class="panel">
                <h1><%= it.title %></h1>
                <h2><slot name="header">Default Header</slot></h2>
                <div class="body"><slot>Fallback-Inhalt</slot></div>
            </div>
        `;
    }
}
SipaElement.define(SipaPanel);
```
Vorteil: Slotted Elemente werden als **echte Live-DOM-Knoten** verschoben (Event-Listener und `<video>`-States bleiben erhalten), und wenn der Parent den Slot-Inhalt ändert, patcht `morphdom` gezielt nur das betroffene `<slot>`-Element.

---

### Beispiel 5: Schrittweise Migration (gemischte Verschachtelung)

Du musst nicht alles auf einmal umstellen. `instance(this)` prüft auf jeder DOM-Ebene von innen nach außen sowohl `SipaElement` als auch `SipaComponent`:

```html
<!-- Neues SipaElement in alter SipaComponent -->
<panel-component sipa-id="1">
    <button onclick="instance(this).closePanel()">Alt</button>        <!-- -> PanelComponent -->
    <editable-label text="Titel">
        <span onclick="instance(this).enterEditMode()">Neu</span>      <!-- -> EditableLabel -->
    </editable-label>
</panel-component>

<!-- Alte SipaComponent in neuem SipaElement -->
<user-dashboard>
    <button onclick="instance(this).addUser()">Neu</button>            <!-- -> UserDashboard -->
    <list-component sipa-id="2">
        <button onclick="instance(this).addItem()">Alt</button>        <!-- -> ListComponent -->
    </list-component>
</user-dashboard>
```

---

## 4. Typische Stolperfallen (Checkliste)

- [ ] **Äußeres Tag im `template()` entfernen!** `SipaElement` rendert nur das *Innenleben* des Custom Elements (sonst steckt `<my-el>` doppelt in `<my-el>`).
- [ ] **`it.` vor Template-Variablen setzen:** `<%= it.name %>` statt `<%= name %>`.
- [ ] **Keine doppelten Quotes bei Strings:** `label="Hallo"` statt `label="'Hallo'"`.
- [ ] **Asynchrones `update()` beachten:** Vor direktem DOM-Zugriff (z. B. `.focus()`, Scroll-Messung) `this.update(..., { sync: true })` oder `await this.update(...)` nutzen.
- [ ] **Native `HTMLElement`-Namen nicht verwechseln:**
  - `childElements()` statt `children()`
  - `appendTo()` / `prependTo()` / `replace()` statt `append()` / `prepend()` / `replaceWith()`
  - `this` statt `this.element()`
- [ ] **Event-Handler direkt auf Kind-`SipaElement` im Parent-Template:** `onchange="instance(this).parent().handler(event)"` (`this` ist das Kind-Element!).
- [ ] **Bei OnsenUI-Apps (`mobile`):** Für eigene beobachtete Attribute explizit `setAttribute()` / `removeAttribute()` statt `toggleAttribute()` nutzen (OnsenUI's Polyfill feuert `attributeChangedCallback` bei `toggleAttribute()` nicht synchron).
- [ ] **`slot { display: contents; }`:** In neuen Sipa-Projekten bereits in `app.scss`/`app.css` enthalten. Bei Bestandsprojekten injiziert `SipaElement` automatisch einen Fallback, sofern keine strenge CSP (`style-src 'self'` ohne `'unsafe-inline'`) dies blockiert — in dem Fall die Zeile einmalig in `app.scss`/`app.css` ergänzen.

---

## 5. Migrations-Checkliste für Bestandsprojekte

1. **`eta.js` und `morphdom.js` einbinden:** Lokal unter `app/assets/lib/eta/` und `app/assets/lib/morphdom/` ablegen und in `app/index.html` direkt nach `ejs/ejs.js` laden.
2. **Aktuelles `sipa.js` einbinden** (enthält `SipaElement` nach `SipaComponent`, damit das gemeinsame `instance(el)` aktiv ist).
3. **`slot { display: contents; }`** in `app/assets/style/app.scss`/`app.css` ergänzen (CSP-sauber).
4. **`ELEMENTS`-Abschnitt** (`<!-- ELEMENT-JS -->`, `<!-- ELEMENT-CSS -->`) in `app/index.html` und `"assets/elements"` in `sipa.json` (`sass_watch_paths`) ergänzen.
5. **Neue Elemente** direkt mit `sipa g element` (Shortcut `sipa g e`) anlegen.
6. **Alte `SipaComponent`s schrittweise von den Blättern nach oben** (erst kleine UI-Bausteine, dann Container/Formulare/Listen) migrieren — nach jeder Komponente prüfen und das alte `SipaComponent`-Tag entfernen.

---

## Weiterführende Dokumentation

- [Architektur-Übersicht (Specs)](../docs/specs/sipa-element/01-overview.md) *(im Git-Repository)*
- [API-Referenz: SipaElement (JSDoc)](jsdoc/SipaElement.md)
- [API-Referenz: SipaComponent (JSDoc)](jsdoc/SipaComponent.md)
