class UserCard extends SipaElement {
    static defaults = {
        title: 'Mitglied',
        user: null,
        tags: [],
    };

    requestDelete() {
        if (this.state.user) {
            this.emit('change', { action: 'delete', id: this.state.user.id });
        }
    }

    template() {
        return `
            <div class="user-card__body">
                <div>
                    <small class="user-card__title"><%= it.title %></small>
                    <h4 class="user-card__name"><%= it.user ? it.user.name : 'Unbekannt' %></h4>
                    <div class="user-card__meta">
                        Rollen: <%= it.user && it.user.roles ? it.user.roles.join(', ') : '-' %>
                        | Tags verfügbar: <%= it.tags.length %>
                    </div>
                </div>
                <button type="button" onclick="instance(this).requestDelete()">Entfernen</button>
            </div>
        `;
    }
}

SipaElement.define(UserCard);
