//----------------------------------------------------------------------------------------------------

let SipaComponentUpdateSpec = {};
SipaComponentUpdateSpec.options = {};

//----------------------------------------------------------------------------------------------------

class SlotUnoComponent extends SipaComponent {
    static template = () => {
        return `<slot-uno-component>Unostarto<slot></slot>Uno<%= name %><slot-tres-component sipa-alias="treso"></slot-tres-component>Unoendo</slot-uno-component>`;
    }
}
SipaComponent.registerComponent(SlotUnoComponent);
window.SlotUnoComponent = SlotUnoComponent;
class SlotDosComponent extends SipaComponent {

    constructor(data, options) {
        data ??= {};
        data.name ??= "Dosos"
        super(data, options);
    }
    static template = () => {
        return `<slot-dos-component><%= name %></slot-dos-component>`;
    }
}
SipaComponent.registerComponent(SlotDosComponent);
window.SlotDosComponent = SlotDosComponent;
class SlotTresComponent extends SipaComponent {

    constructor(data, options) {
        data ??= {};
        data.name ??= "Tresos"
        super(data, options);
    }
    static template = () => {
        return `<slot-tres-component><%= name %><slot-cuatro-component sipa-alias="cuatroso">Nothing</slot-cuatro-component></slot-tres-component>`;
    }
}
SipaComponent.registerComponent(SlotTresComponent);
window.SlotTresComponent = SlotTresComponent;
class SlotCuatroComponent extends SipaComponent {

    constructor(data, options) {
        data ??= {};
        data.name ??= "Cuasros"
        super(data, options);
    }
    static template = () => {
        return `<slot-cuatro-component><%= name %></slot-cuatro-component>`;
    }
}
SipaComponent.registerComponent(SlotCuatroComponent);
window.SlotCuatroComponent = SlotCuatroComponent;


//----------------------------------------------------------------------------------------------------

describe('SipaComponent', () => {
    beforeEach(() => {

    });
    describe('update by instance', () => {
        var slot_component;
        beforeAll(() => {
        });
        it('can update nested children and slots by parent top component', function () {
            const comp = new SlotUnoComponent({ name: "Unosos" },{
                content: `Birne<slot-dos-component sipa-alias="doso"></slot-dos-component>`
            });
            const first_match = `<slot-uno-component sipa-id="[0-9]+">UnostartoBirne<slot-dos-component sipa-id="[0-9]+">Dosos</slot-dos-component>UnoUnosos<slot-tres-component sipa-id="[0-9]+">Tresos<slot-cuatro-component sipa-id="[0-9]+">Cuasros</slot-cuatro-component></slot-tres-component>Unoendo</slot-uno-component>`;
            expect(comp.html()).toMatch(new RegExp(first_match));
            expect(comp.html()).toMatch(new RegExp(first_match)); // check cache
            expect(comp.node().outerHTML).toMatch(new RegExp(first_match));
            comp.update({name: "Unostara"});
            const second_match = `<slot-uno-component sipa-id="[0-9]+">UnostartoBirne<slot-dos-component sipa-id="[0-9]+">Dosos</slot-dos-component>UnoUnostara<slot-tres-component sipa-id="[0-9]+">Tresos<slot-cuatro-component sipa-id="[0-9]+">Cuasros</slot-cuatro-component></slot-tres-component>Unoendo</slot-uno-component>`;
            expect(comp.html()).toMatch(new RegExp(second_match));
            expect(comp.node().outerHTML).toMatch(new RegExp(second_match));
            comp.update({name: "Barbara", treso: { name: "Tretos", cuatroso: { name: "Cuatros" } }, doso: { name: "Dotos" } });
            const third_match = `<slot-uno-component sipa-id="[0-9]+">UnostartoBirne<slot-dos-component sipa-id="[0-9]+">Dotos</slot-dos-component>UnoBarbara<slot-tres-component sipa-id="[0-9]+">Tretos<slot-cuatro-component sipa-id="[0-9]+">Cuatros</slot-cuatro-component></slot-tres-component>Unoendo</slot-uno-component>`;
            expect(comp.html()).toMatch(new RegExp(third_match));
            expect(comp.node().outerHTML).toMatch(new RegExp(third_match));
        });
    });
});

//----------------------------------------------------------------------------------------------------