class SipaCheckbox extends SipaElement {

    static defaults = {
        checked: false,
    };

    static extraAttributes = ['disabled'];

    constructor(initialData = {}) {
        super(initialData);
        this._onHostClick = this._onHostClick.bind(this);
        this._onHostKeyDown = this._onHostKeyDown.bind(this);
        this._defaultTabIndex = null;
    }

    get checked() {
        return this.hasAttribute('checked');
    }

    set checked(value) {
        this.setChecked(value, false);
    }

    value() {
        return this.checked;
    }

    connectedCallback() {
        super.connectedCallback();

        if (this._defaultTabIndex === null) {
            this._defaultTabIndex = this.getAttribute('tabindex') || '0';
        }

        this.removeEventListener('click', this._onHostClick);
        this.removeEventListener('keydown', this._onHostKeyDown);
        this.addEventListener('click', this._onHostClick);
        this.addEventListener('keydown', this._onHostKeyDown);
        this._syncFromAttributes();
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        this.removeEventListener('click', this._onHostClick);
        this.removeEventListener('keydown', this._onHostKeyDown);
    }

    attributeChangedCallback(name, oldValue, newValue) {
        super.attributeChangedCallback(name, oldValue, newValue);
        if (oldValue !== newValue && (name === 'checked' || name === 'disabled')) {
            this._syncAccessibility();
        }
    }

    _onHostClick(e) {
        if (this.hasAttribute('disabled')) {
            return;
        }
        if (e.target && e.target.tagName === 'INPUT' && e.target.type === 'checkbox') {
            return;
        }
        this.toggleChecked();
    }

    _onHostKeyDown(e) {
        if (this.hasAttribute('disabled') || e.repeat) {
            return;
        }
        const isSpace = e.key === ' ' || e.key === 'Spacebar' || e.code === 'Space';
        const isEnter = e.key === 'Enter' || e.code === 'Enter';
        if (isSpace || isEnter) {
            e.preventDefault();
            this.toggleChecked();
        }
    }

    _syncFromAttributes() {
        const checked = this.hasAttribute('checked');
        if (this.state.checked !== checked) {
            this.update({ checked });
        }
        this._syncAccessibility();
    }

    _syncAccessibility() {
        this.setAttribute('role', 'checkbox');
        this.setAttribute('aria-checked', this.hasAttribute('checked') ? 'true' : 'false');
        this.setAttribute('aria-disabled', this.hasAttribute('disabled') ? 'true' : 'false');

        if (this.hasAttribute('disabled')) {
            this.setAttribute('tabindex', '-1');
        } else {
            this.setAttribute('tabindex', this._defaultTabIndex || '0');
        }
    }

    setChecked(checked, shouldBubble = true) {
        const normalizedChecked = !!checked;
        const hasChanged = this.hasAttribute('checked') !== normalizedChecked;

        if (hasChanged) {
            // Use setAttribute/removeAttribute (not toggleAttribute) so OnsenUI's
            // Custom Elements polyfill also fires attributeChangedCallback synchronously.
            if (normalizedChecked) {
                this.setAttribute('checked', '');
            } else {
                this.removeAttribute('checked');
            }
        } else {
            this._syncFromAttributes();
        }

        if (shouldBubble && hasChanged) {
            this.emit('change', { ...this.state });
        }
    }

    toggleChecked() {
        this.setChecked(!this.hasAttribute('checked'), true);
    }

    template() {
        return `
            <span class="checkbox__control" aria-hidden="true">
                <span class="checkbox__checkmark"></span>
            </span>
        `;
    }
}

SipaElement.define(SipaCheckbox);
