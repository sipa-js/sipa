//----------------------------------------------------------------------------------------------------

describe('SipaCheckbox', () => {
    let sandbox;

    function createCheckbox(attributes = []) {
        const checkbox = document.createElement('sipa-checkbox');
        attributes.forEach((attributeName) => checkbox.setAttribute(attributeName, ''));
        sandbox.appendChild(checkbox);
        return checkbox;
    }

    beforeEach(() => {
        sandbox = document.createElement('div');
        sandbox.id = 'sipa-checkbox-sandbox';
        document.body.appendChild(sandbox);
    });

    afterEach(() => {
        sandbox.remove();
        sandbox = null;
    });

    it('synchronisiert Standard-ARIA-Attribute und den initialen State', () => {
        const checkbox = createCheckbox();

        expect(checkbox.getAttribute('role')).toEqual('checkbox');
        expect(checkbox.getAttribute('aria-checked')).toEqual('false');
        expect(checkbox.getAttribute('aria-disabled')).toEqual('false');
        expect(checkbox.getAttribute('tabindex')).toEqual('0');
        expect(checkbox.state.checked).toEqual(false);
    });

    it('setzt und entfernt checked beim echten Klick und feuert genau ein change-Event je Toggle', () => {
        const checkbox = createCheckbox();
        const details = [];

        checkbox.addEventListener('change', (event) => {
            details.push(event.detail.checked);
        });

        checkbox.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        expect(checkbox.hasAttribute('checked')).toEqual(true);
        expect(checkbox.getAttribute('aria-checked')).toEqual('true');
        expect(checkbox.state.checked).toEqual(true);

        checkbox.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        expect(checkbox.hasAttribute('checked')).toEqual(false);
        expect(checkbox.getAttribute('aria-checked')).toEqual('false');
        expect(checkbox.state.checked).toEqual(false);

        expect(details).toEqual([true, false]);
    });

    it('toggelt per Tastatur mit Leertaste und Enter', () => {
        const checkbox = createCheckbox();

        checkbox.dispatchEvent(new KeyboardEvent('keydown', {
            key: ' ',
            code: 'Space',
            bubbles: true,
            cancelable: true,
        }));
        expect(checkbox.hasAttribute('checked')).toEqual(true);

        checkbox.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'Enter',
            code: 'Enter',
            bubbles: true,
            cancelable: true,
        }));
        expect(checkbox.hasAttribute('checked')).toEqual(false);
    });

    it('synchronisiert externe checked-Attributänderungen', () => {
        const checkbox = createCheckbox();

        checkbox.setAttribute('checked', '');
        expect(checkbox.state.checked).toEqual(true);
        expect(checkbox.getAttribute('aria-checked')).toEqual('true');

        checkbox.removeAttribute('checked');
        expect(checkbox.state.checked).toEqual(false);
        expect(checkbox.getAttribute('aria-checked')).toEqual('false');
    });

    it('bleibt bei disabled per echtem Klick und Tastatur unverändert', () => {
        const checkbox = createCheckbox(['disabled']);

        expect(checkbox.getAttribute('aria-disabled')).toEqual('true');
        expect(checkbox.getAttribute('tabindex')).toEqual('-1');

        checkbox.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        checkbox.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'Enter',
            code: 'Enter',
            bubbles: true,
            cancelable: true,
        }));

        expect(checkbox.hasAttribute('checked')).toEqual(false);
        expect(checkbox.state.checked).toEqual(false);
    });

    it('unterstützt die .checked-Property (Getter/Setter) und .value()', () => {
        const checkbox = createCheckbox();

        expect(checkbox.checked).toEqual(false);
        expect(checkbox.value()).toEqual(false);

        checkbox.checked = true;
        expect(checkbox.hasAttribute('checked')).toEqual(true);
        expect(checkbox.checked).toEqual(true);
        expect(checkbox.state.checked).toEqual(true);
        expect(checkbox.value()).toEqual(true);

        checkbox.checked = false;
        expect(checkbox.hasAttribute('checked')).toEqual(false);
        expect(checkbox.checked).toEqual(false);
        expect(checkbox.state.checked).toEqual(false);
    });
});

//----------------------------------------------------------------------------------------------------
