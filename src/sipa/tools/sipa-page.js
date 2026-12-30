//<!-- MODULE -->//
if (typeof require === 'function' && typeof module !== 'undefined' && module.exports) {
    SipaHelper = require('./sipa-helper');
    LuckyCase = require('lucky-case');
    CurlyBracketParser = require('curly-bracket-parser');
}

//<!-- /MODULE -->//

/**
 * SipaPage
 *
 * Tool class with page loader with included router
 */
class SipaPage {
    /**
     * Load given page by page_id
     *
     * @example
     *
     * SipaPage.load('home', {
     *   layout_id: 'default', // optional, default layout is used if not given
     *   force_load: false, // optional, default false
     *   fade_effect: true, // optional, default true
     *   stack_page: true, // optional, default true
     *   params: { lang: 'de' }, // optional, default null
     *   keep_params: true, // optional, default true
     *   success: (data, text, response) => { console.log("page loaded successfully"); },
     *   error: (response, text, data) => { console.error("error loading page"); },
     *   always: (data, text, response) => { console.log("page load finished"); }
     * });
     *
     * @param {string} page_id to load
     * @param {Object} options
     * @param {string} options.layout_id specify custom layout, overwrite default layout
     * @param {boolean} options.force_load=false force to load the page again, even if it is already loaded
     * @param {boolean} options.fade_effect=true use fade effect for the page container
     * @param {boolean} options.stack_page=true stack page in page history
     * @param {Object} options.params parameters to be set at the new page
     * @param {boolean} options.keep_params=true keep parameters when loading other page
     * @param {string} options.anchor anchor to be set at the new page
     * @param {boolean} options.keep_anchor=false keep current anchor when loading other page
     * @param {Array<String>} options.remove_params parameters to be removed at the new page
     * @param {function} options.success function to be called after successful loading
     * @param {function} options.error function to be called after loading fails
     * @param {function} options.always function to be called always after successful/erroneous loading
     */
    static load(page_id, options = {}) {
        const self = SipaPage;
        SipaHelper.validateParams([
            {param_name: 'page_id', param_value: page_id, expected_type: 'string'},
            {param_name: 'options', param_value: options, expected_type: 'Object'},
        ]);
        const default_options = {
            layout_id: self.config.default_layout,
            force_load: false,
            fade_effect: true,
            stack_page: true,
            keep_anchor: Typifier.isBoolean(self.config.keep_anchor) ? self.config.keep_anchor : false,
            keep_params: Typifier.isBoolean(self.config.keep_params) ? self.config.keep_params : true,
        }
        const explicit_keep_params = Typifier.isBoolean(options.keep_params) ? options.keep_params : undefined;
        const explicit_keep_anchor = Typifier.isBoolean(options.keep_anchor) ? options.keep_anchor : undefined;
        const from_popstate = Boolean(options._from_popstate);
        const share_config = self.config?.share_params;
        const inline_params = SipaUrl.getParamsOfUrl(page_id);
        const explicit_options_params = options.params ? Object.assign({}, options.params) : null;
        const new_page_id = self.extractIdOfTemplate(page_id, {type: 'page'});
        if (!options.layout_id && self.config.default_layouts && self.config.default_layouts.hasOwnProperty(new_page_id)) {
            options.layout_id = self.config.default_layouts[new_page_id];
        }
        options = SipaHelper.mergeOptions(default_options, options);
        const last_page_id = self.currentPageId();
        const is_first_load = !last_page_id;
        const should_keep_params = options.keep_params || (is_first_load && explicit_keep_params !== false);
        const should_keep_anchor = options.keep_anchor || (is_first_load && explicit_keep_anchor !== false);
        if (!from_popstate && typeof SipaUrl !== 'undefined' && typeof SipaUrl._syncSharedParamsFromPage === 'function') {
            if (is_first_load) {
                SipaUrl._syncSharedParamsFromPage(share_config, new_page_id, SipaUrl.getParams());
            } else {
                SipaUrl._syncSharedParamsFromPage(share_config, last_page_id, SipaUrl.getParams());
            }
            const explicit_for_store = Object.assign({}, inline_params, explicit_options_params || {});
            SipaUrl._applyExplicitParamsToSharedStore(share_config, new_page_id, explicit_for_store, options.remove_params);
        }
        if (!options.anchor && SipaUrl.getAnchorOfUrl(page_id)) {
            options.anchor = SipaUrl.getAnchorOfUrl(page_id);
        }
        if (!options.params && Object.keys(inline_params).length > 0) {
            if (should_keep_params) {
                options.params = SipaHelper.mergeOptions(SipaUrl.getParams(), inline_params);
            } else {
                options.params = inline_params;
            }
        } else if (options.params && Object.keys(inline_params).length > 0) {
            options.params = Object.assign({}, inline_params, options.params);
        }
        const layout_id = self.extractIdOfTemplate(options.layout_id, {type: 'layout'});
        const page_path = self._makeFullPath(new_page_id, {type: 'page'});
        const j_body = $('body');
        j_body.attr('data-page-id', new_page_id);
        if (last_page_id) {
            SipaHooks.beforeDestroyPage('trigger', null, last_page_id);
            self.callMethodOfPage(last_page_id, 'onDestroy', [{next_page_id: new_page_id}]);
        }
        self.loadLayout(layout_id, {
            success: (data, text, response) => {
                $.ajax({
                    url: page_path,
                    method: 'GET',
                    dataType: 'html',
                    cache: !!self.config.cache_page_layout_requests,
                    success: (data, text, response) => {
                        const j_container = $(self.page_container_css_selector);
                        const load_function = () => {
                            j_container.html(data);
                            SipaHooks.beforeInitPage('trigger');
                            SipaUrl._suppress_shared_param_sync = true;
                            try {
                                if (options.stack_page) {
                                    self.stackHistoryState({page_id: new_page_id, layout_id: layout_id, options: options});
                                }
                                if (!should_keep_params) {
                                    const params_to_remove = options.stack_page
                                        ? Object.keys(SipaUrl.getParams()).filter((k) => k !== 'page')
                                        : Object.keys(SipaUrl.getParams());
                                    if (params_to_remove.length > 0) {
                                        SipaUrl.removeParams(params_to_remove);
                                    }
                                }
                                if (!options.anchor && !should_keep_anchor) {
                                    SipaUrl.removeAnchor();
                                }
                                const shared_params = SipaUrl._getSharedParamsForPage(share_config, new_page_id);
                                if (!from_popstate && Object.keys(shared_params).length > 0) {
                                    SipaUrl.setParams(shared_params);
                                }
                                if (options.params) {
                                    SipaUrl.setParams(options.params);
                                }
                                if (from_popstate) {
                                    const removed_shared = SipaUrl._getRemovedSharedParamsForPage(share_config, new_page_id, SipaUrl.getParams());
                                    if (removed_shared.length > 0) {
                                        SipaUrl.removeParams(removed_shared);
                                    }
                                    if (Object.keys(shared_params).length > 0) {
                                        SipaUrl.setParams(shared_params);
                                    }
                                }
                                if (options.remove_params) {
                                    SipaUrl.removeParams(options.remove_params);
                                }
                                // ensure anchor is set and jumped to on page load or initial (re)load
                                if (options.anchor || (should_keep_anchor && SipaUrl.getAnchor())) {
                                    const current_anchor = options.anchor || SipaUrl.getAnchor();
                                    SipaUrl.setAnchor(current_anchor, true);
                                }
                            } finally {
                                SipaUrl._suppress_shared_param_sync = false;
                            }
                            self.callMethodOfPage(new_page_id, 'onInit', [{last_page_id: last_page_id}]);
                            if (options.fade_effect) {
                                j_container.fadeIn(150, () => {
                                    SipaHooks.beforeShowPage("trigger", null, page_id);
                                    self.callMethodOfPage(new_page_id, 'onShow', [{last_page_id: last_page_id}]);
                                });
                            } else {
                                self.callMethodOfPage(new_page_id, 'onShow', [{last_page_id: last_page_id}]);
                            }
                            if (Typifier.isFunction(options.success)) {
                                options.success(data, text, response);
                            }
                            if (Typifier.isFunction(options.always)) {
                                options.always(data, text, response);
                            }
                        }
                        if (options.fade_effect) {
                            j_container.fadeOut(50, load_function);
                        } else {
                            load_function();
                        }
                    },
                    error: (response, text, data) => {
                        j_body.attr('data-page-id', last_page_id);
                        if (Typifier.isFunction(options.error)) {
                            options.error(response, text, data);
                        }
                        if (Typifier.isFunction(options.always)) {
                            options.always(data, text, response);
                        }
                    }
                });
            }
        });
    }

