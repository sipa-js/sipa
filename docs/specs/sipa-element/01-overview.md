# SipaElement — Architektur-Übersicht

> Status: Architektur-Spezifikation (Branch `feature/sipa-element`)
> Hinweis: Das Verzeichnis `docs/specs/` liegt bewusst außerhalb von `doc/` (welches über `package.json` unter `"files"` im npm-Paket landet) und dient als interne Entwicklungs- und Architekturdokumentation im Git-Repository.

## 1. Zweck & Vision

`SipaElement` ist der leichtgewichtige, auf Web Standards basierende Nachfolger von [`SipaComponent`](../../../src/sipa/core/sipa-component.js).

Die Basisklasse erbt direkt von `HTMLElement` und kombiniert drei Bausteine:

- **Native Custom Elements** (`customElements.define(...)` im **Light DOM**)
- **Eta v4** als schnelles HTML-Templating (`it.*`, ohne `with`-Statement)
- **morphdom** für minimalinvasives DOM-Patching ohne komplettes Ersetzen von Knoten

Während der Übergangsphase **koexistieren** `SipaComponent` und `SipaElement` friedlich nebeneinander. Bestehende `SipaComponent`-Projekte bleiben unverändert lauffähig.

---

## 2. Design-Leitlinien (Sipa-DNA)

Jede Architekturentscheidung für `SipaElement` orientiert sich an den folgenden Prinzipien:

1. **Keine Eigenwelt / keine Framework-DSL**
   Kein `sipa-on:*`, kein `@click`, kein `sipa-list`, kein `attr-*`-Präfix und kein Pflicht-`sipa-alias`. Sipa fühlt sich an wie pures, modernes HTML + JavaScript.
2. **Natives HTML & klassisches JS**
   Event-Handler werden klassisch als `onclick="instance(this).doSomething()"` geschrieben (oder über `addEventListener`). Echte HTML-Attribute (`id`, `class`, `style`, `aria-*`, `disabled`, `checked`, `title`, …) stehen ohne Präfix direkt am Element.
3. **DOM als Single Source of Truth**
   Der DOM-Knoten **ist** direkt die Komponenten-Instanz. Es gibt kein `sipa-id`, kein globales `_component_instances`-Array und keinen parallelen Schatten-Baum im Speicher.
4. **Light DOM statt Shadow DOM**
   Globales CSS/SCSS, DevTools-Debugging, jQuery/Vanilla-JS-Zugriffe und pragmatisches **„Workaround-Modding on top“** funktionieren ohne künstliche Encapsulation-Grenzen.
5. **Hohe Performance & Erhalt von DOM-Zuständen durch `morphdom`**
   Statt Knoten per `replaceWith()` zu zerstören und neu zu erzeugen, patcht `morphdom` nur echte Unterschiede. Laufende `<video>`-Elemente, Input-Fokus, Scroll-Positionen und temporäre DOM-Manipulationen bleiben erhalten.
6. **Unidirektionaler Datenfluss („Data Down, Events Up“)**
   Daten fließen immer explizit von oben nach unten durch das `template()`. Änderungen von unten nach oben laufen über DOM-Events (`CustomEvent` via `emit()`). Das fehleranfällige bidirektionale Live-Spiegeln aus `SipaComponent` (`_synchronizeDataToParent()` ↔ `_synchronizeDataToChildren()`) entfällt ersatzlos.

---

## 3. Vergleich: `SipaComponent` vs. `SipaElement`

| Aspekt | `SipaComponent` (bisher) | `SipaElement` (Zielarchitektur) |
|---|---|---|
| Basis | Eigene JS-Klasse | Natives `HTMLElement` (Custom Element) |
| DOM-Modus | Ersetzte HTML-Tags | **Light DOM** (Tag bleibt im DOM) |
| Instanz-Verwaltung | Globales Array + `sipa-id` | DOM-Baum selbst (`el instanceof SipaElement`) |
| Template-Engine | EJS (`<%= name %>`) | **Eta v4** (`<%= it.name %>`, `useWith: false`) |
| Re-Render | `el.replaceWith(this.node())` | **`morphdom`** (diff & patch, `childrenOnly: true`) |
| Datenfluss | Bidirektionaler Auto-Sync (`parent ↔ child`) | **Unidirektional** (Data Down, Events Up) |
| Attribut-Parsing | `eval()` + Pflicht-`attr-*` für echte Attribute | Natives HTML + Default-Typ-Inferenz + `prop(...)` (kein `eval()`) |
| Kind-Alias | Pflicht (`sipa-alias`, sonst Fehler) | Optional (`data-alias`) |
| Komplexe Listen | `sipa-list` + manuelles Instanz-Tracking | Normale JS-Schleife im Template + `id` / `data-key` |
| Datenbaum lesen | Laufendes Live-Spiegeln in `_data` | On-Demand Snapshot via `this.dataTree()` |
| Render-Drosselung | `FireOnce` (fix 100ms) | `queueMicrotask` (Default), `'frame'` (`rAF`) oder `<ms>`-Throttle |
| Workaround-Modding | Bei Re-Render überschrieben | Automatisch geschützt (Template-Owned Diffing + `data-ignore` / `data-keep`) |
| Slots | `<slot>` via `cloneNode(true)` | Light-DOM-`<slot>` mit Live-Nodes + Parent-Slot-Patching |
| Event-Zugriff | `instance(this)` via `sipa-id`-Lookup | `instance(this)` via 5-Zeilen-DOM-Walk |

