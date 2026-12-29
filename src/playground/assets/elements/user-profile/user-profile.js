class UserProfile extends SipaElement {
    static defaults = {
        first_name: 'Max',
        last_name: 'Mustermann',
        tree_snapshot: '',
    };

    onFirstNameChange(event) {
        this.update({ first_name: event.detail.text });
        this.emit('change', { first_name: event.detail.text, last_name: this.state.last_name });
    }

    onLastNameChange(event) {
        this.update({ last_name: event.detail.text });
        this.emit('change', { first_name: this.state.first_name, last_name: event.detail.text });
    }

    applyPreset(firstName, lastName) {
        this.update({ first_name: firstName, last_name: lastName });
    }

    focusFirstName() {
        this.child('first_name')?.enterEditMode();
    }

    showDataTree() {
        this.update({ tree_snapshot: JSON.stringify(this.dataTree(), null, 2) });
    }

    template() {
        return `
            <div class="user-profile__fields">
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
            <div class="user-profile__actions">
                <button type="button" onclick="instance(this).applyPreset('Erika', 'Musterfrau')">Top-Down Update</button>
                <button type="button" onclick="instance(this).focusFirstName()">Focus Vorname (data-alias)</button>
                <button type="button" onclick="instance(this).showDataTree()">Snapshot dataTree()</button>
            </div>
            <% if (it.tree_snapshot) { %>
                <pre class="user-profile__tree"><%= it.tree_snapshot %></pre>
            <% } %>
        `;
    }
}

SipaElement.define(UserProfile);
