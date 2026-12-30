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
            <article class="pico-counter">
                <header>
                    <small>SipaElement + Pico CSS v2</small>
                    <h3><%= it.label %></h3>
                </header>
                <div class="pico-counter__value">
                    <strong><%= it.count %></strong>
                </div>
                <footer role="group">
                    <button type="button" class="outline secondary" onclick="instance(this).decrement()">−</button>
                    <button type="button" onclick="instance(this).increment()">+ Increment</button>
                    <button type="button" class="outline" onclick="instance(this).reset()">Reset</button>
                </footer>
            </article>
        `;
    }
}

SipaElement.define(ExampleCounter);
