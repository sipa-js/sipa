class ModdingDemo extends SipaElement {
    static defaults = {
        count: 0,
        active: false,
    };

    increment() {
        this.update({ count: this.state.count + 1, active: !this.state.active });
    }

    applyWorkaroundHighlight() {
        const target = this.querySelector('.modding-demo__target');
        if (target) {
            target.classList.add('temp-highlight');
            target.style.outline = '2px dashed #dc2626';
            target.setAttribute('data-workaround', 'applied');
        }
    }

    injectKeepBadge() {
        if (this.querySelector('.modding-demo__kept-badge')) {
            return;
        }
        const badge = document.createElement('span');
        badge.className = 'modding-demo__kept-badge';
        badge.setAttribute('data-keep', '');
        badge.textContent = 'TEMP MOD (data-keep)';
        this.appendChild(badge);
    }

    modifyIgnoredZone() {
        const zone = this.querySelector('.modding-demo__ignored');
        if (zone) {
            const note = document.createElement('div');
            note.textContent = `Manueller Eintrag @ Render #${this.state.count}`;
            zone.appendChild(note);
        }
    }

    template() {
        return `
            <div class="modding-demo__controls">
                <button type="button" onclick="instance(this).increment()">Re-Render (#<%= it.count %>)</button>
                <button type="button" onclick="instance(this).applyWorkaroundHighlight()">Externe Klasse/Style setzen</button>
                <button type="button" onclick="instance(this).injectKeepBadge()">data-keep Badge injizieren</button>
                <button type="button" onclick="instance(this).modifyIgnoredZone()">In data-ignore Zone schreiben</button>
            </div>
            <div class="modding-demo__target<%= it.active ? ' is-active' : '' %>">
                Template-Wert: <strong><%= it.count %></strong>
                (is-active: <%= it.active %>)
            </div>
            <div class="modding-demo__ignored" data-ignore>
                <em>Geschützte Zone (data-ignore) — bleibt bei Re-Renders unberührt</em>
            </div>
            <sipa-panel title="Dynamisches Slot-Update">
                <span slot="header">Header #<%= it.count %></span>
                <p>Live-Slot-Zähler aus Parent: <strong><%= it.count %></strong></p>
            </sipa-panel>
        `;
    }
}

SipaElement.define(ModdingDemo);