---

## 4. Registrierung & Basis-Setup

### Registrierung einer Komponente

```js
class UserProfile extends SipaElement {
    static defaults = {
        first_name: '',
        last_name: '',
    };

    template() {
        return `
            <div class="profile">
                <span><%= it.first_name %> <%= it.last_name %></span>
            </div>
        `;
    }
}

// Registriert automatisch <user-profile> über LuckyCase.toDashCase(UserProfile.name)
SipaElement.define(UserProfile);

// Optional mit explizitem Tag-Namen (idempotent: doppelter Aufruf wirft keinen Fehler)
SipaElement.define(UserProfile, 'custom-user-profile');
```

Anforderungen an `SipaElement.define(ElementClass, tagName?)`:

- Leitet `tagName` über `LuckyCase.toDashCase(ElementClass.name)` ab, sofern kein expliziter Name übergeben wird.
- Prüft auf einen Bindestrich im Tag-Namen (Web-Components-Anforderung).
- Ist **idempotent**: Ist `tagName` bereits mit derselben Klasse registriert, passiert nichts (kein `DOMException` bei Hot-Reload oder mehrfachem Import).

### Globales Basis-CSS für Slots

Für Light-DOM-Slots (siehe [04-slots-and-lifecycle.md](./04-slots-and-lifecycle.md)) gilt global:

```css
slot {
    display: contents;
}
```

Dadurch verhält sich `<slot>` im Flex- und Grid-Layout komplett transparent und erzeugt keine unerwünschten Wrapper-Boxen.

**Einbindung (Strategie 3C):** Die Regel ist regulär in den Projekt-Templates (`app.scss`/`app.css`) und im Playground hinterlegt (100 % CSP-konform). Falls ein `<slot>` in einem Bestandsprojekt oder Unit-Test ohne diese Regel gerendert wird, injiziert `SipaElement` einmalig per `getComputedStyle`-Check ein Fallback-`<style id="sipa-element-base-style">` (siehe [04-slots-and-lifecycle.md](./04-slots-and-lifecycle.md)).

---

## 5. Inhaltsverzeichnis dieser Spezifikation

1. **01-overview.md** *(diese Datei)* — Zweck, Design-Leitlinien, Vergleich, Registrierung & Basis-Setup
2. [02-data-flow-and-props.md](./02-data-flow-and-props.md) — State, Defaults, Attribut-Kategorien, `prop(...)`, Events, `instance(this)`, `data-alias` & `dataTree()`
3. [03-rendering-and-morphdom.md](./03-rendering-and-morphdom.md) — Eta-Kompilierung, Render-Batching & Throttling, Kind-Grenze, Workaround-Modding-Schutz & Listen-Keys
4. [04-slots-and-lifecycle.md](./04-slots-and-lifecycle.md) — Light-DOM-Slotting, Lifecycle-Ablauf, DOM-basierte Hilfsmethoden & native `HTMLElement`-Kollisionen
5. [05-integration-and-roadmap.md](./05-integration-and-roadmap.md) — Ist-Zustand, Dependencies & Bundling, Build/Doku/CLI, Tests, Roadmap & getroffene Entscheidungen
6. [06-hot-reload.md](./06-hot-reload.md) — Hot Live Reload (HMR) für `SipaElement`, `sipa-live-server`-Protokoll, Smart-Defaults, Rollback & Error-Overlay
7. [Migrations-Guide: SipaComponent → SipaElement](../../../doc/migration-sipa-component-to-sipa-element.md) — Praxis-Leitfaden mit Vorher-/Nachher-Beispielen und Checkliste
