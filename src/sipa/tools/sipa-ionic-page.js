/**
 * SipaIonicPage
 *
 * Tool class with page loader, `<ion-nav>` stack management, `<ion-tabs>` support
 * (`page_tab`, tab history, and lazy `data-page` views), 1:1 Browser History synchronization
 * (Android PWA hardware/gesture back button & iOS swipe-back), and automatic overlay back handling
 * for Ionic Framework (`@ionic/core` v8).
 */
class SipaIonicPage {
    /**
     * Load given page by page_id into `<ion-nav>`.
     *
     * @example
     *
     * SipaIonicPage.load('settings', {
     *   params: { user_id: 123 },
     *   anchor: 'section2',
     *   keep_params: true,
     *   keep_anchor: false,
     *   ionic: { animated: true },
     *   success: (data, text, response) => {
     *     console.log("Page loaded successfully");
     *   },
     *   error: (response, text, data) => {
     *     console.error("Error loading page");
     *   }
     * });
     *
     * @example
     *
     * // Load a tabbed page directly on a specific tab
     * SipaIonicPage.load('home', { tab: 'elements' });
     *
     * @param {string} page_id to load
     * @param {Object} [options={}]
     * @param {string} [options.layout_id] layout id (defaults to `config.default_layouts[page_id]` or `config.default_layout`)
     * @param {string} [options.tab] initial or target tab id if the page contains `<ion-tabs>`
     * @param {boolean} [options.reset=false] reset navigation stack and browser history depth to given page
     * @param {boolean} [options.replace=false] replace current top page with given page (ignored if `reset=true`)
     * @param {boolean} [options.push=false] always push given page onto stack even if it already exists (ignored if `reset=true` or `replace=true`)
     * @param {Object} [options.ionic] options passed to Ionic `<ion-nav>` (`animated`, `animationBuilder`, `direction`, etc.)
     * @param {boolean} [options.init_history_tree=false] force initializing configured `history_trees` parents on this load
     * @param {Object} [options.params] query parameters to set on the target page URL
     * @param {boolean} [options.keep_params] keep current query parameters when navigating
     * @param {Array<string>} [options.remove_params] query parameter keys to remove on the target page URL
     * @param {string} [options.anchor] URL anchor (without `#`) to set on the target page URL
     * @param {boolean} [options.keep_anchor] keep current URL anchor when navigating
     * @param {function} [options.success] callback called after successful page load
     * @param {function} [options.error] callback called when loading fails
     * @param {function} [options.always] callback called after load succeeds or fails
     * @returns {Promise<string>} resolves with loaded `page_id`
     */
    static load(page_id, options = {}) {
        const self = SipaIonicPage;
        SipaHelper.validateParams([
            {param_name: 'page_id', param_value: page_id, expected_type: 'string'},
            {param_name: 'options', param_value: options, expected_type: 'Object'},
        ]);
        if (!self.isInitialized()) {
            return Promise.reject(new Error('SipaIonicPage.setConfig was not executed before calling SipaIonicPage.load().'));
        }
        return self._enqueue(() => self._performLoad(page_id, options));
    }

    /**
     * Switch the active tab of the current top page if it contains `<ion-tabs>`.
     * Lazy-loads the target tab's `data-page` view if configured, updates `?page_tab=<tab_id>`,
     * synchronizes Browser History (according to `config.push_tab_history` or `options.replace`),
     * and dispatches `onHide` / `onInit` / `onShow` lifecycle hooks.
     *
     * @example
     *
     * SipaIonicPage.selectTab('elements');
     *
     * @param {string} tab_id value of the target `<ion-tab tab="...">` attribute
     * @param {Object} [options={}]
     * @param {boolean} [options.replace=false] force `history.replaceState` instead of pushing a new history entry
     * @returns {Promise<string|false>} resolves with the selected `tab_id`, or `false` if no matching tab exists
     */
    static selectTab(tab_id, options = {}) {
        const self = SipaIonicPage;
        SipaHelper.validateParams([
            {param_name: 'tab_id', param_value: tab_id, expected_type: 'string'},
            {param_name: 'options', param_value: options, expected_type: 'Object'},
        ]);
        if (!self.isInitialized()) {
            return Promise.reject(new Error('SipaIonicPage.setConfig was not executed before calling SipaIonicPage.selectTab().'));
        }
        return self._enqueue(async () => {
            const entry = self._stack[self._stack.length - 1];
            if (!entry) {
                return false;
            }
            const consumed_overlay_steps = self._consumeOpenOverlays();
            return self._performSelectTab(entry, tab_id, {
                replace: Boolean(options.replace),
                consumed_overlay_steps: consumed_overlay_steps,
            });
        });
    }

    /**
     * Get the Ionic `<ion-nav>` element.
     *
     * @returns {Element|null}
     */
    static getIonicNavigator() {
        const self = SipaIonicPage;
        return document.querySelector(self.page_container_css_selector);
    }

    /**
     * Get the id only of the given template.
     *
     * @param {string} template id or path of page or layout
     * @param {Object} [options={}]
     * @param {SipaPage.PageType} [options.type='page']
     * @returns {string}
     */
    static extractIdOfTemplate(template, options = {}) {
        return SipaPage.extractIdOfTemplate(template, options);
    }

    /**
     * Get the class name of the given template.
     *
     * @param {string} template id or path of page or layout
     * @param {Object} [options={}]
     * @param {SipaPage.PageType} [options.type='page']
     * @returns {string}
     */
    static getClassNameOfTemplate(template, options = {}) {
        return SipaPage.getClassNameOfTemplate(template, options);
    }

    /**
     * Get the type options of the given view type.
     *
     * @param {SipaPage.PageType} type
     * @returns {TypeOptionsType}
     */
    static typeOptions(type) {
        return SipaPage.typeOptions(type);
    }

    /**
     * Get page id of current loaded page.
     *
     * @returns {string|undefined}
     */
    static currentPageId() {
        const self = SipaIonicPage;
        if (self._stack.length > 0) {
            return self._stack[self._stack.length - 1].page_id;
        }
        const navi = self.getIonicNavigator();
        if (navi) {
            const pages = navi.querySelectorAll('.ion-page[data-page-id]');
            if (pages.length > 0) {
                return pages[pages.length - 1].getAttribute('data-page-id') || undefined;
            }
        }
        return $('body').attr('data-page-id') || undefined;
    }

    /**
     * Get active tab id of the current loaded page if it contains `<ion-tabs>`.
     *
     * @returns {string|undefined}
     */
    static currentTabId() {
        const self = SipaIonicPage;
        if (self._stack.length > 0) {
            return self._stack[self._stack.length - 1].tab || undefined;
        }
        return undefined;
    }

    /**
     * Get the `data-page` page id of the active tab on the current loaded page, if any.
     *
     * @returns {string|undefined}
     */
    static currentTabPageId() {
        const self = SipaIonicPage;
        const entry = self._stack[self._stack.length - 1];
        if (!entry || !entry.tab || !entry.loaded_tabs) {
            return undefined;
        }
        return entry.loaded_tabs[entry.tab] ? entry.loaded_tabs[entry.tab].page_id : undefined;
    }

    /**
     * Get class reference of current loaded page.
     *
     * @returns {SipaBasicView}
     */
    static currentPageClass() {
        const self = SipaIonicPage;
        const page_id = self.currentPageId();
        return SipaHelper.constantizeString(self.getClassNameOfTemplate(page_id));
    }

    /**
     * Get layout id of current loaded layout.
     *
     * @returns {string|undefined}
     */
    static currentLayoutId() {
        return $('body').attr('data-layout-id') || undefined;
    }

    /**
     * Get a shallow copy of the current page stack.
     *
     * @returns {Array<{page_id: string, layout_id: string, params: Object, anchor: string|undefined, element: Element, history_index: number, base_history_index: number, tab: string|undefined, loaded_tabs: Object}>}
     */
    static getPageStack() {
        const self = SipaIonicPage;
        return self._stack.map((entry) => Object.assign({}, entry, {
            loaded_tabs: Object.assign({}, entry.loaded_tabs),
        }));
    }

    /**
     * Call a static method of the given page class if defined.
     *
     * @param {string} page_id
     * @param {string} method_name
     * @param {Array} [parameters=[]]
     */
    static callMethodOfPage(page_id, method_name, parameters = []) {
        return SipaPage.callMethodOfPage(page_id, method_name, parameters);
    }

    /**
     * Call a static method of the given layout class if defined.
     *
     * @param {string} layout_id
     * @param {string} method_name
     * @param {Array} [parameters=[]]
     */
    static callMethodOfLayout(layout_id, method_name, parameters = []) {
        return SipaPage.callMethodOfLayout(layout_id, method_name, parameters);
    }

    /**
     * Load the given layout into `<body>`.
     * If the requested layout is already loaded and `<ion-nav>` exists, resolves immediately without reloading.
     *
     * @param {string} layout_id
     * @param {Object} [options={}]
     * @param {function} [options.success]
     * @param {function} [options.error]
     * @param {function} [options.always]
     * @returns {Promise<string>}
     */
    static loadLayout(layout_id, options = {}) {
        const self = SipaIonicPage;
        SipaHelper.validateParams([
            {param_name: 'layout_id', param_value: layout_id, expected_type: 'string'},
            {param_name: 'options', param_value: options, expected_type: 'Object'},
        ]);
        const normalized_id = self.extractIdOfTemplate(layout_id, {type: 'layout'});
        const existing_layout_id = self.currentLayoutId();
        if (existing_layout_id === normalized_id && self.getIonicNavigator()) {
            self._connectNavigatorListeners();
            if (Typifier.isFunction(options.success)) {
                options.success(null, 'cached', null);
            }
            if (Typifier.isFunction(options.always)) {
                options.always(null, 'cached', null);
            }
            return Promise.resolve(normalized_id);
        }

        const layout_path = SipaPage._makeFullPath(normalized_id, {type: 'layout'});
        return new Promise((resolve, reject) => {
            $.ajax({
                url: layout_path,
                method: 'GET',
                dataType: 'html',
                cache: !!self.config?.cache_page_layout_requests,
                success: (data, text, response) => {
                    const j_body = $('body');
                    const last_layout_id = self.currentLayoutId();
                    if (last_layout_id && last_layout_id !== normalized_id) {
                        self._destroyStackPages(null);
                        SipaIonicHooks.beforeDestroyLayout('trigger', null, last_layout_id);
                        self.callMethodOfLayout(last_layout_id, 'onDestroy', [{next_layout_id: normalized_id}]);
                    }
                    self._disconnectNavigatorListeners();
                    if (self.config?.preserve_script_link_tags) {
                        j_body.children().not('script, link').remove();
                        j_body.prepend(data);
                    } else {
                        j_body.html(data);
                    }
                    j_body.attr('data-layout-id', normalized_id);
                    SipaIonicHooks.beforeInitLayout('trigger', null, normalized_id);
                    self.callMethodOfLayout(normalized_id, 'onInit', [{last_layout_id: last_layout_id}]);

                    const navReady = (typeof customElements !== 'undefined' && typeof customElements.whenDefined === 'function')
                        ? customElements.whenDefined('ion-nav')
                        : Promise.resolve();

                    navReady.then(() => {
                        self._connectNavigatorListeners();
                        if (Typifier.isFunction(options.success)) {
                            options.success(data, text, response);
                        }
                        if (Typifier.isFunction(options.always)) {
                            options.always(data, text, response);
                        }
                        resolve(normalized_id);
                    }).catch(reject);
                },
                error: (response, text, data) => {
                    console.error(`Error ${response.status} - ${response.statusText} - could not load layout '${layout_path}'`);
                    if (Typifier.isFunction(options.error)) {
                        options.error(response, text, data);
                    }
                    if (Typifier.isFunction(options.always)) {
                        options.always(data, text, response);
                    }
                    reject(response);
                }
            });
        });
    }

