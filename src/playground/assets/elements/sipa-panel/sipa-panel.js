class SipaPanel extends SipaElement {
    static defaults = {
        title: 'Panel',
    };

    template() {
        return `
            <div class="sipa-panel__container">
                <div class="sipa-panel__header">
                    <h4 class="sipa-panel__title"><%= it.title %></h4>
                    <div class="sipa-panel__header-slot">
                        <slot name="header">Default Header</slot>
                    </div>
                </div>
                <div class="sipa-panel__body">
                    <slot>Fallback-Inhalt</slot>
                </div>
            </div>
        `;
    }
}

SipaElement.define(SipaPanel);
