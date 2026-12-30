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
            <div class="card shadow-sm">
                <div class="card-body text-center">
                    <div class="text-uppercase text-body-secondary small fw-semibold mb-1">SipaElement + Bootstrap 5</div>
                    <h2 class="h5 card-title mb-3"><%= it.label %></h2>
                    <div class="my-3">
                        <span class="badge rounded-pill text-bg-success fs-3 px-4 py-2"><%= it.count %></span>
                    </div>
                    <div class="d-flex justify-content-center gap-2 flex-wrap">
                        <button type="button" class="btn btn-outline-secondary btn-sm" onclick="instance(this).decrement()">−</button>
                        <button type="button" class="btn btn-success btn-sm" onclick="instance(this).increment()">+ Increment</button>
                        <button type="button" class="btn btn-link btn-sm text-body-secondary text-decoration-none" onclick="instance(this).reset()">Reset</button>
                    </div>
                </div>
            </div>
        `;
    }
}

SipaElement.define(ExampleCounter);