    /**
     * Pop one or more pages from the `<ion-nav>` stack.
     * Even if the top page(s) pushed tab history entries, computes the exact history offset
     * so Browser History and `<ion-nav>` stay 100% synchronized.
     *
     * @param {Object} [options={}]
     * @param {number} [options.times=1] number of pages to pop
     * @param {Object} [options.ionic] options passed to `<ion-nav>.pop()` / `popTo()`
     * @param {function} [options.callback] optional callback executed after pop completes
     * @returns {Promise<boolean>} resolves to `true` if at least one page was popped, `false` at root
     */
    static popPage(options = {}) {
        const self = SipaIonicPage;
        options ??= {};
        if (self._stack.length <= 1) {
            if (Typifier.isFunction(options.callback)) {
                options.callback(false);
            }
            return Promise.resolve(false);
        }
        if (self.currentPageId() && typeof SipaUrl !== 'undefined' && typeof SipaUrl._syncSharedParamsFromPage === 'function') {
            SipaUrl._syncSharedParamsFromPage(self.config?.share_params, self.currentPageId(), SipaUrl.getParams());
        }
        const requested_times = Math.max(1, parseInt(options.times || 1, 10));
        const times = Math.min(requested_times, self._stack.length - 1);
        const consumed_overlays = self._consumeOpenOverlays();
        const first_removed = self._stack[self._stack.length - times];
        const target_history_index = Math.max(0, first_removed.base_history_index - 1);
        const page_history_steps = Math.max(1, self._history_seq - target_history_index);
        const total_history_steps = page_history_steps + consumed_overlays;

        if (self._isSyncHistoryEnabled() && typeof window !== 'undefined' && self._session_depth >= total_history_steps) {
            return new Promise((resolve) => {
                const finish = (popped) => {
                    if (self._pending_pop_timeout) {
                        clearTimeout(self._pending_pop_timeout);
                        self._pending_pop_timeout = null;
                    }
                    self._pending_pop_resolve = null;
                    self._pending_pop_options = null;
                    if (Typifier.isFunction(options.callback)) {
                        options.callback(popped);
                    }
                    resolve(popped);
                };
                self._pending_pop_options = options;
                self._pending_pop_resolve = finish;
                // Safety fallback if a browser environment suppresses popstate
                self._pending_pop_timeout = setTimeout(() => {
                    if (self._pending_pop_resolve === finish) {
                        self._enqueue(async () => {
                            await self._popStackDirect(times, options);
                            self._history_seq = Math.max(0, self._history_seq - total_history_steps);
                            self._session_depth = Math.max(0, self._session_depth - total_history_steps);
                            finish(true);
                        });
                    }
                }, 400);
                if (total_history_steps === 1) {
                    window.history.back();
                } else {
                    window.history.go(-total_history_steps);
                }
            });
        }

        return self._enqueue(async () => {
            const popped = await self._popStackDirect(times, options);
            if (Typifier.isFunction(options.callback)) {
                options.callback(popped);
            }
            return popped;
        });
    }

    /**
     * Configure SipaIonicPage and initialize History API & overlay back-button listeners.
     *
     * @param {SipaIonicPage.Config} config
     */
    static setConfig(config) {
        const self = SipaIonicPage;
        SipaHelper.validateParams([
            {param_name: 'config', param_value: config, expected_type: 'Object'},
        ]);
        self.config = Object.assign({
            sync_history: true,
            push_tab_history: true,
            handle_overlay_back_button: true,
            animated: true,
            keep_anchor: false,
            keep_params: true,
            share_params: {},
            cache_page_layout_requests: false,
            preserve_script_link_tags: true,
            history_trees: [],
        }, config);
        if (typeof SipaBasicView !== 'undefined') {
            SipaBasicView._active_navigator = self;
        }
        self._session_id = `sipa-ionic-${Date.now()}-${++self._session_counter}`;
        if (typeof window !== 'undefined') {
            self._attachGlobalListeners();
        }
    }

    /**
     * Check if SipaIonicPage was initialized with a config.
     *
     * @returns {boolean}
     */
    static isInitialized() {
        return SipaIonicPage.config !== null;
    }

    /**
     * Reset all SipaIonicPage internal state and detach listeners.
     * Primarily useful for unit testing.
     */
    static reset() {
        const self = SipaIonicPage;
        self._detachGlobalListeners();
        self._disconnectNavigatorListeners();
        if (self._pending_pop_timeout) {
            clearTimeout(self._pending_pop_timeout);
            self._pending_pop_timeout = null;
        }
        if (self._pending_rewind_timeout) {
            clearTimeout(self._pending_rewind_timeout);
            self._pending_rewind_timeout = null;
        }
        self._pending_pop_resolve = null;
        self._pending_pop_options = null;
        self._pending_rewind_resolve = null;
        self._stack = [];
        self._overlay_stack = [];
        self._is_first_load = true;
        self._history_tree_loaded = false;
        self._ignore_popstate_count = 0;
        self._history_seq = 0;
        self._session_depth = 0;
        self._is_internal_transition = false;
        self._is_internal_tab_change = false;
        self._transition_queue = Promise.resolve();
        self._session_id = null;
        $('body').removeAttr('data-page-id');
        $('body').removeAttr('data-layout-id');
        if (typeof SipaUrl !== 'undefined' && typeof SipaUrl._clearSharedParamsStore === 'function') {
            SipaUrl._clearSharedParamsStore();
        }
    }

    // ------------ internal transition implementation ------------

    /**
     * Serialize asynchronous `<ion-nav>` and `<ion-tabs>` transitions and history sync steps.
     * @private
     */
    static _enqueue(task) {
        const self = SipaIonicPage;
        const prev = self._transition_queue;
        let resolve_queue;
        self._transition_queue = new Promise((resolve) => {
            resolve_queue = resolve;
        });
        return prev.then(async () => {
            try {
                return await task();
            } finally {
                resolve_queue();
            }
        });
    }

    /**
     * Create a normalized stack entry object.
     * @private
     */
    static _createStackEntry(page_id, layout_id, params, anchor, element, history_index, base_history_index) {
        return {
            page_id: page_id,
            layout_id: layout_id,
            params: params,
            anchor: anchor,
            element: element,
            history_index: history_index,
            base_history_index: typeof base_history_index === 'number' ? base_history_index : history_index,
            tab: undefined,
            loaded_tabs: {},
        };
    }