    /**
     * Get the id only of the given template.
     *
     * @example
     *
     * SipaPage.extractIdOfTemplate('views/pages/home/home.html');
     * // => 'home'
     *
     * SipaPage.extractIdOfTemplate('views/pages/home');
     * // => 'home'
     *
     * SipaPage.extractIdOfTemplate('views/pages/some/nested/nested.html');
     * // => 'some/nested'
     *
     * @param {string} template id or path of page or layout
     * @param {Object} options
     * @param {SipaPage.PageType} options.type='page'
     * @returns {string} absolute path
     */
    static extractIdOfTemplate(template, options = {}) {
        const self = SipaPage;
        SipaHelper.validateParams([
            {param_name: 'template', param_value: template, expected_type: 'string'},
            {param_name: 'options', param_value: options, expected_type: 'Object'},
        ]);
        const default_options = {
            type: 'page'
        }
        options = SipaHelper.mergeOptions(default_options, options);
        const type = self.typeOptions(options.type);
        let id = SipaHelper.cutLeadingCharacters(template, '/');
        // cut params
        if (id.indexOf('?') !== -1) {
            id = id.split('?')[0];
        }
        // cut anchor
        if (id.indexOf('#') !== -1) {
            id = id.split('#')[0];
        }
        id = SipaHelper.cutLeadingCharacters(id, type.prefix);
        // cut .html file from path
        if (id.match(/\/[^\/]+\.html$/)) {
            id = id.split("/").slice(0, id.split("/").length - 1).join("/");
        }
        id = SipaHelper.cutTrailingCharacters(id, type.file_ext);
        id = SipaHelper.cutTrailingCharacters(id, '/');
        return LuckyCase.toDashCase(id);
    }

