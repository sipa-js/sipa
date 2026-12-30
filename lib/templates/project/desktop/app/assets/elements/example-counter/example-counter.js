class ExampleCounter extends SipaElement {
    static defaults = {
        label: 'Click Counter',
        count: 0,
    };

    increment() {
        this.update({ count: Number(this.state.count) + 1 });
    }

    decrement() {
        this.update({ count: Number(this.state.count) - 1 });
    }

    reset() {
        this.update({ count: 0 });
    }

    template() {
        return `
            <div class="sipa-card example-counter__card">
                <div class="example-counter__header">
                    <span class="sipa-eyebrow">SipaElement Light DOM</span>
                    <h3><%= it.label %></h3>
                </div>
                <div class="example-counter__value">
                    <span class="example-counter__badge"><%= it.count %></span>
                </div>
                <div class="example-counter__actions">
                    <button type="button" class="sipa-btn sipa-btn--outline" onclick="instance(this).decrement()">−</button>
                    <button type="button" class="sipa-btn sipa-btn--primary" onclick="instance(this).increment()">+ Increment</button>
                    <button type="button" class="sipa-btn sipa-btn--ghost" onclick="instance(this).reset()">Reset</button>
                </div>
            </div>
        `;
    }
}

SipaElement.define(ExampleCounter);