    /**
     * Core load implementation executed inside `_enqueue`.
     * @private
     */
    static async _performLoad(raw_page_id, options = {}) {
        const self = SipaIonicPage;
        const raw_page_input = raw_page_id;
        const inline_anchor = SipaUrl.getAnchorOfUrl(raw_page_input);
        const inline_params = SipaUrl.getParamsOfUrl(raw_page_input);
        const page_id = self.extractIdOfTemplate(raw_page_id, {type: 'page'});

        const configured_layout = (self.config.default_layouts && self.config.default_layouts[page_id])
            ? self.config.default_layouts[page_id]
            : self.config.default_layout;

        const explicit_keep_params = Typifier.isBoolean(options.keep_params) ? options.keep_params : undefined;
        const explicit_keep_anchor = Typifier.isBoolean(options.keep_anchor) ? options.keep_anchor : undefined;
        const default_options = {
            layout_id: configured_layout,
            keep_anchor: Typifier.isBoolean(self.config.keep_anchor) ? self.config.keep_anchor : false,
            keep_params: Typifier.isBoolean(self.config.keep_params) ? self.config.keep_params : true,
        };
        const merged = SipaHelper.mergeOptions(default_options, options);
        const layout_id = self.extractIdOfTemplate(merged.layout_id, {type: 'layout'});

        const share_config = self.config?.share_params;
        if (typeof SipaUrl !== 'undefined' && typeof SipaUrl._syncSharedParamsFromPage === 'function') {
            if (self._is_first_load) {
                SipaUrl._syncSharedParamsFromPage(share_config, page_id, SipaUrl.getParams());
            } else if (self.currentPageId()) {
                SipaUrl._syncSharedParamsFromPage(share_config, self.currentPageId(), SipaUrl.getParams());
            }
            SipaUrl._applyExplicitParamsToSharedStore(
                share_config,
                page_id,
                Object.assign({}, inline_params, options.params || {}),
                options.remove_params
            );
        }

        const preserve_initial_params = self._is_first_load && explicit_keep_params !== false;
        const preserve_initial_anchor = self._is_first_load && explicit_keep_anchor !== false;
        const target_params = self._buildTargetParams(page_id, merged, inline_params, preserve_initial_params);
        const target_anchor = self._buildTargetAnchor(merged, inline_anchor, preserve_initial_anchor);
        const desired_tab_hint = self._resolveDesiredTabHint(merged, inline_params, self._is_first_load);

        const last_page_id = self.currentPageId();
        const is_first_load = self._is_first_load;
        const should_init_tree = (is_first_load || merged.init_history_tree) && !self._history_tree_loaded;

        // Close any open overlays (e.g. side menu tapped to navigate)
        const consumed_overlay_steps = self._consumeOpenOverlays();

        // Ensure layout is loaded
        await self.loadLayout(layout_id);
        const navi = self.getIonicNavigator();
        if (!navi) {
            throw new Error(`Could not find Ionic navigator matching selector '${self.page_container_css_selector}'.`);
        }

        // Case 1: First load or explicit history_trees initialization
        if (is_first_load || merged.init_history_tree) {
            const matched_tree = should_init_tree ? self._findHistoryTreeForPage(page_id) : null;
            if (matched_tree && matched_tree.length > 1) {
                await self._loadWithHistoryTree(matched_tree, layout_id, target_params, target_anchor, desired_tab_hint, navi, merged);
                self._is_first_load = false;
                self._history_tree_loaded = true;
                self._invokeCallbacks(merged, 'success', null, 'loaded', null);
                return page_id;
            }
            if (is_first_load) {
                const {html, text, response} = await self._fetchPageHtml(page_id, merged);
                const page_el = self._createPageElement(page_id, html);
                const has_tabs = Boolean(self._getTabsElement(page_el));
                if (!has_tabs && !self._hasExplicitTabParam(merged, inline_params)) {
                    delete target_params.page_tab;
                }
                const entry = self._createStackEntry(page_id, layout_id, target_params, target_anchor, page_el, 0, 0);
                let resolved_tab;
                if (has_tabs) {
                    resolved_tab = await self._prepareInitialTab(entry, desired_tab_hint, merged);
                    if (resolved_tab) {
                        entry.tab = resolved_tab;
                        entry.params.page_tab = resolved_tab;
                    }
                }
                self._is_internal_transition = true;
                try {
                    await navi.setRoot(page_el, undefined, {animated: false});
                } finally {
                    self._is_internal_transition = false;
                }
                if (has_tabs && resolved_tab) {
                    await self._activateTabElement(entry, resolved_tab);
                }
                self._history_seq = 0;
                self._session_depth = 0;
                self._is_first_load = false;
                self._history_tree_loaded = true;
                self._stack = [entry];
                $('body').attr('data-page-id', page_id);
                if (self._isSyncHistoryEnabled() && typeof window !== 'undefined') {
                    window.history.replaceState(self._buildHistoryState(entry), '', self._buildUrl(entry.params, entry.anchor));
                }
                self._fireInitAndShow(page_id, last_page_id, entry);
                self._invokeCallbacks(merged, 'success', html, text, response);
                return page_id;
            }
        }

        // Case 2: Reset stack and rewind browser history to session base
        if (merged.reset) {
            const {html, text, response} = await self._fetchPageHtml(page_id, merged);
            const page_el = self._createPageElement(page_id, html);
            const has_tabs = Boolean(self._getTabsElement(page_el));
            if (!has_tabs && !self._hasExplicitTabParam(merged, inline_params)) {
                delete target_params.page_tab;
            }
            const entry = self._createStackEntry(page_id, layout_id, target_params, target_anchor, page_el, 0, 0);
            let resolved_tab;
            if (has_tabs) {
                resolved_tab = await self._prepareInitialTab(entry, desired_tab_hint, merged);
                if (resolved_tab) {
                    entry.tab = resolved_tab;
                    entry.params.page_tab = resolved_tab;
                }
            }
            const nav_opts = self._buildNavOptions(merged);
            const old_top = self._stack[self._stack.length - 1];
            if (old_top) {
                self._fireHide(old_top, page_id);
                self._destroyStackPages(page_id);
            }
            self._is_internal_transition = true;
            try {
                await navi.setRoot(page_el, undefined, nav_opts);
            } finally {
                self._is_internal_transition = false;
            }
            if (has_tabs && resolved_tab) {
                await self._activateTabElement(entry, resolved_tab);
            }
            if (self._isSyncHistoryEnabled() && typeof window !== 'undefined') {
                if (self._session_depth > 0) {
                    await self._rewindHistory(self._session_depth);
                }
                self._history_seq = 0;
                self._session_depth = 0;
            }
            self._stack = [entry];
            $('body').attr('data-page-id', page_id);
            if (self._isSyncHistoryEnabled() && typeof window !== 'undefined') {
                window.history.replaceState(self._buildHistoryState(entry), '', self._buildUrl(entry.params, entry.anchor));
            }
            self._fireInitAndShow(page_id, old_top ? old_top.page_id : last_page_id, entry);
            self._invokeCallbacks(merged, 'success', html, text, response);
            return page_id;
        }

        // Case 3: Replace current top page
        if (merged.replace) {
            const {html, text, response} = await self._fetchPageHtml(page_id, merged);
            const page_el = self._createPageElement(page_id, html);
            const has_tabs = Boolean(self._getTabsElement(page_el));
            if (!has_tabs && !self._hasExplicitTabParam(merged, inline_params)) {
                delete target_params.page_tab;
            }
            const nav_opts = self._buildNavOptions(merged);
            const old_top = self._stack[self._stack.length - 1];
            if (old_top) {
                self._fireHide(old_top, page_id);
                self._fireDestroyEntry(old_top, page_id);
            }
            const entry = self._createStackEntry(page_id, layout_id, target_params, target_anchor, page_el, self._history_seq, self._history_seq);
            let resolved_tab;
            if (has_tabs) {
                resolved_tab = await self._prepareInitialTab(entry, desired_tab_hint, merged);
                if (resolved_tab) {
                    entry.tab = resolved_tab;
                    entry.params.page_tab = resolved_tab;
                }
            }
            self._is_internal_transition = true;
            try {
                if (self._stack.length <= 1) {
                    await navi.setRoot(page_el, undefined, nav_opts);
                } else {
                    const prev_top_index = self._stack.length - 1;
                    await navi.push(page_el, undefined, nav_opts);
                    await navi.removeIndex(prev_top_index);
                }
            } finally {
                self._is_internal_transition = false;
            }
            if (has_tabs && resolved_tab) {
                await self._activateTabElement(entry, resolved_tab);
            }
            if (self._isSyncHistoryEnabled() && typeof window !== 'undefined' && consumed_overlay_steps > 0) {
                await self._rewindHistory(consumed_overlay_steps);
                self._history_seq = Math.max(0, self._history_seq - consumed_overlay_steps);
                self._session_depth = Math.max(0, self._session_depth - consumed_overlay_steps);
            }
            entry.history_index = self._history_seq;
            entry.base_history_index = self._history_seq;
            if (self._stack.length === 0) {
                self._stack = [entry];
            } else {
                self._stack[self._stack.length - 1] = entry;
            }
            $('body').attr('data-page-id', page_id);
            if (self._isSyncHistoryEnabled() && typeof window !== 'undefined') {
                window.history.replaceState(self._buildHistoryState(entry), '', self._buildUrl(entry.params, entry.anchor));
            }
            self._fireInitAndShow(page_id, old_top ? old_top.page_id : last_page_id, entry);
            self._invokeCallbacks(merged, 'success', html, text, response);
            return page_id;
        }

        // Case 4: Default mode (no push/replace/reset) when page is already on stack
        if (!merged.push) {
            const existing_index = self._findStackIndex(page_id);
            if (existing_index === self._stack.length - 1 && existing_index !== -1) {
                const current_entry = self._stack[existing_index];
                const has_tabs = Boolean(self._getTabsElement(current_entry.element));
                const explicit_tab = self._hasExplicitTabParam(merged, inline_params) ? desired_tab_hint : undefined;
                if (has_tabs && explicit_tab && explicit_tab !== current_entry.tab) {
                    if (target_anchor !== undefined) {
                        current_entry.anchor = target_anchor;
                    } else if (!merged.keep_anchor) {
                        current_entry.anchor = undefined;
                    }
                    const next_params = Object.assign({}, target_params);
                    delete next_params.page_tab;
                    current_entry.params = Object.assign({}, next_params, { page: current_entry.page_id, page_tab: explicit_tab });
                    await self._performSelectTab(current_entry, explicit_tab, {
                        replace: false,
                        consumed_overlay_steps: consumed_overlay_steps,
                    });
                    self._invokeCallbacks(merged, 'success', null, 'tab-changed', null);
                    return page_id;
                }
                if (self._isSyncHistoryEnabled() && typeof window !== 'undefined' && consumed_overlay_steps > 0) {
                    await self._rewindHistory(consumed_overlay_steps);
                    self._history_seq = Math.max(0, self._history_seq - consumed_overlay_steps);
                    self._session_depth = Math.max(0, self._session_depth - consumed_overlay_steps);
                }
                if (!has_tabs && !self._hasExplicitTabParam(merged, inline_params)) {
                    delete target_params.page_tab;
                } else if (has_tabs && current_entry.tab) {
                    target_params.page_tab = current_entry.tab;
                }
                current_entry.params = target_params;
                current_entry.anchor = target_anchor;
                if (self._isSyncHistoryEnabled() && typeof window !== 'undefined') {
                    window.history.replaceState(self._buildHistoryState(current_entry), '', self._buildUrl(current_entry.params, current_entry.anchor));
                }
                self._invokeCallbacks(merged, 'success', null, 'unchanged', null);
                return page_id;
            }
            if (existing_index !== -1 && existing_index < self._stack.length - 1) {
                const steps = self._stack.length - 1 - existing_index;
                const first_removed = self._stack[existing_index + 1];
                const target_history_index = Math.max(0, first_removed.base_history_index - 1);
                const page_history_steps = Math.max(steps, self._history_seq - target_history_index);
                const total_history_steps = page_history_steps + consumed_overlay_steps;
                if (self._isSyncHistoryEnabled() && typeof window !== 'undefined' && self._session_depth >= total_history_steps) {
                    await self._rewindHistory(total_history_steps);
                    self._history_seq = Math.max(0, self._history_seq - total_history_steps);
                    self._session_depth = Math.max(0, self._session_depth - total_history_steps);
                }
                await self._popStackDirect(steps, merged);
                const revealed_entry = self._stack[self._stack.length - 1];
                if (revealed_entry) {
                    const has_tabs = Boolean(self._getTabsElement(revealed_entry.element));
                    const explicit_tab = self._hasExplicitTabParam(merged, inline_params) ? desired_tab_hint : undefined;
                    if (!has_tabs && !self._hasExplicitTabParam(merged, inline_params)) {
                        delete target_params.page_tab;
                    } else if (has_tabs && revealed_entry.tab) {
                        target_params.page_tab = revealed_entry.tab;
                    }
                    revealed_entry.params = target_params;
                    revealed_entry.anchor = target_anchor;
                    if (has_tabs && !revealed_entry.tab) {
                        await self._initRevealedTabs(revealed_entry, explicit_tab);
                    } else if (has_tabs && explicit_tab && explicit_tab !== revealed_entry.tab) {
                        await self._performSelectTab(revealed_entry, explicit_tab, {
                            replace: false,
                            consumed_overlay_steps: 0,
                        });
                        self._invokeCallbacks(merged, 'success', null, 'popped-tab', null);
                        return page_id;
                    }
                    if (self._isSyncHistoryEnabled() && typeof window !== 'undefined') {
                        window.history.replaceState(self._buildHistoryState(revealed_entry), '', self._buildUrl(revealed_entry.params, revealed_entry.anchor));
                    }
                }
                self._invokeCallbacks(merged, 'success', null, 'popped', null);
                return page_id;
            }
        }

        // Case 5: Push new page onto stack
        const {html, text, response} = await self._fetchPageHtml(page_id, merged);
        const page_el = self._createPageElement(page_id, html);
        const has_tabs = Boolean(self._getTabsElement(page_el));
        if (!has_tabs && !self._hasExplicitTabParam(merged, inline_params)) {
            delete target_params.page_tab;
        }
        const entry = self._createStackEntry(page_id, layout_id, target_params, target_anchor, page_el, self._history_seq, self._history_seq);
        let resolved_tab;
        if (has_tabs) {
            resolved_tab = await self._prepareInitialTab(entry, desired_tab_hint, merged);
            if (resolved_tab) {
                entry.tab = resolved_tab;
                entry.params.page_tab = resolved_tab;
            }
        }
        const nav_opts = self._buildNavOptions(merged);
        const old_top = self._stack[self._stack.length - 1];
        if (old_top) {
            self._fireHide(old_top, page_id);
        }
        self._is_internal_transition = true;
        try {
            await navi.push(page_el, undefined, nav_opts);
        } finally {
            self._is_internal_transition = false;
        }
        if (has_tabs && resolved_tab) {
            await self._activateTabElement(entry, resolved_tab);
        }
        const sync_history = self._isSyncHistoryEnabled() && typeof window !== 'undefined';
        let reuse_slot = false;
        if (sync_history) {
            if (consumed_overlay_steps === 1) {
                reuse_slot = true;
            } else if (consumed_overlay_steps > 1) {
                const rewind_steps = consumed_overlay_steps - 1;
                await self._rewindHistory(rewind_steps);
                self._history_seq = Math.max(0, self._history_seq - rewind_steps);
                self._session_depth = Math.max(0, self._session_depth - rewind_steps);
                reuse_slot = true;
            } else {
                self._history_seq += 1;
                self._session_depth += 1;
            }
        }
        entry.history_index = self._history_seq;
        entry.base_history_index = self._history_seq;
        self._stack.push(entry);
        $('body').attr('data-page-id', page_id);
        if (sync_history) {
            const state = self._buildHistoryState(entry);
            const target_url = self._buildUrl(entry.params, entry.anchor);
            if (reuse_slot) {
                window.history.replaceState(state, '', target_url);
            } else {
                window.history.pushState(state, '', target_url);
            }
        }
        self._fireInitAndShow(page_id, old_top ? old_top.page_id : last_page_id, entry);
        self._invokeCallbacks(merged, 'success', html, text, response);
        return page_id;
    }

