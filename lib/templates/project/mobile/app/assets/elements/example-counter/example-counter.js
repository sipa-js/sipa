class ExampleCounter extends SipaElement {
    static defaults = {
        label: 'Tap Counter',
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
            <ion-card>
                <ion-card-header>
                    <ion-card-subtitle>SipaElement + Ionic Light DOM</ion-card-subtitle>
                    <ion-card-title><%= it.label %></ion-card-title>
                </ion-card-header>
                <ion-card-content>
                    <div class="example-counter__value">
                        <ion-badge color="primary"><%= it.count %></ion-badge>
                    </div>
                    <div class="example-counter__actions">
                        <ion-button fill="outline" size="small" onclick="instance(this).decrement()">
                            <ion-icon slot="icon-only" name="remove-outline"></ion-icon>
                        </ion-button>
                        <ion-button size="small" onclick="instance(this).increment()">
                            <ion-icon slot="start" name="add-outline"></ion-icon>
                            Increment
                        </ion-button>
                        <ion-button fill="clear" size="small" color="medium" onclick="instance(this).reset()">
                            Reset
                        </ion-button>
                    </div>
                </ion-card-content>
            </ion-card>
        `;
    }
}

SipaElement.define(ExampleCounter);
