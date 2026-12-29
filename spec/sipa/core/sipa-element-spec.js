//----------------------------------------------------------------------------------------------------

describe('SipaElement Core & Lifecycle', () => {
    let sandbox;

    beforeEach(() => {
        sandbox = document.createElement('div');
        sandbox.id = 'sipa-element-core-sandbox';
        document.body.appendChild(sandbox);
    });

    afterEach(() => {
        sandbox.remove();
    });

    describe('define(), tagName(), instanceOfElement()', () => {
        it('registers classes idempotently with auto dash-case or explicit tag names and rejects missing hyphens', () => {
            class SeCoreAutoTag extends SipaElement {
                template() { return `<span>auto</span>`; }
            }
            expect(SeCoreAutoTag.tagName()).toBe('se-core-auto-tag');
            expect(SipaElement.define(SeCoreAutoTag)).toBe(SeCoreAutoTag);
            expect(customElements.get('se-core-auto-tag')).toBe(SeCoreAutoTag);
            // Idempotent re-define
            expect(() => SipaElement.define(SeCoreAutoTag)).not.toThrow();

            class SeCoreExplicitClass extends SipaElement {
                template() { return `<span>explicit</span>`; }
            }
            SipaElement.define(SeCoreExplicitClass, 'se-core-custom-name');
            expect(customElements.get('se-core-custom-name')).toBe(SeCoreExplicitClass);

            class InvalidTag extends SipaElement {}
            expect(() => SipaElement.define(InvalidTag, 'nohyphen')).toThrowError(/hyphen/i);
        });

        it('resolves instanceOfElement() strictly by class hierarchy including Text nodes', () => {
            class SeCoreOuterEl extends SipaElement {
                template() { return `<div class="outer-wrap"><se-core-inner-el></se-core-inner-el></div>`; }
            }
            class SeCoreInnerEl extends SipaElement {
                template() { return `<span class="inner-lbl">Hello</span>`; }
            }
            SipaElement.define(SeCoreInnerEl);
            SipaElement.define(SeCoreOuterEl);

            const outer = new SeCoreOuterEl();
            outer.appendTo(sandbox);
            const inner = outer.querySelector('se-core-inner-el');
            const textNode = inner.querySelector('.inner-lbl').firstChild;

            expect(SeCoreInnerEl.instanceOfElement(textNode)).toBe(inner);
            expect(SeCoreOuterEl.instanceOfElement(textNode)).toBe(outer);
            expect(SipaElement.instanceOfElement(textNode)).toBe(inner);
            expect(SeCoreInnerEl.instanceOfElement(outer)).toBeUndefined();
            expect(SipaElement.instanceOfElement(null)).toBeUndefined();
        });
    });

    describe('static defaults, cloning, initialData and value()', () => {
        it('deep-clones static defaults per instance while preserving initialData references and non-plain values', () => {
            const sampleFn = () => 42;
            const initialDate = new Date('2026-01-15T12:00:00Z');
            const passedRef = { id: 7 };

            class SeCoreDefaultsEl extends SipaElement {
                static defaults = {
                    items: ['a'],
                    nested: { flag: true },
                    created: initialDate,
                    map: new Map([['k', 'v']]),
                    set: new Set([1, 2]),
                    callback: sampleFn,
                    value: 'default-value',
                };
            }
            SipaElement.define(SeCoreDefaultsEl);

            const el1 = new SeCoreDefaultsEl();
            const el2 = new SeCoreDefaultsEl({ extra: passedRef });

            el1.state.items.push('b');
            el1.state.nested.flag = false;
            el1.state.created.setFullYear(2030);
            el1.state.map.set('k', 'changed');
            el1.state.set.add(3);

            expect(el2.state.items).toEqual(['a']);
            expect(el2.state.nested.flag).toBe(true);
            expect(el2.state.created.getUTCFullYear()).toBe(2026);
            expect(el2.state.map.get('k')).toBe('v');
            expect(el2.state.set.has(3)).toBe(false);
            expect(el1.state.callback).toBe(sampleFn);
            expect(el2.state.extra).toBe(passedRef);
            expect(el1.value()).toBe('default-value');

            const cloned = el2.cloneData();
            expect(cloned).toEqual(el2.state);
            expect(cloned.items).not.toBe(el2.state.items);
        });
    });

    describe('Lifecycle hooks', () => {
        it('calls onInit once, onConnect on re-attach, onBeforeRender/onAfterRender on render, and skips onDestroy on DOM moves', async () => {
            const events = [];

            class SeCoreLifecycleEl extends SipaElement {
                static defaults = { count: 0 };
                onInit() { events.push('init'); }
                onConnect() { events.push('connect'); }
                onBeforeRender() { events.push('beforeRender'); }
                onAfterRender() { events.push('afterRender'); }
                onDestroy() { events.push('destroy'); }
                template() { return `<span><%= it.count %></span>`; }
            }
            SipaElement.define(SeCoreLifecycleEl);

            const el = new SeCoreLifecycleEl();
            el.appendTo(sandbox);
            expect(events).toEqual(['beforeRender', 'afterRender', 'init']);

            await el.update({ count: 1 });
            expect(events).toEqual(['beforeRender', 'afterRender', 'init', 'beforeRender', 'afterRender']);

            // DOM move: must call onConnect, NOT onInit or onDestroy
            const target = document.createElement('div');
            sandbox.appendChild(target);
            target.appendChild(el);
            await Promise.resolve();
            expect(events).toEqual(['beforeRender', 'afterRender', 'init', 'beforeRender', 'afterRender', 'connect']);

            // Real removal triggers onDestroy after microtask
            el.remove();
            await Promise.resolve();
            expect(events[events.length - 1]).toBe('destroy');

            // destroy() is idempotent
            el.destroy();
            expect(events.filter((e) => e === 'destroy').length).toBe(1);
        });
    });

    describe('DOM API and native HTMLElement safety', () => {
        it('supports show/hide, class helpers, parent/parentTop, child/childElements, alias, appendTo/prependTo/replace', () => {
            class SeCoreApiChild extends SipaElement {
                static defaults = { name: '' };
                template() { return `<em class="c-lbl"><%= it.name %></em>`; }
            }
            class SeCoreApiParent extends SipaElement {
                template() {
                    return `
                        <div class="wrapper">
                            <se-core-api-child data-alias="first" name="One"></se-core-api-child>
                            <div class="nested">
                                <se-core-api-child data-alias="second" name="Two"></se-core-api-child>
                            </div>
                        </div>
                    `;
                }
            }
            class SeCoreApiGrandParent extends SipaElement {
                template() {
                    return `<section><se-core-api-parent data-alias="mid"></se-core-api-parent></section>`;
                }
            }
            SipaElement.define(SeCoreApiChild);
            SipaElement.define(SeCoreApiParent);
            SipaElement.define(SeCoreApiGrandParent);

            const gp = new SeCoreApiGrandParent();
            gp.appendTo(`#${sandbox.id}`);
            const mid = gp.child('mid');
            const first = mid.child('first');
            const second = mid.child('second');

            // Grandparent childElements() stops at mid boundary
            expect(gp.childElements()).toEqual([mid]);
            expect(mid.childElements()).toEqual([first, second]);
            expect(first.alias()).toBe('first');
            expect(gp.alias()).toBeUndefined();
            expect(first.parent()).toBe(mid);
            expect(first.parentTop()).toBe(gp);
            expect(first.parentTop(SeCoreApiParent)).toBe(mid);

            // Visibility
            expect(gp.isVisible()).toBe(true);
            gp.hide();
            expect(gp.isHidden()).toBe(true);
            expect(gp.isVisible()).toBe(false);
            expect(gp.hidden).toBe(true);
            gp.show();
            expect(gp.isVisible()).toBe(true);

            // Class helpers
            gp.addClass('alpha beta');
            expect(gp.hasClass('alpha beta')).toBe(true);
            gp.removeClass('alpha');
            expect(gp.hasClass('alpha')).toBe(false);
            expect(gp.hasClass('beta')).toBe(true);

            // appendTo / prependTo / replace with selectors and Elements
            const holder = document.createElement('div');
            holder.id = 'se-core-holder';
            sandbox.appendChild(holder);
            const placeholder = document.createElement('div');
            holder.appendChild(placeholder);

            const rep = new SeCoreApiChild({ name: 'Rep' });
            rep.replace(placeholder);
            expect(holder.firstElementChild).toBe(rep);

            const pre = new SeCoreApiChild({ name: 'Pre' });
            pre.prependTo('#se-core-holder');
            expect(holder.firstElementChild).toBe(pre);

            // Native HTMLElement methods remain untouched
            const nativeChild = document.createElement('span');
            pre.append(nativeChild);
            expect(pre.children.length).toBeGreaterThan(0);
            expect(pre.contains(nativeChild)).toBe(true);
        });
    });

    describe('emit() and mixed instance(el)', () => {
        it('emits CustomEvents that trigger native onchange handlers and addEventListener', () => {
            class SeCoreEmitEl extends SipaElement {
                fire() {
                    this.emit('change', { ok: true });
                    this.emit('custom-action', { id: 9 });
                }
                template() { return `<button>Go</button>`; }
            }
            SipaElement.define(SeCoreEmitEl);

            const el = new SeCoreEmitEl();
            el.setAttribute('onchange', 'window.__seCoreOnChangeDetail = event.detail;');
            let customDetail = null;
            el.addEventListener('custom-action', (e) => { customDetail = e.detail; });
            el.appendTo(sandbox);

            el.fire();
            expect(window.__seCoreOnChangeDetail).toEqual({ ok: true });
            expect(customDetail).toEqual({ id: 9 });
            delete window.__seCoreOnChangeDetail;
        });

        it('resolves instance(el) step by step for mixed SipaComponent <-> SipaElement nesting', () => {
            class SeCoreMixEl extends SipaElement {
                template() { return `<button class="se-btn">SE</button>`; }
            }
            SipaElement.define(SeCoreMixEl);

            class SeCoreMixComponent extends SipaComponent {}
            SeCoreMixComponent.template = () => `<se-core-mix-component><button class="sc-btn">SC</button></se-core-mix-component>`;
            SipaComponent.registerComponent(SeCoreMixComponent);

            const outerEl = new SeCoreMixEl();
            outerEl.appendTo(sandbox);

            const legacyComp = new SeCoreMixComponent();
            const legacyNode = legacyComp.node();
            outerEl.appendChild(legacyNode);

            const innerEl = new SeCoreMixEl();
            legacyNode.appendChild(innerEl);

            expect(instance(outerEl)).toBe(outerEl);
            expect(instance(outerEl.querySelector('.se-btn'))).toBe(outerEl);
            expect(instance(legacyNode.querySelector('.sc-btn'))).toBe(legacyComp);
            expect(instance(innerEl.querySelector('.se-btn'))).toBe(innerEl);
            expect(instance(innerEl.querySelector('.se-btn').firstChild)).toBe(innerEl);
            expect(instance(document)).toBeUndefined();
            expect(instance(null)).toBeUndefined();

            legacyComp.destroy();
        });
    });
});

//----------------------------------------------------------------------------------------------------
