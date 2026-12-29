//----------------------------------------------------------------------------------------------------

describe('SipaElement Morphdom, Workaround Preservation & Batching', () => {
    let sandbox;

    beforeEach(() => {
        sandbox = document.createElement('div');
        sandbox.id = 'sipa-element-morphdom-sandbox';
        document.body.appendChild(sandbox);
    });

    afterEach(() => {
        sandbox.remove();
    });

    describe('Child component boundaries', () => {
        it('never overwrites child SipaElement Light DOM during parent re-render', async () => {
            class SeMorphChild extends SipaElement {
                static defaults = { label: 'init' };
                template() { return `<div class="child-inner"><span><%= it.label %></span></div>`; }
            }
            class SeMorphParent extends SipaElement {
                static defaults = { title: 'A' };
                template() {
                    return `
                        <h1><%= it.title %></h1>
                        <se-morph-child data-alias="c" label="keep-me"></se-morph-child>
                    `;
                }
            }
            SipaElement.define(SeMorphChild);
            SipaElement.define(SeMorphParent);

            const parent = new SeMorphParent();
            parent.appendTo(sandbox);
            const child = parent.child('c');
            const innerDiv = child.querySelector('.child-inner');

            await parent.update({ title: 'B' });
            expect(parent.querySelector('h1').textContent).toBe('B');
            expect(child.querySelector('.child-inner')).toBe(innerDiv);
            expect(innerDiv.textContent).toBe('keep-me');
        });
    });

    describe('Workaround modding preservation (3 layers)', () => {
        it('preserves externally added classes, attributes, and inline styles across multiple re-renders while still applying template updates', async () => {
            class SeMorphHostChild extends SipaElement {
                static defaults = { label: 'C' };
                template() { return `<span><%= it.label %></span>`; }
            }
            class SeMorphDiffEl extends SipaElement {
                static defaults = {
                    done: false,
                    hint: 'v1',
                };
                template() {
                    return `
                        <span class="label<%= it.done ? ' is-done' : '' %>" data-state="<%= it.hint %>" style="color: black;">Text</span>
                        <se-morph-host-child class="base" label="<%= it.hint %>"></se-morph-host-child>
                    `;
                }
            }
            SipaElement.define(SeMorphHostChild);
            SipaElement.define(SeMorphDiffEl);

            const el = new SeMorphDiffEl();
            el.appendTo(sandbox);

            const lbl = el.querySelector('.label');
            lbl.classList.add('temp-highlight');
            lbl.setAttribute('data-mod', 'on');
            lbl.style.outline = '2px solid red';

            const childHost = el.querySelector('se-morph-host-child');
            childHost.addClass('external-host-mod');

            // Render 1: template adds is-done and updates data-state
            await el.update({ done: true, hint: 'v2' });
            expect(lbl.classList.contains('label')).toBe(true);
            expect(lbl.classList.contains('is-done')).toBe(true);
            expect(lbl.classList.contains('temp-highlight')).toBe(true);
            expect(lbl.getAttribute('data-state')).toBe('v2');
            expect(lbl.getAttribute('data-mod')).toBe('on');
            expect(lbl.style.outline).toContain('red');
            expect(lbl.style.color).toBe('black');
            expect(childHost.hasClass('base')).toBe(true);
            expect(childHost.hasClass('external-host-mod')).toBe(true);

            // Render 2: template removes is-done; foreign mods MUST still survive
            await el.update({ done: false, hint: 'v3' });
            expect(lbl.classList.contains('is-done')).toBe(false);
            expect(lbl.classList.contains('temp-highlight')).toBe(true);
            expect(lbl.getAttribute('data-state')).toBe('v3');
            expect(lbl.getAttribute('data-mod')).toBe('on');
            expect(lbl.style.outline).toContain('red');
            expect(childHost.hasClass('external-host-mod')).toBe(true);
        });

        it('protects data-ignore subtrees and data-keep injected nodes', async () => {
            class SeMorphOptOutEl extends SipaElement {
                static defaults = { version: 1 };
                template() {
                    return `
                        <p class="ver">v<%= it.version %></p>
                        <div class="widget" data-ignore><span class="orig">init</span></div>
                    `;
                }
            }
            SipaElement.define(SeMorphOptOutEl);

            const el = new SeMorphOptOutEl();
            el.appendTo(sandbox);

            const widget = el.querySelector('.widget');
            const injected = document.createElement('em');
            injected.textContent = '3RD-PARTY';
            widget.appendChild(injected);

            const keepBadge = document.createElement('span');
            keepBadge.setAttribute('data-keep', '');
            keepBadge.textContent = 'KEEP ME';
            el.appendChild(keepBadge);

            await el.update({ version: 2 });
            expect(el.querySelector('.ver').textContent).toBe('v2');
            expect(widget.contains(injected)).toBe(true);
            expect(el.contains(keepBadge)).toBe(true);
        });

        it('reorders and updates lists stably by data-key and id while scoping keys against child internals', async () => {
            class SeMorphScopedChild extends SipaElement {
                template() { return `<div id="shared-id" data-key="shared-key">child-inner</div>`; }
            }
            class SeMorphListEl extends SipaElement {
                static defaults = {
                    rows: [
                        { id: '1', label: 'First' },
                        { id: '2', label: 'Second' },
                        { id: '3', label: 'Third' },
                    ],
                };
                template() {
                    return `
                        <div id="shared-id" data-key="shared-key" class="parent-box">parent-box</div>
                        <se-morph-scoped-child></se-morph-scoped-child>
                        <ul class="key-list">
                            <% it.rows.forEach((r) => { %>
                                <li data-key="row-<%= r.id %>"><%= r.label %></li>
                            <% }) %>
                        </ul>
                        <ul class="id-list">
                            <% it.rows.forEach((r) => { %>
                                <li id="item-<%= r.id %>"><%= r.label %></li>
                            <% }) %>
                        </ul>
                    `;
                }
            }
            SipaElement.define(SeMorphScopedChild);
            SipaElement.define(SeMorphListEl);

            const el = new SeMorphListEl();
            el.appendTo(sandbox);

            const parentBox = el.querySelector('.parent-box');
            const childInner = el.querySelector('#shared-id:not(.parent-box)');
            const key1 = el.querySelector('[data-key="row-1"]');
            const key3 = el.querySelector('[data-key="row-3"]');
            key1.classList.add('mod-row');
            const id2 = el.querySelector('#item-2');

            await el.update({
                rows: [
                    { id: '3', label: 'Third!' },
                    { id: '0', label: 'Inserted' },
                    { id: '1', label: 'First!' },
                    { id: '2', label: 'Second!' },
                ],
            });

            // Scoped keys did not collide with child's identical id/data-key
            expect(el.querySelector('.parent-box')).toBe(parentBox);
            expect(el.querySelector('se-morph-scoped-child > div')).toBe(childInner);

            const keyRows = el.querySelectorAll('.key-list li');
            expect(keyRows.length).toBe(4);
            expect(keyRows[0]).toBe(key3);
            expect(keyRows[2]).toBe(key1);
            expect(key1.classList.contains('mod-row')).toBe(true);
            expect(keyRows[2].textContent).toBe('First!');

            expect(el.querySelector('#item-2')).toBe(id2);
            expect(id2.textContent).toBe('Second!');

            // Removing an item discards only that node
            await el.update({ rows: [{ id: '1', label: 'Only One' }] });
            expect(el.querySelectorAll('.key-list li').length).toBe(1);
            expect(el.querySelector('.key-list li')).toBe(key1);
        });
    });

    describe('Batching & throttling', () => {
        it('batches 100 synchronous updates into 1 microtask render and supports sync:true, render(), reset and render:false', async () => {
            let renders = 0;

            class SeMorphBatchEl extends SipaElement {
                static defaults = { n: 0, extra: 'keep' };
                onAfterRender() { renders++; }
                template() { return `<span><%= it.n %>|<%= it.extra || '' %></span>`; }
            }
            SipaElement.define(SeMorphBatchEl);

            const el = new SeMorphBatchEl();
            el.appendTo(sandbox);
            expect(renders).toBe(1);

            let last;
            for (let i = 1; i <= 100; i++) {
                last = el.update({ n: i });
            }
            await last;
            expect(renders).toBe(2);
            expect(el.textContent).toBe('100|keep');

            // sync: true renders immediately
            el.update({ n: 200 }, { sync: true });
            expect(renders).toBe(3);
            expect(el.textContent).toBe('200|keep');

            // render: false mutates state without rendering until render() is called
            await el.update({ n: 300 }, { render: false });
            expect(renders).toBe(3);
            expect(el.textContent).toBe('200|keep');
            el.render();
            expect(renders).toBe(4);
            expect(el.textContent).toBe('300|keep');

            // reset: true replaces state
            await el.update({ n: 1 }, { reset: true });
            expect(el.state).toEqual({ n: 1 });
            expect(el.textContent).toBe('1|');
        });

        it('supports renderPeriod = "frame" (requestAnimationFrame) and numeric trailing-edge throttle with disconnect cleanup', async () => {
            let frameRenders = 0;

            class SeMorphFrameEl extends SipaElement {
                static renderPeriod = 'frame';
                static defaults = { n: 0 };
                onAfterRender() { frameRenders++; }
                template() { return `<span><%= it.n %></span>`; }
            }
            SipaElement.define(SeMorphFrameEl);

            const fEl = new SeMorphFrameEl();
            fEl.appendTo(sandbox);
            expect(frameRenders).toBe(1);

            const p1 = fEl.update({ n: 1 });
            fEl.update({ n: 2 });
            await p1;
            expect(frameRenders).toBe(2);
            expect(fEl.textContent).toBe('2');

            // Trailing-edge throttle
            let throttleRenders = 0;
            class SeMorphThrottleEl extends SipaElement {
                static renderPeriod = 50;
                static defaults = { n: 0 };
                onAfterRender() { throttleRenders++; }
                template() { return `<span><%= it.n %></span>`; }
            }
            SipaElement.define(SeMorphThrottleEl);

            const tEl = new SeMorphThrottleEl();
            tEl.appendTo(sandbox);
            expect(throttleRenders).toBe(1);

            tEl.update({ n: 10 });
            tEl.update({ n: 20 });
            tEl.update({ n: 30 });
            await new Promise((r) => setTimeout(r, 90));
            expect(throttleRenders).toBe(2);
            expect(tEl.textContent).toBe('30');

            // Disconnect cancels pending throttle timer
            tEl.update({ n: 999 });
            tEl.remove();
            await new Promise((r) => setTimeout(r, 80));
            expect(throttleRenders).toBe(2);
        });
    });
});

//----------------------------------------------------------------------------------------------------
