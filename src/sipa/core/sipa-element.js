/**
 * SipaElement is the native Custom Elements successor of SipaComponent.
 *
 * Key characteristics:
 *  - extends HTMLElement using Light DOM (no Shadow DOM)
 *  - uses Eta v4 (it.*, cached per subclass) instead of EJS
 *  - uses morphdom for minimal-invasive DOM patching with child component boundaries
 *  - unidirectional data flow ("Data Down, Events Up")
 *  - automatic workaround-modding preservation (template-owned diffing, data-ignore, data-keep, data-key)
 *  - Light DOM <slot> composition with live DOM nodes
 */
class SipaElement extends HTMLElement {

    /**
     * Default state values for each new instance (deep-cloned per instance).
     * Subclasses declare their defaults here; observedAttributes are derived automatically.
     *
     * @type {Object<string, *>}
     */
    static defaults = {};

    /**
     * Additional native HTML attributes to observe (e.g. ['disabled']).
     *
     * @type {Array<string>}
     */
    static extraAttributes = [];

    /**
     * Render batching/throttling strategy:
     *  - 0 (default): queueMicrotask batching
     *  - 'frame': requestAnimationFrame throttling
     *  - <number > 0>: safe trailing-edge throttle in milliseconds
     *
     * @type {number|'frame'}
     */
    static renderPeriod = 0;

    static _PROP_PREFIX = '§sipa-prop:';
    static _propCounter = 0;
    static _propRegistry = new Map();
    static _propTokenStack = [];
    static _etaInstance = null;
    static _templateCache = new WeakMap();
    static _templateSnapshots = new WeakMap();
    static _registry = new Map();
    static _sourceRegistry = new Map();
    static _classMeta = new WeakMap();
    static _hmrContext = null;
    static _slotStyleChecked = false;
    static _RESERVED_ATTRS = new Set(['id', 'class', 'style', 'slot', 'hidden', 'tabindex', 'role', 'is']);

    /**
     * Automatically derives observed attribute names (kebab-case and snake_case/lowercase)
     * from `static defaults` plus optional `static extraAttributes`.
     *
     * @returns {Array<string>}
     */
    static get observedAttributes() {
        const attrs = new Set();
        const defaults = this.defaults;
        if (defaults && typeof defaults === 'object') {
            for (const key of Object.keys(defaults)) {
                const lower = key.toLowerCase();
                const dashed = SipaElement._toDashCase(key);
                if (!SipaElement._isReservedAttrName(lower)) {
                    attrs.add(lower);
                }
                if (!SipaElement._isReservedAttrName(dashed)) {
                    attrs.add(dashed);
                }
            }
        }
        if (Array.isArray(this.extraAttributes)) {
            for (const attr of this.extraAttributes) {
                if (typeof attr === 'string' && attr.length > 0) {
                    attrs.add(attr.toLowerCase());
                }
            }
        }
        return Array.from(attrs);
    }

    /**
     * Normalize a script source URL into a pathname key for HMR tracking.
     *
     * @param {string} urlPath
     * @returns {string}
     * @private
     */
    static _normalizeSourcePath(urlPath) {
        if (!urlPath) {
            return '';
        }
        try {
            const base = (typeof window !== 'undefined' && window.location && window.location.href)
                ? window.location.href
                : 'http://localhost/';
            return new URL(urlPath, base).pathname;
        } catch (_err) {
            return String(urlPath).split('?')[0].split('#')[0];
        }
    }

    /**
     * Register the script source URL of a custom element tag for Hot Reload (HMR).
     * Automatically invoked by `SipaElement.define()` via `document.currentScript.src`,
     * and exposed for dynamic scripts and tests.
     *
     * @param {string} tagName
     * @param {string} urlPath
     * @returns {string} Normalized pathname
     */
    static registerSource(tagName, urlPath) {
        const tag = String(tagName || '').toLowerCase();
        const normalized = SipaElement._normalizeSourcePath(urlPath);
        if (!tag || !normalized) {
            return normalized;
        }
        let tags = SipaElement._sourceRegistry.get(normalized);
        if (!tags) {
            tags = new Set();
            SipaElement._sourceRegistry.set(normalized, tags);
        }
        tags.add(tag);
        const cls = SipaElement._registry.get(tag);
        if (cls && SipaElement._classMeta.has(cls)) {
            SipaElement._classMeta.get(cls).sourcePath = normalized;
        }
        return normalized;
    }

    /**
     * Register a SipaElement subclass idempotently via customElements.define.
     * During an active HMR re-evaluation, collects the newly defined class instead
     * of calling `customElements.define()` a second time.
     *
     * @param {Function} ElementClass
     * @param {string|null} [tagName=null] Optional explicit custom element tag name
     * @returns {Function}
     */
    static define(ElementClass, tagName = null) {
        const name = (tagName || SipaElement._toDashCase(ElementClass.name)).toLowerCase();
        if (!name || !name.includes('-')) {
            throw new Error(`Invalid custom element tag name '${name}' for ${ElementClass.name}. Custom element names must contain a hyphen ('-').`);
        }

        if (SipaElement._hmrContext) {
            SipaElement._hmrContext.defined.push({ tagName: name, ElementClass });
            return ElementClass;
        }

        const scriptSrc = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src)
            ? SipaElement._normalizeSourcePath(document.currentScript.src)
            : null;

        const existing = customElements.get(name);
        if (existing === ElementClass) {
            SipaElement._registry.set(name, ElementClass);
            if (scriptSrc) {
                SipaElement.registerSource(name, scriptSrc);
            }
            if (!SipaElement._classMeta.has(ElementClass)) {
                SipaElement._classMeta.set(ElementClass, {
                    tagName: name,
                    sourcePath: scriptSrc,
                    rawClassSource: Function.prototype.toString.call(ElementClass),
                    initialObservedAttributes: new Set(ElementClass.observedAttributes || []),
                    addedObservedAttrs: new Set(),
                    lastDefaults: SipaElement._deepClone(ElementClass.defaults || {}),
                });
            }
            return ElementClass;
        }

