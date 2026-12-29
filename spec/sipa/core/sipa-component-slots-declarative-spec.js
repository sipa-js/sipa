//----------------------------------------------------------------------------------------------------

let SipaComponentSlotsDeclarativeSpec = {};
SipaComponentSlotsDeclarativeSpec.options = {};

//----------------------------------------------------------------------------------------------------


//----------------------------------------------------------------------------------------------------

class SlotComponent extends SipaComponent {}
SipaComponent.registerComponent(SlotComponent);
window.SlotComponent = SlotComponent;

describe('SipaComponent', () => {
    beforeEach(() => {

    });
    describe('slots by declaration', () => {
        var slot_component;
        beforeAll(() => {
            SlotComponent.template = () => {
                return `<slot-component>Spaghetti<slot name="header"></slot><slot></slot><slot name="footer"></slot></slot-component>`;
            };
        });
        it('can fill named slots', function () {
            document.querySelector("body").append($(`<slot-component>Banana<div slot="header">Header</div></slot-component>`)[0]);
            SlotComponent.init();
            const match = `<slot-component sipa-id="[0-9]+">Spaghetti<div slot="header">Header</div>Banana</slot-component>`;
            expect(document.querySelector("slot-component").outerHTML).toMatch(new RegExp(match));
            SlotComponent.all()[0].update();
            expect(document.querySelector("slot-component").outerHTML).toMatch(new RegExp(match));
        });
    });
});

//----------------------------------------------------------------------------------------------------