    /**
     * Get the class name of the given template.
     *
     * @example
     *
     * SipaPage.getClassNameOfTemplate('views/pages/home/home.html');
     * // => 'HomePage'
     *
     * SipaPage.getClassNameOfTemplate('views/pages/home');
     * // => 'HomePage'
     *
     * SipaPage.getClassNameOfTemplate('views/pages/some/nested/nested.html');
     * // => 'SomeNestedPage'
     *
     * @param {string} template id or path of page or layout
     * @param {Object} options
     * @param {SipaPage.PageType} options.type='page'
     * @returns {string} class name
     */
    static getClassNameOfTemplate(template, options = {}) {
        const self = SipaPage;
        SipaHelper.validateParams([
            {param_name: 'template', param_value: template, expected_type: 'string'},
            {param_name: 'options', param_value: options, expected_type: 'Object'},
        ]);
        const default_options = {
            type: 'page'
        }
        options = SipaHelper.mergeOptions(default_options, options);
        const id = CurlyBracketParser._replaceAll(self.extractIdOfTemplate(template, options), '/', '_');
        return LuckyCase.toPascalCase(id + '_' + options.type);
    }

    /**
     * Get the options of the given type.
     *
     * @example
     *
     * SipaPage.typeOptions('page')
     * // => { prefix: 'views/pages/', file_ext: '.html' }
     *
     * SipaPage.typeOptions('layout')
     * // => { prefix: 'views/layouts/', file_ext: '.html' }
     *
     * @param {SipaPage.PageType} type
     * @returns {TypeOptionsType} type options
     */
    static typeOptions(type) {
        const types = {
            page: {
                prefix: 'views/pages/',
                file_ext: '.html'
            },
            layout: {
                prefix: 'views/layouts/',
                file_ext: '.html'
            }
        };
        if (!types[type]) {
            throw `Invalid type '${type}'. Valid types are: ${Object.keys(types).join(' ')}`;
        }
        return types[type];
    }

    /**
     * Get page id of current loaded page.
     *
     * @example
     *
     * // 'views/pages/home/home.html' is loaded
     * SipaPage.currentPageId()
     * // => 'home'
     *
     * // 'views/pages/some/nested/nested.html' is loaded
     * SipaPage.currentPageId()
     * // => 'some/nested'
     *
     * @returns {string} page id
     */
    static currentPageId() {
        return $('body').attr('data-page-id');
    }

