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
            <div class="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-zinc-700 dark:bg-zinc-800">
                <p class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    SipaElement + Tailwind CSS v4
                </p>
                <h2 class="mt-1 text-xl font-semibold text-slate-900 dark:text-zinc-100"><%= it.label %></h2>
                <div class="my-5 flex justify-center">
                    <span class="inline-flex min-w-16 items-center justify-center rounded-full bg-lime-600 px-5 py-2 text-3xl font-bold text-white shadow-sm dark:bg-lime-500 dark:text-zinc-950">
                        <%= it.count %>
                    </span>
                </div>
                <div class="flex flex-wrap items-center justify-center gap-2">
                    <button type="button" class="rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:border-zinc-600 dark:text-zinc-200 dark:hover:bg-zinc-700" onclick="instance(this).decrement()">
                        −
                    </button>
                    <button type="button" class="rounded-lg bg-lime-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-lime-700 dark:bg-lime-500 dark:text-zinc-950 dark:hover:bg-lime-400" onclick="instance(this).increment()">
                        + Increment
                    </button>
                    <button type="button" class="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-zinc-100" onclick="instance(this).reset()">
                        Reset
                    </button>
                </div>
            </div>
        `;
    }
}

SipaElement.define(ExampleCounter);
