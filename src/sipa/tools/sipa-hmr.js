/**
 * SipaHmr
 *
 * Hot Live Reload (HMR) client engine for `SipaElement` custom elements.
 * Integrates with `sipa-live-server` via `window.__sipaLiveServer` to patch
 * modified element classes in-place while preserving runtime state, DOM nodes,
 * slots and workaround modding. Falls back to a full page reload whenever a
 * change cannot be safely hot-swapped.
 */
class SipaHmr {

    /**
     * Default HMR client configuration (matches `sipa.json` -> `development_server.hot_reload`).
     *
     * @type {{ enabled: boolean, highlight: boolean, error_overlay: boolean }}
     */
    static defaultConfig = {
        enabled: true,
        highlight: true,
        error_overlay: true,
    };

    static _config = Object.assign({}, SipaHmr.defaultConfig);
    static _connected = false;
    static _overlayHost = null;
    static _escListener = null;

    /**
     * Merge partial HMR configuration options.
     *
     * @param {Object} [partial={}]
     * @returns {{ enabled: boolean, highlight: boolean, error_overlay: boolean }}
     */
    static configure(partial = {}) {
        if (partial && typeof partial === 'object') {
            for (const key of Object.keys(SipaHmr.defaultConfig)) {
                if (Object.prototype.hasOwnProperty.call(partial, key) && typeof partial[key] === 'boolean') {
                    SipaHmr._config[key] = partial[key];
                }
            }
        }
        return SipaHmr.getConfig();
    }

    /**
     * Return a shallow copy of the active HMR configuration.
     *
     * @returns {{ enabled: boolean, highlight: boolean, error_overlay: boolean }}
     */
    static getConfig() {
        return Object.assign({}, SipaHmr._config);
    }

    /**
     * Connect idempotently to the `sipa-live-server` client API.
     *
     * @param {Object|null} [serverApi=null]
     * @returns {boolean} True if connected to a valid server API
     */
    static init(serverApi = null) {
        const api = serverApi || (typeof window !== 'undefined' ? window.__sipaLiveServer : null);
        if (!api || typeof api.registerHandler !== 'function') {
            return false;
        }
        if (api.config && typeof api.config === 'object') {
            SipaHmr.configure(api.config);
        }
        if (SipaHmr._connected) {
            return true;
        }
        api.registerHandler(SipaHmr.handleChanges);
        SipaHmr._connected = true;
        return true;
    }

    /**
     * Handle a batch of non-CSS file changes from `sipa-live-server`.
     * Returns `true` when every file was handled via HMR (or held on error overlay),
     * or `false` to request a full browser reload.
     *
     * @param {{ files: Array<{ event: string, path: string, ext: string }>, allFiles: (Array<Object>|undefined), timestamp: (number|undefined) }} payload
     * @returns {Promise<boolean>}
     */
    static async handleChanges(payload) {
        if (!SipaHmr._config.enabled) {
            return false;
        }
        if (typeof SipaElement === 'undefined' || !payload || !Array.isArray(payload.files) || payload.files.length === 0) {
            return false;
        }

        const ts = typeof payload.timestamp === 'number' ? payload.timestamp : Date.now();
        for (let i = 0; i < payload.files.length; i++) {
            const file = payload.files[i];
            if (!file || file.event !== 'change' || file.ext !== '.js') {
                return false;
            }
            const tags = SipaElement._sourceRegistry.get(file.path);
            if (!tags || tags.size === 0) {
                return false;
            }
        }

        for (let i = 0; i < payload.files.length; i++) {
            const file = payload.files[i];
            const ok = await SipaHmr.reloadElementFile(file.path, ts);
            if (!ok) {
                return false;
            }
        }
        return true;
    }