    /**
     * Get current page class.
     *
     * @example
     *
     * // 'views/pages/home/home.html' is loaded
     * SipaPage.currentPageClass()
     * // => HomePage
     *
     * // 'views/pages/some/nested/nested.html' is loaded
     * SipaPage.currentPageClass()
     * // => SomeNestedPage
     *
     * @return {SipaBasicView}
     */
    static currentPageClass() {
        const self = SipaPage;
        return SipaHelper.constantizeString(SipaPage.getClassNameOfTemplate(SipaPage.currentPageId()));
    }

    /**
     * Get layout id of current loaded layout.
     *
     * @example
     *
     * // 'views/layouts/default/default.html' is loaded
     * SipaPage.currentLayoutId()
     * // => 'default'
     *
     * // 'views/layouts/mini-dialog/mini-dialog.html' is loaded
     * SipaPage.currentLayoutId()
     * // => 'mini-dialog'
     *
     * @returns {string}
     */
    static currentLayoutId() {
        return $('body').attr('data-layout-id');
    }

    /**
     * Load the given layout.
     *
     * @example
     *
     * SipaPage.loadLayout('default', {
     *   fade_effect: true, // optional, default true
     *   success: (data, text, response) => { console.log("layout loaded successfully"); },
     *   error: (response, text, data) => { console.error("error loading layout"); },
     *   always: (data, text, response) => { console.log("layout load finished"); }
     * });
     *
     * @param {string} layout_id to load
     * @param {Object} options
     * @param {boolean} options.fade_effect=true fade effect on layout change
     * @param {boolean} options.keep_page=false keep the loaded page, but change the layout only
     */
    static loadLayout(layout_id, options = {}) {
        const self = SipaPage;
        SipaHelper.validateParams([
            {param_name: 'layout_id', param_value: layout_id, expected_type: 'string'},
            {param_name: 'options', param_value: options, expected_type: 'Object'},
        ]);
        const default_options = {
            fade_effect: true,
            success: null
        };
        options = SipaHelper.mergeOptions(default_options, options);
        const j_body = $('body');
        const layout_path = self._makeFullPath(layout_id, {type: 'layout'});
        const last_layout_id = self.currentLayoutId();
        j_body.attr('data-layout-id', layout_id);
        /**
         * @param {'success'|'always'} type
         */
        const after_loaded_function = (data, text, response, type) => {
            if (last_layout_id) {
                SipaHooks.beforeDestroyLayout('trigger', null, last_layout_id);
                self.callMethodOfLayout(last_layout_id, 'onDestroy', [{next_layout_id: layout_id}]);
            }
            j_body.hide();
            /**
             * Preserve existing script and link tags in body (e.g. for dynamically loaded CSS or JS)
             */
            if(self.config.preserve_script_link_tags) {
                j_body.children().not('script, link').remove();
                j_body.prepend(data);
            } else {
                j_body.html(data);
            }
            SipaHooks.beforeInitLayout('trigger');
            self.callMethodOfLayout(layout_id, 'onInit', [{last_layout_id: last_layout_id}]);
            if (typeof options[type] === 'function') {
                options[type](data, text, response);
            }
            const layout_has_changed = last_layout_id !== layout_id;
            if (options.fade_effect && layout_has_changed) {
                j_body.fadeIn(150);
            } else {
                j_body.show();
            }
        };

        $.ajax({
            url: layout_path,
            method: 'GET',
            dataType: 'html',
            cache: !!self.config.cache_page_layout_requests,
            success: (data, text, response) => {
                after_loaded_function(data, text, response, 'success');
            },
            always: (data, text, response) => {
                after_loaded_function(data, text, response, 'always');
            },
            error: (response, text, data) => {
                console.error(`Error ${response.status} - ${response.statusText} - could not load layout '${layout_path}'`);
                if (typeof options.error === 'function') {
                    options.error(response, text, data);
                }
            }
        });
    }

