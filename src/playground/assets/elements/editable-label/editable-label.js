class EditableLabel extends SipaElement {
    static defaults = {
        text: 'Editable Label',
        is_editable: true,
        editing: false,
    };

    constructor(initialData = {}) {
        super(initialData);
        this._temp_text = '';
    }

    enterEditMode() {
        if (!this.state.is_editable) {
            return;
        }
        this._temp_text = this.state.text;
        this.update({ editing: true }, { sync: true });
        const input = this.querySelector('input[type="text"]');
        if (input) {
            input.focus();
            input.setSelectionRange(input.value.length, input.value.length);
        }
    }

    exitEditMode(save = true) {
        const nextText = save ? this._temp_text : this.state.text;
        const hasChanged = nextText !== this.state.text;
        this.update({ text: nextText, editing: false });
        if (save && hasChanged) {
            this.emit('change', { text: nextText });
        }
    }

    onKeyDown(event) {
        this._temp_text = event.target.value;
        if (event.key === 'Enter') {
            event.preventDefault();
            this.exitEditMode(true);
        } else if (event.key === 'Escape') {
            event.preventDefault();
            this.exitEditMode(false);
        }
    }

    onInput(event) {
        this._temp_text = event.target.value;
    }

    value() {
        return this.state.text;
    }

    template() {
        return `
            <% if (it.editing && it.is_editable) { %>
                <input
                    class="editable-label__input"
                    type="text"
                    value="<%= it.text %>"
                    oninput="instance(this).onInput(event)"
                    onkeydown="instance(this).onKeyDown(event)" />
                <button type="button" onclick="instance(this).exitEditMode(true)">Save</button>
                <button type="button" onclick="instance(this).exitEditMode(false)">Cancel</button>
            <% } else { %>
                <span
                    class="editable-label__text"
                    title="Zum Bearbeiten klicken"
                    onclick="instance(this).enterEditMode()"><%= it.text %></span>
            <% } %>
        `;
    }
}

SipaElement.define(EditableLabel);
