class {{class}} extends SipaElement {
    static defaults = {
        name: 'world',
    };

    onInit() {
        // Called once after the element is mounted into the DOM for the first time
    }

    onDestroy() {
        // Called when the element is removed from the DOM (not on DOM moves)
    }

    value() {
        return `Hello ${this.state.name}!`;
    }

    template() {
        return `
            <span class="{{class|dash_case}}__label" onclick="alert(instance(this).value());">
                {{class}}'s name is <%= it.name %>!
            </span>
        `;
    }
}

SipaElement.define({{class}});
