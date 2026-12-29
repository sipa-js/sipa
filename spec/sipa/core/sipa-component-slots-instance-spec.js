//----------------------------------------------------------------------------------------------------

let SipaComponentSlotsInstanceSpec = {};
SipaComponentSlotsInstanceSpec.options = {};

//----------------------------------------------------------------------------------------------------

class SlotComponent extends SipaComponent {
}
SipaComponent.registerComponent(SlotComponent);
window.SlotComponent = SlotComponent;
class SlotNestComponent extends SipaComponent {
    static template = () => {
        return `<slot-nest-component>Nested<slot name="header"></slot><slot></slot><slot name="foobar"></slot></slot-nest-component>`;
    }
}
SipaComponent.registerComponent(SlotNestComponent);
window.SlotNestComponent = SlotNestComponent;


class SlotOneComponent extends SipaComponent {
    static template = () => {
        return `<slot-one-component><slot></slot>Slot</slot-one-component>`;
    }
}
SipaComponent.registerComponent(SlotOneComponent);
window.SlotOneComponent = SlotOneComponent;
class SlotTwoComponent extends SipaComponent {

    constructor(data, options) {
        data ??= {};
        data.name ??= "Zweiter"
        super(data, options);
    }
    static template = () => {
        return `<slot-two-component><slot></slot>Nest</slot-two-component>`;
    }
}
SipaComponent.registerComponent(SlotTwoComponent);
window.SlotTwoComponent = SlotTwoComponent;
class SlotThreeComponent extends SipaComponent {

    constructor(data, options) {
        data ??= {};
        data.name ??= "Dritter"
        super(data, options);
    }
    static template = () => {
        return `<slot-three-component><%= name %><slot></slot>Super<slot name="Kane">Kohlrabi</slot></slot-three-component>`;
    }
}
SipaComponent.registerComponent(SlotThreeComponent);
window.SlotThreeComponent = SlotThreeComponent;


//----------------------------------------------------------------------------------------------------

describe('SipaComponent', () => {
    beforeEach(() => {

    });
    describe('slots by instance', () => {
        var slot_component;
        beforeAll(() => {
            SlotComponent = window.SlotComponent = class SlotComponent extends SipaComponent {
                static template = () => {
                    return `<slot-component>Spaghetti<slot name="header"></slot><slot></slot><slot name="footer"></slot></slot-component>`;
                }
            }
        });
        it('can fill named slots', function () {
            const comp = new SlotComponent({},{
                content: `Banana<div slot="header">Header</div>`
            });
            const match = `<slot-component sipa-id="[0-9]+">Spaghetti<div slot="header">Header</div>Banana</slot-component>`;
            expect(comp.html()).toMatch(new RegExp(match));
            expect(comp.html()).toMatch(new RegExp(match));
            expect(comp.node().outerHTML).toMatch(new RegExp(match));
        });
        it('can nest components in slots', function () {
            SlotComponent = window.SlotComponent = class SlotComponent extends SipaComponent {
                static template = () => {
                    return `<slot-component>Parentus<slot name="header"></slot><slot></slot><slot name="footer"></slot>Pinguin</slot-component>`;
                }
            }
            const comp = new SlotComponent({},{
                content: `TopLevel<div slot="header"><slot-nest-component sipa-alias="nestos"><slot>Boratza</slot></slot-nest-component></div>`
            });
            const match = `<slot-component sipa-id="[0-9]+">Parentus<div slot="header"><slot-nest-component sipa-id="[0-9]+">NestedBoratza</slot-nest-component></div>TopLevelPinguin</slot-component>`;
            // first init
            expect(comp.html()).toMatch(new RegExp(match));
            // second init (check if caching is working properly)
            expect(comp.html()).toMatch(new RegExp(match));
            expect(comp.node().outerHTML).toMatch(new RegExp(match));
        });
        it('can nest components in slots twice', function () {
            const comp = new SlotOneComponent({},{
                content: `First<slot-two-component sipa-alias="nest">Second<slot-three-component sipa-alias="super">Third</slot-three-component></slot-two-component></div>`
            });
            // first init
            const match = `<slot-one-component sipa-id="[0-9]+">First<slot-two-component sipa-id="[0-9]+">Second<slot-three-component sipa-id="[0-9]+">DritterThirdSuperKohlrabi</slot-three-component>Nest</slot-two-component>Slot</slot-one-component>`;
            expect(comp.html()).toMatch(new RegExp(match));
            // second init (check if caching is working properly)
            expect(comp.html()).toMatch(new RegExp(match));
            expect(comp.node().outerHTML).toMatch(new RegExp(match));
        });
    });
});

//----------------------------------------------------------------------------------------------------