        customElements.define(name, ElementClass);
        SipaElement._registry.set(name, ElementClass);
        SipaElement._classMeta.set(ElementClass, {
            tagName: name,
            sourcePath: scriptSrc,
            rawClassSource: Function.prototype.toString.call(ElementClass),
            initialObservedAttributes: new Set(ElementClass.observedAttributes || []),
            addedObservedAttrs: new Set(),
            lastDefaults: SipaElement._deepClone(ElementClass.defaults || {}),
        });
        if (scriptSrc) {
            SipaElement.registerSource(name, scriptSrc);
        }
        return ElementClass;
    }

    /**
     * Return the default dash-case tag name for this element class.
     *
     * @returns {string}
     */
    static tagName() {
        return SipaElement._toDashCase(this.name);
    }

    /**
     * Find the nearest ancestor (including element itself) that is an instance of this class.
     *
     * @param {Node|null} element
     * @returns {SipaElement|undefined}
     */
    static instanceOfElement(element) {
        let current = element;
        while (current) {
            if (current instanceof this) {
                return current;
            }
            current = current.parentElement || (current.nodeType === 3 ? current.parentNode : null);
        }
        return undefined;
    }

    /**
     * Register a JavaScript value in the active render prop scope and return a compact token.
     * Available inside Eta templates as `prop(value)`.
     *
     * @param {*} value
     * @returns {string}
     */
    static prop(value) {
        return SipaElement._registerProp(value);
    }

    /**
     * Internal helper exposed to Eta templates via `functionHeader`.
     *
     * @param {*} value
     * @returns {string}
     * @private
     */
    static _registerProp(value) {
        const token = `${SipaElement._PROP_PREFIX}${++SipaElement._propCounter}`;
        SipaElement._propRegistry.set(token, value);
        const stack = SipaElement._propTokenStack;
        if (stack.length > 0) {
            stack[stack.length - 1].push(token);
        }
        return token;
    }

    /**
     * @private
     */
    static _beginPropScope() {
        SipaElement._propTokenStack.push([]);
    }

    /**
     * Clears only the tokens registered in the current render scope so nested
     * synchronous renders do not wipe out tokens belonging to an outer render.
     *
     * @private
     */
    static _endPropScope() {
        const tokens = SipaElement._propTokenStack.pop();
        if (!tokens) {
            return;
        }
        for (let i = 0; i < tokens.length; i++) {
            SipaElement._propRegistry.delete(tokens[i]);
        }
    }

    /**
     * @param {*} value
     * @returns {boolean}
     * @private
     */
    static _isPropToken(value) {
        return typeof value === 'string' && value.startsWith(SipaElement._PROP_PREFIX);
    }

    /**
     * Lazy-initialize the shared Eta v4 instance.
     *
     * @returns {Object}
     * @private
     */
    static _getEta() {
        if (!SipaElement._etaInstance) {
            if (typeof window === 'undefined' || !window.eta || typeof window.eta.Eta !== 'function') {
                throw new Error('SipaElement requires Eta v4 (window.eta.Eta) to be loaded before rendering.');
            }
            SipaElement._etaInstance = new window.eta.Eta({
                useWith: false,
                functionHeader: 'const prop = SipaElement._registerProp;',
            });
        }
        return SipaElement._etaInstance;
    }

    /**
     * Convert a PascalCase, camelCase or snake_case identifier to dash-case.
     *
     * @param {string} str
     * @returns {string}
     * @private
     */
    static _toDashCase(str) {
        if (typeof LuckyCase !== 'undefined' && typeof LuckyCase.toDashCase === 'function') {
            return LuckyCase.toDashCase(str);
        }
        return String(str)
            .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
            .replace(/_/g, '-')
            .toLowerCase();
    }

    /**
     * Deep-clone plain objects, arrays, Dates, RegExps, Maps and Sets while leaving
     * primitives, functions and custom class instances untouched.
     *
     * @param {*} value
     * @param {WeakMap} [seen]
     * @returns {*}
     * @private
     */
    static _deepClone(value, seen = new WeakMap()) {
        if (value === null || typeof value !== 'object') {
            return value;
        }
        if (seen.has(value)) {
            return seen.get(value);
        }
        if (value instanceof Date) {
            return new Date(value.getTime());
        }
        if (value instanceof RegExp) {
            return new RegExp(value.source, value.flags);
        }
        if (Array.isArray(value)) {
            const copy = new Array(value.length);
            seen.set(value, copy);
            for (let i = 0; i < value.length; i++) {
                copy[i] = SipaElement._deepClone(value[i], seen);
            }
            return copy;
        }
        if (value instanceof Map) {
            const copy = new Map();
            seen.set(value, copy);
            value.forEach((v, k) => {
                copy.set(SipaElement._deepClone(k, seen), SipaElement._deepClone(v, seen));
            });
            return copy;
        }
        if (value instanceof Set) {
            const copy = new Set();
            seen.set(value, copy);
            value.forEach((v) => {
                copy.add(SipaElement._deepClone(v, seen));
            });
            return copy;
        }
        const proto = Object.getPrototypeOf(value);
        if (proto === Object.prototype || proto === null) {
            const copy = proto === null ? Object.create(null) : {};
            seen.set(value, copy);
            const keys = Object.keys(value);
            for (let i = 0; i < keys.length; i++) {
                const k = keys[i];
                copy[k] = SipaElement._deepClone(value[k], seen);
            }
            return copy;
        }
        return value;
    }

    /**
     * @param {string} attrName
     * @returns {boolean}
     * @private
     */
    static _isReservedAttrName(attrName) {
        return SipaElement._RESERVED_ATTRS.has(attrName)
            || (attrName.startsWith('on') && !attrName.includes('-'))
            || attrName.startsWith('aria-')
            || attrName.startsWith('data-');
    }

    /**
     * Ensure `slot { display: contents; }` is effective (Strategy 3C: template CSS + smart fallback).
     *
     * @param {Element} slotEl
     * @private
     */
    static _ensureSlotDisplayStyle(slotEl) {
        if (SipaElement._slotStyleChecked || !slotEl || !slotEl.isConnected) {
            return;
        }
        try {
            const computed = window.getComputedStyle(slotEl);
            if (computed && computed.display !== 'contents') {
                if (!document.getElementById('sipa-element-base-style')) {
                    const style = document.createElement('style');
                    style.id = 'sipa-element-base-style';
                    style.textContent = 'slot { display: contents; }';
                    document.head.appendChild(style);
                }
            }
            SipaElement._slotStyleChecked = true;
        } catch (_err) {
            // Ignore style injection errors in restricted CSP environments
        }
    }

    /**
     * Capture the template-owned classes, attributes and inline styles of an element.
     *
     * @param {Element} el
     * @returns {{ classes: Set<string>, attrs: Set<string>, styles: Map<string, string> }}
     * @private
     */
    static _captureSnapshot(el) {
        const classes = new Set();
        if (el.classList) {
            for (let i = 0; i < el.classList.length; i++) {
                classes.add(el.classList[i]);
            }
        }
        const attrs = new Set();
        if (el.attributes) {
            for (let i = 0; i < el.attributes.length; i++) {
                const name = el.attributes[i].name;
                if (name !== 'class' && name !== 'style') {
                    attrs.add(name);
                }
            }
        }
        const styles = new Map();
        if (el.style) {
            for (let i = 0; i < el.style.length; i++) {
                const propName = el.style[i];
                styles.set(propName, el.style.getPropertyValue(propName));
            }
        }
        return { classes, attrs, styles };
    }

    /**
     * Create a new SipaElement instance.
     * Note: Per Web Components spec, no DOM attributes or childNodes are read/modified here.
     *
     * @param {Object<string, *>} [initialData={}]
     */
    constructor(initialData = {}) {
        super();
        const defaults = this.constructor.defaults ? SipaElement._deepClone(this.constructor.defaults) : {};
        this.state = (initialData && typeof initialData === 'object')
            ? Object.assign(defaults, initialData)
            : defaults;

        this._initialized = false;
        this._isMounted = false;
        this._destroyed = false;
        this._renderScheduled = false;
        this._renderDirty = false;
        this._renderToken = 0;
        this._renderTimerId = null;
        this._renderRafId = null;
        this._lastRenderTime = 0;
        this._pendingRenderResolvers = [];
        this._initialSlotBuckets = null;
        this._filledSlots = new Set();
        this._hasParentSlotSource = false;
        this._hmrAttrObserver = null;
    }

    /**
     * Returns the Eta HTML template string for this element.
     * Subclasses override this method.
     *
     * @returns {string}
     */
    template() {
        return '';
    }

    /**
     * Native Custom Elements lifecycle callback when inserted into the DOM.
     */
    connectedCallback() {
        this._isMounted = true;
        this._destroyed = false;

        if (!this._initialized) {
            this._syncInitialAttributesAndProps();
            this._captureInitialSlotNodes();
            this._performRender();
            this._distributeInitialSlots();
            this._initialized = true;
            if (typeof this.onInit === 'function') {
                this.onInit();
            }
        } else {
            this._consumePendingPropsAndTokens();
            if (typeof this.onConnect === 'function') {
                this.onConnect();
            }
        }

        const meta = SipaElement._classMeta.get(this.constructor);
        if (meta && meta.addedObservedAttrs && meta.addedObservedAttrs.size > 0) {
            this._ensureHmrAttrObserver(meta.addedObservedAttrs);
        }
    }

    /**
     * Native Custom Elements lifecycle callback when an observed attribute changes.
     *
     * @param {string} name
     * @param {string|null} oldValue
     * @param {string|null} newValue
     */
    attributeChangedCallback(name, oldValue, newValue) {
        if (oldValue === newValue) {
            return;
        }
        // Ignore the synthetic removal fired when a resolved prop token attribute is stripped
        if (newValue === null && SipaElement._isPropToken(oldValue)) {
            return;
        }
        if (SipaElement._isPropToken(newValue)) {
            if (SipaElement._propRegistry.has(newValue)) {
                const value = SipaElement._propRegistry.get(newValue);
                if (!this._isMounted) {
                    // Detached element parsed during a parent render (e.g. morphdom toEl):
                    // stash on __sipaPendingProps so morphdom hands it to the live fromEl
                    // or connectedCallback consumes it on mount.
                    this.__sipaPendingProps = this.__sipaPendingProps || {};
                    this.__sipaPendingProps[name] = value;
                    this.removeAttribute(name);
                    return;
                }
                const key = this._resolveStateKey(name, true);
                this.removeAttribute(name);
                if (key && !Object.is(this.state[key], value)) {
                    this.state[key] = value;
                    if (this._initialized && this._isMounted) {
                        this._scheduleRender();
                    }
                }
            }
            return;
        }
        const key = this._resolveStateKey(name, false);
        if (!key) {
            return;
        }
        const defaults = this.constructor.defaults;
        const defaultValue = (defaults && Object.prototype.hasOwnProperty.call(defaults, key))
            ? defaults[key]
            : this.state[key];
        const nextValue = this._coerceAttrValue(newValue, defaultValue);
        if (!Object.is(this.state[key], nextValue)) {
            this.state[key] = nextValue;
            if (this._initialized && this._isMounted) {
                this._scheduleRender();
            }
        }
    }

    /**
     * Native Custom Elements lifecycle callback when removed from the DOM.
     * Defers onDestroy() by a microtask so DOM moves do not trigger destruction.
     */
    disconnectedCallback() {
        this._isMounted = false;
        this._cancelScheduledRender(true);
        queueMicrotask(() => {
            if (!this.isConnected && !this._isMounted && !this._destroyed) {
                this._triggerDestroy();
            }
        });
    }

    /**
     * Update element state and schedule a batched re-render.
     *
     * @param {Object<string, *>} [data={}]
     * @param {Object} [options={}]
     * @param {boolean} [options.sync=false] Render synchronously instead of batching
     * @param {boolean} [options.reset=false] Replace state instead of merging
     * @param {boolean} [options.render=true] Whether to schedule/run a render
     * @returns {Promise<SipaElement>}
     */
    update(data = {}, options = {}) {
        const opts = options || {};
        const shouldRender = opts.render !== false;
        const reset = opts.reset === true;
        const sync = opts.sync === true;

        if (reset) {
            this.state = (data && typeof data === 'object') ? SipaElement._deepClone(data) : {};
        } else if (data && typeof data === 'object') {
            Object.assign(this.state, data);
        }

        if (!shouldRender) {
            return Promise.resolve(this);
        }

        if (sync) {
            this._cancelScheduledRender(false);
            this._performRender();
            this._resolvePendingRenders();
            return Promise.resolve(this);
        }

        return this._scheduleRender();
    }

    /**
     * Force an immediate synchronous render.
     *
     * @returns {SipaElement}
     */
    render() {
        this._cancelScheduledRender(false);
        this._performRender();
        this._resolvePendingRenders();
        return this;
    }

    /**
     * Dispatch a CustomEvent from this element.
     *
     * @param {string} name
     * @param {*} [detail=undefined]
     * @param {Object} [options={}]
     * @param {boolean} [options.bubbles=true]
     * @param {boolean} [options.cancelable=false]
     * @param {boolean} [options.composed=false]
     * @returns {CustomEvent}
     */
    emit(name, detail = undefined, options = {}) {
        const opts = options || {};
        const event = new CustomEvent(name, {
            detail,
            bubbles: opts.bubbles ?? true,
            cancelable: opts.cancelable ?? false,
            composed: opts.composed ?? false,
        });
        this.dispatchEvent(event);
        return event;
    }

    /**
     * Show this element using native `hidden`.
     *
     * @returns {SipaElement}
     */
    show() {
        this.hidden = false;
        return this;
    }

    /**
     * Hide this element using native `hidden`.
     *
     * @returns {SipaElement}
     */
    hide() {
        this.hidden = true;
        return this;
    }

    /**
     * Check whether this element is currently hidden.
     *
     * @returns {boolean}
     */
    isHidden() {
        return !!this.hidden;
    }

    /**
     * Check whether this element is currently visible.
     *
     * @returns {boolean}
     */
    isVisible() {
        return !this.hidden;
    }

    /**
     * Add one or more space-separated CSS classes.
     *
     * @param {string} names
     * @returns {SipaElement}
     */
    addClass(names) {
        if (typeof names === 'string') {
            const parts = names.trim().split(/\s+/).filter(Boolean);
            if (parts.length > 0) {
                this.classList.add(...parts);
            }
        }
        return this;
    }

    /**
     * Remove one or more space-separated CSS classes.
     *
     * @param {string} names
     * @returns {SipaElement}
     */
    removeClass(names) {
        if (typeof names === 'string') {
            const parts = names.trim().split(/\s+/).filter(Boolean);
            if (parts.length > 0) {
                this.classList.remove(...parts);
            }
        }
        return this;
    }

    /**
     * Check whether this element has all given space-separated CSS classes.
     *
     * @param {string} names
     * @returns {boolean}
     */
    hasClass(names) {
        if (typeof names !== 'string') {
            return false;
        }
        const parts = names.trim().split(/\s+/).filter(Boolean);
        return parts.length > 0 && parts.every((cls) => this.classList.contains(cls));
    }

    /**
     * Return the nearest ancestor SipaElement in the DOM, or undefined.
     *
     * @returns {SipaElement|undefined}
     */
    parent() {
        let current = this.parentElement;
        while (current) {
            if (current instanceof SipaElement) {
                return current;
            }
            current = current.parentElement;
        }
        return undefined;
    }

    /**
     * Return the topmost ancestor SipaElement in the DOM (or the nearest matching targetClass).
     *
     * @param {Function|null} [targetClass=null]
     * @returns {SipaElement}
     */
    parentTop(targetClass = null) {
        let current = this;
        if (targetClass && current instanceof targetClass) {
            return current;
        }
        while (true) {
            const nextParent = current.parent();
            if (!nextParent) {
                return current;
            }
            current = nextParent;
            if (targetClass && current instanceof targetClass) {
                return current;
            }
        }
    }

    /**
     * Return the first direct child SipaElement matching the given `data-alias`.
     *
     * @param {string} alias
     * @returns {SipaElement|undefined}
     */
    child(alias) {
        if (!alias) {
            return undefined;
        }
        return this.childElements().find((el) => el.getAttribute('data-alias') === alias);
    }

    /**
     * Return all direct child SipaElement instances via live DOM walk.
     * Stops at each child SipaElement boundary (does not descend into grandchildren).
     *
     * @returns {Array<SipaElement>}
     */
    childElements() {
        const result = [];
        const walk = (node) => {
            const children = node.children;
            for (let i = 0; i < children.length; i++) {
                const el = children[i];
                if (el instanceof SipaElement) {
                    result.push(el);
                } else {
                    walk(el);
                }
            }
        };
        walk(this);
        return result;
    }

    /**
     * Return this element's optional `data-alias` attribute value.
     *
     * @returns {string|undefined}
     */
    alias() {
        return this.getAttribute('data-alias') || undefined;
    }

    /**
     * Return a map `{ [slotName]: slotElement }` for all own `<slot>` elements.
     *
     * @returns {Object<string, HTMLSlotElement>}
     */
    slots() {
        const map = {};
        const ownSlots = this._ownSlotElements();
        for (let i = 0; i < ownSlots.length; i++) {
            const slotEl = ownSlots[i];
            const name = slotEl.getAttribute('name') || 'default';
            map[name] = slotEl;
        }
        return map;
    }

    /**
     * Collect an on-demand snapshot of this element's state and child SipaElement states
     * directly from the DOM. Separates `state` and `children` to prevent key collisions.
     *
     * @param {Object} [options={}]
     * @param {boolean} [options.includeUnaliased=false] Include children without `data-alias`
     * @returns {{ state: Object, children: Object }}
     */
    dataTree(options = {}) {
        const includeUnaliased = options?.includeUnaliased === true;
        const children = {};
        const directChildren = this.childElements();
        for (let i = 0; i < directChildren.length; i++) {
            const childEl = directChildren[i];
            const alias = childEl.alias();
            if (alias) {
                children[alias] = childEl.dataTree({ includeUnaliased });
            } else if (includeUnaliased) {
                const key = `${childEl.tagName.toLowerCase()}#${i}`;
                children[key] = childEl.dataTree({ includeUnaliased });
            }
        }
        return {
            state: this.cloneData(),
            children,
        };
    }

    /**
     * Return a deep-cloned snapshot of `this.state`.
     *
     * @returns {Object}
     */
    cloneData() {
        return SipaElement._deepClone(this.state);
    }

    /**
     * Value representation of this element. Subclasses may override this method.
     *
     * @returns {*}
     */
    value() {
        return this.state && Object.prototype.hasOwnProperty.call(this.state, 'value')
            ? this.state.value
            : undefined;
    }

    /**
     * Append this element to the target element or CSS selector.
     *
     * @param {string|Element} target
     * @returns {SipaElement}
     */
    appendTo(target) {
        const container = this._resolveTarget(target);
        if (container) {
            container.appendChild(this);
        }
        return this;
    }

    /**
     * Prepend this element to the target element or CSS selector.
     *
     * @param {string|Element} target
     * @returns {SipaElement}
     */
    prependTo(target) {
        const container = this._resolveTarget(target);
        if (container) {
            container.prepend(this);
        }
        return this;
    }

    /**
     * Replace the target element or CSS selector with this element.
     *
     * @param {string|Element} target
     * @returns {SipaElement}
     */
    replace(target) {
        const targetEl = this._resolveTarget(target);
        if (targetEl && typeof targetEl.replaceWith === 'function') {
            targetEl.replaceWith(this);
        }
        return this;
    }

    /**
     * Trigger destruction lifecycle once and remove this element from the DOM.
     *
     * @returns {SipaElement}
     */
    destroy() {
        this._cancelScheduledRender(true);
        this._triggerDestroy();
        this.remove();
        return this;
    }

    // --- Internal helpers -------------------------------------------------------------------------

    /**
     * @param {string|Element} target
     * @returns {Element|null}
     * @private
     */
    _resolveTarget(target) {
        if (typeof target === 'string') {
            return document.querySelector(target);
        }
        return target && target.nodeType === 1 ? target : null;
    }

    /**
     * @private
     */
    _triggerDestroy() {
        if (this._destroyed) {
            return;
        }
        this._destroyed = true;
        if (this._hmrAttrObserver) {
            this._hmrAttrObserver.disconnect();
            this._hmrAttrObserver = null;
        }
        if (typeof this.onDestroy === 'function') {
            this.onDestroy();
        }
    }

    /**
     * Dev-only MutationObserver shim for attributes added to `observedAttributes`
     * via Hot Reload (since browsers only read `observedAttributes` once at define time).
     *
     * @param {Set<string>} attrSet
     * @private
     */
    _ensureHmrAttrObserver(attrSet) {
        if (this._hmrAttrObserver) {
            this._hmrAttrObserver.disconnect();
            this._hmrAttrObserver = null;
        }
        if (!attrSet || attrSet.size === 0 || typeof MutationObserver !== 'function') {
            return;
        }
        const filter = Array.from(attrSet);
        this._hmrAttrObserver = new MutationObserver((mutations) => {
            for (let i = 0; i < mutations.length; i++) {
                const m = mutations[i];
                if (m.type === 'attributes' && m.attributeName) {
                    const nextVal = this.getAttribute(m.attributeName);
                    if (m.oldValue !== nextVal) {
                        this.attributeChangedCallback(m.attributeName, m.oldValue, nextVal);
                    }
                }
            }
        });
        this._hmrAttrObserver.observe(this, {
            attributes: true,
            attributeOldValue: true,
            attributeFilter: filter,
        });
    }

    /**
     * @returns {string|null}
     * @private
     */
    _resolveStateKey(attrName, allowUndeclared = false) {
        if (!attrName || SipaElement._isReservedAttrName(attrName)) {
            return null;
        }
        const defaults = this.constructor.defaults;
        const hasDefaults = defaults && typeof defaults === 'object';
        const candidates = [];
        if (hasDefaults) {
            candidates.push(defaults);
        }
        if (this.state && typeof this.state === 'object') {
            candidates.push(this.state);
        }

        const snake = attrName.replace(/-/g, '_');
        const camel = attrName.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        const lower = attrName.toLowerCase();
        const lowerNoDash = lower.replace(/-/g, '');

        for (let i = 0; i < candidates.length; i++) {
            const obj = candidates[i];
            if (Object.prototype.hasOwnProperty.call(obj, attrName)) {
                return attrName;
            }
            if (Object.prototype.hasOwnProperty.call(obj, snake)) {
                return snake;
            }
            if (Object.prototype.hasOwnProperty.call(obj, camel)) {
                return camel;
            }
            const keys = Object.keys(obj);
            for (let j = 0; j < keys.length; j++) {
                const k = keys[j];
                const kLower = k.toLowerCase();
                if (kLower === lower || kLower.replace(/_/g, '') === lowerNoDash) {
                    return k;
                }
            }
        }

        return allowUndeclared ? snake : null;
    }

    /**
     * @param {string|null} rawValue
     * @param {*} defaultValue
     * @returns {*}
     * @private
     */
    _coerceAttrValue(rawValue, defaultValue) {
        if (rawValue === null) {
            if (typeof defaultValue === 'boolean') {
                return false;
            }
            return SipaElement._deepClone(defaultValue);
        }
        const defaultType = typeof defaultValue;
        if (defaultType === 'boolean') {
            const normalized = rawValue.trim().toLowerCase();
            if (normalized === 'false') {
                return false;
            }
            return true;
        }
        if (defaultType === 'number') {
            if (rawValue.trim() === '') {
                return defaultValue;
            }
            const num = Number(rawValue);
            return Number.isNaN(num) ? defaultValue : num;
        }
        if (defaultType === 'bigint') {
            try {
                return BigInt(rawValue.trim());
            } catch (_err) {
                return defaultValue;
            }
        }
        if (defaultType === 'string') {
            return rawValue;
        }
        if (defaultValue === null || defaultType === 'object') {
            const trimmed = rawValue.trim();
            if (trimmed.startsWith('{') || trimmed.startsWith('[') || trimmed === 'null') {
                try {
                    return JSON.parse(trimmed);
                } catch (_err) {
                    return rawValue;
                }
            }
        }
        return rawValue;
    }

    /**
     * Consume any pending JS prop references and active prop tokens.
     *
     * @returns {boolean} True if at least one state value changed
     * @private
     */
    _consumePendingPropsAndTokens() {
        let changed = false;
        if (this.__sipaPendingProps && typeof this.__sipaPendingProps === 'object') {
            const pending = this.__sipaPendingProps;
            delete this.__sipaPendingProps;
            for (const [attrName, val] of Object.entries(pending)) {
                const key = this._resolveStateKey(attrName, true);
                if (key && !Object.is(this.state[key], val)) {
                    this.state[key] = val;
                    changed = true;
                }
            }
        }
        const attrs = Array.from(this.attributes);
        for (let i = 0; i < attrs.length; i++) {
            const attr = attrs[i];
            if (SipaElement._isPropToken(attr.value)) {
                if (SipaElement._propRegistry.has(attr.value)) {
                    const val = SipaElement._propRegistry.get(attr.value);
                    const key = this._resolveStateKey(attr.name, true);
                    if (key && !Object.is(this.state[key], val)) {
                        this.state[key] = val;
                        changed = true;
                    }
                }
                this.removeAttribute(attr.name);
            }
        }
        return changed;
    }

    /**
     * @private
     */
    _syncInitialAttributesAndProps() {
        this._consumePendingPropsAndTokens();
        const defaults = this.constructor.defaults;
        const attrs = Array.from(this.attributes);
        for (let i = 0; i < attrs.length; i++) {
            const attr = attrs[i];
            const key = this._resolveStateKey(attr.name, false);
            if (!key) {
                continue;
            }
            const defaultValue = (defaults && Object.prototype.hasOwnProperty.call(defaults, key))
                ? defaults[key]
                : this.state[key];
            this.state[key] = this._coerceAttrValue(attr.value, defaultValue);
        }
    }

    /**
     * Apply JS prop values passed from a parent element's render.
     *
     * @param {Object<string, *>} props
     * @private
     */
    _applyExternalProps(props) {
        let changed = false;
        for (const [attrName, val] of Object.entries(props)) {
            const key = this._resolveStateKey(attrName, true);
            if (key && !Object.is(this.state[key], val)) {
                this.state[key] = val;
                changed = true;
            }
        }
        if (changed && this._initialized && this._isMounted) {
            this._scheduleRender();
        }
    }

    /**
     * @returns {Function}
     * @private
     */
    _getCompiledTemplate() {
        const Ctor = this.constructor;
        let compiled = SipaElement._templateCache.get(Ctor);
        if (!compiled) {
            const etaInstance = SipaElement._getEta();
            compiled = etaInstance.compile(this.template()).bind(etaInstance);
            SipaElement._templateCache.set(Ctor, compiled);
        }
        return compiled;
    }

    /**
     * @returns {number|'frame'}
     * @private
     */
    _getRenderPeriod() {
        if (Object.prototype.hasOwnProperty.call(this, 'renderPeriod')) {
            return this.renderPeriod;
        }
        return this.constructor.renderPeriod ?? 0;
    }

    /**
     * @returns {Promise<SipaElement>}
     * @private
     */
    _scheduleRender() {
        this._renderDirty = true;
        const promise = new Promise((resolve) => {
            this._pendingRenderResolvers.push(resolve);
        });

        if (this._renderScheduled) {
            return promise;
        }

        this._renderScheduled = true;
        const token = ++this._renderToken;
        const period = this._getRenderPeriod();

        if (period === 'frame') {
            const scheduleFrame = (typeof window.requestAnimationFrame === 'function')
                ? window.requestAnimationFrame.bind(window)
                : (cb) => window.setTimeout(cb, 16);
            this._renderRafId = scheduleFrame(() => {
                if (token !== this._renderToken) {
                    return;
                }
                this._renderRafId = null;
                this._flushRender();
            });
        } else if (typeof period === 'number' && period > 0) {
            queueMicrotask(() => {
                if (token !== this._renderToken) {
                    return;
                }
                const elapsed = Date.now() - this._lastRenderTime;
                if (this._lastRenderTime === 0 || elapsed >= period) {
                    this._flushRender();
                } else {
                    const delay = period - elapsed;
                    this._renderTimerId = window.setTimeout(() => {
                        if (token !== this._renderToken) {
                            return;
                        }
                        this._renderTimerId = null;
                        this._flushRender();
                    }, delay);
                }
            });
        } else {
            queueMicrotask(() => {
                if (token !== this._renderToken) {
                    return;
                }
                this._flushRender();
            });
        }

        return promise;
    }

    /**
     * @param {boolean} resolvePending
     * @private
     */
    _cancelScheduledRender(resolvePending) {
        this._renderToken++;
        if (this._renderTimerId !== null) {
            window.clearTimeout(this._renderTimerId);
            this._renderTimerId = null;
        }
        if (this._renderRafId !== null) {
            if (typeof window.cancelAnimationFrame === 'function') {
                window.cancelAnimationFrame(this._renderRafId);
            } else {
                window.clearTimeout(this._renderRafId);
            }
            this._renderRafId = null;
        }
        this._renderScheduled = false;
        this._renderDirty = false;
        if (resolvePending) {
            this._resolvePendingRenders();
        }
    }

    /**
     * @private
     */
    _flushRender() {
        const shouldRender = this._renderDirty && this._initialized && this._isMounted && !this._destroyed;
        this._renderScheduled = false;
        this._renderDirty = false;
        if (shouldRender) {
            this._performRender();
        }
        this._resolvePendingRenders();
    }

    /**
     * @private
     */
    _resolvePendingRenders() {
        if (this._pendingRenderResolvers.length === 0) {
            return;
        }
        const resolvers = this._pendingRenderResolvers.slice();
        this._pendingRenderResolvers.length = 0;
        for (let i = 0; i < resolvers.length; i++) {
            resolvers[i](this);
        }
    }

    /**
     * Execute one Eta + morphdom render pass within an isolated prop token scope.
     *
     * @private
     */
    _performRender() {
        if (typeof morphdom !== 'function') {
            throw new Error('SipaElement requires morphdom to be loaded before rendering.');
        }
        if (typeof this.onBeforeRender === 'function') {
            this.onBeforeRender();
        }

        SipaElement._beginPropScope();
        try {
            const compiled = this._getCompiledTemplate();
            const newHtml = compiled(this.state);
            const toWrapper = document.createElement('div');
            toWrapper.innerHTML = newHtml;
            morphdom(this, toWrapper, this._buildMorphdomOptions(this, toWrapper));
            this._lastRenderTime = Date.now();
        } finally {
            SipaElement._endPropScope();
        }

        if (typeof this.onAfterRender === 'function') {
            this.onAfterRender();
        }
    }

    /**
     * Build morphdom options enforcing child component boundaries, template-owned
     * diffing (workaround preservation), data-ignore, data-keep, data-key/id and
     * prop token resolution.
     *
     * @param {Element} scopeRoot
     * @param {Element} toRoot
     * @returns {Object}
     * @private
     */
    _buildMorphdomOptions(scopeRoot, toRoot) {
        const pendingPropUpdates = new WeakMap();
        const isRootSipaElement = scopeRoot instanceof SipaElement;

        const belongsToScope = (node, root) => {
            let current = node.parentElement;
            while (current && current !== root) {
                if (current instanceof SipaElement) {
                    return false;
                }
                current = current.parentElement;
            }
            return current === root;
        };

        const extractPropsFromElement = (el) => {
            let props = null;
            if (el.__sipaPendingProps && typeof el.__sipaPendingProps === 'object') {
                props = Object.assign({}, el.__sipaPendingProps);
                delete el.__sipaPendingProps;
            }
            if (el.attributes) {
                const attrs = Array.from(el.attributes);
                for (let i = 0; i < attrs.length; i++) {
                    const attr = attrs[i];
                    if (SipaElement._isPropToken(attr.value)) {
                        if (SipaElement._propRegistry.has(attr.value)) {
                            props = props || {};
                            props[attr.name] = SipaElement._propRegistry.get(attr.value);
                        }
                        el.removeAttribute(attr.name);
                    }
                }
            }
            return props;
        };

        const prepareAddedTree = (rootNode) => {
            if (rootNode.nodeType !== 1) {
                return;
            }
            const props = extractPropsFromElement(rootNode);
            if (props) {
                rootNode.__sipaPendingProps = props;
            }
            SipaElement._templateSnapshots.set(rootNode, SipaElement._captureSnapshot(rootNode));
            const children = rootNode.children;
            for (let i = 0; i < children.length; i++) {
                prepareAddedTree(children[i]);
            }
        };

        return {
            childrenOnly: true,

            getNodeKey(node) {
                if (node.nodeType !== 1) {
                    return undefined;
                }
                if (!belongsToScope(node, scopeRoot) && !belongsToScope(node, toRoot)) {
                    return undefined;
                }
                const explicitKey = node.getAttribute('data-key') || node.id;
                if (explicitKey) {
                    return explicitKey;
                }
                if (isRootSipaElement && node.tagName === 'SLOT') {
                    return `__sipa_slot:${node.getAttribute('name') || 'default'}`;
                }
                return undefined;
            },

            onBeforeNodeAdded(node) {
                prepareAddedTree(node);
                return node;
            },

            onBeforeElUpdated(fromEl, toEl) {
                if (fromEl.hasAttribute('data-ignore')) {
                    return false;
                }

                // Resolve prop(...) tokens before capturing template-owned snapshot
                const props = extractPropsFromElement(toEl);
                if (props) {
                    pendingPropUpdates.set(fromEl, props);
                }

                // Template-owned diffing: capture new template state BEFORE merging foreign mods
                const nextSnapshot = SipaElement._captureSnapshot(toEl);
                const prevSnapshot = SipaElement._templateSnapshots.get(fromEl);

                if (prevSnapshot) {
                    // Preserve externally added classes
                    for (let i = 0; i < fromEl.classList.length; i++) {
                        const cls = fromEl.classList[i];
                        if (!prevSnapshot.classes.has(cls)) {
                            toEl.classList.add(cls);
                        }
                    }
                    // Preserve externally added attributes
                    for (let i = 0; i < fromEl.attributes.length; i++) {
                        const attr = fromEl.attributes[i];
                        if (attr.name === 'class' || attr.name === 'style') {
                            continue;
                        }
                        if (!prevSnapshot.attrs.has(attr.name) && !toEl.hasAttribute(attr.name)) {
                            toEl.setAttribute(attr.name, attr.value);
                        }
                    }
                    // Preserve externally added inline styles
                    if (fromEl.style) {
                        for (let i = 0; i < fromEl.style.length; i++) {
                            const propName = fromEl.style[i];
                            if (!prevSnapshot.styles.has(propName) && !nextSnapshot.styles.has(propName)) {
                                toEl.style.setProperty(
                                    propName,
                                    fromEl.style.getPropertyValue(propName),
                                    fromEl.style.getPropertyPriority(propName)
                                );
                            }
                        }
                    }
                }

                SipaElement._templateSnapshots.set(fromEl, nextSnapshot);
                return true;
            },

            onElUpdated(fromEl) {
                const props = pendingPropUpdates.get(fromEl);
                if (!props) {
                    return;
                }
                pendingPropUpdates.delete(fromEl);
                if (fromEl instanceof SipaElement) {
                    fromEl._applyExternalProps(props);
                } else {
                    fromEl.__sipaPendingProps = Object.assign(fromEl.__sipaPendingProps || {}, props);
                }
            },

            onBeforeElChildrenUpdated(fromEl, toEl) {
                // Child component boundary: never overwrite a child SipaElement's own Light DOM
                if (fromEl !== scopeRoot && fromEl instanceof SipaElement) {
                    fromEl._patchSlotsFromParent(toEl);
                    return false;
                }
                // Protect filled own <slot> containers on self re-render
                if (isRootSipaElement && fromEl.tagName === 'SLOT' && belongsToScope(fromEl, scopeRoot)) {
                    const slotName = fromEl.getAttribute('name') || 'default';
                    fromEl._sipaFallbackHtml = toEl.innerHTML;
                    if (scopeRoot._filledSlots.has(slotName)) {
                        return false;
                    }
                }
                return true;
            },

            onBeforeNodeDiscarded(node) {
                if (node.nodeType === 1 && node.hasAttribute('data-keep')) {
                    return false;
                }
                return true;
            },
        };
    }

    // --- Light DOM slot helpers -------------------------------------------------------------------

    /**
     * Collect all `<slot>` elements belonging directly to this SipaElement
     * (stops at nested child SipaElement boundaries).
     *
     * @returns {Array<HTMLSlotElement>}
     * @private
     */
    _ownSlotElements() {
        const result = [];
        const walk = (node) => {
            const children = node.children;
            for (let i = 0; i < children.length; i++) {
                const el = children[i];
                if (el.tagName === 'SLOT') {
                    result.push(el);
                } else if (!(el instanceof SipaElement)) {
                    walk(el);
                }
            }
        };
        walk(this);
        return result;
    }

    /**
     * Group nodes by their `slot` attribute (ignoring whitespace-only text nodes).
     *
     * @param {Array<Node>} nodes
     * @returns {Map<string, Array<Node>>}
     * @private
     */
    _groupNodesBySlot(nodes) {
        const buckets = new Map();
        for (let i = 0; i < nodes.length; i++) {
            const node = nodes[i];
            if (node.nodeType === 3 && node.textContent.trim() === '') {
                continue;
            }
            const slotName = (node.nodeType === 1 && node.getAttribute('slot')) || 'default';
            if (!buckets.has(slotName)) {
                buckets.set(slotName, []);
            }
            buckets.get(slotName).push(node);
        }
        return buckets;
    }

    /**
     * Move initial Light DOM child nodes into live DocumentFragments before the first render.
     *
     * @private
     */
    _captureInitialSlotNodes() {
        const rawNodes = Array.from(this.childNodes);
        const grouped = this._groupNodesBySlot(rawNodes);
        if (grouped.size === 0) {
            this._initialSlotBuckets = null;
            return;
        }
        const buckets = new Map();
        grouped.forEach((nodes, slotName) => {
            const fragment = document.createDocumentFragment();
            for (let i = 0; i < nodes.length; i++) {
                fragment.appendChild(nodes[i]);
            }
            buckets.set(slotName, fragment);
        });
        // Remove remaining whitespace-only text nodes before initial morph
        const remaining = Array.from(this.childNodes);
        for (let i = 0; i < remaining.length; i++) {
            remaining[i].remove();
        }
        this._initialSlotBuckets = buckets;
    }

    /**
     * Distribute captured live slot fragments into own `<slot>` elements after the first render.
     *
     * @private
     */
    _distributeInitialSlots() {
        const ownSlots = this._ownSlotElements();
        if (ownSlots.length > 0) {
            SipaElement._ensureSlotDisplayStyle(ownSlots[0]);
            for (let i = 0; i < ownSlots.length; i++) {
                const slotEl = ownSlots[i];
                const slotName = slotEl.getAttribute('name') || 'default';
                slotEl._sipaFallbackHtml = slotEl.innerHTML;
                if (this._initialSlotBuckets && this._initialSlotBuckets.has(slotName)) {
                    slotEl.textContent = '';
                    slotEl.appendChild(this._initialSlotBuckets.get(slotName));
                    this._filledSlots.add(slotName);
                    this._hasParentSlotSource = true;
                }
            }
        }
        this._initialSlotBuckets = null;
    }

    /**
     * Selectively morph updated slot content from a parent's render into own `<slot>` elements.
     *
     * @param {Element} toEl
     * @private
     */
    _patchSlotsFromParent(toEl) {
        const ownSlots = this._ownSlotElements();
        if (ownSlots.length === 0) {
            return;
        }
        const grouped = this._groupNodesBySlot(Array.from(toEl.childNodes));
        if (grouped.size === 0 && !this._hasParentSlotSource) {
            return;
        }
        for (let i = 0; i < ownSlots.length; i++) {
            const slotEl = ownSlots[i];
            const slotName = slotEl.getAttribute('name') || 'default';
            const incoming = grouped.get(slotName);
            if (incoming && incoming.length > 0) {
                this._hasParentSlotSource = true;
                if (!this._filledSlots.has(slotName)) {
                    slotEl.textContent = '';
                    this._filledSlots.add(slotName);
                }
                const wrapper = document.createElement('div');
                for (let j = 0; j < incoming.length; j++) {
                    wrapper.appendChild(incoming[j]);
                }
                morphdom(slotEl, wrapper, this._buildMorphdomOptions(slotEl, wrapper));
            } else if (this._filledSlots.has(slotName)) {
                slotEl.innerHTML = slotEl._sipaFallbackHtml || '';
                this._filledSlots.delete(slotName);
            }
        }
    }
}

/**
 * Get the component instance enclosing the given element (for usage in inline event handlers).
 * Checks each DOM level step by step from inside out so mixed SipaElement / SipaComponent
 * nesting resolves to the closest component instance.
 *
 * @param {Node|null} element
 * @param {Object} [options={ console_error_if_not_found: true }]
 * @param {boolean} [options.console_error_if_not_found=true]
 * @returns {SipaElement|SipaComponent|undefined}
 */
function instance(element, options = { console_error_if_not_found: true }) {
    let current = element;
    while (current) {
        if (current instanceof SipaElement) {
            return current;
        }
        if (typeof SipaComponent !== 'undefined' && typeof current.getAttribute === 'function' && current.getAttribute('sipa-id') !== null) {
            return SipaComponent.instanceOfElement(current, options);
        }
        current = current.parentElement || (current.nodeType === 3 ? current.parentNode : null);
    }
    return undefined;
}

//<!-- MODULE -->//
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SipaElement;
}
//<!-- /MODULE -->//
