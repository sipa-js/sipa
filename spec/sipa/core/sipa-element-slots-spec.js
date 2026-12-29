//----------------------------------------------------------------------------------------------------

describe('SipaElement Light DOM Slots', () => {
    let sandbox;

    beforeEach(() => {
        sandbox = document.createElement('div');
        sandbox.id = 'sipa-element-slots-sandbox';
        document.body.appendChild(sandbox);
    });

    afterEach(() => {
        sandbox.remove();
    });

    it('renders fallbacks (ignoring whitespace-only text nodes) and exposes slots() + CSS display: contents', async () => {
        class SeSlotBox extends SipaElement {
            static defaults = { fallback: 'Fallback Body' };
            template() {
                return `
                    <div class="box">
                        <slot name="header">Fallback Header</slot>
                        <div class="body"><slot><%= it.fallback %></slot></div>
                    </div>
                `;
            }
        }
        SipaElement.define(SeSlotBox);

        // Only whitespace + named header slot -> default slot MUST keep its fallback
        sandbox.innerHTML = `
            <se-slot-box>
                <span slot="header">Custom Header</span>
            </se-slot-box>
        `;
        const box = sandbox.querySelector('se-slot-box');
        expect(box.slots().header.textContent).toBe('Custom Header');
        expect(box.slots().default.textContent).toBe('Fallback Body');
        expect(window.getComputedStyle(box.slots().header).display).toBe('contents');

        // Self re-render protects filled header slot AND updates unfilled default fallback
        await box.update({ fallback: 'New Fallback' });
        expect(box.slots().header.textContent).toBe('Custom Header');
        expect(box.slots().default.textContent).toBe('New Fallback');
    });

    it('preserves live nodes, event listeners, and child SipaElement state across self re-renders', async () => {
        class SeSlotInnerEl extends SipaElement {
            static defaults = { count: 0 };
            inc() { this.update({ count: this.state.count + 1 }, { sync: true }); }
            template() { return `<b class="cnt"><%= it.count %></b>`; }
        }
        class SeSlotPanel extends SipaElement {
            static defaults = { title: 'Title' };
            template() {
                return `
                    <div class="panel">
                        <h3><%= it.title %></h3>
                        <slot></slot>
                    </div>
                `;
            }
        }
        SipaElement.define(SeSlotInnerEl);
        SipaElement.define(SeSlotPanel);

        let clicks = 0;
        const panel = document.createElement('se-slot-panel');
        const btn = document.createElement('button');
        btn.textContent = 'Tap';
        btn.addEventListener('click', () => clicks++);
        const innerEl = new SeSlotInnerEl();
        panel.appendChild(btn);
        panel.appendChild(innerEl);
        sandbox.appendChild(panel);

        innerEl.inc();
        btn.click();
        expect(clicks).toBe(1);
        expect(innerEl.querySelector('.cnt').textContent).toBe('1');

        await panel.update({ title: 'Updated' });
        expect(panel.querySelector('h3').textContent).toBe('Updated');
        expect(panel.slots().default.contains(btn)).toBe(true);
        expect(panel.querySelector('se-slot-inner-el')).toBe(innerEl);
        expect(innerEl.querySelector('.cnt').textContent).toBe('1');
        btn.click();
        expect(clicks).toBe(2);
    });

    it('patches slot contents dynamically from parent in-place and restores fallback when emptied', async () => {
        class SeSlotCard extends SipaElement {
            static defaults = { title: 'Card' };
            template() {
                return `
                    <div class="card">
                        <h4><%= it.title %></h4>
                        <slot name="header">No Header</slot>
                        <div class="content"><slot>No Body</slot></div>
                    </div>
                `;
            }
        }
        class SeSlotHost extends SipaElement {
            static defaults = { count: 1, showHeader: true };
            template() {
                return `
                    <se-slot-card title="HostCard">
                        <% if (it.showHeader) { %>
                            <span slot="header" class="hdr">Header <%= it.count %></span>
                        <% } %>
                        <p class="body-p">Count: <%= it.count %></p>
                    </se-slot-card>
                `;
            }
        }
        SipaElement.define(SeSlotCard);
        SipaElement.define(SeSlotHost);

        const host = new SeSlotHost();
        host.appendTo(sandbox);
        const card = host.querySelector('se-slot-card');
        const bodyP = card.querySelector('.body-p');
        bodyP.classList.add('slot-mod');

        expect(card.slots().header.textContent).toBe('Header 1');
        expect(bodyP.textContent).toBe('Count: 1');

        await host.update({ count: 2 });
        expect(card.querySelector('.body-p')).toBe(bodyP);
        expect(bodyP.textContent).toBe('Count: 2');
        expect(bodyP.classList.contains('slot-mod')).toBe(true);
        expect(card.slots().header.textContent).toBe('Header 2');

        // Emptying named slot restores its fallback
        await host.update({ showHeader: false });
        expect(card.slots().header.textContent).toBe('No Header');
    });

    it('keeps nested slotting elements isolated without mixing own <slot> containers', () => {
        class SeSlotNestOuter extends SipaElement {
            template() {
                return `
                    <div class="outer">
                        <slot name="outer-head">Outer Fallback</slot>
                        <se-slot-nest-inner>
                            <span slot="inner-head">From Outer</span>
                            <em class="inner-body">Inner Body</em>
                        </se-slot-nest-inner>
                    </div>
                `;
            }
        }
        class SeSlotNestInner extends SipaElement {
            template() {
                return `
                    <div class="inner">
                        <slot name="inner-head">Inner Fallback</slot>
                        <div class="inner-slot"><slot>Empty</slot></div>
                    </div>
                `;
            }
        }
        SipaElement.define(SeSlotNestInner);
        SipaElement.define(SeSlotNestOuter);

        sandbox.innerHTML = `<se-slot-nest-outer><strong slot="outer-head">Top Title</strong></se-slot-nest-outer>`;
        const outer = sandbox.querySelector('se-slot-nest-outer');
        const inner = outer.querySelector('se-slot-nest-inner');

        expect(Object.keys(outer.slots())).toEqual(['outer-head']);
        expect(outer.slots()['outer-head'].textContent).toBe('Top Title');
        expect(Object.keys(inner.slots())).toEqual(['inner-head', 'default']);
        expect(inner.slots()['inner-head'].textContent).toBe('From Outer');
        expect(inner.slots().default.querySelector('.inner-body').textContent).toBe('Inner Body');
    });
});

//----------------------------------------------------------------------------------------------------
