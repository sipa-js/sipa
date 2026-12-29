describe('SipaHmr (Hot Live Reload for SipaElement)', () => {
    let fixture;
    let tagSeq = 0;

    function nextTag(prefix = 'hmr-el') {
        tagSeq += 1;
        return `${prefix}-${tagSeq}-${Date.now()}`.toLowerCase();
    }

    function nextClassName(prefix = 'HmrEl') {
        return `${prefix}${tagSeq}_${Date.now()}`;
    }

    function registerElementFromSource(tagName, source, urlPath) {
        const runner = new Function(source);
        runner();
        SipaElement.registerSource(tagName, urlPath);
        return SipaElement._registry.get(tagName);
    }

    beforeEach(() => {
        fixture = document.createElement('div');
        document.body.appendChild(fixture);
        SipaHmr.configure({ enabled: true, highlight: true, error_overlay: true });
        SipaHmr.clearError();
    });

    afterEach(() => {
        SipaHmr.clearError();
        SipaHmr.configure({ enabled: true, highlight: true, error_overlay: true });
        if (fixture && fixture.parentNode) {
            fixture.parentNode.removeChild(fixture);
        }
    });

    it('registers sources via registerSource and normalizes query/hash', () => {
        const tag = nextTag('hmr-src');
        const clsName = nextClassName('HmrSrc');
        const src = `
            class ${clsName} extends SipaElement {
                static defaults = { label: 'init' };
                template() { return '<span><%= it.label %></span>'; }
            }
            SipaElement.define(${clsName}, '${tag}');
        `;
        const url = `/assets/elements/${tag}/${tag}.js`;
        registerElementFromSource(tag, src, `${url}?v=123#hash`);

        expect(SipaElement._sourceRegistry.get(url).has(tag)).toBe(true);
        const cls = SipaElement._registry.get(tag);
        expect(SipaElement._classMeta.get(cls).sourcePath).toBe(url);
    });

    it('hot-reloads template, methods and getters while preserving state, input values, slots, child elements, workaround mods and instanceof', async () => {
        const childTag = nextTag('hmr-child');
        const childCls = nextClassName('HmrChild');
        registerElementFromSource(childTag, `
            class ${childCls} extends SipaElement {
                static defaults = { text: 'Child' };
                template() { return '<em class="child-txt"><%= it.text %></em>'; }
            }
            SipaElement.define(${childCls}, '${childTag}');
        `, `/assets/elements/${childTag}/${childTag}.js`);

        const tag = nextTag('hmr-full');
        const clsName = nextClassName('HmrFull');
        const url = `/assets/elements/${tag}/${tag}.js`;
        const BaseClass = registerElementFromSource(tag, `
            class ${clsName} extends SipaElement {
                static defaults = { count: 0 };
                get label() { return 'v1:' + this.state.count; }
                inc() { this.state.count += 1; this.render(); }
                template() {
                    return \`
                        <div class="box">
                            <span class="lbl"><%= it.count %></span>
                            <input id="hmr-note" class="note" type="text" value="initial" data-ignore>
                            <slot name="extra"></slot>
                            <${childTag} data-key="child" text="kept"></${childTag}>
                        </div>
                    \`;
                }
            }
            SipaElement.define(${clsName}, '${tag}');
        `, url);

        const el = document.createElement(tag);
        el.innerHTML = '<b slot="extra">slotted-live</b>';
        fixture.appendChild(el);
        await Promise.resolve();

        el.inc();
        el.inc();
        el.inc();
        const inputEl = el.querySelector('.note');
        inputEl.value = 'typed-by-user';
        const boxEl = el.querySelector('.box');
        boxEl.classList.add('external-mod');
        const keptNode = document.createElement('i');
        keptNode.setAttribute('data-keep', '');
        keptNode.textContent = 'kept-mod';
        boxEl.appendChild(keptNode);

        const childEl = el.querySelector(childTag);
        childEl.state.text = 'mutated-child';
        childEl.render();

        const updatedSrc = `
            class ${clsName} extends SipaElement {
                static defaults = { count: 0 };
                get label() { return 'v2:' + this.state.count; }
                inc() { this.state.count += 10; this.render(); }
                doubleCount() { return this.state.count * 2; }
                template() {
                    return \`
                        <div class="box">
                            <strong class="lbl-v2">Count=<%= it.count %></strong>
                            <input id="hmr-note" class="note" type="text" value="initial" data-ignore>
                            <slot name="extra"></slot>
                            <${childTag} data-key="child" text="kept"></${childTag}>
                        </div>
                    \`;
                }
            }
            SipaElement.define(${clsName}, '${tag}');
        `;

        const handled = await SipaHmr.reloadElementFile(url, Date.now(), updatedSrc);
        expect(handled).toBe(true);
        expect(el instanceof BaseClass).toBe(true);
        expect(el.state.count).toBe(3);
        expect(el.label).toBe('v2:3');
        expect(el.doubleCount()).toBe(6);
        expect(el.querySelector('.lbl-v2').textContent).toBe('Count=3');
        expect(el.querySelector('.note')).toBe(inputEl);
        expect(el.querySelector('.note').value).toBe('typed-by-user');
        expect(el.querySelector('slot[name="extra"]').textContent).toContain('slotted-live');
        expect(el.querySelector('.box').classList.contains('external-mod')).toBe(true);
        expect(el.querySelector('[data-keep]').textContent).toBe('kept-mod');
        expect(el.querySelector(childTag).state.text).toBe('mutated-child');

        el.inc();
        expect(el.state.count).toBe(13);
    });

    it('applies Smart-Default-Update for added, changed, attr-overridden and removed defaults', async () => {
        const tag = nextTag('hmr-defaults');
        const clsName = nextClassName('HmrDefaults');
        const url = `/assets/elements/${tag}/${tag}.js`;
        registerElementFromSource(tag, `
            class ${clsName} extends SipaElement {
                static defaults = {
                    title: 'Old',
                    subtitle: 'Sub',
                    obsolete: 'gone',
                };
                template() {
                    return '<div class="d"><%= it.title %>|<%= it.subtitle %>|<%= it.added || "" %>|<%= it.num || 0 %></div>';
                }
            }
            SipaElement.define(${clsName}, '${tag}');
        `, url);

        const untouched = document.createElement(tag);
        const modified = document.createElement(tag);
        const attrBound = document.createElement(tag);
        attrBound.setAttribute('title', 'FromAttr');
        attrBound.setAttribute('num', '42');
        fixture.append(untouched, modified, attrBound);
        await Promise.resolve();

        await modified.update({ title: 'UserChanged', obsolete: 'kept-by-user' }, { sync: true });

        const updatedSrc = `
            class ${clsName} extends SipaElement {
                static defaults = {
                    title: 'New',
                    subtitle: 'Sub',
                    added: 'hello',
                    num: 7,
                };
                template() {
                    return '<div class="d"><%= it.title %>|<%= it.subtitle %>|<%= it.added %>|<%= it.num %></div>';
                }
            }
            SipaElement.define(${clsName}, '${tag}');
        `;

        const handled = await SipaHmr.reloadElementFile(url, Date.now(), updatedSrc);
        expect(handled).toBe(true);

        // Untouched instance jumps to new default, receives new keys, drops untouched removed key
        expect(untouched.state.title).toBe('New');
        expect(untouched.state.added).toBe('hello');
        expect(untouched.state.num).toBe(7);
        expect('obsolete' in untouched.state).toBe(false);

        // User-modified instance keeps custom values
        expect(modified.state.title).toBe('UserChanged');
        expect(modified.state.obsolete).toBe('kept-by-user');
        expect(modified.state.added).toBe('hello');

        // Attr-bound instance keeps explicit title attr and coerces pre-existing new attr 'num'
        expect(attrBound.state.title).toBe('FromAttr');
        expect(attrBound.state.num).toBe(42);
    });

    it('observes newly added static defaults attributes via dev MutationObserver without double-firing native ones', async () => {
        const tag = nextTag('hmr-obs');
        const clsName = nextClassName('HmrObs');
        const url = `/assets/elements/${tag}/${tag}.js`;
        const calls = { existing: 0, badge: 0 };
        window.__hmrObsCalls = calls;
        try {
            registerElementFromSource(tag, `
                class ${clsName} extends SipaElement {
                    static defaults = { existing: 'a' };
                    attributeChangedCallback(name, oldVal, newVal) {
                        if (window.__hmrObsCalls && name in window.__hmrObsCalls) {
                            window.__hmrObsCalls[name] += 1;
                        }
                        super.attributeChangedCallback(name, oldVal, newVal);
                    }
                    template() { return '<span><%= it.existing %>:<%= it.badge || "" %></span>'; }
                }
                SipaElement.define(${clsName}, '${tag}');
            `, url);

            const el = document.createElement(tag);
            fixture.appendChild(el);
            await Promise.resolve();

            const updatedSrc = `
                class ${clsName} extends SipaElement {
                    static defaults = { existing: 'a', badge: 'v1' };
                    attributeChangedCallback(name, oldVal, newVal) {
                        if (window.__hmrObsCalls && name in window.__hmrObsCalls) {
                            window.__hmrObsCalls[name] += 1;
                        }
                        super.attributeChangedCallback(name, oldVal, newVal);
                    }
                    template() { return '<span><%= it.existing %>:<%= it.badge %></span>'; }
                }
                SipaElement.define(${clsName}, '${tag}');
            `;

            const handled = await SipaHmr.reloadElementFile(url, Date.now(), updatedSrc);
            expect(handled).toBe(true);
            expect(el.textContent).toBe('a:v1');

            // Existing native attribute fires exactly once (not double-fired by MutationObserver)
            el.setAttribute('existing', 'b');
            // Newly added attribute fires via dev MutationObserver shim
            el.setAttribute('badge', 'live');
            await new Promise((r) => setTimeout(r, 20));
            await Promise.resolve();

            expect(calls.existing).toBe(1);
            expect(calls.badge).toBe(1);
            expect(el.state.badge).toBe('live');
            expect(el.textContent).toBe('b:live');

            // Newly created instance after HMR also observes the new attribute
            const fresh = document.createElement(tag);
            fixture.appendChild(fresh);
            await Promise.resolve();
            fresh.setAttribute('badge', 'fresh-live');
            await new Promise((r) => setTimeout(r, 20));
            expect(fresh.state.badge).toBe('fresh-live');
            expect(fresh.textContent).toBe('a:fresh-live');
        } finally {
            delete window.__hmrObsCalls;
        }
    });

    it('invalidates subclass template caches and re-renders subclasses when parent class hot-reloads', async () => {
        const parentTag = nextTag('hmr-parent');
        const parentName = nextClassName('HmrParent');
        const parentUrl = `/assets/elements/${parentTag}/${parentTag}.js`;
        const ParentClass = registerElementFromSource(parentTag, `
            class ${parentName} extends SipaElement {
                static defaults = { name: 'base' };
                greeting() { return 'Hi ' + this.state.name; }
                template() { return '<p class="g"><%= it.name %> (v1)</p>'; }
            }
            SipaElement.define(${parentName}, '${parentTag}');
        `, parentUrl);

        const subTag = nextTag('hmr-sub');
        class SubEl extends ParentClass {}
        SipaElement.define(SubEl, subTag);
        SipaElement.registerSource(subTag, `/assets/elements/${subTag}/${subTag}.js`);

        const subEl = document.createElement(subTag);
        fixture.appendChild(subEl);
        await Promise.resolve();
        expect(subEl.querySelector('.g').textContent).toBe('base (v1)');

        const updatedParentSrc = `
            class ${parentName} extends SipaElement {
                static defaults = { name: 'base' };
                greeting() { return 'Hello ' + this.state.name; }
                template() { return '<p class="g"><%= it.name %> (v2)</p>'; }
            }
            SipaElement.define(${parentName}, '${parentTag}');
        `;

        const handled = await SipaHmr.reloadElementFile(parentUrl, Date.now(), updatedParentSrc);
        expect(handled).toBe(true);
        expect(subEl.greeting()).toBe('Hello base');
        expect(subEl.querySelector('.g').textContent).toBe('base (v2)');
    });

    it('invokes onHotReload lifecycle hook on updated instances', async () => {
        const tag = nextTag('hmr-hook');
        const clsName = nextClassName('HmrHook');
        const url = `/assets/elements/${tag}/${tag}.js`;
        registerElementFromSource(tag, `
            class ${clsName} extends SipaElement {
                static defaults = { x: 1 };
                template() { return '<span>v1</span>'; }
            }
            SipaElement.define(${clsName}, '${tag}');
        `, url);

        const el = document.createElement(tag);
        fixture.appendChild(el);
        await Promise.resolve();

        const calls = [];
        const ts = 1234567890;
        const updatedSrc = `
            class ${clsName} extends SipaElement {
                static defaults = { x: 1 };
                onHotReload(info) { window.__hmrHookCalls.push(info); }
                template() { return '<span>v2</span>'; }
            }
            SipaElement.define(${clsName}, '${tag}');
        `;
        window.__hmrHookCalls = calls;
        try {
            await SipaHmr.reloadElementFile(url, ts, updatedSrc);
            expect(calls.length).toBe(1);
            expect(calls[0]).toEqual({ tagName: tag, urlPath: url, timestamp: ts });
        } finally {
            delete window.__hmrHookCalls;
        }
    });

    it('falls back to full reload (returns false) for unregistered files, unlink, disabled config, constructor change, instance field, #private field, superclass change and renamed tag', async () => {
        // Unregistered file (e.g. page)
        expect(await SipaHmr.handleChanges({
            files: [{ event: 'change', path: '/views/pages/home/home.js', ext: '.js' }],
        })).toBe(false);

        const tag = nextTag('hmr-fb');
        const clsName = nextClassName('HmrFb');
        const url = `/assets/elements/${tag}/${tag}.js`;
        registerElementFromSource(tag, `
            class ${clsName} extends SipaElement {
                static defaults = { v: 1 };
                template() { return '<span><%= it.v %></span>'; }
            }
            SipaElement.define(${clsName}, '${tag}');
        `, url);

        // unlink event
        expect(await SipaHmr.handleChanges({
            files: [{ event: 'unlink', path: url, ext: '.js' }],
        })).toBe(false);

        // enabled: false
        SipaHmr.configure({ enabled: false });
        expect(await SipaHmr.handleChanges({
            files: [{ event: 'change', path: url, ext: '.js' }],
        })).toBe(false);
        SipaHmr.configure({ enabled: true });

        // constructor change
        expect(await SipaHmr.reloadElementFile(url, Date.now(), `
            class ${clsName} extends SipaElement {
                static defaults = { v: 1 };
                constructor() { super(); this._extra = 1; }
                template() { return '<span><%= it.v %></span>'; }
            }
            SipaElement.define(${clsName}, '${tag}');
        `)).toBe(false);

        // added instance field
        expect(await SipaHmr.reloadElementFile(url, Date.now(), `
            class ${clsName} extends SipaElement {
                static defaults = { v: 1 };
                extraField = 42;
                template() { return '<span><%= it.v %></span>'; }
            }
            SipaElement.define(${clsName}, '${tag}');
        `)).toBe(false);

        // private #field
        expect(await SipaHmr.reloadElementFile(url, Date.now(), `
            class ${clsName} extends SipaElement {
                static defaults = { v: 1 };
                #secret = 1;
                template() { return '<span><%= this.#secret %></span>'; }
            }
            SipaElement.define(${clsName}, '${tag}');
        `)).toBe(false);

        // superclass change
        expect(await SipaHmr.reloadElementFile(url, Date.now(), `
            class OtherBase extends SipaElement {}
            class ${clsName} extends OtherBase {
                static defaults = { v: 1 };
                template() { return '<span><%= it.v %></span>'; }
            }
            SipaElement.define(${clsName}, '${tag}');
        `)).toBe(false);

        // renamed tag
        expect(await SipaHmr.reloadElementFile(url, Date.now(), `
            class ${clsName} extends SipaElement {
                static defaults = { v: 1 };
                template() { return '<span><%= it.v %></span>'; }
            }
            SipaElement.define(${clsName}, '${tag}-renamed');
        `)).toBe(false);
    });

    it('rolls back atomically and shows Shadow DOM error overlay on syntax or Eta template errors, auto-dismissing on next valid save', async () => {
        const tag = nextTag('hmr-err');
        const clsName = nextClassName('HmrErr');
        const url = `/assets/elements/${tag}/${tag}.js`;
        registerElementFromSource(tag, `
            class ${clsName} extends SipaElement {
                static defaults = { msg: 'stable' };
                template() { return '<span class="ok"><%= it.msg %></span>'; }
            }
            SipaElement.define(${clsName}, '${tag}');
        `, url);

        const el = document.createElement(tag);
        fixture.appendChild(el);
        await Promise.resolve();
        await el.update({ msg: 'live-state' }, { sync: true });

        // 1. JS syntax error
        const syntaxHandled = await SipaHmr.reloadElementFile(url, Date.now(), `
            class ${clsName} extends SipaElement {
                template() { return '<span>broken';
            }
        `);
        expect(syntaxHandled).toBe(true);
        expect(el.querySelector('.ok').textContent).toBe('live-state');
        const overlay1 = document.getElementById('sipa-hmr-error-overlay');
        expect(overlay1).not.toBeNull();
        expect(overlay1.shadowRoot.textContent).toContain(url);

        // 2. Eta template compile error triggers atomic rollback
        const etaHandled = await SipaHmr.reloadElementFile(url, Date.now(), `
            class ${clsName} extends SipaElement {
                static defaults = { msg: 'changed' };
                template() { return '<% if (true { %>oops'; }
            }
            SipaElement.define(${clsName}, '${tag}');
        `);
        expect(etaHandled).toBe(true);
        expect(el.state.msg).toBe('live-state');
        expect(el.querySelector('.ok').textContent).toBe('live-state');
        expect(document.getElementById('sipa-hmr-error-overlay')).not.toBeNull();

        // 3. Next valid save auto-dismisses overlay and updates template preserving state
        const fixedHandled = await SipaHmr.reloadElementFile(url, Date.now(), `
            class ${clsName} extends SipaElement {
                static defaults = { msg: 'stable' };
                template() { return '<span class="fixed">OK:<%= it.msg %></span>'; }
            }
            SipaElement.define(${clsName}, '${tag}');
        `);
        expect(fixedHandled).toBe(true);
        expect(document.getElementById('sipa-hmr-error-overlay')).toBeNull();
        expect(el.querySelector('.fixed').textContent).toBe('OK:live-state');

        // 4. error_overlay: false suppresses overlay DOM while still rolling back
        SipaHmr.configure({ error_overlay: false });
        await SipaHmr.reloadElementFile(url, Date.now(), `class ${clsName} {{{`);
        expect(document.getElementById('sipa-hmr-error-overlay')).toBeNull();
        expect(el.querySelector('.fixed').textContent).toBe('OK:live-state');
    });

    it('highlights updated elements via Web Animations API without mutating class/style, including display: contents fallback', async () => {
        const tag = nextTag('hmr-hl');
        const clsName = nextClassName('HmrHl');
        const url = `/assets/elements/${tag}/${tag}.js`;
        registerElementFromSource(tag, `
            class ${clsName} extends SipaElement {
                static defaults = { label: 'a' };
                template() { return '<span class="inner"><%= it.label %></span>'; }
            }
            SipaElement.define(${clsName}, '${tag}');
        `, url);

        const el = document.createElement(tag);
        el.style.display = 'contents';
        fixture.appendChild(el);
        await Promise.resolve();

        const inner = el.querySelector('.inner');
        const hostAnimate = vi.spyOn(el, 'animate');
        const childAnimate = vi.spyOn(inner, 'animate');

        const classBefore = el.getAttribute('class');
        const styleBefore = el.getAttribute('style');

        await SipaHmr.reloadElementFile(url, Date.now(), `
            class ${clsName} extends SipaElement {
                static defaults = { label: 'a' };
                template() { return '<span class="inner">updated:<%= it.label %></span>'; }
            }
            SipaElement.define(${clsName}, '${tag}');
        `);

        expect(el.getAttribute('class')).toBe(classBefore);
        expect(el.getAttribute('style')).toBe(styleBefore);
        expect(hostAnimate).not.toHaveBeenCalled();
        expect(childAnimate).toHaveBeenCalledTimes(1);

        // highlight: false disables animations
        childAnimate.mockClear();
        SipaHmr.configure({ highlight: false });
        await SipaHmr.reloadElementFile(url, Date.now(), `
            class ${clsName} extends SipaElement {
                static defaults = { label: 'a' };
                template() { return '<span class="inner">updated2:<%= it.label %></span>'; }
            }
            SipaElement.define(${clsName}, '${tag}');
        `);
        expect(childAnimate).not.toHaveBeenCalled();
    });

    it('connects cleanly via window.__sipaLiveServer handshake API', () => {
        const prevConnected = SipaHmr._connected;
        SipaHmr._connected = false;
        try {
            const registered = [];
            const fakeApi = {
                config: { highlight: false, error_overlay: true },
                registerHandler(fn) { registered.push(fn); },
            };
            expect(SipaHmr.init(fakeApi)).toBe(true);
            expect(registered).toEqual([SipaHmr.handleChanges]);
            expect(SipaHmr.getConfig()).toEqual({
                enabled: true,
                highlight: false,
                error_overlay: true,
            });
            // Idempotent
            expect(SipaHmr.init(fakeApi)).toBe(true);
            expect(registered.length).toBe(1);
        } finally {
            SipaHmr._connected = prevConnected;
        }
    });
});