    /**
     * Load parent pages from configured `history_trees` plus target page into `<ion-nav>`
     * and seed Browser History so Android Back navigates up the deep-link tree.
     * @private
     */
    static async _loadWithHistoryTree(tree_entries, layout_id, target_params, target_anchor, desired_tab_hint, navi, options) {
        const self = SipaIonicPage;
        const page_configs = tree_entries.map((raw_entry, idx) => {
            const is_target = idx === tree_entries.length - 1;
            const entry_page_id = self.extractIdOfTemplate(raw_entry, {type: 'page'});
            const inline_params = SipaUrl.getParamsOfUrl(raw_entry);
            const entry_params = is_target
                ? Object.assign({}, target_params)
                : Object.assign({}, inline_params, {page: entry_page_id});
            const entry_anchor = is_target ? target_anchor : SipaUrl.getAnchorOfUrl(raw_entry);
            return {
                page_id: entry_page_id,
                params: entry_params,
                anchor: entry_anchor,
                inline_params: inline_params,
                is_target: is_target,
            };
        });

        const html_results = await Promise.all(page_configs.map((cfg) => self._fetchPageHtml(cfg.page_id, options)));
        const stack_entries = page_configs.map((cfg, idx) => {
            const el = self._createPageElement(cfg.page_id, html_results[idx].html);
            const has_tabs = Boolean(self._getTabsElement(el));
            if (!has_tabs && !cfg.inline_params.page_tab && !(cfg.is_target && self._hasExplicitTabParam(options, cfg.inline_params))) {
                delete cfg.params.page_tab;
            }
            return self._createStackEntry(cfg.page_id, layout_id, cfg.params, cfg.anchor, el, idx, idx);
        });

        const target_entry = stack_entries[stack_entries.length - 1];
        const target_has_tabs = Boolean(self._getTabsElement(target_entry.element));
        let resolved_target_tab;
        if (target_has_tabs) {
            resolved_target_tab = await self._prepareInitialTab(target_entry, desired_tab_hint, options);
            if (resolved_target_tab) {
                target_entry.tab = resolved_target_tab;
                target_entry.params.page_tab = resolved_target_tab;
            }
        }

        self._is_internal_transition = true;
        try {
            await navi.setPages(stack_entries.map((entry) => ({component: entry.element})), {animated: false});
        } finally {
            self._is_internal_transition = false;
        }

        if (target_has_tabs && resolved_target_tab) {
            await self._activateTabElement(target_entry, resolved_target_tab);
        }

        self._stack = stack_entries;
        self._history_seq = 0;
        self._session_depth = 0;
        const sync_history = self._isSyncHistoryEnabled() && typeof window !== 'undefined';
        if (sync_history) {
            stack_entries.forEach((entry, idx) => {
                const url = self._buildUrl(entry.params, entry.anchor);
                if (idx === 0) {
                    window.history.replaceState(self._buildHistoryState(entry), '', url);
                } else {
                    self._history_seq = idx;
                    self._session_depth = idx;
                    entry.history_index = idx;
                    entry.base_history_index = idx;
                    window.history.pushState(self._buildHistoryState(entry), '', url);
                }
            });
        }

        // Fire init on parent pages (not onShow), then init + show on target page
        for (let i = 0; i < stack_entries.length; i++) {
            const entry = stack_entries[i];
            const prev_id = i > 0 ? stack_entries[i - 1].page_id : undefined;
            if (i < stack_entries.length - 1) {
                SipaIonicHooks.beforeInitPage('trigger', null, entry.page_id);
                self.callMethodOfPage(entry.page_id, 'onInit', [{last_page_id: prev_id}]);
            } else {
                $('body').attr('data-page-id', entry.page_id);
                self._fireInitAndShow(entry.page_id, prev_id, entry);
            }
        }
    }

    /**
     * Pop `steps` pages directly from `<ion-nav>` and dispatch lifecycle hooks.
     * @private
     */
    static async _popStackDirect(steps, options = {}) {
        const self = SipaIonicPage;
        const navi = self.getIonicNavigator();
        if (!navi || self._stack.length <= 1 || steps <= 0) {
            return false;
        }
        const actual_steps = Math.min(steps, self._stack.length - 1);
        const nav_opts = self._buildNavOptions(options);
        const removed = self._stack.slice(self._stack.length - actual_steps).reverse();
        const prev_top = self._stack[self._stack.length - 1];
        const target_index = self._stack.length - 1 - actual_steps;
        const revealed = self._stack[target_index];

        self._fireHide(prev_top, revealed.page_id);

        self._is_internal_transition = true;
        try {
            if (actual_steps === 1) {
                await navi.pop(nav_opts);
            } else {
                await navi.popTo(target_index, nav_opts);
            }
        } finally {
            self._is_internal_transition = false;
        }

        self._stack = self._stack.slice(0, target_index + 1);
        for (const entry of removed) {
            self._fireDestroyEntry(entry, revealed.page_id);
        }
        self._applySharedParamsToEntry(revealed);
        if (self._isSyncHistoryEnabled() && typeof window !== 'undefined') {
            window.history.replaceState(self._buildHistoryState(revealed), '', self._buildUrl(revealed.params, revealed.anchor));
        }
        $('body').attr('data-page-id', revealed.page_id);
        self._fireShow(revealed, prev_top.page_id);
        return true;
    }

    // ------------ tabs support (`page_tab`, tab history & `data-page`) ------------

    /**
     * Get the `<ion-tabs>` element inside a page root element, if any.
     * @private
     */
    static _getTabsElement(page_el) {
        if (!page_el) {
            return null;
        }
        return page_el.querySelector('ion-tabs');
    }

    /**
     * Get all `<ion-tab>` elements belonging to an `<ion-tabs>` container.
     * @private
     */
    static _getTabElements(tabs_el) {
        if (!tabs_el) {
            return [];
        }
        return [...tabs_el.querySelectorAll('ion-tab[tab]')];
    }

    /**
     * Resolve the desired initial tab id from explicit options, inline params, or (on first load) URL params.
     * @private
     */
    static _resolveDesiredTabHint(options, inline_params, include_current_url) {
        if (typeof options.tab === 'string' && options.tab.length > 0) {
            return options.tab;
        }
        if (options.params && typeof options.params.page_tab === 'string' && options.params.page_tab.length > 0) {
            return options.params.page_tab;
        }
        if (inline_params && typeof inline_params.page_tab === 'string' && inline_params.page_tab.length > 0) {
            return inline_params.page_tab;
        }
        if (include_current_url) {
            const url_tab = SipaUrl.getParams().page_tab;
            if (typeof url_tab === 'string' && url_tab.length > 0) {
                return url_tab;
            }
        }
        return undefined;
    }

    /**
     * Check whether caller explicitly specified a tab via `options.tab`, `options.params.page_tab`, or inline URL param.
     * @private
     */
    static _hasExplicitTabParam(options, inline_params) {
        return Boolean(
            (typeof options.tab === 'string' && options.tab.length > 0)
            || (options.params && typeof options.params.page_tab === 'string' && options.params.page_tab.length > 0)
            || (inline_params && typeof inline_params.page_tab === 'string' && inline_params.page_tab.length > 0)
        );
    }