    /**
     * Fetch (or accept overridden source), re-evaluate in an isolated scope and
     * atomically patch all `SipaElement` classes defined in the given file.
     *
     * @param {string} urlPath
     * @param {number} [timestamp=Date.now()]
     * @param {string|null} [sourceOverride=null] Optional raw JS source (used by tests)
     * @returns {Promise<boolean>} `true` if handled (incl. error overlay hold), `false` to trigger full reload
     */
    static async reloadElementFile(urlPath, timestamp = Date.now(), sourceOverride = null) {
        const normalizedPath = SipaElement._normalizeSourcePath(urlPath);
        const existingTags = SipaElement._sourceRegistry.get(normalizedPath);
        if (!existingTags || existingTags.size === 0) {
            return false;
        }

        let source = sourceOverride;
        if (source === null) {
            try {
                const separator = normalizedPath.includes('?') ? '&' : '?';
                const response = await fetch(`${normalizedPath}${separator}_hmr=${timestamp}`, { cache: 'no-store' });
                if (!response.ok) {
                    console.warn(`[Sipa HMR] Failed to fetch ${normalizedPath} (HTTP ${response.status}). Falling back to full reload.`);
                    return false;
                }
                source = await response.text();
            } catch (err) {
                console.warn(`[Sipa HMR] Network error fetching ${normalizedPath}. Falling back to full reload.`, err);
                return false;
            }
        }

        const context = { urlPath: normalizedPath, defined: [] };
        SipaElement._hmrContext = context;
        try {
            const runner = new Function(`${source}\n//# sourceURL=${normalizedPath}?hmr=${timestamp}`);
            runner();
        } catch (err) {
            SipaHmr._showError(normalizedPath, err);
            return true;
        } finally {
            SipaElement._hmrContext = null;
        }

        const defined = context.defined;
        if (defined.length === 0) {
            console.warn(`[Sipa HMR] No SipaElement.define() calls found in ${normalizedPath}. Falling back to full reload.`);
            return false;
        }

        const newTagSet = new Set();
        const definedMap = new Map();
        for (let i = 0; i < defined.length; i++) {
            const entry = defined[i];
            const existingClass = SipaElement._registry.get(entry.tagName);
            if (!existingClass) {
                console.warn(`[Sipa HMR] New or renamed tag <${entry.tagName}> in ${normalizedPath}. Falling back to full reload.`);
                return false;
            }
            newTagSet.add(entry.tagName);
            definedMap.set(entry.ElementClass, existingClass);
        }

        for (const prevTag of existingTags) {
            if (!newTagSet.has(prevTag)) {
                console.warn(`[Sipa HMR] Tag <${prevTag}> removed or renamed in ${normalizedPath}. Falling back to full reload.`);
                return false;
            }
        }

        for (let i = 0; i < defined.length; i++) {
            const entry = defined[i];
            const existingClass = SipaElement._registry.get(entry.tagName);
            const check = SipaHmr._canHotSwap(existingClass, entry.ElementClass, definedMap);
            if (!check.ok) {
                console.warn(`[Sipa HMR] Full reload required for <${entry.tagName}> (${normalizedPath}): ${check.reason}`);
                return false;
            }
        }

        for (let i = 0; i < defined.length; i++) {
            const entry = defined[i];
            const existingClass = SipaElement._registry.get(entry.tagName);
            const swapped = SipaHmr._hotSwapClass(existingClass, entry.ElementClass, entry.tagName, normalizedPath, timestamp);
            if (!swapped) {
                return true;
            }
        }

        SipaHmr.clearError();
        return true;
    }

    /**
     * Remove the dev error overlay if present.
     */
    static clearError() {
        if (SipaHmr._overlayHost && SipaHmr._overlayHost.parentNode) {
            SipaHmr._overlayHost.parentNode.removeChild(SipaHmr._overlayHost);
        }
        SipaHmr._overlayHost = null;
        if (SipaHmr._escListener && typeof window !== 'undefined') {
            window.removeEventListener('keydown', SipaHmr._escListener, true);
        }
        SipaHmr._escListener = null;
    }

    // --- Safety analysis & patching ---------------------------------------------------------------

    /**
     * Verify whether `NewClass` can be patched in-place onto `ExistingClass`.
     *
     * @param {Function} ExistingClass
     * @param {Function} NewClass
     * @param {Map<Function, Function>} definedMap
     * @returns {{ ok: boolean, reason: (string|undefined) }}
     * @private
     */
    static _canHotSwap(ExistingClass, NewClass, definedMap) {
        if (!ExistingClass || !NewClass) {
            return { ok: false, reason: 'missing class reference' };
        }
        const existingSuper = Object.getPrototypeOf(ExistingClass);
        const newSuper = Object.getPrototypeOf(NewClass);
        if (newSuper !== existingSuper && definedMap.get(newSuper) !== existingSuper) {
            return { ok: false, reason: 'superclass changed' };
        }

        const meta = SipaElement._classMeta.get(ExistingClass);
        const oldSource = meta ? meta.rawClassSource : Function.prototype.toString.call(ExistingClass);
        const newSource = Function.prototype.toString.call(NewClass);

        const oldAnalysis = SipaHmr._analyzeClassSource(oldSource);
        const newAnalysis = SipaHmr._analyzeClassSource(newSource);

        if (newAnalysis.hasPrivateFields) {
            return { ok: false, reason: 'class uses private #fields' };
        }
        if (oldAnalysis.constructorSig !== newAnalysis.constructorSig) {
            return { ok: false, reason: 'constructor or instance field declaration changed' };
        }
        return { ok: true };
    }