    /**
     * Call the given method of the given page with given (optional) parameters.
     *
     * @example
     *
     * class HomePage extends SipaBasicView {
     *   static someMethod(param1, param2) {
     *     console.log("someMethod called with", param1, param2);
     *   }
     * }
     *
     * SipaPage.callMethodOfPage('home', 'someMethod', ['hello', 42]);
     * // => "someMethod called with hello 42"
     *
     * @param {string} page_id
     * @param {string} method_name
     * @param {Array} parameters
     */
    static callMethodOfPage(page_id, method_name, parameters = []) {
        const self = SipaPage;
        SipaHelper.validateParams([
            {param_name: 'page_id', param_value: page_id, expected_type: 'string'},
            {param_name: 'method_name', param_value: method_name, expected_type: 'string'},
            {param_name: 'parameters', param_value: parameters, expected_type: 'Array'},
        ]);
        const page_class = self.getClassNameOfTemplate(page_id, {type: 'page'});
        const class_exists = eval(`typeof ${page_class} !== 'undefined'`);
        if (class_exists) {
            const method_exists = eval(`typeof ${page_class}.${method_name} === 'function'`);
            if (method_exists) {
                eval(`${page_class}.${method_name}(...parameters);`)
            }
        }
    }

    /**
     * Call the given method of the given layout with given (optional) parameters.
     *
     * @example
     *
     * class DefaultLayout extends SipaBasicView {
     *  static someMethod(param1, param2) {
     *     console.log("someMethod called with", param1, param2);
     *   }
     * }
     *
     * SipaPage.callMethodOfLayout('default', 'someMethod', ['hello', 42]);
     * // => "someMethod called with hello 42"
     *
     * @param {string} layout_id
     * @param {string} method_name
     * @param {Array} parameters
     */
    static callMethodOfLayout(layout_id, method_name, parameters = []) {
        const self = SipaPage;
        SipaHelper.validateParams([
            {param_name: 'layout_id', param_value: layout_id, expected_type: 'string'},
            {param_name: 'method_name', param_value: method_name, expected_type: 'string'},
            {param_name: 'parameters', param_value: parameters, expected_type: 'Array'},
        ]);
        const layout_class = self.getClassNameOfTemplate(layout_id, {type: 'layout'});
        const class_exists = eval(`typeof ${layout_class} !== 'undefined'`);
        if (class_exists) {
            const method_exists = eval(`typeof ${layout_class}.${method_name} === 'function'`);
            if (method_exists) {
                eval(`${layout_class}.${method_name}(...parameters);`)
            }
        }
    }

    /**
     * Ensure full path of given template.
     *
     * @example
     *
     * SipaPage._makeFullPath('home');
     * // => 'views/pages/home/home.html'
     *
     * SipaPage._makeFullPath('some/nested');
     * // => 'views/pages/some/nested/nested.html'
     *
     * SipaPage._makeFullPath('default', {type: 'layout'});
     * // => 'views/layouts/default/default.html'
     *
     * @param {string} template id or path of page or layout
     * @param {Object} options
     * @param {SipaPage.PageType} options.type='page'
     * @returns {string} absolute path
     * @private
     */
    static _makeFullPath(template, options = {}) {
        const self = SipaPage;
        SipaHelper.validateParams([
            {param_name: 'template', param_value: template, expected_type: 'string'},
            {param_name: 'options', param_value: options, expected_type: 'Object'},
        ]);
        const default_options = {
            type: 'page'
        }
        options = SipaHelper.mergeOptions(default_options, options);
        const type = self.typeOptions(options.type);
        const id_split = template.split('/');
        const file_name = id_split[id_split.length - 1];
        let full_path = SipaHelper.cutLeadingCharacters(template, '/');
        full_path = SipaHelper.cutTrailingCharacters(full_path, type.file_ext);
        if (!full_path.startsWith(type.prefix)) {
            full_path = type.prefix + full_path;
        }
        full_path += '/' + file_name + type.file_ext;
        return full_path;
    }

    /**
     * Initialize the router for single page app browser history.
     *
     * This method is called automatically when setting the config of SipaPage.
     */
    static initHistoryState() {
        const self = SipaPage;
        // listen to browser back event
        window.onpopstate = (e) => {
            if (e.state && e.state.page_id) {
                const page_id = e.state.page_id;
                // as we go back/forward in history, do not stack again and keep the restored URL params/anchor
                const options = Object.assign({}, e.state.options, {
                    stack_page: false,
                    keep_params: true,
                    keep_anchor: true,
                    _from_popstate: true,
                });
                if (page_id) {
                    self.load(page_id, options);
                }
            }
        }
    }