    /**
     * Validate `desired_tab` against `<ion-tab>` children and fall back to the first `<ion-tab>`.
     * @private
     */
    static _resolveValidTabId(tabs_el, desired_tab) {
        const tab_els = SipaIonicPage._getTabElements(tabs_el);
        if (tab_els.length === 0) {
            return undefined;
        }
        if (desired_tab && tab_els.some((el) => el.getAttribute('tab') === desired_tab)) {
            return desired_tab;
        }
        return tab_els[0].getAttribute('tab') || undefined;
    }

    /**
     * Lazy-load a tab's `data-page` HTML into its `<ion-tab>` element before mounting/selecting.
     * Returns `{ page_id, element, newly_loaded }` or `null` for inline tabs without `data-page`.
     * @private
     */
    static async _ensureTabPageLoaded(entry, tab_id, options = {}) {
        const self = SipaIonicPage;
        const tabs_el = self._getTabsElement(entry.element);
        if (!tabs_el) {
            return null;
        }
        const tab_el = self._getTabElements(tabs_el).find((el) => el.getAttribute('tab') === tab_id);
        if (!tab_el) {
            return null;
        }
        const data_page = tab_el.getAttribute('data-page');
        if (!data_page) {
            return null;
        }
        const tab_page_id = self.extractIdOfTemplate(data_page, {type: 'page'});
        if (entry.loaded_tabs[tab_id]) {
            return Object.assign({newly_loaded: false}, entry.loaded_tabs[tab_id]);
        }
        const {html} = await self._fetchPageHtml(tab_page_id, options);
        const tab_page_el = self._createPageElement(tab_page_id, html);
        tab_el.innerHTML = '';
        tab_el.appendChild(tab_page_el);
        const loaded = {page_id: tab_page_id, element: tab_page_el};
        entry.loaded_tabs[tab_id] = loaded;
        return {page_id: tab_page_id, element: tab_page_el, newly_loaded: true};
    }

    /**
     * Prepare the initial tab of a newly created page (loads `data-page` DOM if present).
     * @private
     */
    static async _prepareInitialTab(entry, desired_tab_hint, options = {}) {
        const self = SipaIonicPage;
        const tabs_el = self._getTabsElement(entry.element);
        const resolved_tab = self._resolveValidTabId(tabs_el, desired_tab_hint);
        if (!resolved_tab) {
            return undefined;
        }
        await self._ensureTabPageLoaded(entry, resolved_tab, options);
        return resolved_tab;
    }

    /**
     * Attach `ionTabsDidChange` directly on an `<ion-tabs>` element (since Ionic v8 emits it with `bubbles: false`).
     * @private
     */
    static _connectTabsListener(entry) {
        const self = SipaIonicPage;
        const tabs_el = self._getTabsElement(entry.element);
        if (!tabs_el || self._connected_tabs_elements.has(tabs_el)) {
            return;
        }
        self._connected_tabs_elements.add(tabs_el);
        tabs_el.addEventListener('ionTabsDidChange', (event) => {
            if (self._is_internal_tab_change) {
                return;
            }
            const current_entry = self._stack[self._stack.length - 1];
            if (!current_entry || current_entry.element !== entry.element) {
                return;
            }
            const new_tab = event.detail && event.detail.tab;
            if (!new_tab || new_tab === current_entry.tab) {
                return;
            }
            self._enqueue(() => self._handleExternalTabSwitch(current_entry, new_tab));
        });
    }

    /**
     * Select `tab_id` on the mounted `<ion-tabs>` element with internal transition guard.
     * @private
     */
    static async _activateTabElement(entry, tab_id) {
        const self = SipaIonicPage;
        const tabs_el = self._getTabsElement(entry.element);
        if (!tabs_el || !tab_id) {
            return;
        }
        if (typeof customElements !== 'undefined' && typeof customElements.whenDefined === 'function') {
            await customElements.whenDefined('ion-tabs');
        }
        self._connectTabsListener(entry);
        self._is_internal_tab_change = true;
        try {
            if (typeof tabs_el.select === 'function') {
                await tabs_el.select(tab_id);
            }
        } finally {
            self._is_internal_tab_change = false;
        }
    }

    /**
     * Lazily initialize tabs on a revealed page (e.g. parent page seeded by `history_trees`).
     * @private
     */
    static async _initRevealedTabs(entry, desired_tab_hint) {
        const self = SipaIonicPage;
        const tabs_el = self._getTabsElement(entry.element);
        if (!tabs_el) {
            return;
        }
        const resolved_tab = self._resolveValidTabId(tabs_el, desired_tab_hint);
        if (!resolved_tab) {
            return;
        }
        const tab_info = await self._ensureTabPageLoaded(entry, resolved_tab, {});
        await self._activateTabElement(entry, resolved_tab);
        entry.tab = resolved_tab;
        entry.params = Object.assign({}, entry.params, {page: entry.page_id, page_tab: resolved_tab});
        if (tab_info) {
            if (tab_info.newly_loaded) {
                SipaIonicHooks.beforeInitPage('trigger', null, tab_info.page_id);
                self.callMethodOfPage(tab_info.page_id, 'onInit', [{last_page_id: undefined}]);
            }
            SipaIonicHooks.beforeShowPage('trigger', null, tab_info.page_id);
            self.callMethodOfPage(tab_info.page_id, 'onShow', [{last_page_id: undefined}]);
        }
    }

    /**
     * Perform a programmatic tab switch with URL & Browser History sync.
     * @private
     */
    static async _performSelectTab(entry, tab_id, options = {}) {
        const self = SipaIonicPage;
        const tabs_el = self._getTabsElement(entry.element);
        if (!tabs_el) {
            return false;
        }
        const valid_tab = self._getTabElements(tabs_el).some((el) => el.getAttribute('tab') === tab_id);
        if (!valid_tab) {
            return false;
        }
        const consumed_overlay_steps = options.consumed_overlay_steps || 0;
        const sync_history = self._isSyncHistoryEnabled() && typeof window !== 'undefined';

        if (entry.tab === tab_id) {
            if (sync_history && consumed_overlay_steps > 0) {
                await self._rewindHistory(consumed_overlay_steps);
                self._history_seq = Math.max(0, self._history_seq - consumed_overlay_steps);
                self._session_depth = Math.max(0, self._session_depth - consumed_overlay_steps);
            }
            return tab_id;
        }

        const prev_tab_info = entry.tab ? entry.loaded_tabs[entry.tab] : null;
        const next_tab_info = await self._ensureTabPageLoaded(entry, tab_id, {});

        if (prev_tab_info) {
            SipaIonicHooks.beforeHidePage('trigger', null, prev_tab_info.page_id);
            self.callMethodOfPage(prev_tab_info.page_id, 'onHide', [{next_page_id: next_tab_info ? next_tab_info.page_id : undefined}]);
        }

        await self._activateTabElement(entry, tab_id);

        const should_replace = Boolean(options.replace) || !self._isPushTabHistoryEnabled();
        let reuse_slot = false;
        if (sync_history) {
            if (should_replace) {
                if (consumed_overlay_steps > 0) {
                    await self._rewindHistory(consumed_overlay_steps);
                    self._history_seq = Math.max(0, self._history_seq - consumed_overlay_steps);
                    self._session_depth = Math.max(0, self._session_depth - consumed_overlay_steps);
                }
                reuse_slot = true;
            } else if (consumed_overlay_steps === 1) {
                reuse_slot = true;
            } else if (consumed_overlay_steps > 1) {
                const rewind_steps = consumed_overlay_steps - 1;
                await self._rewindHistory(rewind_steps);
                self._history_seq = Math.max(0, self._history_seq - rewind_steps);
                self._session_depth = Math.max(0, self._session_depth - rewind_steps);
                reuse_slot = true;
            } else {
                self._history_seq += 1;
                self._session_depth += 1;
            }
        }

        entry.tab = tab_id;
        entry.history_index = self._history_seq;
        entry.params = Object.assign({}, entry.params, {page: entry.page_id, page_tab: tab_id});

        if (sync_history) {
            const state = self._buildHistoryState(entry);
            const url = self._buildUrl(entry.params, entry.anchor);
            if (reuse_slot) {
                window.history.replaceState(state, '', url);
            } else {
                window.history.pushState(state, '', url);
            }
        }

        if (next_tab_info) {
            if (next_tab_info.newly_loaded) {
                SipaIonicHooks.beforeInitPage('trigger', null, next_tab_info.page_id);
                self.callMethodOfPage(next_tab_info.page_id, 'onInit', [{last_page_id: prev_tab_info ? prev_tab_info.page_id : undefined}]);
            }
            SipaIonicHooks.beforeShowPage('trigger', null, next_tab_info.page_id);
            self.callMethodOfPage(next_tab_info.page_id, 'onShow', [{last_page_id: prev_tab_info ? prev_tab_info.page_id : undefined}]);
        }
        return tab_id;
    }

    /**
     * Handle user clicks on `<ion-tab-button>` emitted via `ionTabsDidChange`.
     * @private
     */
    static async _handleExternalTabSwitch(entry, new_tab) {
        const self = SipaIonicPage;
        if (!entry || !new_tab || entry.tab === new_tab) {
            return;
        }
        const prev_tab_info = entry.tab ? entry.loaded_tabs[entry.tab] : null;
        const next_tab_info = await self._ensureTabPageLoaded(entry, new_tab, {});

        if (prev_tab_info) {
            SipaIonicHooks.beforeHidePage('trigger', null, prev_tab_info.page_id);
            self.callMethodOfPage(prev_tab_info.page_id, 'onHide', [{next_page_id: next_tab_info ? next_tab_info.page_id : undefined}]);
        }

        const sync_history = self._isSyncHistoryEnabled() && typeof window !== 'undefined';
        const should_replace = !self._isPushTabHistoryEnabled();
        if (sync_history && !should_replace) {
            self._history_seq += 1;
            self._session_depth += 1;
        }

        entry.tab = new_tab;
        entry.history_index = self._history_seq;
        entry.params = Object.assign({}, entry.params, {page: entry.page_id, page_tab: new_tab});

        if (sync_history) {
            const state = self._buildHistoryState(entry);
            const url = self._buildUrl(entry.params, entry.anchor);
            if (should_replace) {
                window.history.replaceState(state, '', url);
            } else {
                window.history.pushState(state, '', url);
            }
        }

        if (next_tab_info) {
            if (next_tab_info.newly_loaded) {
                SipaIonicHooks.beforeInitPage('trigger', null, next_tab_info.page_id);
                self.callMethodOfPage(next_tab_info.page_id, 'onInit', [{last_page_id: prev_tab_info ? prev_tab_info.page_id : undefined}]);
            }
            SipaIonicHooks.beforeShowPage('trigger', null, next_tab_info.page_id);
            self.callMethodOfPage(next_tab_info.page_id, 'onShow', [{last_page_id: prev_tab_info ? prev_tab_info.page_id : undefined}]);
        }
    }

