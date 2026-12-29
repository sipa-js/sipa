class UserDashboard extends SipaElement {
    static defaults = {
        users: [
            { id: 1, name: 'Anna', roles: ['admin', 'editor'] },
            { id: 2, name: 'Ben', roles: ['viewer'] },
        ],
        allTags: ['vip', 'beta', 'internal'],
        next_id: 3,
    };

    addUser() {
        const id = this.state.next_id;
        const users = [...this.state.users, { id, name: `User #${id}`, roles: ['member'] }];
        this.update({ users, next_id: id + 1 });
    }

    shuffleUsers() {
        const users = this.state.users.slice().reverse();
        this.update({ users });
    }

    onCardChange(event) {
        if (event.detail && event.detail.action === 'delete') {
            const users = this.state.users.filter((u) => u.id !== event.detail.id);
            this.update({ users });
        }
    }

    template() {
        return `
            <div class="user-dashboard__header">
                <h3>Team (<%= it.users.length %>)</h3>
                <div class="user-dashboard__actions">
                    <button type="button" onclick="instance(this).addUser()">Hinzufügen</button>
                    <button type="button" onclick="instance(this).shuffleUsers()">Reihenfolge umkehren</button>
                </div>
            </div>
            <div class="user-dashboard__grid">
                <% it.users.forEach((user) => { %>
                    <user-card
                        data-key="user-<%= user.id %>"
                        title="Mitglied"
                        user="<%= prop(user) %>"
                        tags="<%= prop(it.allTags) %>"
                        onchange="instance(this).parent().onCardChange(event)">
                    </user-card>
                <% }) %>
            </div>
        `;
    }
}

SipaElement.define(UserDashboard);
