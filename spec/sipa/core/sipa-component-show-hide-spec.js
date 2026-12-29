//----------------------------------------------------------------------------------------------------

let SipaComponentShowHideSpec = {};
SipaComponentShowHideSpec.options = {};

//----------------------------------------------------------------------------------------------------

class ShowHideComponent extends SipaComponent {
    static template = () => {
        return `<show-hide-component>Some content to show!</show-hide-component>`;
    }
}
SipaComponent.registerComponent(ShowHideComponent);
window.ShowHideComponent = ShowHideComponent;

//----------------------------------------------------------------------------------------------------

describe('SipaComponent', () => {
    beforeEach(() => {

    });
    describe('hide and show', () => {
        beforeEach(() => {
            $("playground").remove();
            $("body").append($("<playground></playground>")[0]);
        });
        it('can hide and show a component (programmatically)', function () {
            const comp = new ShowHideComponent();
            const match_init = `<show-hide-component sipa-id="[0-9]+">Some content to show!</show-hide-component>`;
            const match_hidden = `<show-hide-component sipa-id="[0-9]+" style="display: none;">Some content to show!</show-hide-component>`;
            // first init
            expect(comp.html()).toMatch(new RegExp(match_init));
            expect(comp.html()).toMatch(new RegExp(match_init)); // caching
            expect(comp.node().outerHTML).toMatch(new RegExp(match_init));
            // hide
            comp.hide();
            expect(comp.isHidden()).toEqual(true);
            expect(comp.isVisible()).toEqual(false);
            expect(comp.html()).toMatch(new RegExp(match_hidden));
            expect(comp.html()).toMatch(new RegExp(match_hidden)); // caching
            expect(comp.node().outerHTML).toMatch(new RegExp(match_hidden));
            // show again
            comp.show();
            expect(comp.isHidden()).toEqual(false);
            expect(comp.isVisible()).toEqual(true);
            expect(comp.html()).toMatch(new RegExp(match_init));
            expect(comp.html()).toMatch(new RegExp(match_init)); // caching
            expect(comp.node().outerHTML).toMatch(new RegExp(match_init));
        });
        it('can hide and show a component (declarative)', function () {
            document.querySelector("playground").appendChild($(`<show-hide-component></show-hide-component>`)[0]);
            ShowHideComponent.init();
            const comp = ShowHideComponent.all().getLast();
            comp._meta.sipa._render_period = 0; // disable as we render more than one time in period
            const match_init = `<show-hide-component sipa-id="[0-9]+">Some content to show!</show-hide-component>`;
            const match_hidden = `<show-hide-component sipa-id="[0-9]+" style="display: none;">Some content to show!</show-hide-component>`;
            let html = document.querySelector("show-hide-component").outerHTML;
            // first init
            expect(html).toMatch(new RegExp(match_init));
            expect(comp.isHidden()).toEqual(false);
            expect(comp.isVisible()).toEqual(true);
            comp.update();
            expect(comp.isHidden()).toEqual(false);
            expect(comp.isVisible()).toEqual(true);
            html = document.querySelector("show-hide-component").outerHTML;
            expect(html).toMatch(new RegExp(match_init)); // caching
            // hide
            comp.hide();
            expect(comp.isHidden()).toEqual(true);
            expect(comp.isVisible()).toEqual(false);
            html = document.querySelector("show-hide-component").outerHTML;
            expect(html).toMatch(new RegExp(match_hidden));
            comp.update();
            expect(comp.isHidden()).toEqual(true);
            expect(comp.isVisible()).toEqual(false);
            html = document.querySelector("show-hide-component").outerHTML;
            expect(html).toMatch(new RegExp(match_hidden)); // caching
            // show again
            comp.show();
            expect(comp.isHidden()).toEqual(false);
            expect(comp.isVisible()).toEqual(true);
            html = document.querySelector("show-hide-component").outerHTML;
            expect(html).toMatch(new RegExp(match_init));
            comp.update();
            expect(comp.isHidden()).toEqual(false);
            expect(comp.isVisible()).toEqual(true);
            html = document.querySelector("show-hide-component").outerHTML;
            expect(html).toMatch(new RegExp(match_init)); // caching
        });
    });
});

//----------------------------------------------------------------------------------------------------