    /**
     * Switch tab during `popstate` (Back/Forward) without pushing/replacing Browser History.
     * @private
     */
    static async _switchTabWithoutHistory(entry, tab_id) {
        const self = SipaIonicPage;
        const tabs_el = self._getTabsElement(entry.element);
        if (!tabs_el || !tab_id || entry.tab === tab_id) {
            return;
        }
        const valid_tab = self._getTabElements(tabs_el).some((el) => el.getAttribute('tab') === tab_id);
        if (!valid_tab) {
            return;
        }
        const prev_tab_info = entry.tab ? entry.loaded_tabs[entry.tab] : null;
        const next_tab_info = await self._ensureTabPageLoaded(entry, tab_id, {});

        if (prev_tab_info) {
            SipaIonicHooks.beforeHidePage('trigger', null, prev_tab_info.page_id);
            self.callMethodOfPage(prev_tab_info.page_id, 'onHide', [{next_page_id: next_tab_info ? next_tab_info.page_id : undefined}]);
        }

        await self._activateTabElement(entry, tab_id);
        entry.tab = tab_id;
        entry.history_index = self._history_seq;
        entry.params = Object.assign({}, entry.params, {page: entry.page_id, page_tab: tab_id});

        if (next_tab_info) {
            if (next_tab_info.newly_loaded) {
                SipaIonicHooks.beforeInitPage('trigger', null, next_tab_info.page_id);
                self.callMethodOfPage(next_tab_info.page_id, 'onInit', [{last_page_id: prev_tab_info ? prev_tab_info.page_id : undefined}]);
            }
            SipaIonicHooks.beforeShowPage('trigger', null, next_tab_info.page_id);
            self.callMethodOfPage(next_tab_info.page_id, 'onShow', [{last_page_id: prev_tab_info ? prev_tab_info.page_id : undefined}]);
        }
    }

    // ------------ lifecycle helpers ------------

    /**
     * Trigger `beforeHidePage` and `onHide` on a page and its active tab `data-page` (if any).
     * @private
     */
    static _fireHide(entry, next_page_id) {
        const self = SipaIonicPage;
        if (!entry) {
            return;
        }
        const active_tab_info = entry.tab && entry.loaded_tabs ? entry.loaded_tabs[entry.tab] : null;
        if (active_tab_info) {
            SipaIonicHooks.beforeHidePage('trigger', null, active_tab_info.page_id);
            self.callMethodOfPage(active_tab_info.page_id, 'onHide', [{next_page_id: next_page_id}]);
        }
        SipaIonicHooks.beforeHidePage('trigger', null, entry.page_id);
        self.callMethodOfPage(entry.page_id, 'onHide', [{next_page_id: next_page_id}]);
    }

    /**
     * Trigger `beforeShowPage` and `onShow` on a page and its active tab `data-page` (if any).
     * @private
     */
    static _fireShow(entry, last_page_id) {
        const self = SipaIonicPage;
        if (!entry) {
            return;
        }
        SipaIonicHooks.beforeShowPage('trigger', null, entry.page_id);
        self.callMethodOfPage(entry.page_id, 'onShow', [{last_page_id: last_page_id}]);
        const active_tab_info = entry.tab && entry.loaded_tabs ? entry.loaded_tabs[entry.tab] : null;
        if (active_tab_info) {
            SipaIonicHooks.beforeShowPage('trigger', null, active_tab_info.page_id);
            self.callMethodOfPage(active_tab_info.page_id, 'onShow', [{last_page_id: last_page_id}]);
        }
    }

    /**
     * Trigger `beforeDestroyPage` and `onDestroy` on all loaded tab `data-page`s and the host page.
     * @private
     */
    static _fireDestroyEntry(entry, next_page_id) {
        const self = SipaIonicPage;
        if (!entry) {
            return;
        }
        if (entry.loaded_tabs) {
            for (const tab_info of Object.values(entry.loaded_tabs)) {
                SipaIonicHooks.beforeDestroyPage('trigger', null, tab_info.page_id);
                self.callMethodOfPage(tab_info.page_id, 'onDestroy', [{next_page_id: next_page_id}]);
            }
        }
        SipaIonicHooks.beforeDestroyPage('trigger', null, entry.page_id);
        self.callMethodOfPage(entry.page_id, 'onDestroy', [{next_page_id: next_page_id}]);
    }

    /**
     * Trigger `beforeDestroyPage` and `onDestroy` on all stacked pages (top-down).
     * @private
     */
    static _destroyStackPages(next_page_id) {
        const self = SipaIonicPage;
        for (let i = self._stack.length - 1; i >= 0; i--) {
            self._fireDestroyEntry(self._stack[i], next_page_id);
        }
    }

    /**
     * Trigger init and show hooks/methods for a newly displayed page and its active tab `data-page` (if any).
     * @private
     */
    static _fireInitAndShow(page_id, last_page_id, entry) {
        const self = SipaIonicPage;
        const active_tab_info = entry && entry.tab && entry.loaded_tabs ? entry.loaded_tabs[entry.tab] : null;
        SipaIonicHooks.beforeInitPage('trigger', null, page_id);
        self.callMethodOfPage(page_id, 'onInit', [{last_page_id: last_page_id}]);
        if (active_tab_info) {
            SipaIonicHooks.beforeInitPage('trigger', null, active_tab_info.page_id);
            self.callMethodOfPage(active_tab_info.page_id, 'onInit', [{last_page_id: last_page_id}]);
        }
        SipaIonicHooks.beforeShowPage('trigger', null, page_id);
        self.callMethodOfPage(page_id, 'onShow', [{last_page_id: last_page_id}]);
        if (active_tab_info) {
            SipaIonicHooks.beforeShowPage('trigger', null, active_tab_info.page_id);
            self.callMethodOfPage(active_tab_info.page_id, 'onShow', [{last_page_id: last_page_id}]);
        }
    }

    // ------------ history & overlay listeners ------------

    /**
     * Attach global `popstate` and Ionic overlay listeners once.
     * @private
     */
    static _attachGlobalListeners() {
        const self = SipaIonicPage;
        if (self._listeners_attached) {
            return;
        }
        self._bound_popstate_handler = (event) => self._onPopState(event);
        window.addEventListener('popstate', self._bound_popstate_handler);

        self._bound_overlay_present_handlers = {};
        self._bound_overlay_dismiss_handlers = {};
        for (const spec of self._OVERLAY_EVENTS) {
            const onPresent = (event) => self._onOverlayPresent(event, spec.kind);
            const onDismiss = (event) => self._onOverlayDismiss(event, spec.kind);
            self._bound_overlay_present_handlers[spec.present] = onPresent;
            self._bound_overlay_dismiss_handlers[spec.dismiss] = onDismiss;
            document.addEventListener(spec.present, onPresent);
            document.addEventListener(spec.dismiss, onDismiss);
        }
        self._listeners_attached = true;
    }

    /**
     * Detach global `popstate` and Ionic overlay listeners.
     * @private
     */
    static _detachGlobalListeners() {
        const self = SipaIonicPage;
        if (!self._listeners_attached) {
            return;
        }
        if (typeof window !== 'undefined' && self._bound_popstate_handler) {
            window.removeEventListener('popstate', self._bound_popstate_handler);
        }
        if (typeof document !== 'undefined') {
            for (const spec of self._OVERLAY_EVENTS) {
                if (self._bound_overlay_present_handlers && self._bound_overlay_present_handlers[spec.present]) {
                    document.removeEventListener(spec.present, self._bound_overlay_present_handlers[spec.present]);
                }
                if (self._bound_overlay_dismiss_handlers && self._bound_overlay_dismiss_handlers[spec.dismiss]) {
                    document.removeEventListener(spec.dismiss, self._bound_overlay_dismiss_handlers[spec.dismiss]);
                }
            }
        }
        self._bound_popstate_handler = null;
        self._bound_overlay_present_handlers = null;
        self._bound_overlay_dismiss_handlers = null;
        self._listeners_attached = false;
    }

    /**
     * Connect `<ion-nav>` click interception for `<ion-back-button>` and `ionNavDidChange` for iOS swipe-back sync.
     * @private
     */
    static _connectNavigatorListeners() {
        const self = SipaIonicPage;
        const navi = self.getIonicNavigator();
        if (!navi || self._connected_navigator === navi) {
            return;
        }
        self._disconnectNavigatorListeners();
        self._connected_navigator = navi;
        self._bound_back_click_handler = (event) => {
            if (!self._isSyncHistoryEnabled() || self._stack.length <= 1) {
                return;
            }
            const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
            const back_btn = path.find((el) => el && el.tagName === 'ION-BACK-BUTTON')
                || (event.target && typeof event.target.closest === 'function' ? event.target.closest('ion-back-button') : null);
            if (back_btn) {
                event.preventDefault();
                event.stopImmediatePropagation();
                self.popPage();
            }
        };
        self._bound_nav_did_change_handler = async () => {
            if (self._is_internal_transition) {
                return;
            }
            if (typeof navi.getViews !== 'function') {
                return;
            }
            const views = await navi.getViews();
            const diff = self._stack.length - views.length;
            if (diff > 0) {
                const removed = self._stack.slice(self._stack.length - diff).reverse();
                const prev_top = self._stack[self._stack.length - 1];
                const first_removed = self._stack[views.length];
                const target_history_index = Math.max(0, first_removed.base_history_index - 1);
                const history_steps = Math.max(diff, self._history_seq - target_history_index);
                self._stack = self._stack.slice(0, views.length);
                const revealed = self._stack[self._stack.length - 1];
                if (prev_top) {
                    self._fireHide(prev_top, revealed ? revealed.page_id : undefined);
                }
                for (const entry of removed) {
                    self._fireDestroyEntry(entry, revealed ? revealed.page_id : undefined);
                }
                if (revealed) {
                    $('body').attr('data-page-id', revealed.page_id);
                    self._fireShow(revealed, prev_top ? prev_top.page_id : undefined);
                }
                if (self._isSyncHistoryEnabled() && typeof window !== 'undefined' && self._session_depth >= history_steps) {
                    self._history_seq = Math.max(0, self._history_seq - history_steps);
                    self._session_depth = Math.max(0, self._session_depth - history_steps);
                    self._ignore_popstate_count += 1;
                    window.history.go(-history_steps);
                }
            }
        };
        navi.addEventListener('click', self._bound_back_click_handler, true);
        navi.addEventListener('ionNavDidChange', self._bound_nav_did_change_handler);
    }