    /**
     * Stack the current page and layout state to the browser history.
     *
     * @example
     *
     * SipaPage.stackHistoryState({
     *   page_id: 'home',
     *   layout_id: 'default',
     *   options: { fade_effect: true, stack_page: true }
     * });
     *
     *
     * @param {Object} state
     * @param {string} state.page_id
     * @param {string} state.layout_id
     * @param {Object} state.options
     * @param {boolean} replace_state=false
     */
    static stackHistoryState(state = {page_id: null, layout_id: null, options: null}, replace_state = false) {
        const self = SipaPage;
        SipaHelper.validateParams([
            {param_name: 'state', param_value: state, expected_type: 'Object'},
            {param_name: 'replace_state', param_value: replace_state, expected_type: 'boolean'},
        ]);
        const serializable_state = Object.assign({}, state);
        if (serializable_state.options && typeof serializable_state.options === 'object') {
            const clean_options = {};
            Object.keys(serializable_state.options).forEach((key) => {
                if (key !== '_from_popstate' && typeof serializable_state.options[key] !== 'function') {
                    clean_options[key] = serializable_state.options[key];
                }
            });
            serializable_state.options = clean_options;
        }
        const original_url = SipaUrl.getUrl();
        let params = {page: serializable_state.page_id};
        if (replace_state) {
            window.history.replaceState(serializable_state, '', SipaUrl.setParamsOfUrl(original_url, params));
        } else {
            window.history.pushState(serializable_state, '', SipaUrl.setParamsOfUrl(original_url, params));
        }
    }

    /**
     * Set the configuration of pages and layouts
     *
     * @example
     *   SipaPage.setConfig({
     *       // default layout for all pages
     *       default_layout: 'default',
     *       // specific layouts for some pages { <page-name>: <layout-name> }
     *       default_layouts: {
     *           // overwrites the layout for the page 'login-page' with layout 'mini-dialog'
     *           'login-page': 'mini-dialog'
     *       }
     *   });
     *
     * @param {SipaPage.Config} config
     */
    static setConfig(config) {
        const self = SipaPage;
        SipaHelper.validateParams([
            {param_name: 'config', param_value: config, expected_type: 'Object'},
        ]);
        self.config = config;
        if (typeof SipaBasicView !== 'undefined') {
            SipaBasicView._active_navigator = self;
        }
        // init only when running in browser
        if (typeof window !== 'undefined') {
            SipaPage.initHistoryState();
        }
    }

    /**
     * Check if SipaPage was initialized with a config.
     *
     * @returns {boolean}
     */
    static isInitialized() {
        const self = SipaPage;
        return self.config !== null;
    }

    /**
     * Reset all states
     *
     * Useful for unit testing
     *
     */
    static reset() {
        $("body").removeAttr('data-page-id');
        $("body").removeAttr('data-layout-id');
        if (typeof SipaUrl !== 'undefined' && typeof SipaUrl._clearSharedParamsStore === 'function') {
            SipaUrl._clearSharedParamsStore();
        }
    }
}

SipaPage.page_container_css_selector = '#page-container';

/**
 * @type {SipaPage.Config}
 */
SipaPage.config = null;

/**
 * Custom type definitions for excellent IDE auto complete support
 *
 * @typedef {Object} TypeOptionsType
 * @property {string} prefix
 * @property {string} file_ext
 *
 *
 * @typedef {Object} SipaPage.Config
 * @param {string} default_layout
 * @param {Object} default_layouts
 * @param {boolean} keep_anchor
 * @property {boolean} [keep_params=true] Keep URL query parameters across page loads
 * @property {Object<string, ('global'|'*'|Array<string>)>} [share_params={}] Share specific query parameters globally (`'global'` / `'*'`) or across selected pages (supports `*` wildcards such as `'reports/*'`), persisted per tab in `sessionStorage`
 *
 *
 * @typedef {'layout'|'page'} SipaPage.PageType
 */


//<!-- MODULE -->//
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SipaPage;
}
//<!-- /MODULE -->//