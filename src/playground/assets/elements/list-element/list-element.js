class ListElement extends SipaElement {
    static defaults = {
        items: [
            { id: 1, label: 'Example 1' },
            { id: 2, label: 'Example 2' },
            { id: 3, label: 'Example 3' },
        ],
        next_id: 4,
    };

    addItem() {
        const id = this.state.next_id;
        this.update({
            items: [...this.state.items, { id, label: `Example ${id}` }],
            next_id: id + 1,
        });
    }

    reverseItems() {
        this.update({ items: this.state.items.slice().reverse() });
    }

    removeItem(id) {
        this.update({ items: this.state.items.filter((item) => item.id !== id) });
    }

    template() {
        return `
            <div class="list-element__actions">
                <button type="button" onclick="instance(this).addItem()">Add Item</button>
                <button type="button" onclick="instance(this).reverseItems()">Reverse</button>
            </div>
            <ul class="list-element__items">
                <% it.items.forEach((item) => { %>
                    <li class="list-element__item" data-key="item-<%= item.id %>">
                        <span><%= item.label %></span>
                        <button type="button" onclick="instance(this).removeItem(<%= item.id %>)">Del</button>
                    </li>
                <% }) %>
            </ul>
        `;
    }
}

SipaElement.define(ListElement);