    /**
     * Disconnect `<ion-nav>` listeners.
     * @private
     */
    static _disconnectNavigatorListeners() {
        const self = SipaIonicPage;
        if (self._connected_navigator) {
            if (self._bound_back_click_handler) {
                self._connected_navigator.removeEventListener('click', self._bound_back_click_handler, true);
            }
            if (self._bound_nav_did_change_handler) {
                self._connected_navigator.removeEventListener('ionNavDidChange', self._bound_nav_did_change_handler);
            }
        }
        self._connected_navigator = null;
        self._bound_back_click_handler = null;
        self._bound_nav_did_change_handler = null;
    }

    /**
     * Push a lightweight overlay marker onto Browser History when an Ionic overlay or menu opens.
     * @private
     */
    static _onOverlayPresent(event, kind) {
        const self = SipaIonicPage;
        if (!self._isOverlayBackEnabled() || !self._isSyncHistoryEnabled() || !self._session_id) {
            return;
        }
        const el = event.target;
        if (!el || (kind === 'menu' && el.tagName !== 'ION-MENU') || self._overlay_stack.some((entry) => entry.element === el)) {
            return;
        }
        const overlay_id = `overlay-${++self._overlay_counter}`;
        self._history_seq += 1;
        self._session_depth += 1;
        const entry = {
            id: overlay_id,
            element: el,
            kind: kind,
            history_index: self._history_seq,
            closedByPopstate: false,
            closedByNavigation: false,
        };
        self._overlay_stack.push(entry);
        window.history.pushState({
            sipaIonicSession: self._session_id,
            sipaIonicIndex: self._history_seq,
            type: 'overlay',
            overlayId: overlay_id,
            overlayKind: kind,
        }, '', window.location.href);
    }

    /**
     * Clean up the overlay history marker when an overlay or menu is closed via UI (not Back button or navigation).
     * @private
     */
    static _onOverlayDismiss(event, kind) {
        const self = SipaIonicPage;
        const el = event.target;
        if (!el || (kind === 'menu' && el.tagName !== 'ION-MENU')) {
            return;
        }
        const idx = self._overlay_stack.findIndex((entry) => entry.element === el && entry.kind === kind);
        if (idx === -1) {
            return;
        }
        const [entry] = self._overlay_stack.splice(idx, 1);
        if (entry.closedByPopstate || entry.closedByNavigation) {
            return;
        }
        if (self._isSyncHistoryEnabled() && typeof window !== 'undefined' && self._session_depth > 0) {
            self._history_seq = Math.max(0, self._history_seq - 1);
            self._session_depth = Math.max(0, self._session_depth - 1);
            self._ignore_popstate_count += 1;
            window.history.back();
        }
    }

    /**
     * Dismiss all currently open tracked overlays before a navigation transition.
     * Returns how many overlay history entries were sitting at the top of Browser History.
     * @private
     */
    static _consumeOpenOverlays() {
        const self = SipaIonicPage;
        if (self._overlay_stack.length === 0) {
            return 0;
        }
        const open_overlays = self._overlay_stack.slice().reverse();
        self._overlay_stack = [];
        for (const entry of open_overlays) {
            entry.closedByNavigation = true;
            try {
                if (entry.kind === 'menu' && typeof entry.element.close === 'function') {
                    entry.element.close();
                } else if (typeof entry.element.dismiss === 'function') {
                    entry.element.dismiss();
                }
            } catch (e) {
                // Ignore overlay already torn down
            }
        }
        return open_overlays.length;
    }

    /**
     * Rewind browser history by `steps` and wait for the single resulting `popstate` event to be ignored.
     * @private
     */
    static _rewindHistory(steps) {
        const self = SipaIonicPage;
        if (steps <= 0 || typeof window === 'undefined') {
            return Promise.resolve();
        }
        return new Promise((resolve) => {
            const done = () => {
                if (self._pending_rewind_timeout) {
                    clearTimeout(self._pending_rewind_timeout);
                    self._pending_rewind_timeout = null;
                }
                self._pending_rewind_resolve = null;
                resolve();
            };
            self._pending_rewind_resolve = done;
            self._ignore_popstate_count += 1;
            self._pending_rewind_timeout = setTimeout(done, 300);
            window.history.go(-steps);
        });
    }

    /**
     * Handle Browser History `popstate` events (including Android PWA hardware/gesture Back button).
     * @private
     */
    static _onPopState(event) {
        const self = SipaIonicPage;
        if (self._ignore_popstate_count > 0) {
            self._ignore_popstate_count -= 1;
            if (self._pending_rewind_resolve) {
                self._pending_rewind_resolve();
            }
            return;
        }
        if (!self._isSyncHistoryEnabled()) {
            return;
        }

        // Priority 1: Close active overlay/menu before touching <ion-nav> or tabs
        if (self._overlay_stack.length > 0) {
            const entry = self._overlay_stack.pop();
            entry.closedByPopstate = true;
            self._history_seq = Math.max(0, self._history_seq - 1);
            self._session_depth = Math.max(0, self._session_depth - 1);
            try {
                if (entry.kind === 'menu' && typeof entry.element.close === 'function') {
                    entry.element.close();
                } else if (typeof entry.element.dismiss === 'function') {
                    entry.element.dismiss();
                }
            } catch (e) {
                // Ignore overlay already torn down
            }
            return;
        }

        const state = event.state;
        if (!state || state.sipaIonicSession !== self._session_id) {
            return;
        }

        const target_index = state.sipaIonicIndex;
        const delta = target_index - self._history_seq;
        const pending_pop_options = self._pending_pop_options || {};
        const pending_pop_resolve = self._pending_pop_resolve;

        if (delta < 0) {
            const history_back_steps = -delta;
            self._history_seq = target_index;
            self._session_depth = Math.max(0, self._session_depth - history_back_steps);
            self._enqueue(async () => {
                // Determine how many stacked pages sit strictly above target_index
                let pages_to_pop = 0;
                for (let i = self._stack.length - 1; i > 0; i--) {
                    if (self._stack[i].base_history_index > target_index) {
                        pages_to_pop += 1;
                    } else {
                        break;
                    }
                }
                let popped = false;
                if (pages_to_pop > 0) {
                    popped = await self._popStackDirect(pages_to_pop, pending_pop_options);
                }
                const revealed = self._stack[self._stack.length - 1];
                if (revealed && self._getTabsElement(revealed.element)) {
                    if (!revealed.tab) {
                        await self._initRevealedTabs(revealed, state.tab);
                        if (typeof window !== 'undefined' && revealed.tab) {
                            revealed.history_index = target_index;
                            window.history.replaceState(self._buildHistoryState(revealed), '', self._buildUrl(revealed.params, revealed.anchor));
                        }
                    } else if (state.tab && state.tab !== revealed.tab) {
                        await self._switchTabWithoutHistory(revealed, state.tab);
                    }
                }
                if (pending_pop_resolve) {
                    pending_pop_resolve(popped);
                }
            });
        } else if (delta > 0 && state.type === 'page' && state.page_id) {
            self._history_seq = target_index;
            self._session_depth += delta;
            self._enqueue(async () => {
                const current_top = self._stack[self._stack.length - 1];
                // Forward between tabs on the same host page
                if (current_top && state.page_id === current_top.page_id && self._getTabsElement(current_top.element)) {
                    if (state.tab && state.tab !== current_top.tab) {
                        await self._switchTabWithoutHistory(current_top, state.tab);
                    }
                    return;
                }
                const layout_id = state.layout_id || self.config.default_layout;
                await self.loadLayout(layout_id);
                const navi = self.getIonicNavigator();
                if (!navi) {
                    return;
                }
                const {html} = await self._fetchPageHtml(state.page_id, {});
                const page_el = self._createPageElement(state.page_id, html);
                const has_tabs = Boolean(self._getTabsElement(page_el));
                const entry = self._createStackEntry(
                    state.page_id,
                    layout_id,
                    state.params || {page: state.page_id},
                    state.anchor,
                    page_el,
                    target_index,
                    target_index
                );
                let resolved_tab;
                if (has_tabs) {
                    resolved_tab = await self._prepareInitialTab(entry, state.tab, {});
                    if (resolved_tab) {
                        entry.tab = resolved_tab;
                        entry.params = Object.assign({}, entry.params, {page: entry.page_id, page_tab: resolved_tab});
                    }
                }
                const nav_opts = self._buildNavOptions({});
                const old_top = self._stack[self._stack.length - 1];
                if (old_top) {
                    self._fireHide(old_top, state.page_id);
                }
                self._is_internal_transition = true;
                try {
                    await navi.push(page_el, undefined, nav_opts);
                } finally {
                    self._is_internal_transition = false;
                }
                if (has_tabs && resolved_tab) {
                    await self._activateTabElement(entry, resolved_tab);
                }
                self._applySharedParamsToEntry(entry);
                self._stack.push(entry);
                if (self._isSyncHistoryEnabled() && typeof window !== 'undefined') {
                    window.history.replaceState(self._buildHistoryState(entry), '', self._buildUrl(entry.params, entry.anchor));
                }
                $('body').attr('data-page-id', state.page_id);
                self._fireInitAndShow(state.page_id, old_top ? old_top.page_id : undefined, entry);
            });
        }
    }

    // ------------ helpers ------------