    /**
     * Patch `ExistingClass` prototype and statics atomically, update live instances
     * with Smart-Default-Update and dev MutationObserver, invalidate subclass template
     * caches, and roll back completely if compilation or rendering throws.
     *
     * @param {Function} ExistingClass
     * @param {Function} NewClass
     * @param {string} tagName
     * @param {string} urlPath
     * @param {number} timestamp
     * @returns {boolean} `true` on clean swap, `false` if rolled back due to error
     * @private
     */
    static _hotSwapClass(ExistingClass, NewClass, tagName, urlPath, timestamp) {
        const startTime = (typeof performance !== 'undefined' && typeof performance.now === 'function')
            ? performance.now()
            : Date.now();

        const meta = SipaElement._classMeta.get(ExistingClass) || {
            tagName,
            sourcePath: urlPath,
            rawClassSource: Function.prototype.toString.call(ExistingClass),
            initialObservedAttributes: new Set(ExistingClass.observedAttributes || []),
            addedObservedAttrs: new Set(),
            lastDefaults: SipaElement._deepClone(ExistingClass.defaults || {}),
        };

        const oldProtoDescs = SipaHmr._captureDescriptors(ExistingClass.prototype, ['constructor']);
        const oldStaticDescs = SipaHmr._captureDescriptors(ExistingClass, ['length', 'name', 'prototype']);
        const oldMeta = {
            rawClassSource: meta.rawClassSource,
            addedObservedAttrs: new Set(meta.addedObservedAttrs),
            lastDefaults: SipaElement._deepClone(meta.lastDefaults),
        };

        const affectedClasses = [ExistingClass];
        const affectedTags = [tagName];
        SipaElement._registry.forEach((cls, registeredTag) => {
            if (cls !== ExistingClass && cls.prototype instanceof ExistingClass) {
                affectedClasses.push(cls);
                affectedTags.push(registeredTag);
            }
        });

        const oldTemplateEntries = new Map();
        for (let i = 0; i < affectedClasses.length; i++) {
            const cls = affectedClasses[i];
            if (SipaElement._templateCache.has(cls)) {
                oldTemplateEntries.set(cls, SipaElement._templateCache.get(cls));
            }
        }

        const affectedInstances = (typeof document !== 'undefined' && affectedTags.length > 0)
            ? Array.from(document.querySelectorAll(affectedTags.join(',')))
            : [];
        const oldInstanceStates = new Map();
        for (let i = 0; i < affectedInstances.length; i++) {
            const el = affectedInstances[i];
            if (el instanceof SipaElement) {
                oldInstanceStates.set(el, SipaElement._deepClone(el.state));
            }
        }

        const restore = () => {
            SipaHmr._applyDescriptors(ExistingClass.prototype, oldProtoDescs, ['constructor']);
            SipaHmr._applyDescriptors(ExistingClass, oldStaticDescs, ['length', 'name', 'prototype']);
            meta.rawClassSource = oldMeta.rawClassSource;
            meta.addedObservedAttrs = oldMeta.addedObservedAttrs;
            meta.lastDefaults = oldMeta.lastDefaults;
            SipaElement._classMeta.set(ExistingClass, meta);

            for (let i = 0; i < affectedClasses.length; i++) {
                const cls = affectedClasses[i];
                if (oldTemplateEntries.has(cls)) {
                    SipaElement._templateCache.set(cls, oldTemplateEntries.get(cls));
                } else {
                    SipaElement._templateCache.delete(cls);
                }
            }

            for (let i = 0; i < affectedInstances.length; i++) {
                const el = affectedInstances[i];
                if (!(el instanceof SipaElement)) {
                    continue;
                }
                if (oldInstanceStates.has(el)) {
                    el.state = oldInstanceStates.get(el);
                }
                if (el.constructor === ExistingClass && typeof el._ensureHmrAttrObserver === 'function') {
                    el._ensureHmrAttrObserver(meta.addedObservedAttrs);
                }
                if (el._initialized && el._isMounted && !el._destroyed) {
                    try {
                        el.render();
                    } catch (_rollbackRenderErr) {
                        // Best-effort restore render
                    }
                }
            }
        };

        try {
            const newProtoDescs = SipaHmr._captureDescriptors(NewClass.prototype, ['constructor']);
            const newStaticDescs = SipaHmr._captureDescriptors(NewClass, ['length', 'name', 'prototype']);
            SipaHmr._applyDescriptors(ExistingClass.prototype, newProtoDescs, ['constructor']);
            SipaHmr._applyDescriptors(ExistingClass, newStaticDescs, ['length', 'name', 'prototype']);

            for (let i = 0; i < affectedClasses.length; i++) {
                SipaElement._templateCache.delete(affectedClasses[i]);
            }

            const newDefaults = (ExistingClass.defaults && typeof ExistingClass.defaults === 'object')
                ? ExistingClass.defaults
                : {};
            const oldDefaults = oldMeta.lastDefaults || {};

            const newObserved = new Set(ExistingClass.observedAttributes || []);
            const addedObserved = new Set();
            newObserved.forEach((attr) => {
                if (!meta.initialObservedAttributes.has(attr)) {
                    addedObserved.add(attr);
                }
            });
            meta.addedObservedAttrs = addedObserved;
            SipaElement._classMeta.set(ExistingClass, meta);

            for (let i = 0; i < affectedInstances.length; i++) {
                const el = affectedInstances[i];
                if (!(el instanceof SipaElement)) {
                    continue;
                }
                if (el.constructor === ExistingClass) {
                    SipaHmr._applySmartDefaults(el, oldDefaults, newDefaults);
                    if (typeof el._ensureHmrAttrObserver === 'function') {
                        el._ensureHmrAttrObserver(addedObserved);
                    }
                }
                if (el._initialized && el._isMounted && !el._destroyed) {
                    el.render();
                }
            }

            meta.rawClassSource = Function.prototype.toString.call(NewClass);
            meta.lastDefaults = SipaElement._deepClone(newDefaults);
            SipaElement._classMeta.set(ExistingClass, meta);

            for (let i = 0; i < affectedInstances.length; i++) {
                const el = affectedInstances[i];
                if (!(el instanceof SipaElement)) {
                    continue;
                }
                if (typeof el.onHotReload === 'function') {
                    el.onHotReload({ tagName, urlPath, timestamp });
                }
                if (SipaHmr._config.highlight !== false) {
                    SipaHmr._highlightElement(el);
                }
            }

            const elapsed = ((typeof performance !== 'undefined' && typeof performance.now === 'function')
                ? performance.now()
                : Date.now()) - startTime;
            console.log(`[Sipa HMR] Hot-reloaded <${tagName}> (${affectedInstances.length} instance${affectedInstances.length === 1 ? '' : 's'}) in ${Math.round(elapsed)}ms`);
            return true;
        } catch (err) {
            restore();
            SipaHmr._showError(urlPath, err);
            return false;
        }
    }

