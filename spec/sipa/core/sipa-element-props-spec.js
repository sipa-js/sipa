//----------------------------------------------------------------------------------------------------

describe('SipaElement Props, Attributes, Alias & DataTree', () => {
    let sandbox;

    beforeEach(() => {
        sandbox = document.createElement('div');
        sandbox.id = 'sipa-element-props-sandbox';
        document.body.appendChild(sandbox);
    });

    afterEach(() => {
        sandbox.remove();
    });

    describe('Attribute mapping, type inference & observedAttributes', () => {
        it('infers String, Number, Boolean, BigInt, JSON and ignores reserved attributes', async () => {
            class SePropsTypesEl extends SipaElement {
                static defaults = {
                    first_name: '',
                    itemId: 0,
                    zip: '',
                    count: 0,
                    active: false,
                    big_id: 0n,
                    config: null,
                    tags: [],
                };
                static extraAttributes = ['disabled'];

                template() {
                    return `<span class="out"><%= it.first_name %>|<%= it.itemId %>|<%= it.zip %>|<%= it.count %>|<%= it.active %>|<%= it.big_id.toString() %>|<%= it.config ? it.config.a : '' %>|<%= it.tags.length %></span>`;
                }
            }
            SipaElement.define(SePropsTypesEl);

            sandbox.innerHTML = `<se-props-types-el id="pt-1" class="ext" style="color: blue;" data-note="x" aria-label="lbl" first-name="Max" item-id="12" zip="01234" count="5" active big-id="9007199254740993" config='{"a":123}' tags='["x","y"]'></se-props-types-el>`;
            const el = sandbox.querySelector('se-props-types-el');

            expect(el.state.first_name).toBe('Max');
            expect(el.state.itemId).toBe(12);
            expect(el.state.zip).toBe('01234');
            expect(el.state.count).toBe(5);
            expect(el.state.active).toBe(true);
            expect(el.state.big_id).toBe(9007199254740993n);
            expect(el.state.config).toEqual({ a: 123 });
            expect(el.state.tags).toEqual(['x', 'y']);

            // Reserved attributes stay out of state
            expect(el.state.id).toBeUndefined();
            expect(el.state.class).toBeUndefined();
            expect(el.state.style).toBeUndefined();
            expect(el.state.disabled).toBeUndefined();
            expect(SePropsTypesEl.observedAttributes).toContain('disabled');
            expect(SePropsTypesEl.observedAttributes).toContain('first-name');

            // Invalid number falls back to default
            el.setAttribute('count', 'not-a-number');
            await Promise.resolve();
            expect(el.state.count).toBe(0);

            // External setAttribute/removeAttribute syncs state
            el.setAttribute('first-name', 'Erika');
            el.setAttribute('active', 'false');
            el.setAttribute('count', '42');
            await Promise.resolve();
            expect(el.querySelector('.out').textContent).toBe('Erika|12|01234|42|false|9007199254740993|123|2');

            el.setAttribute('active', '');
            await Promise.resolve();
            expect(el.state.active).toBe(true);
            el.removeAttribute('active');
            await Promise.resolve();
            expect(el.state.active).toBe(false);
        });
    });

    describe('prop() reference passing', () => {
        it('passes exact JS references, strips token attributes, clears registry, handles nested sync renders & pending props', async () => {
            let cardRenders = 0;

            class SePropsCard extends SipaElement {
                static defaults = {
                    title: '',
                    user: null,
                    tags: [],
                    created: null,
                    onPing: null,
                };
                onAfterRender() { cardRenders++; }
                template() {
                    return `<div class="card"><b><%= it.user ? it.user.name : '' %></b><span><%= it.tags.length %></span></div>`;
                }
            }
            class SePropsInnerSync extends SipaElement {
                static defaults = { payload: null };
                template() { return `<em><%= it.payload ? it.payload.val : '' %></em>`; }
            }
            class SePropsDashboard extends SipaElement {
                static defaults = {
                    users: [],
                    allTags: [],
                    created: null,
                    onPing: null,
                    extra: null,
                };
                onAfterRender() {
                    if (this.state.extra && !this._didNested) {
                        this._didNested = true;
                        const inner = this.querySelector('se-props-inner-sync');
                        if (inner) inner.render();
                    }
                }
                template() {
                    return `
                        <div class="board">
                            <% it.users.forEach((user) => { %>
                                <se-props-card
                                    data-key="u-<%= user.id %>"
                                    title="Member"
                                    user="<%= prop(user) %>"
                                    tags="<%= prop(it.allTags) %>"
                                    created="<%= prop(it.created) %>"
                                    on-ping="<%= prop(it.onPing) %>">
                                </se-props-card>
                            <% }) %>
                            <se-props-inner-sync payload="<%= prop(it.extra) %>"></se-props-inner-sync>
                        </div>
                    `;
                }
            }
            SipaElement.define(SePropsCard);
            SipaElement.define(SePropsInnerSync);
            SipaElement.define(SePropsDashboard);

            const u1 = { id: 1, name: 'Anna' };
            const u2 = { id: 2, name: 'Ben' };
            const tags = ['vip', 'beta'];
            const created = new Date('2026-03-15T10:00:00Z');
            const onPing = () => 'pong';
            const extra = { val: 77 };

            const board = new SePropsDashboard({ users: [u1, u2], allTags: tags, created, onPing, extra });
            board.appendTo(sandbox);

            expect(SipaElement._propRegistry.size).toBe(0);
            const cards = board.querySelectorAll('se-props-card');
            expect(cards[0].state.user).toBe(u1);
            expect(cards[0].state.tags).toBe(tags);
            expect(cards[0].state.created).toBe(created);
            expect(cards[0].state.onPing).toBe(onPing);
            expect(cards[1].state.user).toBe(u2);
            expect(cards[0].hasAttribute('user')).toBe(false);
            expect(cards[0].hasAttribute('tags')).toBe(false);
            expect(cards[0].getAttribute('title')).toBe('Member');
            expect(board.querySelector('se-props-inner-sync').state.payload).toBe(extra);
            expect(board.querySelector('se-props-inner-sync em').textContent).toBe('77');

            // Same references must NOT trigger child re-renders
            const rendersBeforeSame = cardRenders;
            await board.update({ users: [u1, u2] });
            await Promise.resolve();
            expect(cardRenders).toBe(rendersBeforeSame);
            expect(SipaElement._propRegistry.size).toBe(0);

            // Replace one reference -> only that child re-renders
            const u1Next = { id: 1, name: 'Anna-Marie' };
            await board.update({ users: [u1Next, u2] });
            await Promise.resolve();
            expect(cards[0].state.user).toBe(u1Next);
            expect(cards[0].querySelector('b').textContent).toBe('Anna-Marie');
            expect(cards[1].state.user).toBe(u2);
            expect(cardRenders).toBe(rendersBeforeSame + 1);

            // Pending props for not-yet-upgraded custom element
            const pendingEl = document.createElement('se-props-late-el');
            const latePayload = { ready: true };
            pendingEl.__sipaPendingProps = { payload: latePayload };
            sandbox.appendChild(pendingEl);

            class SePropsLateEl extends SipaElement {
                static defaults = { payload: null };
                template() { return `<i><%= it.payload && it.payload.ready ? 'YES' : 'NO' %></i>`; }
            }
            SipaElement.define(SePropsLateEl);
            expect(pendingEl.state.payload).toBe(latePayload);
            expect(pendingEl.querySelector('i').textContent).toBe('YES');
        });
    });

    describe('Loop-free Child -> Parent -> Child flow', () => {
        it('does not re-render child when parent echoes back the emitted value', async () => {
            let labelRenders = 0;

            class SePropsEditable extends SipaElement {
                static defaults = { text: '' };
                onAfterRender() { labelRenders++; }
                save(nextText) {
                    this.update({ text: nextText }, { sync: true });
                    this.emit('change', { text: nextText });
                }
                template() { return `<span class="lbl"><%= it.text %></span>`; }
            }
            class SePropsProfile extends SipaElement {
                static defaults = { first_name: 'Max', last_name: 'Mustermann' };
                onFirstChange(e) {
                    this.update({ first_name: e.detail.text });
                }
                template() {
                    return `
                        <se-props-editable data-alias="first_name" text="<%= it.first_name %>" onchange="instance(this).parent().onFirstChange(event)"></se-props-editable>
                        <se-props-editable data-alias="last_name" text="<%= it.last_name %>"></se-props-editable>
                    `;
                }
            }
            SipaElement.define(SePropsEditable);
            SipaElement.define(SePropsProfile);

            const profile = new SePropsProfile();
            profile.appendTo(sandbox);
            const first = profile.child('first_name');
            const before = labelRenders;

            first.save('Erika');
            await Promise.resolve();
            await Promise.resolve();
            expect(labelRenders).toBe(before + 1);
            expect(profile.state.first_name).toBe('Erika');
            expect(first.querySelector('.lbl').textContent).toBe('Erika');
            expect(profile.child('last_name').querySelector('.lbl').textContent).toBe('Mustermann');
        });
    });

    describe('data-alias & dataTree()', () => {
        it('separates state and children, excludes unaliased by default, supports includeUnaliased and tracks DOM live', async () => {
            class SePropsLeaf extends SipaElement {
                static defaults = { value: 'v' };
                template() { return `<span><%= it.value %></span>`; }
            }
            class SePropsTreeRoot extends SipaElement {
                static defaults = {
                    first_name: 'Max',
                    showExtra: true,
                };
                template() {
                    return `
                        <se-props-leaf data-alias="first_name" value="child-first"></se-props-leaf>
                        <se-props-leaf value="ui-only"></se-props-leaf>
                        <% if (it.showExtra) { %>
                            <se-props-leaf data-alias="extra" value="present"></se-props-leaf>
                        <% } %>
                    `;
                }
            }
            SipaElement.define(SePropsLeaf);
            SipaElement.define(SePropsTreeRoot);

            const root = new SePropsTreeRoot();
            root.appendTo(sandbox);

            const defaultTree = root.dataTree();
            expect(defaultTree.state.first_name).toBe('Max');
            expect(Object.keys(defaultTree.children)).toEqual(['first_name', 'extra']);
            expect(defaultTree.children.first_name.state.value).toBe('child-first');
            expect(defaultTree.children.extra.state.value).toBe('present');

            const fullTree = root.dataTree({ includeUnaliased: true });
            expect(Object.keys(fullTree.children)).toEqual(['first_name', 'se-props-leaf#1', 'extra']);
            expect(fullTree.children['se-props-leaf#1'].state.value).toBe('ui-only');

            // Reflects conditional removal live
            await root.update({ showExtra: false });
            expect(Object.keys(root.dataTree().children)).toEqual(['first_name']);

            // Reflects direct DOM removal live
            root.child('first_name').remove();
            expect(Object.keys(root.dataTree().children)).toEqual([]);
        });
    });
});

//----------------------------------------------------------------------------------------------------