    /**
     * Fetch raw HTML for a page view via jQuery `$.ajax`.
     * @private
     */
    static _fetchPageHtml(page_id, options = {}) {
        const self = SipaIonicPage;
        const page_path = SipaPage._makeFullPath(page_id, {type: 'page'});
        return new Promise((resolve, reject) => {
            $.ajax({
                url: page_path,
                method: 'GET',
                dataType: 'html',
                cache: !!self.config?.cache_page_layout_requests,
                success: (data, text, response) => {
                    resolve({html: data, text: text, response: response});
                },
                error: (response, text, data) => {
                    console.error(`Error ${response.status} - ${response.statusText} - could not load page '${page_path}'`);
                    if (Typifier.isFunction(options.error)) {
                        options.error(response, text, data);
                    }
                    if (Typifier.isFunction(options.always)) {
                        options.always(data, text, response);
                    }
                    reject(response);
                }
            });
        });
    }

    /**
     * Wrap loaded HTML in an `.ion-page` container element (or reuse single `.ion-page` root element).
     * @private
     */
    static _createPageElement(page_id, html) {
        const temp = document.createElement('div');
        temp.innerHTML = (html || '').trim();
        let page_el;
        if (temp.children.length === 1 && temp.children[0].classList.contains('ion-page')) {
            page_el = temp.children[0];
        } else {
            page_el = document.createElement('div');
            page_el.className = 'ion-page';
            while (temp.firstChild) {
                page_el.appendChild(temp.firstChild);
            }
        }
        page_el.setAttribute('data-page-id', page_id);
        return page_el;
    }

    /**
     * Compute target query parameter object (always including `page: page_id`).
     * @private
     */
    static _applySharedParamsToEntry(entry) {
        const self = SipaIonicPage;
        const share_config = self.config?.share_params;
        if (!share_config || !entry || typeof SipaUrl === 'undefined' || typeof SipaUrl._getSharedParamsForPage !== 'function') {
            return false;
        }
        entry.params = entry.params && typeof entry.params === 'object' ? Object.assign({}, entry.params) : {};
        let changed = false;
        const removed_keys = SipaUrl._getRemovedSharedParamsForPage(share_config, entry.page_id, entry.params);
        for (const key of removed_keys) {
            delete entry.params[key];
            changed = true;
        }
        const shared_params = SipaUrl._getSharedParamsForPage(share_config, entry.page_id);
        for (const [key, val] of Object.entries(shared_params)) {
            if (entry.params[key] !== val) {
                entry.params[key] = val;
                changed = true;
            }
        }
        entry.params.page = entry.page_id;
        return changed;
    }

    /**
     * Compute target query parameter object (always including `page: page_id`).
     * @private
     */
    static _buildTargetParams(page_id, options, inline_params, preserve_initial = false) {
        const self = SipaIonicPage;
        const current_params = (options.keep_params || preserve_initial) ? Object.assign({}, SipaUrl.getParams()) : {};
        const shared_params = (typeof SipaUrl !== 'undefined' && typeof SipaUrl._getSharedParamsForPage === 'function')
            ? SipaUrl._getSharedParamsForPage(self.config?.share_params, page_id)
            : {};
        const merged_params = Object.assign({}, current_params, shared_params, inline_params || {}, options.params || {});
        if (Array.isArray(options.remove_params)) {
            for (const key of options.remove_params) {
                delete merged_params[key];
            }
        }
        merged_params.page = page_id;
        return merged_params;
    }

    /**
     * Compute target anchor (without leading `#`).
     * @private
     */
    static _buildTargetAnchor(options, inline_anchor, preserve_initial = false) {
        if (typeof options.anchor === 'string') {
            return options.anchor;
        }
        if (typeof inline_anchor === 'string') {
            return inline_anchor;
        }
        if (options.keep_anchor || preserve_initial) {
            return SipaUrl.getAnchor();
        }
        return undefined;
    }

    /**
     * Build full URL with query params and optional anchor.
     * @private
     */
    static _buildUrl(params, anchor) {
        const base = SipaUrl.getUrlWithoutParamsAndAnchor(SipaUrl.getUrl());
        let url = SipaUrl.setParamsOfUrl(base, params);
        if (typeof anchor === 'string' && anchor.length > 0) {
            url = SipaUrl.setAnchorOfUrl(url, anchor);
        }
        return url;
    }

    /**
     * Build serializable history state object.
     * @private
     */
    static _buildHistoryState(entry) {
        const self = SipaIonicPage;
        return {
            sipaIonicSession: self._session_id,
            sipaIonicIndex: entry.history_index,
            type: 'page',
            page_id: entry.page_id,
            layout_id: entry.layout_id,
            tab: entry.tab,
            params: Object.assign({}, entry.params),
            anchor: entry.anchor,
        };
    }

    /**
     * Build `<ion-nav>` transition options, disabling animation in testing mode or when configured off.
     * @private
     */
    static _buildNavOptions(options = {}) {
        const self = SipaIonicPage;
        const ionic_opts = Object.assign({}, options.ionic || {});
        if (typeof ionic_opts.animated === 'undefined') {
            if (typeof SipaTest !== 'undefined' && SipaTest.isTestingMode()) {
                ionic_opts.animated = false;
            } else if (self.config && self.config.animated === false) {
                ionic_opts.animated = false;
            } else {
                ionic_opts.animated = true;
            }
        }
        return ionic_opts;
    }

    /**
     * Find a configured `history_trees` array ending with `page_id` (or containing it after index 0).
     * @private
     */
    static _findHistoryTreeForPage(page_id) {
        const self = SipaIonicPage;
        const trees = (self.config && Array.isArray(self.config.history_trees)) ? self.config.history_trees : [];
        for (const tree of trees) {
            if (!Array.isArray(tree) || tree.length < 2) {
                continue;
            }
            const normalized_ids = tree.map((entry) => self.extractIdOfTemplate(entry, {type: 'page'}));
            const idx = normalized_ids.indexOf(page_id);
            if (idx > 0) {
                return tree.slice(0, idx + 1);
            }
        }
        return null;
    }

    /**
     * Find highest stack index matching `page_id`.
     * @private
     */
    static _findStackIndex(page_id) {
        const self = SipaIonicPage;
        for (let i = self._stack.length - 1; i >= 0; i--) {
            if (self._stack[i].page_id === page_id) {
                return i;
            }
        }
        return -1;
    }

    /**
     * Invoke `success` and `always` callbacks if provided.
     * @private
     */
    static _invokeCallbacks(options, type, data, text, response) {
        if (Typifier.isFunction(options[type])) {
            options[type](data, text, response);
        }
        if (Typifier.isFunction(options.always)) {
            options.always(data, text, response);
        }
    }

    static _isSyncHistoryEnabled() {
        return !SipaIonicPage.config || SipaIonicPage.config.sync_history !== false;
    }

    static _isPushTabHistoryEnabled() {
        return !SipaIonicPage.config || SipaIonicPage.config.push_tab_history !== false;
    }

    static _isOverlayBackEnabled() {
        return !SipaIonicPage.config || SipaIonicPage.config.handle_overlay_back_button !== false;
    }
}

SipaIonicPage.page_container_css_selector = 'ion-nav';

/**
 * @type {SipaIonicPage.Config|null}
 */
SipaIonicPage.config = null;
SipaIonicPage._stack = [];
SipaIonicPage._overlay_stack = [];
SipaIonicPage._is_first_load = true;
SipaIonicPage._history_tree_loaded = false;
SipaIonicPage._listeners_attached = false;
SipaIonicPage._connected_navigator = null;
SipaIonicPage._connected_tabs_elements = new WeakSet();
SipaIonicPage._bound_popstate_handler = null;
SipaIonicPage._bound_back_click_handler = null;
SipaIonicPage._bound_nav_did_change_handler = null;
SipaIonicPage._bound_overlay_present_handlers = null;
SipaIonicPage._bound_overlay_dismiss_handlers = null;
SipaIonicPage._ignore_popstate_count = 0;
SipaIonicPage._history_seq = 0;
SipaIonicPage._session_depth = 0;
SipaIonicPage._session_id = null;
SipaIonicPage._session_counter = 0;
SipaIonicPage._overlay_counter = 0;
SipaIonicPage._is_internal_transition = false;
SipaIonicPage._is_internal_tab_change = false;
SipaIonicPage._transition_queue = Promise.resolve();
SipaIonicPage._pending_pop_resolve = null;
SipaIonicPage._pending_pop_options = null;
SipaIonicPage._pending_pop_timeout = null;
SipaIonicPage._pending_rewind_resolve = null;
SipaIonicPage._pending_rewind_timeout = null;

SipaIonicPage._OVERLAY_EVENTS = [
    {kind: 'modal', present: 'ionModalWillPresent', dismiss: 'ionModalDidDismiss'},
    {kind: 'alert', present: 'ionAlertWillPresent', dismiss: 'ionAlertDidDismiss'},
    {kind: 'action-sheet', present: 'ionActionSheetWillPresent', dismiss: 'ionActionSheetDidDismiss'},
    {kind: 'popover', present: 'ionPopoverWillPresent', dismiss: 'ionPopoverDidDismiss'},
    {kind: 'menu', present: 'ionWillOpen', dismiss: 'ionDidClose'},
];

/**
 * @typedef {Object} SipaIonicPage.Config
 * @property {string} default_layout Default layout id for all pages
 * @property {Object<string, string>} [default_layouts] Optional per-page layout overrides
 * @property {Array<Array<string>>} [history_trees] Parent stack trees for deep-linked pages
 * @property {boolean} [keep_anchor=false] Keep URL anchor across page loads
 * @property {boolean} [keep_params=true] Keep URL query parameters across page loads
 * @property {Object<string, ('global'|'*'|Array<string>)>} [share_params={}] Share specific query parameters globally (`'global'` / `'*'`) or across selected pages (supports `*` wildcards such as `'reports/*'`), persisted per tab in `sessionStorage`
 * @property {boolean} [cache_page_layout_requests=false] Enable jQuery AJAX cache for view requests
 * @property {boolean} [preserve_script_link_tags=true] Preserve `<script>` and `<link>` children of `<body>` on layout change
 * @property {boolean} [sync_history=true] Synchronize `<ion-nav>` stack with Browser History API for Android PWA back button support
 * @property {boolean} [push_tab_history=true] Push a Browser History entry on each `<ion-tabs>` tab switch (`?page=...&page_tab=...`) so Back/Forward step through visited tabs
 * @property {boolean} [handle_overlay_back_button=true] Close open Ionic overlays/menus before popping `<ion-nav>` on back press
 * @property {boolean} [animated=true] Enable page transition animations (disabled automatically in `SipaTest` testing mode)
 */

//<!-- MODULE -->//
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SipaIonicPage;
}
//<!-- /MODULE -->//