    /**
     * Capture all own string and symbol property descriptors on `target`, excluding `skipKeys`.
     *
     * @param {Object|Function} target
     * @param {Array<string>} skipKeys
     * @returns {Map<string|symbol, PropertyDescriptor>}
     * @private
     */
    static _captureDescriptors(target, skipKeys) {
        const skip = new Set(skipKeys || []);
        const map = new Map();
        const keys = Reflect.ownKeys(target);
        for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            if (typeof key === 'string' && skip.has(key)) {
                continue;
            }
            const desc = Object.getOwnPropertyDescriptor(target, key);
            if (desc) {
                map.set(key, desc);
            }
        }
        return map;
    }

    /**
     * Replace all own descriptors on `target` with `nextDescs` (deleting removed keys).
     *
     * @param {Object|Function} target
     * @param {Map<string|symbol, PropertyDescriptor>} nextDescs
     * @param {Array<string>} skipKeys
     * @private
     */
    static _applyDescriptors(target, nextDescs, skipKeys) {
        const skip = new Set(skipKeys || []);
        const currentKeys = Reflect.ownKeys(target);
        for (let i = 0; i < currentKeys.length; i++) {
            const key = currentKeys[i];
            if (typeof key === 'string' && skip.has(key)) {
                continue;
            }
            if (!nextDescs.has(key)) {
                const desc = Object.getOwnPropertyDescriptor(target, key);
                if (!desc || desc.configurable !== false) {
                    delete target[key];
                }
            }
        }
        nextDescs.forEach((desc, key) => {
            const current = Object.getOwnPropertyDescriptor(target, key);
            if (current && current.configurable === false) {
                if (current.writable && Object.prototype.hasOwnProperty.call(desc, 'value')) {
                    target[key] = desc.value;
                }
                return;
            }
            Object.defineProperty(target, key, desc);
        });
    }

    /**
     * Apply Smart-Default-Update to a live instance:
     *  - Added key: coerce existing HTML attribute if present, else set cloned default if absent in state.
     *  - Changed default: update state only if it still deep-equals the previous default and has no explicit HTML attribute.
     *  - Removed key: delete from state only if it still deep-equals the previous default and has no explicit HTML attribute.
     *
     * @param {SipaElement} el
     * @param {Object} oldDefaults
     * @param {Object} newDefaults
     * @private
     */
    static _applySmartDefaults(el, oldDefaults, newDefaults) {
        const hasOwn = Object.prototype.hasOwnProperty;
        const getExplicitAttrName = (key) => {
            const lower = key.toLowerCase();
            if (el.hasAttribute(lower)) {
                return lower;
            }
            const dashed = SipaElement._toDashCase(key);
            if (el.hasAttribute(dashed)) {
                return dashed;
            }
            return null;
        };

        const newKeys = Object.keys(newDefaults);
        for (let i = 0; i < newKeys.length; i++) {
            const k = newKeys[i];
            const explicitAttr = getExplicitAttrName(k);
            if (!hasOwn.call(oldDefaults, k)) {
                if (explicitAttr !== null) {
                    el.state[k] = el._coerceAttrValue(el.getAttribute(explicitAttr), newDefaults[k]);
                } else if (!hasOwn.call(el.state, k)) {
                    el.state[k] = SipaElement._deepClone(newDefaults[k]);
                }
            } else if (!SipaHmr._deepEqual(oldDefaults[k], newDefaults[k])) {
                if (explicitAttr === null && hasOwn.call(el.state, k) && SipaHmr._deepEqual(el.state[k], oldDefaults[k])) {
                    el.state[k] = SipaElement._deepClone(newDefaults[k]);
                }
            }
        }

        const oldKeys = Object.keys(oldDefaults);
        for (let i = 0; i < oldKeys.length; i++) {
            const k = oldKeys[i];
            if (!hasOwn.call(newDefaults, k)) {
                const explicitAttr = getExplicitAttrName(k);
                if (explicitAttr === null && hasOwn.call(el.state, k) && SipaHmr._deepEqual(el.state[k], oldDefaults[k])) {
                    delete el.state[k];
                }
            }
        }
    }

    /**
     * Deep equality check for plain objects, arrays, Dates, RegExps, Maps, Sets and primitives.
     *
     * @param {*} a
     * @param {*} b
     * @param {WeakMap} [seen]
     * @returns {boolean}
     * @private
     */
    static _deepEqual(a, b, seen = new WeakMap()) {
        if (Object.is(a, b)) {
            return true;
        }
        if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') {
            return false;
        }
        if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) {
            return false;
        }
        if (seen.has(a)) {
            return seen.get(a) === b;
        }
        seen.set(a, b);

        if (a instanceof Date) {
            return a.getTime() === b.getTime();
        }
        if (a instanceof RegExp) {
            return a.source === b.source && a.flags === b.flags;
        }
        if (Array.isArray(a)) {
            if (a.length !== b.length) {
                return false;
            }
            for (let i = 0; i < a.length; i++) {
                if (!SipaHmr._deepEqual(a[i], b[i], seen)) {
                    return false;
                }
            }
            return true;
        }
        if (a instanceof Map) {
            if (a.size !== b.size) {
                return false;
            }
            for (const [k, v] of a.entries()) {
                if (!b.has(k) || !SipaHmr._deepEqual(v, b.get(k), seen)) {
                    return false;
                }
            }
            return true;
        }
        if (a instanceof Set) {
            if (a.size !== b.size) {
                return false;
            }
            for (const v of a.values()) {
                if (!b.has(v)) {
                    return false;
                }
            }
            return true;
        }
        const keysA = Object.keys(a);
        const keysB = Object.keys(b);
        if (keysA.length !== keysB.length) {
            return false;
        }
        for (let i = 0; i < keysA.length; i++) {
            const key = keysA[i];
            if (!Object.prototype.hasOwnProperty.call(b, key) || !SipaHmr._deepEqual(a[key], b[key], seen)) {
                return false;
            }
        }
        return true;
    }

    /**
     * Lexically analyze a JS class source string to extract:
     *  - `constructorSig`: normalized signature combining `constructor()` and non-static instance field declarations
     *  - `hasPrivateFields`: true if `#private` identifiers appear in the class body
     *
     * Skips strings, comments, template literals (including nested `${...}`) and regex literals.
     *
     * @param {string} source
     * @returns {{ constructorSig: string, hasPrivateFields: boolean }}
     * @private
     */
    static _analyzeClassSource(source) {
        const src = String(source || '');
        const len = src.length;
        const REGEX_PREV_KEYWORDS = new Set(['return', 'throw', 'case', 'in', 'of', 'instanceof', 'typeof', 'void', 'delete', 'new', 'yield', 'await', 'else', 'do']);

        let i = 0;
        let lastSigToken = '';
        let inClassBody = false;
        let classBodyStart = -1;
        let classBodyEnd = -1;
        let braceDepth = 0;
        const templateExprDepths = [];
        let hasPrivateFields = false;

        // Track top-level members inside class body (depth === 1)
        const members = [];
        let memberTokens = [];
        let parenDepth = 0;
        let bracketDepth = 0;
        let currentLine = 1;

        const isIdentStart = (ch) => (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_' || ch === '$';
        const isIdentPart = (ch) => isIdentStart(ch) || (ch >= '0' && ch <= '9');

        const canStartRegex = () => {
            if (!lastSigToken) return true;
            if (REGEX_PREV_KEYWORDS.has(lastSigToken)) return true;
            return '([{:;,=!?&|+-*%^~<>'.includes(lastSigToken.charAt(lastSigToken.length - 1));
        };

        const flushMember = () => {
            if (memberTokens.length > 0) {
                members.push(memberTokens);
                memberTokens = [];
            }
        };

        const recordToken = (tok, isNewlineBreak) => {
            if (inClassBody && braceDepth === 1 && parenDepth === 0 && bracketDepth === 0) {
                if (isNewlineBreak && memberTokens.length > 0) {
                    const prev = memberTokens[memberTokens.length - 1];
                    const nextStartsContinuation = ['=', '?', ':', '&&', '||', '??', '.', '?.', ',', ';', '+','-', '*', '/', '%', '&', '|', '^', '<', '>', '==', '===', '!=', '!==', '<=', '>='].includes(tok);
                    const prevContinues = ['=', '?', ':', '&&', '||', '??', '.', '?.', ',', '+', '-', '*', '/', '%', '&', '|', '^', '<', '>', '==', '===', '!=', '!==', '<=', '>=', '!'].includes(prev);
                    if (!nextStartsContinuation && !prevContinues && prev !== 'static' && prev !== 'async' && prev !== 'get' && prev !== 'set' && prev !== '*') {
                        flushMember();
                    }
                }
            }
            if (inClassBody && braceDepth >= 1) {
                memberTokens.push(tok);
            }
            lastSigToken = tok;
        };

        let sawNewlineSinceToken = false;

        while (i < len) {
            const ch = src[i];

            if (ch === '\n' || ch === '\r') {
                if (ch === '\r' && src[i + 1] === '\n') {
                    i++;
                }
                currentLine++;
                sawNewlineSinceToken = true;
                i++;
                continue;
            }
            if (ch === ' ' || ch === '\t' || ch === '\f' || ch === '\v') {
                i++;
                continue;
            }

            // Line comment
            if (ch === '/' && src[i + 1] === '/') {
                i += 2;
                while (i < len && src[i] !== '\n' && src[i] !== '\r') {
                    i++;
                }
                continue;
            }
            // Block comment
            if (ch === '/' && src[i + 1] === '*') {
                i += 2;
                while (i < len && !(src[i] === '*' && src[i + 1] === '/')) {
                    if (src[i] === '\n') {
                        currentLine++;
                        sawNewlineSinceToken = true;
                    }
                    i++;
                }
                i += 2;
                continue;
            }

            // Strings
            if (ch === "'" || ch === '"') {
                const start = i;
                const quote = ch;
                i++;
                while (i < len) {
                    if (src[i] === '\\') {
                        i += 2;
                        continue;
                    }
                    if (src[i] === quote) {
                        i++;
                        break;
                    }
                    if (src[i] === '\n') currentLine++;
                    i++;
                }
                recordToken(src.slice(start, i), sawNewlineSinceToken);
                sawNewlineSinceToken = false;
                continue;
            }

            // Template literal start or continuation
            if (ch === '`') {
                const start = i;
                i++;
                let closed = false;
                while (i < len) {
                    if (src[i] === '\\') {
                        i += 2;
                        continue;
                    }
                    if (src[i] === '$' && src[i + 1] === '{') {
                        recordToken(src.slice(start, i + 2), sawNewlineSinceToken);
                        sawNewlineSinceToken = false;
                        templateExprDepths.push(braceDepth);
                        braceDepth++;
                        i += 2;
                        closed = true;
                        break;
                    }
                    if (src[i] === '`') {
                        i++;
                        recordToken(src.slice(start, i), sawNewlineSinceToken);
                        sawNewlineSinceToken = false;
                        closed = true;
                        break;
                    }
                    if (src[i] === '\n') currentLine++;
                    i++;
                }
                if (!closed) {
                    i = len;
                }
                continue;
            }

            // Regex literal
            if (ch === '/' && canStartRegex()) {
                const start = i;
                i++;
                let inCharClass = false;
                while (i < len) {
                    if (src[i] === '\\') {
                        i += 2;
                        continue;
                    }
                    if (src[i] === '[') {
                        inCharClass = true;
                    } else if (src[i] === ']') {
                        inCharClass = false;
                    } else if (src[i] === '/' && !inCharClass) {
                        i++;
                        while (i < len && isIdentPart(src[i])) {
                            i++;
                        }
                        break;
                    } else if (src[i] === '\n') {
                        break;
                    }
                    i++;
                }
                recordToken(src.slice(start, i), sawNewlineSinceToken);
                sawNewlineSinceToken = false;
                continue;
            }

            // Private field / method token
            if (ch === '#') {
                const start = i;
                i++;
                if (i < len && isIdentStart(src[i])) {
                    if (inClassBody && braceDepth >= 1) {
                        hasPrivateFields = true;
                    }
                    while (i < len && isIdentPart(src[i])) {
                        i++;
                    }
                }
                recordToken(src.slice(start, i), sawNewlineSinceToken);
                sawNewlineSinceToken = false;
                continue;
            }

            // Identifiers / keywords
            if (isIdentStart(ch)) {
                const start = i;
                i++;
                while (i < len && isIdentPart(src[i])) {
                    i++;
                }
                recordToken(src.slice(start, i), sawNewlineSinceToken);
                sawNewlineSinceToken = false;
                continue;
            }

            // Numbers
            if (ch >= '0' && ch <= '9') {
                const start = i;
                i++;
                while (i < len && (isIdentPart(src[i]) || src[i] === '.')) {
                    i++;
                }
                recordToken(src.slice(start, i), sawNewlineSinceToken);
                sawNewlineSinceToken = false;
                continue;
            }

            // Braces
            if (ch === '{') {
                if (!inClassBody && braceDepth === 0) {
                    inClassBody = true;
                    classBodyStart = i;
                    braceDepth = 1;
                    lastSigToken = '{';
                    sawNewlineSinceToken = false;
                    i++;
                    continue;
                }
                recordToken('{', false);
                braceDepth++;
                sawNewlineSinceToken = false;
                i++;
                continue;
            }
            if (ch === '}') {
                // Closing a template expression `${ ... }`?
                if (templateExprDepths.length > 0 && braceDepth === templateExprDepths[templateExprDepths.length - 1] + 1) {
                    braceDepth--;
                    templateExprDepths.pop();
                    const start = i;
                    i++;
                    while (i < len) {
                        if (src[i] === '\\') {
                            i += 2;
                            continue;
                        }
                        if (src[i] === '$' && src[i + 1] === '{') {
                            recordToken(src.slice(start, i + 2), false);
                            templateExprDepths.push(braceDepth);
                            braceDepth++;
                            i += 2;
                            break;
                        }
                        if (src[i] === '`') {
                            i++;
                            recordToken(src.slice(start, i), false);
                            break;
                        }
                        if (src[i] === '\n') currentLine++;
                        i++;
                    }
                    sawNewlineSinceToken = false;
                    continue;
                }

                braceDepth--;
                if (inClassBody && braceDepth === 0) {
                    classBodyEnd = i;
                    flushMember();
                    inClassBody = false;
                    break;
                }
                recordToken('}', false);
                if (inClassBody && braceDepth === 1 && parenDepth === 0 && bracketDepth === 0) {
                    flushMember();
                }
                sawNewlineSinceToken = false;
                i++;
                continue;
            }

            if (ch === '(') {
                recordToken('(', sawNewlineSinceToken);
                if (inClassBody && braceDepth === 1) parenDepth++;
                sawNewlineSinceToken = false;
                i++;
                continue;
            }
            if (ch === ')') {
                recordToken(')', false);
                if (inClassBody && braceDepth === 1 && parenDepth > 0) parenDepth--;
                sawNewlineSinceToken = false;
                i++;
                continue;
            }
            if (ch === '[') {
                recordToken('[', sawNewlineSinceToken);
                if (inClassBody && braceDepth === 1) bracketDepth++;
                sawNewlineSinceToken = false;
                i++;
                continue;
            }
            if (ch === ']') {
                recordToken(']', false);
                if (inClassBody && braceDepth === 1 && bracketDepth > 0) bracketDepth--;
                sawNewlineSinceToken = false;
                i++;
                continue;
            }
            if (ch === ';') {
                if (inClassBody && braceDepth === 1 && parenDepth === 0 && bracketDepth === 0) {
                    flushMember();
                    lastSigToken = ';';
                    sawNewlineSinceToken = false;
                    i++;
                    continue;
                }
                recordToken(';', false);
                sawNewlineSinceToken = false;
                i++;
                continue;
            }

            // Multi-char operators
            const three = src.slice(i, i + 3);
            const two = src.slice(i, i + 2);
            if (three === '===' || three === '!==' || three === '...' || three === '>>>' || three === '**=' || three === '&&=' || three === '||=' || three === '??=') {
                recordToken(three, sawNewlineSinceToken);
                i += 3;
            } else if (two === '=>' || two === '==' || two === '!=' || two === '<=' || two === '>=' || two === '&&' || two === '||' || two === '??' || two === '?.' || two === '++' || two === '--' || two === '+=' || two === '-=' || two === '*=' || two === '/=' || two === '**') {
                recordToken(two, sawNewlineSinceToken);
                i += 2;
            } else {
                recordToken(ch, sawNewlineSinceToken);
                i++;
            }
            sawNewlineSinceToken = false;
        }

        if (classBodyStart === -1 || classBodyEnd === -1) {
            return { constructorSig: src.replace(/\s+/g, ' ').trim(), hasPrivateFields };
        }

        let ctorSig = '';
        const instanceFields = [];

        for (let m = 0; m < members.length; m++) {
            const tokens = members[m];
            if (tokens.length === 0) {
                continue;
            }
            if (tokens[0] === 'static') {
                continue;
            }
            // Check constructor
            if (tokens[0] === 'constructor' && tokens[1] === '(') {
                ctorSig = tokens.join(' ');
                continue;
            }
            // Determine whether member is a method/accessor or a non-static instance field
            let idx = 0;
            if (tokens[idx] === 'async' || tokens[idx] === 'get' || tokens[idx] === 'set') {
                if (tokens[idx + 1] && tokens[idx + 1] !== '=' && tokens[idx + 1] !== '(') {
                    idx++;
                }
            }
            if (tokens[idx] === '*') {
                idx++;
            }
            if (tokens[idx] === '[') {
                // Skip computed key
                let depth = 0;
                while (idx < tokens.length) {
                    if (tokens[idx] === '[') depth++;
                    else if (tokens[idx] === ']') {
                        depth--;
                        if (depth === 0) {
                            idx++;
                            break;
                        }
                    }
                    idx++;
                }
            } else {
                idx++;
            }
            const afterName = tokens[idx];
            // Methods have '(' immediately after their name; fields have '=', or nothing (uninitialized field)
            if (afterName !== '(') {
                instanceFields.push(tokens.join(' '));
            }
        }

        return {
            constructorSig: JSON.stringify({ ctor: ctorSig, fields: instanceFields }),
            hasPrivateFields,
        };
    }

    // --- Visual feedback & Error Overlay ----------------------------------------------------------

    /**
     * Play a non-invasive outline highlight animation via the Web Animations API
     * without mutating `class` or `style` attributes. For `display: contents` hosts,
     * animates direct element children instead.
     *
     * @param {Element} el
     * @private
     */
    static _highlightElement(el) {
        if (!el || !el.isConnected) {
            return;
        }
        let targets = [el];
        try {
            const computed = window.getComputedStyle(el);
            if (computed && computed.display === 'contents') {
                targets = Array.from(el.children);
            }
        } catch (_err) {
            // Fall back to highlighting the host element directly
        }

        for (let i = 0; i < targets.length; i++) {
            const target = targets[i];
            if (target && typeof target.animate === 'function') {
                try {
                    target.animate([
                        {
                            outline: '2px solid rgba(34, 197, 94, 0.95)',
                            outlineOffset: '2px',
                            boxShadow: '0 0 0 4px rgba(34, 197, 94, 0.25)',
                        },
                        {
                            outline: '2px solid rgba(34, 197, 94, 0)',
                            outlineOffset: '6px',
                            boxShadow: '0 0 0 0 rgba(34, 197, 94, 0)',
                        },
                    ], {
                        duration: 750,
                        easing: 'ease-out',
                    });
                } catch (_err) {
                    // Ignore environments where animate() is partially implemented
                }
            }
        }
    }

    /**
     * Log an HMR error and show the encapsulated Shadow DOM error overlay when enabled.
     *
     * @param {string} urlPath
     * @param {Error|*} err
     * @private
     */
    static _showError(urlPath, err) {
        console.error(`[Sipa HMR] Error reloading ${urlPath}:`, err);
        if (SipaHmr._config.error_overlay === false || typeof document === 'undefined') {
            return;
        }

        SipaHmr.clearError();

        const host = document.createElement('div');
        host.id = 'sipa-hmr-error-overlay';
        const shadow = host.attachShadow({ mode: 'open' });

        const style = document.createElement('style');
        style.textContent = `
            :host {
                all: initial;
                position: fixed;
                inset: 0;
                z-index: 2147483647;
                display: flex;
                align-items: center;
                justify-content: center;
                background: rgba(15, 23, 42, 0.72);
                font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
                padding: 24px;
                box-sizing: border-box;
            }
            .card {
                width: min(820px, 100%);
                max-height: 85vh;
                overflow: auto;
                background: #18181b;
                color: #f4f4f5;
                border: 1px solid #ef4444;
                border-radius: 10px;
                box-shadow: 0 24px 60px rgba(0, 0, 0, 0.5);
                padding: 20px 24px;
                box-sizing: border-box;
            }
            .header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
                margin-bottom: 12px;
            }
            .badge {
                display: inline-block;
                background: #ef4444;
                color: #fff;
                font-size: 12px;
                font-weight: 700;
                letter-spacing: 0.04em;
                text-transform: uppercase;
                padding: 3px 8px;
                border-radius: 4px;
            }
            .file {
                color: #93c5fd;
                font-size: 13px;
                margin-bottom: 10px;
                word-break: break-all;
            }
            .message {
                color: #fca5a5;
                font-size: 15px;
                font-weight: 600;
                margin-bottom: 14px;
                white-space: pre-wrap;
                word-break: break-word;
            }
            .stack {
                background: #09090b;
                border: 1px solid #27272a;
                border-radius: 6px;
                padding: 12px;
                color: #d4d4d8;
                font-size: 12px;
                line-height: 1.5;
                overflow-x: auto;
                white-space: pre-wrap;
                margin: 0 0 16px 0;
            }
            .actions {
                display: flex;
                gap: 10px;
                justify-content: flex-end;
            }
            button {
                cursor: pointer;
                border-radius: 6px;
                border: 1px solid #3f3f46;
                background: #27272a;
                color: #f4f4f5;
                font-family: inherit;
                font-size: 12px;
                padding: 7px 14px;
            }
            button.primary {
                background: #ef4444;
                border-color: #ef4444;
                color: #fff;
            }
            button:hover {
                filter: brightness(1.1);
            }
        `;

        const card = document.createElement('div');
        card.className = 'card';

        const header = document.createElement('div');
        header.className = 'header';
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = 'Sipa HMR Error';
        header.appendChild(badge);

        const fileEl = document.createElement('div');
        fileEl.className = 'file';
        fileEl.textContent = urlPath;

        const messageEl = document.createElement('div');
        messageEl.className = 'message';
        messageEl.textContent = (err && err.message) ? `${err.name ? err.name + ': ' : ''}${err.message}` : String(err);

        const stackEl = document.createElement('pre');
        stackEl.className = 'stack';
        stackEl.textContent = (err && err.stack) ? String(err.stack) : 'No stack trace available.';

        const actions = document.createElement('div');
        actions.className = 'actions';

        const reloadBtn = document.createElement('button');
        reloadBtn.type = 'button';
        reloadBtn.className = 'primary';
        reloadBtn.textContent = 'Reload Page';
        reloadBtn.addEventListener('click', () => window.location.reload());

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.textContent = 'Close (ESC)';
        closeBtn.addEventListener('click', () => SipaHmr.clearError());

        actions.appendChild(reloadBtn);
        actions.appendChild(closeBtn);

        card.appendChild(header);
        card.appendChild(fileEl);
        card.appendChild(messageEl);
        card.appendChild(stackEl);
        card.appendChild(actions);

        shadow.appendChild(style);
        shadow.appendChild(card);

        const mountTarget = document.body || document.documentElement;
        mountTarget.appendChild(host);
        SipaHmr._overlayHost = host;

        SipaHmr._escListener = (e) => {
            if (e.key === 'Escape') {
                SipaHmr.clearError();
            }
        };
        window.addEventListener('keydown', SipaHmr._escListener, true);
    }

    /**
     * Automatically attach to `window.__sipaLiveServer` regardless of script load order.
     *
     * @private
     */
    static _autoBootstrap() {
        if (typeof window === 'undefined') {
            return;
        }
        if (window.__sipaLiveServer) {
            SipaHmr.init(window.__sipaLiveServer);
            return;
        }
        window.__sipaLiveServerHandlers = window.__sipaLiveServerHandlers || [];
        window.__sipaLiveServerHandlers.push((api) => {
            SipaHmr.init(api);
        });
        window.addEventListener('sipa-live-server:ready', (e) => {
            SipaHmr.init(e && e.detail ? e.detail : null);
        }, { once: true });
    }
}

SipaHmr._autoBootstrap();

//<!-- MODULE -->//
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SipaHmr;
}
//<!-- /MODULE -->//
