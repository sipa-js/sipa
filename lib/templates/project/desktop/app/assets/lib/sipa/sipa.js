/**
 * 
 * Sipa
 *
 * Particularly simple old school single page lightweight web framework for clever javascript developers.
 *
 * @version 0.9.55
 * @date 2026-12-30T18:06:55.741Z
 * @link https://github.com/sipa-js/sipa
 * @author Matthäus J. N. Beyrle
 * @copyright Matthäus J. N. Beyrle
 */
/**
 * Basic class for pages and layouts
 */
class SipaBasicView {
    /**
     * Called when the view is initialized
     *
     * @example
     *
     * class MyPage extends SipaBasicView {
     *   static onInit() {
     *     console.log("MyPage initialized");
     *   }
     * }
     *
     * SipaPage.load('my-page');
     * // => "MyPage initialized"
     *
     */
    static onInit() {
        // called when page has been loaded, before fade animation
    }

    /**
     * Called when the view is destroyed, when leaving the page.
     *
     * @example
     *
     * class MyPage extends SipaBasicView {
     *   static onDestroy() {
     *     console.log("MyPage destroyed");
     *   }
     * }
     *
     * SipaPage.load('my-page');
     * // => "MyPage initialized"
     * SipaPage.load('another-page');
     * // => "MyPage destroyed"
     *
     */
    static onDestroy() {
        // called when leaving page, before next page will be loaded
    }

    /**
     * Shortcut to reinitialize the view (calls onDestroy and onInit)
     */
    static reinit() {
        this.onDestroy();
        this.onInit();
    }

    /**
     * Check if the current view is loaded
     *
     * @example
     * // Given ImprintPage is loaded
     * LoginPage.isLoaded();
     * // => false
     *
     * @returns {boolean}
     */
    static isLoaded() {
        const self = SipaBasicView;
        const navigator = self._active_navigator
            || (typeof SipaPage !== 'undefined' && SipaPage.isInitialized() ? SipaPage
                : (typeof SipaIonicPage !== 'undefined' && SipaIonicPage.isInitialized() ? SipaIonicPage
                    : (typeof SipaOnsenPage !== 'undefined' && SipaOnsenPage.isInitialized() ? SipaOnsenPage : false)));
        if(navigator === false) {
            throw `SipaPage.setConfig, SipaIonicPage.setConfig, or SipaOnsenPage.setConfig was not executed before application start.`;
        }
        // no page loaded at all
        if(!navigator.currentPageId()) {
            return false;
        } else if(this.type() === 'page') {
            const matches_page = (LuckyCase.toPascalCase(navigator.extractIdOfTemplate(navigator.currentPageId().replace(/\//g,'-'))) + 'Page').endsWith(this.className());
            if (matches_page) {
                return true;
            }
            if (typeof navigator.currentTabPageId === 'function') {
                const tab_page_id = navigator.currentTabPageId();
                if (tab_page_id) {
                    return (LuckyCase.toPascalCase(navigator.extractIdOfTemplate(tab_page_id.replace(/\//g,'-'))) + 'Page').endsWith(this.className());
                }
            }
            return false;
        } else {
            return (LuckyCase.toPascalCase(navigator.extractIdOfTemplate(navigator.currentLayoutId().replace(/\//g,'-'))) + 'Layout').endsWith(this.className());
        }
    }

    /**
     * Get the class name of the current view
     *
     * @example
     * class MyPage extends SipaBasicView {
     * }
     *
     * const a = MyPage;
     * a.className()
     * // => 'MyPage'
     *
     * @returns {string}
     */
    static className() {
        return this.name;
    }

    /**
     * Get the type of the current view
     *
     * @example
     * class MyLayout extends SipaBasicView {
     * }
     *
     * MyLayout.type()
     * // => 'layout'
     *
     * @example
     * class MyPage extends SipaBasicView {
     * }
     *
     * MyPage.type()
     * // => 'page'
     *
     * @returns {'page'|'layout'}
     */
    static type() {
        const self = SipaBasicView;
        if(this.className().endsWith('Page')) {
            return 'page';
        } else {
            return 'layout';
        }
    }
}

SipaBasicView._active_navigator = null;
/**
 * SipaEvents
 *
 * The SipaEvents class provides a simple event system where you can define valid event names,
 * subscribe to events with callback functions, unsubscribe from events, and trigger events with optional parameters.
 *
 * Typical use cases are:
 * - A component wants to notify other components or business logic about changes.
 * - A component wants to react on changes of other components.
 * - A component wants to provide hooks for business logic.
 *
 * A typical way, to integrate SipaEvents in your class is to provide an events() method that returns an instance
 * of SipaEvents as shown in the example below.
 *
 * The amount of params is not limited. You can pass as many params as you want to the callback function.
 *
 * @example
 *
 *  // To extend a class with events, the suggested pattern is the following, directly defining the valid event names at initialization:
 *  class MyClass {
 *    // ...
 *
 *    events() {
 *           return this._events ??= new SipaEvents('click','delete','update');
 *    }
 *
 *    onClick() {
 *           this.events().trigger('click', [param1, param2, param3, ...], options);
 *    }
 *  }
 *
 *  m = new MyClass();
 *  m.events().subscribe('click', (param1, param2, param3, ...) => {
 *      console.log("There was a click on my class ...");
 *  });
 *
 */
class SipaEvents {
    /**
     * Valid event names for better error handling.
     * When a user tries to subscribe or trigger an event name that is not in this list, an error is thrown.
     * @type {Array<string>}
     * @private
     */
    _valid_event_names = [];
    /**
     * Here we store registered events.
     * @type {Object<string,Array<function>>}
     * @private
     */
    _event_registry = {};
    /**
     * Create a new SipaEvents instance with the given valid event names.
     *
     * Valid element names ensure that only known events are used and will otherwise throw an error.
     *
     * @example
     *
     * const my_sipa_events = new SipaEvents('click','delete','update');
     *
     * @param {...string} [valid_event_names] define the available, valid event names. Pass them as individual arguments (preferred). Passing a single array of names is also supported for legacy compatibility.
     */
    constructor(...valid_event_names) {
        if(valid_event_names.length === 0) {
            throw new Error(`SipaEvent constructor: No event names parameter given!`);
        }
        valid_event_names = valid_event_names.flatten();
        const has_duplicates = _.uniq(valid_event_names).length !== valid_event_names.length;
        if(has_duplicates) {
            throw new Error(`Sipa Event constructor: Duplicate event names! [${valid_event_names.map(e => `"${e}"`).join(",")}]`);
        }
        this._valid_event_names = valid_event_names.flatten().map(e => e.toString());
    }

    /**
     * Subscribe to an event with a callback function.
     *
     * @example
     *
     * my_sipa_events.subscribe('click', (param1, param2, param3, ...) => {
     *     console.log("There was a click on my class ...");
     *     // do something with param1, param2, param3, ...
     * });
     *
     * @param {string} event_name must be one of this._valid_event_names
     * @param {function} callback
     * @throws {Error} when event_name is not valid
     */
    subscribe(event_name, callback) {
        this._validateEventName(event_name);
        if (typeof callback === 'function') {
            this._event_registry[event_name] ??= [];
            if (this._event_registry[event_name].indexOf(callback) !== -1) {
                console.warn(`Tried to subscribe event '${event_name}' again with same call back function '${callback.name}'. Ignored.`);
            } else {
                this._event_registry[event_name].push(callback);
            }
        } else {
            console.error("Given parameter is not a valid function. It is of type '" + Typifier.getType(callback) + "'");
        }
    }

    /**
     * Unsubscribe from an event that has been subscribed before.
     *
     * The callback function must be the same function reference as used in subscribe().
     *
     * @example
     *
     * my_sipa_events.unsubscribe('click', my_callback_function);
     *
     * @param {string} event_name
     * @param {function} callback
     * @throws {Error} when event_name is not valid
     */
    unsubscribe(event_name, callback) {
        this._validateEventName(event_name);
        let index = this._event_registry[event_name]?.indexOf(callback) ?? -1;
        if(index !== -1) {
            delete this._event_registry[event_name][index];
            this._event_registry[event_name] = this._event_registry[event_name].filter(x => !!x);
        } else {
            console.warn(`Tried to unsubscribe event '${event_name}' of a call back that was not subscribed. Ignored.`);
        }
    }

    /**
     * Unsubscribe all subscriptions of the given event name.
     *
     * Usually you should only use the unsubscribe() method to unsubscribe. Use this method with care!
     *
     * @example
     *
     * my_sipa_events.unsubscribeAll('click');
     *
     * @param {string} event_name
     * @throws {Error} when event_name is not valid
     */
    unsubscribeAll(event_name) {
        if(this._event_registry[event_name]) {
            delete this._event_registry[event_name];
        }
    }

    /**
     * Trigger all registered events of event_name to be called with the given params.
     *
     * @example
     *
     * my_sipa_events.trigger('click', [param1, param2, param3, ...], { validate: true });
     *
     * @param {String} event_name
     * @param {Array<any>} [msg=[]] params to pass to the created event function
     * @param {Object} [options]
     * @param {boolean} [options.validate=true] validate the given event name to be valid. Can make sense to disable this when the registration might happen later, or you have optional subscribers.
     * @throws {Error} when event_name is not valid
     */
    trigger(event_name, msg, options) {
        options ??= {};
        options.validate ??= true;
        if(options.validate) {
            this._validateEventName(event_name);
        }
        msg ??= [];
        if(Typifier.isArray(this._event_registry[event_name])) {
            this._event_registry[event_name].eachWithIndex((callback) => {
                callback(...msg);
            });
        }
    }

    /**
     * Unsubscribes all subscriptions of any event.
     *
     * This will reset the event registry to an empty state.
     *
     */
    reset() {
        this._event_registry = {};
    }

    /**
     * Extend valid event names dynamically.
     *
     * Valid element names ensure that only known events are used and will otherwise throw an error.
     *
     * @example
     *
     * // add some new event valid names
     * my_sipa_events.createEvents("turn_on","some_other_event");
     *
     * @param {...string} event_names
     */
    createEvents(...event_names) {
        this._valid_event_names = _.uniq(this._valid_event_names.concat(event_names.flatten()));
    }

    /**
     * Delete valid event names dynamically
     *
     * @example
     *
     * // delete some event valid names
     * my_sipa_events.deleteEvents("turn_on","some_other_event");
     *
     * @param {...string} event_names
     */
    deleteEvents(...event_names) {
        event_names ??= [];
        event_names.eachWithIndex((name) => {
            const index = this._valid_event_names.indexOf(name);
            if(index !== -1) {
                delete this._valid_event_names[index];
            }
        });
        this._valid_event_names = this._valid_event_names.filter(x => !!x);
    }

    /**
     * Get all valid (registered) event names.
     *
     * @example
     *
     * my_sipa_events.getValidEventNames();
     * // returns ['click','delete','update']
     *
     * @returns {Array<string>}
     */
    getValidEventNames() {
        return this._valid_event_names;
    }

    /**
     * Ensure that the given event_name is defined in _valid_element_names, otherwise throw an error.
     *
     * @param {String} event_name
     * @private
     */
    _validateEventName(event_name) {
        if (!this._valid_event_names.includes(event_name)) {
            throw new Error(`Invalid event '${event_name}'. Valid events are: ${this._valid_event_names.join(' ')}`);
        }
    }
}



/**
 * Easy but powerful component class implementation to create your reusable components
 */
class SipaComponent {

    /**
     * The components data representation
     *
     * @type {Object}
     */
    _data = {};
    /**
     * The components meta data for internal management
     *
     * @type {SipaComponent.Meta}
     */
    _meta = {};

    /**
     * @type {number}
     */
    static _component_id_incrementer = 1;
    /**
     * @type {function} class
     */
    static _component_instances = [];
    /**
     * @type {Function} class
     */
    static _registered_components = [];


    /**
     * @param {Object<String, *>} data object of properties
     * @param {Object} options
     * @param {boolean} options.sipa_hidden=false initial visibility state
     * @param {boolean} options.sipa_cache=true use node caching for templates
     * @param {string} options.sipa_classes additional classes for component tag
     * @param {string} options.sipa_alias alias to access from parent by uniq accessor name
     * @param {number} options.sipa_render_period=100 max once per period (ms), a component is rerendered again on data changed. Set to 0 for unlimited renderings at the same time.
     * @param {Object<string, string>} options.sipa_custom_attributes additional custom attributes on the component tag
     * @param {string} options.content HTML content inside the component element, available for slots
     *
     * @example
     *
     * const component = new SipaComponent({
     *          name: "Foo",
     *          age: 45,
     *      }, {
     *          sipa_hidden: true,
     *          sipa_classes: "dark-style",
     *          sipa_custom_attributes: {
     *              id: "special-instance",
     *              disabled: "disabled",
     *              onclick: "alert('hello world!')",
     *              style: "color: red;"
     *          }
     *      });
     */
    constructor(data = {}, options = {}) {
        const self = SipaComponent;
        SipaHelper.validateParams([
            {param_name: 'data', param_value: data, expected_type: 'Object'},
            {param_name: 'options', param_value: options, expected_type: 'Object'},
        ]);
        options ??= {};
        options.sipa_hidden ??= false;
        options.sipa_classes ??= "";
        options.sipa_cache ??= true;
        this._meta.sipa ??= {};
        this._meta.sipa._destroyed ??= false;
        this._meta.sipa._data_changed ??= true;
        this._meta.sipa._cached_node ??= null;
        this._meta.sipa._sync_nested_references ??= true;
        this._meta.sipa._render_period ??= typeof options.sipa_render_period !== "undefined" ? options.sipa_render_period : 100;
        this._data = {};
        this._meta.sipa.children = undefined;
        if (options.content) {
            const el = self._parseHtml(`<element>${options.content}</element>`);
            this._meta.sipa.body_nodes = el.childNodes;
        }

        // unique id
        this._meta.sipa.id = self._generateUniqueId();
        this._updateData(data);
        // get class and display style from original element
        const html = this._inheritedClass().template();
        const parsed = self._parseHtml(html);
        this._meta.sipa.classes = (parsed.className + " " + options.sipa_classes.trim()).trim();
        this._meta.sipa.original_display = parsed.style ? parsed.style.display : '';
        this._meta.sipa.custom_attributes = options.sipa_custom_attributes || {};
        this._meta.sipa.hidden = options.sipa_hidden;
        this._meta.sipa.cache = options.sipa_cache;
        this._meta.sipa.alias = options.sipa_alias;
        self._component_instances.push(this);
    }

    /**
     * Ensure that the template is initialized, so that all nested children are available.
     *
     * You may for example call this method, before subscribing to children events, to ensure that the children are available.
     *
     * If the component has already been appended or rendered to the DOM, the template is of course already initialized implicitly.
     * But in some cases you don't know if it already happened, or you know, that it couldn't have happened. E.g. in the constructor of your component.
     */
    initTemplate() {
        this.node();
        this.syncNestedReferences();
    }

    /**
     * Render the HTML template with current data.
     *
     * @param {Object} options
     * @param {boolean} options.cache=true use node cache
     * @returns {string} rendered HTML template() with current values of data
     */
    html(options) {
        const self = SipaComponent;
        options ??= {};
        options.cache ??= true;
        let html = this._inheritedClass().template();
        html = this._applyTemplateId(html);
        const _this = this;
        try {
            html = ejs.render(html, Object.assign(_.cloneDeep(this._data), _.cloneDeep({_meta: this._meta})));
        } catch (e) {
            if (e instanceof ReferenceError) {
                const last_line = e.message.split("\n").getLast();
                const attribute_name = last_line.split(" ").getFirst();
                throw new ReferenceError(`The property 'data.${attribute_name}' in the template of <${LuckyCase.toDashCase(_this.constructor.name)}> is not defined.`);
            } else if (e instanceof TypeError && this._meta.sipa._destroyed === true) {
                throw new SipaComponent.InstanceAlreadyDestroyedError(undefined, this);
            } else {
                throw e;
            }
        }
        /**
         * @type {Array<string>}
         * @private
         */
        this._apply_alias_duplicate_list = [];
        let parsed = self._parseHtml(html);
        parsed = this._applySlots(parsed, html);
        parsed = this._applyTemplateCustomAttributes({parsed});
        parsed = this._applyTemplateClasses({parsed});
        parsed = this._applyTemplateHiddenState({parsed});
        parsed = this._applyTemplateChildrenComponents({parsed}, {cache: options.cache});
        parsed = this._applyTemplateSipaList({parsed}, {cache: options.cache});
        return parsed.outerHTML;
    }

    /**
     * Create a DOM node of the instances html() representation.
     *
     * @param {Object} options
     * @param {boolean} options.cache=true use node cache
     * @returns {Element} element representation of html()
     */
    node(options) {
        const self = SipaComponent;
        options ??= {};
        options.cache ??= true;
        let parsed;
        if (this._meta.sipa._data_changed || !this._meta.sipa._cached_node || !options.cache || !this._meta.sipa.cache) {
            parsed = self._parseHtml(this.html({cache: options.cache}));
            this._meta.sipa._cached_node = parsed.cloneNode(true);
            this._meta.sipa._data_changed = false;
        } else {
            parsed = this._meta.sipa._cached_node.cloneNode(true);
        }
        return parsed;
    }

    /**
     * Create a DOM node of the instance and append it to the given css query selector.
     *
     * @example
     *
     * const my_instance = new ExampleComponent();
     * my_instance.append("#some-element-id");
     *
     * @param {string} query_selector
     * @returns {SipaComponent}
     */
    append(query_selector) {
        const self = SipaComponent;
        document.querySelectorAll(query_selector).forEach((el) => {
            el.appendChild(this.node());
        });
        if (this._meta.sipa._sync_nested_references) {
            this.syncNestedReferences();
        }
        return this;
    }

    /**
     * Create a DOM node of the instance and prepend it to the given css query selector.
     *
     * @example
     *
     * const my_instance = new ExampleComponent();
     * my_instance.prepend("#some-element-id");
     *
     * @param {string} query_selector
     * @return {SipaComponent}
     */
    prepend(query_selector) {
        const self = SipaComponent;
        document.querySelectorAll(query_selector).forEach((el) => {
            el.prepend(this.node());
        });
        if (this._meta.sipa._sync_nested_references) {
            this.syncNestedReferences();
        }
        return this;
    }

    /**
     * Create a DOM node of the instance and replace it to the given css query selector.
     *
     * @example
     *
     * const my_instance = new ExampleComponent();
     * my_instance.replaceWith("#some-element-id");
     *
     * @param {string} query_selector
     * @return {SipaComponent}
     */
    replaceWith(query_selector) {
        const self = SipaComponent;
        document.querySelectorAll(query_selector).forEach((el) => {
            el.replaceWith(this.node());
        });
        if (this._meta.sipa._sync_nested_references) {
            this.syncNestedReferences();
        }
        return this;
    }

    /**
     * Get the sipa alias of the current instance.
     * If no alias is defined, undefined is returned.
     *
     * Please note: The alias is only relevant, if the instance is a child component of another component.
     *
     * @example
     *
     * <example-component>
     *     <nested-component sipa-alias="my_nest_alias"></nested-component>
     *     <other-nested-component sipa-alias="other_alias"></nested-component>
     * </example-component>
     *
     * const my_instance = new ExampleComponent();
     * my_instance.children().my_nest.alias(); // => "my_nest_alias"
     * my_instance.children().other.alias(); // => "other_alias"
     *
     * @returns {string}
     */
    alias() {
        return this._meta.sipa.alias;
    }

    /**
     * Get cloned data of the current instance.
     *
     * Please note: Because the data is cloned, there are no longer any references to the original data.
     * This means that this data can be changed without risk. However, it also means that the instance data of
     * the component cannot be changed by modifying the cloned data.
     *
     * So you may use this, if you want to do some independent data processing while keeping the original data state of the component instance.
     *
     * If you want to modify the instance data, use the update() method!
     *
     * @returns {Object}
     */
    cloneData() {
        return _.cloneDeep(this._data);
    }

    /**
     * Set cloned data of the current instance.
     *
     * This will reset the current instance data to the given data objects copy,
     * so no references to the original data object are kept.
     *
     * @example
     *
     * const my_instance = new ExampleComponent({
     *    name: "Foo",
     *    age: 45,
     *    });
     *
     *    const new_data = {
     *        name: "Bar",
     *        age: 30,
     *    };
     *
     *    my_instance.resetToData(new_data);
     *
     *    new_data.name = "Togo";
     *    console.log(my_instance.cloneData().name);
     *    // => "Bar", because the instance data is a copy of new_data and not a reference
     *
     * @param {Object} data
     * @param {Object} options
     * @param {boolean} options.render=true render component after data update
     * @return {SipaComponent}
     */
    resetToData(data, options = {}) {
        const self = SipaComponent;
        options ??= {};
        options.render ??= true;
        this._data = _.cloneDeep(data);
        if (options.render) {
            this.render(options);
        } // if no render, then sync at least
        else if (this._meta.sipa._sync_nested_references) {
            this.syncNestedReferences();
        }
        return this;
    }

    /**
     * Value representation of the component. Should be usually overwritten by the inherited component class.
     *
     * @return {*} value of the component
     */
    value() {
        return this._meta.sipa.id;
    }

    /**
     * Get the (first) element of the current instance that is in the DOM.
     *
     * @example
     *
     * const my_instance = new ExampleComponent();
     * my_instance.append("#some-element-id");
     *
     * const instance = my_instance.element();
     * // => <example-component sipa-id="1" class="template-class "></example-component>
     *
     * @return {Element|undefined}
     */
    element() {
        const self = SipaComponent;
        const els = document.querySelector(this.selector());
        if (els) {
            return els;
        }
    }

    /**
     * Get all elements of the current instance that is in the DOM.
     *
     * @example
     *
     * const my_instance = new ExampleComponent();
     * my_instance.append("#some-element-id");
     * my_instance.append("#some-other-element-id");
     *
     * const instances = my_instance.elements();
     * // => [<example-component sipa-id="1" class="template-class "></example-component>, <example-component sipa-id="1" class="template-class "></example-component>]
     *
     * @return {Array<Element>}
     */
    elements() {
        const self = SipaComponent;
        const els = document.querySelectorAll(this.selector());
        if (els.length > 0) {
            return [...els]; // transform list to array
        } else {
            return [];
        }
    }

    /**
     * Get the unique css selector of the current instance(s) element(s).
     *
     * @example
     *
     * const my_instance = new ExampleComponent();
     * my_instance.append("#some-element-id");
     *
     * const selector = my_instance.selector();
     * // => '[sipa-id="1"]'
     *
     * @returns {string} css selector
     */
    selector() {
        this._checkDestroyed();
        return `[sipa-id="${this._meta.sipa.id}"]`;
    }

    /**
     * Destroy the components DOM representation and class data representation.
     * This will also destroy all children components recursively.
     *
     * Please note: After calling this method, the instance is no longer usable!
     *
     * @example
     *
     * const my_instance = new ExampleComponent();
     * my_instance.append("#some-element-id");
     * my_instance.destroy();
     * my_instance.isDestroyed(); // => true
     * my_instance.update({name: "Foo"}); // => throws SipaComponent.InstanceAlreadyDestroyedError
     *
     * @throws {SipaComponent.InstanceAlreadyDestroyedError} if instance is already destroyed
     * @returns {SipaComponent}
     */
    destroy() {
        const self = SipaComponent;
        this._checkDestroyed();
        // call onDestroy event method optionally if defined in derived class
        if(typeof this.onDestroy === "function") {
            this.onDestroy();
        }
        this.events().trigger("before_destroy", [this], {validate: false});
        const parent = this.parent();
        if (this.hasChildren()) {
            this.children().eachWithIndex((key, val) => {
                val.destroy();
            });
        }
        if (this.hasParent()) {
            const parent_index = this.parent()._meta.sipa.children.indexOf(this);
            delete this.parent()._meta.sipa.children[parent_index];
            this.parent()._meta.sipa.children = this.parent()._meta.sipa.children.filter(x => x); // remove empty entries
        }
        const index = self._component_instances.indexOf(this);
        this.remove({console_warn_if_not_found: false});
        if (index !== -1) {
            delete self._component_instances[index];
            self._component_instances = self._component_instances.filter(x => x);
        }
        if (this.hasParent()) {
            const parent = this.parent();
            const sipa_list_ref = this._meta.sipa.list;
            if (sipa_list_ref) {
                delete parent._data[sipa_list_ref][parent._data[sipa_list_ref].indexOf(this)];
                parent._data[sipa_list_ref] = parent._data[sipa_list_ref].filter(x => !!x);
            }
            delete parent._meta.sipa.children[parent._meta.sipa.children.indexOf(this)];
            parent._meta.sipa.children = parent._meta.sipa.children.filter(x => !!x);
            const alias = this._meta.sipa.alias;
            if (alias) {
                delete parent._data[alias];
                parent._meta.sipa.children
            } else {
                throw new Error(`Missing alias for component.`);
            }
        }
        this._data = undefined;
        this._meta = undefined;
        this._meta = {sipa: {_destroyed: true}};
        delete this;
        this.events().trigger("after_destroy", [this], {validate: false});
        return this;
    }

    /**
     * Check if the current instance is destroyed.
     *
     * @example
     *
     * const my_instance = new ExampleComponent();
     * my_instance.append("#some-element-id");
     * my_instance.isDestroyed(); // => false
     * my_instance.destroy();
     * my_instance.isDestroyed(); // => true
     *
     * @return {boolean} true if destroyed
     */
    isDestroyed() {
        return this._meta.sipa._destroyed;
    }

    /**
     * Remove the DOM representation(s), but keep the class data representation (instance).
     *
     * Please note: After calling this method, the instance is still usable!
     *
     * @example
     *
     * const my_instance = new ExampleComponent();
     * my_instance.append("#some-element-id");
     * my_instance.remove();
     * my_instance.isDestroyed(); // => false
     * my_instance.update({name: "Foo"}); // => works fine
     * my_instance.append("#some-element-id"); // => works fine
     *
     * @param {Object} options
     * @param {boolean} options.console_warn_if_not_found=true warning on console if no element is found
     * @returns {SipaComponent}
     */
    remove(options = {console_warn_if_not_found: true}) {
        const self = SipaComponent;
        options ??= {};
        options.console_warn_if_not_found ??= true;
        const elements = this.elements();
        if (elements.length === 0 && options.console_warn_if_not_found) {
            console.warn(`Tried to remove() ${this.constructor.name} with sipa-id '${this._meta.sipa.id}', but it does not exist in DOM.`);
        } else if (elements.length > 0) {
            elements.eachWithIndex((el) => {
                el.remove();
            });
        }
        return this;
    }

    /**
     * Update the data of the instance and its children by alias if available. Then rerender its view.
     *
     * @example
     *
     * <example-component enabled="false">
     *   <nested-component sipa-alias="my_nest" name="'foo'"></nested-component>
     *   <other-nested-component sipa-alias="other" age="77"></nested-component>
     * </example-component>
     *
     * const my_instance = new ExampleComponent();
     *
     * my_instance.update({
     *   enabled: true,
     *   my_nest: {
     *     name: "bar",
     *   },
     *   other: {
     *     age: 111,
     *   }
     * });
     *
     * This will update the data of the current instance and also the nested children by their alias.
     *
     * The update is merged with the existing data, so only the given properties are updated.
     *
     * If you want to reset the data instead of merging, use the reset option.
     *
     * @param {SipaComponent.Data} data
     * @param {Object} options
     * @param {boolean} options.render=true rerender DOM elements after data update
     * @param {boolean} options.reset=false if false, merge given data with existing, otherwise reset component data to given data
     * @param {boolean} options.cache=true use node cache or not on component and all(!) children and their children
     * @returns {SipaComponent}
     */
    update(data = {}, options = {}) {
        this._checkDestroyed();
        options ??= {};
        data ??= {};
        options.render ??= true;
        options.reset ??= false;
        options.cache ??= true;
        this.events().trigger("before_update", [this, data, options], {validate: false});
        this._updateData(data, {reset: options.reset, update_data: data});
        this._meta.sipa._data_changed = true;
        // reset cache of parent component, because when the child changed,
        // the parent cached node is not valid anymore
        if (this.parent()) {
            this.parent()._meta.sipa._cached_node = null;
        }
        if (options.render) {
            this.render(options);
        } // if no render, then sync at least
        else if (this._meta.sipa._sync_nested_references) {
            this.syncNestedReferences({update_data: data});
        }
        this.events().trigger("after_update", [this, data, options], {validate: false});
        return this;
    }

    /**
     * Render component again.
     *
     * @param {Object} options
     * @param {boolean} options.cache=true use node cache or not on component and all(!) children and their children
     * @param {boolean} options.render_period overwrite default render period (_meta.sipa._render_period) only once
     * @returns {SipaComponent}
     */
    render(options = {}) {
        const _this = this;
        options ??= {};
        options.cache ??= true;
        const renderFunc = (options) => {
            _this.elements().forEach((el) => {
                el.replaceWith(_this.node({cache: options.cache}));
            });
            if (_this._meta.sipa._sync_nested_references) {
                _this.syncNestedReferences();
            }
        }
        const render_period = SipaTest.isTestingMode() ? 0 : (typeof options.render_period !== "undefined") ? options.render_period : this._meta.sipa._render_period;
        if (render_period === 0) {
            renderFunc(options);
        } else {
            FireOnce.fire('SCR' + this._meta.sipa.id, () => {
                renderFunc(options);
            }, {period: render_period});
        }
        return this;
    }

    /**
     * Add given class to the current instance tag element and store its state.
     *
     * Using this method, the state is also stored in the instance automatically, so that it is persistent on rerendering.
     *
     * @example
     *
     * const my_instance = new ExampleComponent(
     *   {
     *     name: "Foo",
     *     age: 45,
     *   },
     *   {
     *     sipa_classes: "dark-style",
     *   }
     * );
     *   my_instance.addClass("active highlight");
     *   my_instance.element().className;
     *   // => "dark-style active highlight"
     *
     * @param {string} class_name one or more classes separated by space
     * @param {Object} options
     * @param {boolean} options.update=true rerender current instance DOM with new class
     * @returns {SipaComponent}
     */
    addClass(class_name, options = {}) {
        this._checkDestroyed();
        const default_options = {
            update: true,
        };
        options = SipaHelper.mergeOptions(default_options, options);
        let split = this._meta.sipa.classes.trim().split(' ');
        class_name.split(' ').eachWithIndex((class_value, i) => {
            if (class_value && split.indexOf(class_value) === -1) {
                split.push(class_value);
            }
        });
        this._meta.sipa.classes = split.join(' ').trim();
        if (options.update) {
            this.update();
        }
        return this;
    }

    /**
     * Check if current component instance has given class(es) in its class state.
     *
     * @example
     *
     * <example-component class="test bingo">Example</example-component>
     *
     * const my_instance = new ExampleComponent();
     *
     * my_instance.hasClass("test");
     * // => true
     * my_instance.hasClass("bingo test");
     * // => true
     * my_instance.hasClass("test togo");
     * // => false
     *
     * @param class_name one or more classes that must be included
     * @return {boolean} true if class is set
     */
    hasClass(class_name) {
        let result = true;
        class_name.split(' ').eachWithIndex((current_class) => {
            if (!this._meta.sipa.classes.split(" ").includes(current_class)) {
                result = false;
                return false;
            }
        });
        return result;
    }

    /**
     * Remove given class from the current instance tag element and its state.
     *
     * Using this method, the state is also stored in the instance automatically, so that it is persistent on rerendering.
     *
     * @example
     *
     * const my_instance = new ExampleComponent(
     *   {
     *     name: "Foo",
     *     age: 45,
     *   },
     *   {
     *     sipa_classes: "dark-style active highlight",
     *   }
     * );
     *
     * my_instance.element().className;
     * // => "dark-style active highlight"
     *
     * my_instance.removeClass("active highlight");
     *
     * my_instance.element().className;
     * // => "dark-style"
     *
     * @param {string} class_name one or more classes separated by space
     * @param {Object} options
     * @param {boolean} options.update=true rerender current instance DOM without removed class
     * @returns {SipaComponent}
     */
    removeClass(class_name, options = {}) {
        this._checkDestroyed();
        const default_options = {
            update: true,
        };
        options = SipaHelper.mergeOptions(default_options, options);
        let split = this._meta.sipa.classes.trim().split(' ');
        let attr_split = this._meta.sipa.custom_attributes?.["class"]?.trim().split(' ') ?? [];
        class_name.split(' ').eachWithIndex((class_value, i) => {
            if (split.indexOf(class_value) !== -1) {
                delete split[split.indexOf(class_value)];
            }
            if (attr_split.indexOf(class_value) !== -1) {
                delete attr_split[attr_split.indexOf(class_value)];
            }
        });
        split = split.filter(el => !!el); // remove empty elements
        this._meta.sipa.classes = split.join(' ').trim();
        if (this._meta.sipa.custom_attributes['class']) {
            attr_split = attr_split.filter(el => !!el); // remove empty elements
            this._meta.sipa.custom_attributes['class'] = attr_split.join(' ').trim();
        }
        if (options.update) {
            this.update();
        }
        return this;
    }

    /**
     * Show current instance.
     *
     * Makes the component visible again, if it was hidden before.
     * This is an integrated feature, so that the hidden state is persistent on rerendering.
     *
     * @example
     *
     * const my_instance = new ExampleComponent(
     *   {
     *     name: "Foo",
     *     age: 45,
     *   },
     *   {
     *     sipa_hidden: true,
     *   }
     * );
     *
     * my_instance.isHidden(); // => true
     * my_instance.show();
     * my_instance.isVisible(); // => true
     * my_instance.element().style.display; // => "block" (or original display style of template)
     *
     * @param {Object} options
     * @param {boolean} options.update=true
     * @return {SipaComponent}
     */
    show(options = {}) {
        const default_options = {
            update: true,
        };
        options = SipaHelper.mergeOptions(default_options, options);
        this._meta.sipa.hidden = false;
        this._meta.sipa.changed_visibility = true;
        if (options && options.update) {
            this.update();
        }
        return this;
    }

    /**
     * Hide current instance.
     *
     * Hides the component, but keeps it in the DOM.
     *
     * This is an integrated feature, so that the hidden state is persistent on rerendering.
     *
     * @example
     *
     * const my_instance = new ExampleComponent();
     * my_instance.isVisible(); // => true
     * my_instance.hide();
     * my_instance.isHidden(); // => true
     * my_instance.element().style.display; // => "none"
     *
     * @param {Object} options
     * @param {boolean} options.update=true
     * @return {SipaComponent}
     */
    hide(options = {}) {
        const default_options = {
            update: true,
        };
        options = SipaHelper.mergeOptions(default_options, options);
        this._meta.sipa.hidden = true;
        this._meta.sipa.changed_visibility = true;
        if (options && options.update) {
            this.update();
        }
        return this;
    }

    /**
     * Check if current instance is hidden.
     *
     * @example
     *
     * const my_instance = new ExampleComponent();
     * my_instance.isHidden(); // => false
     * my_instance.hide();
     * my_instance.isHidden(); // => true
     *
     * @return {boolean}
     */
    isHidden() {
        this._checkDestroyed();
        return this._meta.sipa.hidden;
    }

    /**
     * Check if current instance is visible.
     *
     * @example
     *
     * const my_instance = new ExampleComponent();
     * my_instance.isVisible(); // => true
     * my_instance.hide();
     * my_instance.isVisible(); // => false
     *
     * @return {boolean}
     */
    isVisible() {
        return !this.isHidden();
    }

    /**
     * Return children components of the current component with its sipa-aliases as their keys.
     *
     * To work, the instance must already have been rendered at least once. To ensure explicitly, call initTemplate() before, e.g. when accessing children() in the instances constructor.
     *
     * @example
     *
     * <example-component>
     *   <nested-component sipa-alias="my_nest"></nested-component>
     *   <other-nested-component sipa-alias="other"></nested-component>
     * </example-component>
     *
     * const my_instance = new ExampleComponent();
     *
     * my_instance.children();
     * // => { my_nest: NestedComponent, other: OtherNestedComponent }
     *
     * @return  {Object<string, SipaComponent>} Object<alias, component>
     */
    children() {
        let children = {};
        if (this._meta.sipa.children) {
            this._meta.sipa.children.eachWithIndex((child, i) => {
                children[child._meta.sipa.alias ?? i] = child;
            });
        }
        return children;
    }

    /**
     * Return all keys for children aliases.
     *
     * @example
     *
     * <example-component>
     *   <nested-component sipa-alias="my_nest"></nested-component>
     *   <other-nested-component sipa-alias="other"></nested-component>
     * </example-component>
     *
     * const my_instance = new ExampleComponent();
     * my_instance.childrenAliases();
     * // => ["my_nest", "other"]
     *
     * @return {Array<string>}
     */
    childrenAliases() {
        return Object.keys(this.children());
    }

    /**
     * Return all values of children.
     *
     * @example
     *
     * <example-component>
     *   <nested-component sipa-alias="my_nest"></nested-component>
     *   <other-nested-component sipa-alias="other"></nested-component>
     * </example-component>
     *
     * const my_instance = new ExampleComponent();
     * my_instance.childrenValues();
     * // => [NestedComponent, OtherNestedComponent]
     *
     * @return {Array<SipaComponent>}
     */
    childrenValues() {
        return this._meta.sipa.children;
    }

    /**
     * Check if the component has any children or not.
     *
     * @example
     *
     * <example-component>
     *   <nested-component sipa-alias="my_nest"></nested-component>
     *   <other-nested-component sipa-alias="other"></nested-component>
     * </example-component>
     *
     * const my_instance = new ExampleComponent();
     * my_instance.hasChildren(); // => true
     *
     *
     * @example
     *
     * <another-component></another-component>
     *
     * const another_instance = new AnotherComponent();
     * another_instance.hasChildren(); // => false
     *
     * @return {boolean}
     */
    hasChildren() {
        return !!this._meta.sipa.children?.length > 0;
    }

    /**
     * Return all instantiated slot elements of the current instance by name.
     *
     * To work, the instance must already have been rendered at least once. To ensure explicitly, call initTemplate() before, e.g. when accessing slots() in the instances' constructor.
     *
     * @example
     *
     * <example-component>
     *   <div slot="header">Header Content</div>
     *   <div slot="footer">Footer Content</div>
     *   <nested-component sipa-alias="my_nest">
     *     <div slot="inside_nest">Inside Nest Content</div>
     *     <nested-inside-component sipa-alias="inside"></nested-inside-component>
     *     <div slot="inside_nest_2">Inside Nest Content 2</div>
     *     <nested-inside-component sipa-alias="inside_2"></nested-inside-component>
     *     <div>No Slot Content</div>
     *   </nested-component>
     *   <div>No Slot Content</div>
     *   <div slot="footer">Footer Content 2</div>
     * </example-component>
     *
     * const my_instance = new ExampleComponent();
     * my_instance.slots();
     * // => { header: <div slot="header">Header Content</div>, footer: <div slot="footer">Footer Content 2</div> }
     *
     * my_instance.children().my_nest.slots();
     * // => { inside_nest: <div slot="inside_nest">Inside Nest Content</div>, inside_nest_2: <div slot="inside_nest_2">Inside Nest Content 2</div> }
     *
     * @return {Object<string,Element>}
     */
    slots() {
        let slots = {};
        [...this.element().querySelectorAll(`[slot]:not([slot] [slot])`)].eachWithIndex((el) => {
            const name = el.getAttribute("slot");
            slots[name] = el;
        });
        return slots;
    }

    /**
     * Get parent component, if current component is a child component.
     *
     * If no parent exists, undefined is returned.
     *
     * @example
     *
     * <example-component>
     *   <nested-component sipa-alias="my_nest">
     *     <other-nested-component sipa-alias="other"></other-nested-component>
     *   </nested-component>
     * </example-component>
     *
     * const my_instance = new ExampleComponent();
     *
     * my_instance.children().my_nest.children().other.parent();
     * // => NestedComponent
     *
     * my_instance.children().my_nest.parent();
     * // => ExampleComponent
     *
     * my_instance.parent();
     * // => undefined
     *
     * my_instance.children().my_nest.children().other.parent().parent();
     * // => ExampleComponent
     *
     *
     * @return {undefined|SipaComponent} component
     */
    parent() {
        return this._meta.sipa.parent;
    }

    /**
     * Check if the component has a parent or not.
     *
     * @example
     *
     * <example-component>
     *   <nested-component sipa-alias="my_nest"></nested-component>
     * </example-component>
     *
     * const my_instance = new ExampleComponent();
     *
     * my_instance.hasParent(); // => false
     * my_instance.children().my_nest.hasParent(); // => true
     *
     * @return {boolean}
     */
    hasParent() {
        return !!this._meta.sipa.parent;
    }

    /**
     * Get the top level parent component, that has no parent component.
     * Will return the current component, if no parent exists.
     *
     * @example
     *
     * <example-component>
     *     <nested-component sipa-alias="my_nest">
     *         <other-nested-component sipa-alias="other">
     *             <micro-nested-component sipa-alias="micro"></micro-nested-component>
     *         </other-nested-component>
     *     </nested-component>
     * </example-component>
     *
     * const my_instance = new ExampleComponent();
     *
     * my_instance.children().my_nest.children().other.parentTop();
     * // => ExampleComponent
     *
     * my_instance.children().my_nest.parentTop();
     * // => ExampleComponent
     *
     * my_instance.parentTop();
     * // => ExampleComponent
     *
     *
     * @example
     *
     * const my_instance = new ExampleComponent();
     * my_instance.children().my_nest.children().other.children().micro.parentTop({ target_component: NestedComponent });
     * // => NestedComponent
     *
     * my_instance.children().my_nest.children().other.children().micro.parentTop({ target_component: NotIncludedComponent });
     * // => ExampleComponent, because NotIncludedComponent is not in the parent chain
     *
     * @param {Object} options
     * @param {SipaComponent|null} options.target_component if given, will return the first parent that matches the given component instance, otherwise the top parent without parent is returned
     * @return {SipaComponent} component
     */
    parentTop(options = {target_component: null}) {
        options ??= {};
        options.target_component ??= null;
        if (options.target_component && this === options.target_component) {
            return this;
        } else {
            return this._meta.sipa.parent ? this._meta.sipa.parent.parentTop() : this;
        }
    }

    /**
     * Refresh all data references from top parent to all nested children and children below.
     * This is used after the first rendering of the component for example.
     *
     * After that, the update() will manage refreshing to direct children and parent components.
     *
     * You may want to call this method, if you have a special case and modify the _data attribute manually.
     *
     * @example
     *
     * <example-component>
     *   <nested-component sipa-alias="my_nest"></nested-component>
     * </example-component>
     *
     * const my_instance = new ExampleComponent();
     * my_instance.update({ some_data: 123 });
     * my_instance.children().my_nest.update({ other_data: 456 });
     * // now my_instance._data is { some_data: 123, my_nest: { other_data: 456 } }
     *
     * // but if you modify the data manually, e.g.:
     * my_instance._data = { some_data: 789, my_nest: { other_data: 101 } };
     * // then the nested component data is not updated automatically
     * my_instance.children().my_nest.cloneData();
     * // => { other_data: 456 }
     *
     * // so you need to call syncNestedReferences() to refresh all references
     * my_instance.syncNestedReferences();
     * // now the nested component data is updated
     * my_instance.children().my_nest.cloneData();
     * // => { other_data: 101 }
     *
     * @param {Object} options
     * @param {Object} options.update_data update data if given
     */
    syncNestedReferences(options = {update_data: {}}) {
        this._synchronizeDataToParent();
        this._synchronizeDataToChildren({recursive: true, update_data: options.update_data});
    }

    /**
     * Events of the component to subscribe, unsubscribe or trigger.
     *
     * @example
     *
     * const my_instance = new ExampleComponent();
     * my_instance.events().on("before_update", (component, data, options) => {
     *  console.log("Component is about to be updated:", component, data, options);
     * });
     *
     * my_instance.update({ name: "Foo" });
     * // => Console: Component is about to be updated: ExampleComponent { ... } { name: "Foo" } { render: true, reset: false, cache: true }
     *
     * my_instance.events().off("before_update");
     *
     * @example
     *
     * const my_instance = new ExampleComponent();
     * my_instance.events().on("after_destroy", (component) => {
     *   console.log("Component was destroyed:", component);
     * });
     *
     * my_instance.destroy();
     * // => Console: Component was destroyed: ExampleComponent { ... }
     *
     * @return {SipaEvents}
     */
    events() {
        return this._events ??= new SipaEvents(['before_update', 'after_update', 'before_destroy', 'after_destroy']);
    }

    static _refreshClass(component) {
        component = class extends Object.getPrototypeOf(component.constructor) {

        }
    }

    /**
     * Recreate an instance, based on the given instance.
     *
     * This feature is needed for hot reloading. First the class will be overwritten by the live webserver.
     * Then all classes need to be reinstantiated to be an instance of the new, overwritten, reloaded component class.
     *
     * All data and meta information as well as events will be kept.
     *
     * @param {SipaComponent} component
     * @return {SipaComponent} recreated component instance
     * @private
     */
    static _recreateInstance(component) {
        let new_instance = new (component.constructor)();
        new_instance._meta = component._meta;
        new_instance._data = component._data;
        new_instance._events = component._events;
        // TODO: implement
        throw new Error("Not implemented yet.");
        return new_instance;
    }

    /**
     * Return all instances of the component.
     *
     * To get all instances of all components, call SipaComponent.all().
     *
     * @example
     *
     * const instance1 = new ExampleComponent();
     * const instance2 = new ExampleComponent();
     * const instance3 = new AnotherComponent();
     *
     * ExampleComponent.all();
     * // => [ExampleComponent, ExampleComponent]
     *
     * @param {Object} options
     * @param {boolean} options.include_children=false include embedded children components
     * @return {*|Function}
     */
    static all(options = {}) {
        const self = SipaComponent;
        const default_options = {
            include_children: false
        };
        options = SipaHelper.mergeOptions(default_options, options);
        let all_components = [];
        // All SipaComponents
        if (this.name === self.name) {
            all_components = self._component_instances;
        } else {
            all_components = self._component_instances.filter(e => e.constructor.name === this.name);
        }
        if (!options.include_children) {
            all_components = all_components.filter(e => !e._meta.sipa.parent);
        }
        return all_components;
    }

    /**
     * Get instance of current component class by sipa-id.
     *
     * @example
     *
     * <example-component sipa-id="1">Initialized component</example-component>
     *
     * SipaComponent.bySipaId(1);
     * // => ExampleComponent
     *
     * @param {number} sipa_id
     * @return {undefined|SipaComponent}
     */
    static bySipaId(sipa_id) {
        const self = SipaComponent;
        const component_class_name = `${this.name}`;
        if (component_class_name === 'SipaComponent') {
            return SipaComponent._component_instances.find(x => x._meta.sipa.id === sipa_id);
        } else {
            return SipaComponent._component_instances.find(x => x.constructor.name === component_class_name && x._meta.sipa.id === sipa_id);
        }
    }

    /**
     * Get instance of current component class by id attribute.
     *
     * @example
     *
     * <example-component attr-id="my-unique-id">Component declaration in body</example-component>
     *
     * SipaComponent.byId("my-unique-id");
     * // => ExampleComponent
     *
     * @param {number} id
     * @param {Object} options
     * @param {boolean} options.console_error_if_not_found=true
     * @return {undefined|SipaComponent}
     */
    static byId(id, options = {console_error_if_not_found: true}) {
        const self = SipaComponent;
        options ??= {};
        options.console_error_if_not_found ??= true;
        const component_tag_name = LuckyCase.toUpperDashCase(`${this.name}`); // e.g. SipaComponent or ancestor class
        return SipaComponent.instanceOfElement(document.getElementById(id), {
            component_tag_name,
            console_error_if_not_found: options.console_error_if_not_found
        });
    }

    /**
     * Destroy all instances of current component class.
     *
     * To destroy all instances of all components, call SipaComponent.destroyAll().
     *
     * @example
     *
     * const instance1 = new ExampleComponent();
     * const instance2 = new ExampleComponent();
     * const instance3 = new AnotherComponent();
     *
     * ExampleComponent.destroyAll();
     * // => destroys instance1 and instance2
     */
    static destroyAll() {
        const self = SipaComponent;
        const component_class_name = `${this.name}`;
        self.all().eachWithIndex((el, i) => {
            if (component_class_name === "SipaComponent" || component_class_name === el.constructor.name) {
                // delete self._component_instances[i];
                // self._component_instances = self._component_instances.filter(x => x);
                el.destroy();
            }
        });
    }

    /**
     * Initialize all uninitialized components of the current component class in the DOM inside
     * the given css selector automatically.
     *
     * If called by the base component SipaComponent, all uninitialized components of all registered component classes are initialized.
     *
     * @example
     *
     * // Initialize all uninitialized components of all registered component classes in the whole body
     * SipaComponent.init();
     *
     * // Initialize all uninitialized components of all registered component classes inside the element with id "main-content"
     * SipaComponent.init("#main-content");
     *
     * // Initialize all uninitialized components of the ExampleComponent class in the whole body
     * ExampleComponent.init();
     *
     * // Initialize all uninitialized components of the ExampleComponent class inside the element with id "main-content"
     * ExampleComponent.init("#main-content");
     *
     * @example
     *
     * // HTML body
     * <body>
     *   <example-component sipa-id="1">Initialized component</example-component>
     *   <example-component>Uninitialized component</example-component>
     *   <div id="main-content">
     *     <example-component>Uninitialized component in main content</example-component>
     *     <another-component>Uninitialized another component in main content</another-component>
     *   </div>
     * </body>
     *
     * // JavaScript
     * SipaComponent.init();
     * // => Initializes the three uninitialized components in the body
     * SipaComponent.all();
     * // => [ExampleComponent, ExampleComponent, ExampleComponent, AnotherComponent]
     *
     * @param {string} css_selector='body'
     * @return {Array<SipaComponent>}
     */
    static init(css_selector = 'body') {
        const self = SipaComponent;
        const pre_selected = document.querySelectorAll(css_selector);
        const new_initialized_elements = [];
        const component_class_name = `${this.name}`;
        [...pre_selected].eachWithIndex((ps) => {
            // only components of current class
            let component_selector;
            // if called by the base component, search for all components
            if (component_class_name === 'SipaComponent') {
                component_selector = self._registered_components.map(x => LuckyCase.toDashCase(x.name) + ':not([sipa-id])').join(`,`)
            } else {
                component_selector = `${LuckyCase.toDashCase(component_class_name)}:not([sipa-id])`;
            }
            if (!component_selector) {
                return;
            }
            const uninitialized_elements = ps.querySelectorAll(component_selector);
            [...uninitialized_elements].eachWithIndex((el, i) => {
                new_initialized_elements.push(self.initElement(el));
            });
        });
        return new_initialized_elements;
    }

    /**
     * Init given element as the current component class.
     *
     * If called by the base component SipaComponent, the element is initialized as the according registered component class by its tag name.
     *
     * @example
     *
     * // HTML body
     * <body>
     *   <example-component>Uninitialized component</example-component>
     *   <another-component>Uninitialized another component</another-component>
     * </body>
     *
     * // JavaScript
     * const el = document.querySelector("example-component");
     * SipaComponent.initElement(el);
     * // => Initializes the uninitialized example-component as ExampleComponent
     * SipaComponent.all();
     * // => [ExampleComponent]
     *
     * const el2 = document.querySelector("another-component");
     * AnotherComponent.initElement(el2);
     * // => Initializes the uninitialized another-component as AnotherComponent
     *
     * SipaComponent.all();
     * // => [ExampleComponent, AnotherComponent]
     *
     * @param {Element} element
     * @param {Object} options
     * @param {SipaComponent} options.sipa_component if given, reinit given component instance
     * @param {Object} options.parent_data data of parent element, if this is a child
     * @return {SipaComponent} component instance
     */
    static initElement(element, options = {}) {
        const self = SipaComponent;
        options ??= {};
        if (!element.getAttribute('sipa-id') && typeof options.sipa_component === 'undefined') {
            const element_class = SipaHelper.constantizeString(LuckyCase.toPascalCase(element.tagName));
            const new_component_obj = {_meta: {sipa: {custom_attributes: {}}}};
            const attr_keys = [...element.attributes].map(e => e.name);
            const body_nodes = element.childNodes;
            // remove whitespace only nodes
            body_nodes.forEach(node => {
                if (node.nodeType === Node.TEXT_NODE && node.textContent.trim() === '') {
                    node.remove();
                }
            });
            new_component_obj._meta.sipa.body_nodes ??= body_nodes;
            let data = {};
            attr_keys.eachWithIndex((key, i) => {
                if (key.startsWith("sipa-")) {
                    const d_key = key.substring("sipa-".length);
                    const d_value = element.attributes[key].value;
                    if (d_key === "hidden") {
                        if (d_value === "true") {
                            new_component_obj._meta.sipa.hidden = true;
                        } else {
                            new_component_obj._meta.sipa.hidden = false;
                        }
                    } else if (d_key === "cache") {
                        if (d_value === "true") {
                            new_component_obj._meta.sipa.cache = true;
                        } else {
                            new_component_obj._meta.sipa.cache = false;
                        }
                    } else if (d_key === "alias") {
                        new_component_obj._meta.sipa.alias = d_value;
                    } else {
                        throw new Error(`Invalid sipa attribute '${key}'`);
                    }
                    //data[d_key] = element.attributes[key].value;
                } else if (key === "class") {
                    new_component_obj._meta.sipa.classes = element.attributes[key].value;
                } else if (key.startsWith("attr-")) {
                    new_component_obj._meta.sipa.custom_attributes[key.substring("attr-".length)] = element.attributes[key].value;
                } else {
                    try {
                        let value = null;
                        const raw_value = element.attributes[key].value;
                        if (raw_value.trim() === '') {
                            value = undefined;
                        } // BigInt support
                        else if (/^[-]?\d{16,}$/.test(raw_value)) {
                            value = BigInt(raw_value);
                        } else {
                            value = eval(`(${element.attributes[key].value})`);
                        }
                        // check if children (dot) like my.super.value
                        if (key.includes(".")) {
                            _.set(data, key.split("."), value);
                        } else {
                            data[key] = value;
                        }
                    } catch (e) {
                        throw new Error(`Error parsing value for attribut '${key}' in component '<${LuckyCase.toDashCase(element_class.name)}>'. Be aware that the attribute value is interpreted as pure javascript. So for example, strings must be put into quotes. E.g. "sample string" must be "'sample string'".\n${e.message}`);
                    }
                }
            });
            const parent_alias_data = options && options.parent_data && options.parent_data[new_component_obj?._meta?.sipa?.alias];
            if (parent_alias_data) {
                if (typeof parent_alias_data === 'object') {
                    data = Object.assign(data, parent_alias_data);
                } else {
                    throw new Error(`Alias data for 'data.${new_component_obj._meta.sipa.alias}' must be of type object! Given: ${Typifier.getType(parent_alias_data)}`)
                }
            }
            const new_component = new (element_class)(data);
            new_component._meta = _.merge(new_component._meta, new_component_obj._meta);
            const new_element_node = self.initChildComponents(new_component);
            element.replaceWith(new_element_node);
            if (new_component._meta.sipa._sync_nested_references) {
                new_component.syncNestedReferences();
            }
            return new_component;
        } else if (typeof options.sipa_component !== 'undefined') {
            return options.sipa_component;
        }
    }

    /**
     * Init child components of the given component if available.
     *
     * @example
     *
     * const my_instance = new ExampleComponent();
     *
     * SipaComponent.initChildComponents(my_instance);
     * // => initializes nested-component and another-nested-component as child components of my_instance
     *
     * @param {SipaComponent} component
     * @throws {Error} when no registered components are found inside the component
     * @returns {Element}
     */

    static initChildComponents(component) {
        const self = SipaComponent;
        const new_element_node = component.node();
        let uninitialized_children = [];
        const children_selector = self._registered_components.map(x => x.tagName() + ':not([sipa-id], [sc] [sc])').join(", ");
        if (!children_selector) {
            throw new Error(`No registered components found! Ensure, to register your component class after definition with SipaComponent.registerComponent(MyComponent);`);
        }
        uninitialized_children = new_element_node.querySelectorAll(children_selector);
        uninitialized_children.forEach(x => x.setAttribute("sc", ""));
        uninitialized_children = new_element_node.querySelectorAll(children_selector);
        if (uninitialized_children.length > 0) {
            [...uninitialized_children].eachWithIndex((el, i) => {
                el.removeAttribute("sc");
                component._meta.sipa.children ??= [];
                const child = self.initElement(el);
                child._meta.sipa.parent = component;
                component._addChild(child);
                const child_node = child.node();
                el.replaceWith(child_node);
                if (child._meta.sipa._sync_nested_references) {
                    child.syncNestedReferences();
                }
            });
        }
        return new_element_node;
    }

    /**
     * Get tag name of current component class.
     *
     * @example
     *
     * <example-component>blub</example-component>
     *
     * const my_instance = new ExampleComponent();
     *
     * my_instance.tagName();
     * // => "example-component"
     *
     * @return {string}
     */
    static tagName() {
        return LuckyCase.toDashCase(this.prototype.constructor.name);
    }

    static instanceOfElement(element, options = {component_tag_name: null, console_error_if_not_found: true}) {
        /**
         * Get the component instance of the given element or one of its parent.
         *
         * Be aware, that SipaComponent.instanceOfElement can find any component,
         * while ExampleComponent.instanceOfElement can only find ExampleComponent instances but not find a OtherComponent instance.
         *
         * @example
         *
         * <example-component sipa-id="1">
         *     <nested-component sipa-id="2">
         *         <span id="nested_span">nested</span>
         *     </nested-component>
         *     <span id="top_span">top</span>
         * </example-component>
         *
         * const nested_span = document.getElementById("nested_span");
         * SipaComponent.instanceOfElement(nested_span);
         * // => NestedComponent
         *
         * const top_span = document.getElementById("top_span");
         * SipaComponent.instanceOfElement(top_span);
         * // => ExampleComponent
         *
         * @param {HTMLElement} element
         * @param {Object} options
         * @param {string} options.component_tag_name=null when called from another static class method, needs to be passed to only consider given tags
         * @param {boolean} options.console_error_if_not_found=true
         * @returns {SipaComponent|undefined} returns undefined if no instance is found
         */
        const self = SipaComponent;
        options ??= {};
        options.component_tag_name ??= null;
        options.console_error_if_not_found ??= true;
        let ctag_name = options.component_tag_name;
        if (ctag_name === null) {
            ctag_name = LuckyCase.toUpperDashCase(`${this.name}`);
        }
        // get component main element
        let component = element;
        // component will be null when reaching parent of html
        while (component !== null) {
            if (component.getAttribute('sipa-id') === null) {
                component = component.parentElement;
            } else {
                if (ctag_name === "SIPA-COMPONENT" || component?.tagName === ctag_name) {
                    break;
                } else {
                    component = component.parentElement;
                }
            }
        }
        let instance = null;
        if (component) {
            const sipa_id = parseInt(component.getAttribute('sipa-id'));
            instance = self._component_instances.filter((el) => {
                return el._meta.sipa.id === sipa_id
            })[0];
        }
        if (instance) {
            return instance;
        } else if (options.console_error_if_not_found && !SipaTest.isTestingMode()) {
            console.error(`Instance of type '${LuckyCase.toPascalCase(ctag_name)}' for element could not be retrieved.`, element);
        }
    }

    /**
     * Register given component class.
     *
     * You need to register every new component that extends by SipaComponent to make it available.
     * Otherwise, it is not known to the base class and cannot be initialized automatically.
     *
     * @example
     *
     * class MyComponent extends SipaComponent {
     *     ...
     * }
     *
     * SipaComponent.registerComponent(MyComponent);
     *
     * @param {SipaComponent} component
     */
    static registerComponent(component) {
        const self = SipaComponent;
        if (!self._registered_components.includes(component)) {
            self._registered_components.push(component);
        }
    }

    /**
     * Update the data of the component and its children by alias if available.
     *
     * The data is merged by default. To reset the data, use options.reset = true.
     * By default, the given data is cloned deeply to avoid reference issues. To disable this, use options.clone = false.
     *
     * After updating the data, the changes are synchronized to all direct children and the parent component.
     *
     * @example
     *
     * const my_instance = new ExampleComponent({ name: "Initial", nested: { value: 123 } });
     * my_instance.data();
     * // => { name: "Initial", nested: { value: 123 } }
     * my_instance.children().nested.data();
     * // => { value: 123 }
     *
     * my_instance.update({ name: "Updated", new_value: 456 });
     * my_instance.data();
     * // => { name: "Updated", nested: { value: 123 }, new_value: 456 }
     *
     * my_instance.children().nested.data();
     * // => { value: 123 }
     *
     * my_instance.update({ nested: { value: 789, another: 101 } });
     * my_instance.data();
     * // => { name: "Updated", nested: { value: 789, another: 101 }, new_value: 456 }
     *
     * my_instance.children().nested.data();
     * // => { value: 789, another: 101 }
     *
     * @param {Object} data
     * @param {Object} options
     * @param {boolean} options.reset=false
     * @param {boolean} options.clone=true
     * @param {Object} options.update_data
     * @private
     */
    _updateData(data, options = {}) {
        const self = SipaComponent;
        options ??= {};
        const default_options = {
            reset: false,
            clone: true,
            parent_only: false,
            update_data: {},
        };
        options = SipaHelper.mergeOptions(default_options, options);
        if (typeof data !== 'object') {
            throw new Error(`Given 'data' must be of type object! Given: ${Typifier.getType(alias)}`);
        }
        if (data) {
            let data_copy;
            if (options.clone) {
                data_copy = _.cloneDeep(data);
            } else {
                data_copy = data;
            }
            if (options.reset) {
                this._data = data_copy;
            } else {
                this._data = Object.assign(this._data, data_copy);
            }
            this._synchronizeDataToChildren({update_data: options.update_data});
            this._synchronizeDataToParent();
        }
    }

    /**
     * Get inherited class.
     *
     * @example
     *
     * class MyComponent extends SipaComponent {
     *    ...
     * }
     *
     * const my_instance = new MyComponent();
     * my_instance._inheritedClass();
     * // => MyComponent
     *
     * @return {SipaComponent}
     * @private
     */
    _inheritedClass() {
        return this.constructor;
    }

    /**
     * Add sipa-id attribute to given template html.
     *
     * For performance reasons, this method works with raw html string.
     *
     * @example
     *
     * const some_instance = new ExampleComponent();
     * some_instance._applyTemplateId('<example-component></example-component>');
     * // => '<example-component sipa-id="1"></example-component>'
     *
     * @param {string} html
     * @returns {string}
     * @private
     */
    _applyTemplateId(html) {
        const COMPONENT_TAG_REGEX = /^<([a-zA-Z\-\_0-9]+)/gm;
        return html.replace(COMPONENT_TAG_REGEX, `<$1 sipa-id="${this._meta.sipa.id}"`);
    }

    /**
     * Replace slots to given parsed template.
     *
     * For performance reasons, this method works with parsed ChildNode and raw html string.
     *
     * @param {ChildNode} parsed
     * @param {string} html raw for performance reasons
     * @returns {string}
     * @private
     */
    _applySlots(parsed, html) {
        const self = SipaComponent;
        const has_slots = html.includes("<slot");
        if (has_slots) {
            if (this._meta.sipa.body_nodes?.length > 0) {
                const parsed_slots = parsed.querySelectorAll('slot:not(slot slot)');
                [...parsed_slots].eachWithIndex((slot) => {
                    const slot_name = slot.getAttribute("name") || "default";
                    const child_nodes = this._meta.sipa.body_nodes;
                    const final_slot_nodes = [];
                    [...child_nodes].eachWithIndex((node) => {
                        const current_slot_attr = node.getAttribute?.("slot");
                        if ((current_slot_attr && current_slot_attr === slot_name) || (!current_slot_attr && slot_name === "default")) {
                            final_slot_nodes.push(node.cloneNode(true));
                        }
                    });
                    if (final_slot_nodes.length > 0) {
                        slot.replaceWith(...final_slot_nodes);
                    }
                });
            }
            // replace remaining slots with their own (default) content
            parsed.querySelectorAll('slot:not(slot slot)').forEach(el => el.replaceWith(...el.childNodes));
        }
        return parsed;
    }

    /**
     * Add class attribute to given template html.
     * If html string given, return html. If ChildNode given, return ChildNode. (for performance reasons)
     *
     * @param {Object} args
     * @param {string} args.html
     * @param {ChildNode} args.parsed
     * @returns {string|ChildNode}
     * @private
     */
    _applyTemplateClasses(args) {
        const self = SipaComponent;
        const parsed = args.parsed || self._parseHtml(args.html);
        if (parsed) {
            if (!this._meta.sipa.classes) {
                parsed.removeAttribute("class");
            } else {
                parsed.className = this._meta.sipa.classes;
            }
        }
        return args.parsed ? parsed : parsed.outerHTML;
    }

    /**
     * Check and set display style to given template html
     *
     * @param {Object} args
     * @param {string} args.html
     * @param {ChildNode} args.parsed
     * @returns {string|ChildNode}
     * @private
     */
    _applyTemplateHiddenState(args) {
        const self = SipaComponent;
        const parsed = args.parsed || self._parseHtml(args.html);
        if (parsed && parsed.style) {
            if (this.isHidden()) {
                parsed.style.display = 'none';
            } // respect initial display none on the class style attribute
            else if (this._meta.sipa.changed_visibility && !this._meta.sipa.original_display.includes("none") || !this._meta.sipa.changed_visibility) {
                parsed.style.dispaly = this._meta.sipa.original_display;
            } else {
                parsed.style.display = '';
            }
        }
        return args.parsed ? parsed : parsed.outerHTML;
    }

    /**
     * Replace children components to given template html
     *
     * @param {Object} args
     * @param {string} args.html
     * @param {ChildNode} args.parsed
     * @param {Object} options
     * @param {boolean} options.cache=true use node cache
     * @returns {string|ChildNode}
     * @private
     */
    _applyTemplateChildrenComponents(args, options) {
        const self = SipaComponent;
        options ??= {};
        options.cache ??= true;
        const parsed = args.parsed || self._parseHtml(args.html);
        let uninitialized_children = [];
        const children_selector = self._registered_components.map(x => x.tagName() + ':not([sipa-id], [sc] [sc])').join(", ");
        if (!children_selector) {
            throw new Error(`No registered components found! Ensure, to register your component class after definition with SipaComponent.registerComponent(MyComponent);`);
        }
        // do not get nested / slot components:
        // - add sc attribute to all
        // - then query again with CSS selector, that does not include nested [sc]'s
        uninitialized_children = parsed.querySelectorAll(children_selector);
        uninitialized_children.forEach(x => x.setAttribute("sc", ""));
        uninitialized_children = parsed.querySelectorAll(children_selector);
        const are_children_initialized = typeof this._meta.sipa.children !== 'undefined';
        if (uninitialized_children.length > 0) {
            [...uninitialized_children].eachWithIndex((el, i) => {
                el.removeAttribute("sc");
                this._meta.sipa.children ??= []; // if not set yet, they will be initialized at the first time
                // check for alias
                const alias = el.getAttribute('sipa-alias');
                if (!alias) {
                    throw new SipaComponent.MissingSipaAliasError(`Missing sipa-alias for embedded component <${LuckyCase.toDashCase(el.tagName)}> in <${LuckyCase.toDashCase(this.constructor.name)}>`);
                } else if (this._apply_alias_duplicate_list.includes(alias)) {
                    throw new SipaComponent.DuplicateSipaAliasError(`Duplicate sipa-alias "${alias}" for embedded component <${LuckyCase.toDashCase(el.tagName)}> in <${LuckyCase.toDashCase(this.constructor.name)}>`);
                }
                this._apply_alias_duplicate_list.push(alias);
                let child_component = this._meta.sipa.children.find(x => x._meta.sipa.alias === alias);
                const child = self.initElement(el, {sipa_component: child_component, parent_data: this._data});
                if (!this.childrenAliases().includes(alias)) {
                    child._meta.sipa.parent = this;
                    this._addChild(child);
                }
                const child_node = child.node({cache: options.cache});
                el.replaceWith(child_node);
            });
        }
        return args.parsed ? parsed : parsed.outerHTML;
    }

    /**
     * Replace children components to given template html
     *
     * @param {Object} args
     * @param {string} args.html
     * @param {ChildNode} args.parsed
     * @param {Object} options
     * @param {boolean} options.cache=true use node cache
     * @returns {string|ChildNode}
     * @private
     */
    _applyTemplateSipaList(args, options) {
        const self = SipaComponent;
        const _this = this;
        options ??= {};
        options.cache ??= true;
        const parsed = args.parsed || self._parseHtml(args.html);
        if (parsed) {
            const sipa_list_elements = [...parsed.querySelectorAll(`[sipa-list]:not(${self._registered_components.map(x => LuckyCase.toDashCase(_this.constructor.name) + ' ' + x.tagName() + ' [sipa-list]').join(", ")})`)];
            sipa_list_elements.eachWithIndex((el) => {
                const reference = el.getAttribute("sipa-list");
                if (this._data[reference]) {
                    if (Typifier.isArray(this._data[reference])) {
                        this._data[reference].eachWithIndex((item) => {
                            this._meta.sipa.children ??= []; // if not set yet, they will be initialized at the first time
                            // check for alias
                            const alias = item.alias();
                            if (!alias) {
                                throw new SipaComponent.MissingSipaAliasError(`Missing sipa-alias for embedded component <${item.constructor.tagName()}> in <${LuckyCase.toDashCase(this.constructor.name)}>`);
                            } else if (this._apply_alias_duplicate_list.includes(alias)) {
                                throw new SipaComponent.DuplicateSipaAliasError(`Duplicate sipa-alias "${alias}" for embedded component <${item.constructor.tagName()}> in <${LuckyCase.toDashCase(this.constructor.name)}>`);
                            }
                            this._apply_alias_duplicate_list.push(alias);
                            if (!this.childrenAliases().includes(alias)) {
                                item._meta.sipa.parent = this;
                                item._meta.sipa.list = reference;
                                this._addChild(item);
                            }
                            const child_node = item.node({cache: options.cache});
                            el.append(child_node);
                        });
                    } else {
                        throw new Error(`The given reference '${reference}' for sipa-list in <${LuckyCase.toDashCase(_this.constructor.name)}> must be of type 'Array', but got type '${Typifier.getType(reference)}'.`);
                    }
                } else {
                    throw new Error(`The given reference '${reference}' for sipa-list in <${LuckyCase.toDashCase(_this.constructor.name)}> does not exist!`);
                }
            });
        }
        return args.parsed ? parsed : parsed.outerHTML;
    }

    /**
     * Apply custom attributes to given html template
     *
     * @param {Object} args
     * @param {string} args.html
     * @param {ChildNode} args.parsed
     * @returns {string|ChildNode}
     * @private
     */
    _applyTemplateCustomAttributes(args) {
        const self = SipaComponent;
        const parsed = args.parsed || self._parseHtml(args.html);
        if (Object.keys(this._meta.sipa.custom_attributes).length > 0) {
            if (parsed) {
                this._meta.sipa.custom_attributes.eachWithIndex((key, value) => {
                    // special case, we merge classes from template class and declarative attr-class
                    if (key === "class") {
                        this.addClass(value, {update: false});
                    } else {
                        parsed.setAttribute(key, value);
                    }
                });
                return args.parsed ? parsed : parsed.outerHTML;
            } else {
                return args.parsed ? parsed : html;
            }
        }
        return args.parsed ? parsed : html;
    }

    /**
     * Parse Html string to element and return the first element of the string
     *
     * @param html
     * @returns {ChildNode}
     * @private
     */
    static _parseHtml(html) {
        return document.createRange().createContextualFragment(html).firstElementChild;
    }

    /**
     * Generate unique component id (auto increment)
     *
     * @example
     *
     * SipaComponent._generateUniqueId();
     * // => 1
     * SipaComponent._generateUniqueId();
     * // => 2
     *
     * @return {number}
     * @private
     */
    static _generateUniqueId() {
        const self = SipaComponent;
        return self._component_id_incrementer++;
    }

    /**
     * Synchronize children data from current instance to its children
     *
     * @param {Object} options
     * @param {boolean} options.recursive=false synchronize through all children trees
     * @param {Object} options.update_data update data if given
     * @private
     */
    _synchronizeDataToChildren(options = {}) {
        options ??= {};
        options.recursive ??= false;
        options.update_data ??= {};
        this.childrenAliases().eachWithIndex((alias, i) => {
            if (typeof this._data[alias] === "object") {
                this.children()[alias]._updateData(this._data[alias], {
                    clone: false,
                    update_data: options.update_data[alias]
                });
                if (options.update_data[alias]) {
                    this.children()[alias]._meta.sipa._data_changed = true;
                }
            } else if (typeof this._data[alias] !== 'undefined') {
                throw new Error(`Given alias 'data.${alias}' must be of type object! Given: ${Typifier.getType(alias)}`);
            }
            if (options.recursive) {
                this.children().eachWithIndex((alias, child) => {
                    child.syncNestedReferences();
                });
            }
        });
    }

    /**
     * Refresh data reference from current instance to its parent
     *
     * Called automatically after every render update.
     *
     * @private
     */
    _synchronizeDataToParent() {
        if (this.hasParent()) {
            this.parent()._data[this.alias()] = this._data;
        }
    }

    /**
     * Add component child class instance to list of current instance children
     *
     * @param {SipaComponent} child
     * @private
     */
    _addChild(child) {
        this._meta.sipa.children.push(child);
    }

    /**
     * Check if the component is already destroyed, and if, throw a specific error.
     * @throws {SipaComponent.InstanceAlreadyDestroyedError}
     * @private
     */
    _checkDestroyed() {
        if (this._meta.sipa._destroyed) {
            throw new SipaComponent.InstanceAlreadyDestroyedError(undefined, this);
        }
    }
}

/**
 * @typedef {Object} SipaComponent.Meta
 * @property {Object} sipa all sipa meta info
 * @property {number} sipa.id auto increment
 * @property {string} sipa.classes internal state representation for classes managed by components methods addClass() and removeClass()
 * @property {boolean} sipa.hidden=false state representation of hide() and show() methods
 * @property {boolean} sipa.cache=true use node caching for templates
 * @property {string} sipa.alias alias to access children by uniq accessor name
 * @property {Array<SipaComponent>} sipa.children array of children sipa components
 * @property {SipaComponent} sipa.parent parent sipa component when using nested components
 * @property {string} sipa.list parent sipa components _data reference, if the component has been initialized by using sipa-list
 * @property {string} sipa.original_display store original display style when using hide() to restore on show()
 * @property {boolean} sipa.changed_visibility info if visibility has been changed at least once
 * @property {Object<string, string>} sipa.custom_attributes state representation of declarative custom attributes defined with attr- prefix
 * @property {NodeList} sipa.body_nodes body as childNodes of original declarative element
 * @property {boolean} sipa._destroyed=false Flag to determine if object has been destroyed
 * @property {boolean} sipa._data_changed=true Flag for caching rendered nodes
 * @property {Element} sipa._cached_node=null Store cached node to reuse when rendering again without any data change or update()
 * @property {boolean} sipa._sync_nested_reference=true Sync nested references automatically after every render update. May be disabled on performance cases. Then overwrite to 'false' at the inherited classes constructor after calling super().
 * @property {number} sipa._render_period=100 Only one rendering per period in milliseconds for performance reasons. Disabled when option is 0. Caution: when rendering several times in this period, only the first and last rendering will happen at 0ms and 100ms
 *
 */

/**
 * @typedef {Object} SipaComponent.Data
 */

/**
 * @typedef {Object} SipaComponent.Options
 * @property {boolean} update_view_only_when_visible=false
 */

/**
 * Returns the template. Can be with embedded with EJS.
 *
 * @return {string}
 *
 * @example
 *
 * class MyComponent extends SipaComponent {
 *   ...
 * }
 *
 * MyComponent.template = () => {
 *     return `
 * <my-component>
 *     Hello <%= name %>!
 *     <% if(age > 77) { %>
 *         <br>You are very old!
 *     <% } %>
 * </my-component>
 *     `;
 * }
 *
 */
SipaComponent.template = () => {
    return `
<sipa-component>
    Hello Sipa!
</sipa-component>
    `.trim();
};

/**
 * Get instance of current component. For usage in component templates
 *
 * Handy shortcut alias for SipaComponent.instanceOfElement().
 *
 * @param {Element} element
 * @param {Object} options
 * @param {boolean} options.console_error_if_not_found=true
 * @return {SipaComponent}
 *
 * @example
 *
 * class MyComponent extends SipaComponent {
 *   dance() {
 *   }
 * }
 *
 * class SuperComponent extends SipaComponent {
 *     superMan() {
 *     }
 * }
 *
 * MyComponent.template = () => {
 *     return `
 * <my-component onclick="instance(this).dance();" onblur="instance(this).children().supp.superMan();">
 *     Hello <%= name %>!
 *     <super-component sipa-alias="supp" attr-onclick="instance(this).superMan();" attr-onblur="instance(this).parent().dance();"></super-component>
 * </my-component>
 *     `;
 * }
 */
function instance(element, options = {console_error_if_not_found: true}) {
    options ??= {};
    options.console_error_if_not_found ??= true;
    return SipaComponent.instanceOfElement(element, options);
}


SipaComponent.MissingSipaAliasError = class extends Error {
    constructor(message) {
        super(message);
        this.name = "SipaComponent.MissingSipaAliasError";
    }
}

SipaComponent.DuplicateSipaAliasError = class extends Error {
    constructor(message) {
        super(message);
        this.name = "SipaComponent.DuplicateSipaAliasError";
    }
}

SipaComponent.InstanceAlreadyDestroyedError = class extends Error {
    constructor(message, instance) {
        if (instance) {
            message ??= `This instance of ${instance.constructor.name} has already been destroyed and can not be accessed any more.`;
        }
        super(message);
        this.name = "SipaComponent.InstanceAlreadyDestroyedError";
    }
}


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



/**
 * Serializer to serialize data of primitive types or even complex Objects,
 * to ensure to be stored as valid JSON and can be deserialized back without data loss.
 *
 * Includes support for
 * - Boolean, Number, String, Array, Object, null (native JS[SON] support)
 *
 * And includes special type handling to support the following types:
 * - Functions
 * - RegExp, Date
 * - NaN, Infinity, -Infinity, undefined
 * - empty (special type when deleting an item of an array)
 *
 * The special types are escaped by an internal escaping when serialized.
 * See SipaSerializer.STORAGE_PLACEHOLDERS for the escapes.
 */
class SipaSerializer {

    /**
     * Serialize given value to be stored in JSON without loosing its original value.
     *
     * @example
     *
     * const my_example_object = {
     *    name: "My Object",
     *    created: new Date(),
     *    pattern: /abc/i,
     *    doSomething: function(a, b) { return a + b; },
     *    nothing: null,
     *    not_defined: undefined,
     *    not_a_number: NaN,
     *    infinite: Infinity,
     *    items: [1, 2, 3, 4]
     *  };
     *
     *  delete my_example_object.items[2]; // create an empty entry in the array
     *  console.log(my_example_object.items); // [1, 2, empty, 4]
     *
     *
     *  const serialized = SipaSerializer.serialize(my_example_object);
     *  console.log(serialized);
     *  // Example output (formatted for readability):
     *  /*{
     *    "name": "My Object",
     *    "created": "::Date::2023-10-05T12:34:56.789Z",
     *    "pattern": "::RegExp::/abc/i",
     *    "doSomething": "function(a, b) { return a + b; }",
     *    "nothing": null,
     *    "not_defined": "::undefined::",
     *    "not_a_number": "::NaN::",
     *    "infinite": "::Infinity::",
     *    "items": [1, 2, "::empty::", 4]
     *  }* /
     *  // serialized is now a valid JSON string that can be stored without data loss
     *
     *
     *  const deserialized = SipaSerializer.deserialize(serialized);
     *  // deserialized is now a clone of my_example_object with all original values and types
     *  console.log(deserialized.name); // "My Object"
     *  console.log(deserialized.created instanceof Date); // true
     *  console.log(deserialized.pattern instanceof RegExp); // true
     *  console.log(typeof deserialized.doSomething === 'function'); // true
     *  console.log(deserialized.nothing === null); // true
     *  console.log(typeof deserialized.not_defined === 'undefined'); // true
     *  console.log(typeof deserialized.not_a_number === 'number' && isNaN(deserialized.not_a_number)); // true
     *  console.log(deserialized.infinite === Infinity); // true
     *  console.log(Array.isArray(deserialized.items) && deserialized.items.length === 4 && !(2 in deserialized.items)); // true, note the empty entry at index 2
     *
     * @param {any} value
     * @returns {string|null} returns string or null if value is null
     */
    static serialize(value) {
        const self = SipaSerializer;
        if (typeof value === 'undefined') {
            return '::undefined::';
        } else if (value === null) {
            return null;
        } else if (typeof value === 'function') {
            return JSON.stringify(value.toString());
        } else if (Typifier.isNaN(value)) {
            return '::NaN::';
        } else if (Typifier.isInfinity(value)) {
            return '::Infinity::';
        } else if (Typifier.isNegativeInfinity(value)) {
            return '::-Infinity::';
        } else if (Typifier.isDate(value)) {
            return `::Date::${value.toISOString()}`;
        } else if (Typifier.isRegExp(value)) {
            return `::RegExp::${value.toString()}`;
        } else if (typeof value !== 'undefined' && typeof JSON.stringify(value) === 'undefined') {
            throw `You can store references only at persistence level ${self.LEVEL.VARIABLE}`;
        } else if (Typifier.isArray(value) || Typifier.isObject(value)) {
            return JSON.stringify(self.deepSerializeSpecialTypes(value));
        } else {
            return JSON.stringify(value);
        }
    }

    /**
     * Serialize given value to be stored in JSON without loosing its original value.
     *
     * @example
     *
     * const serialized = `{
     *   "name": "My Object",
     *   "created": "::Date::2023-10-05T12:34:56.789Z",
     *   "pattern": "::RegExp::/abc/i",
     *   "doSomething": "function(a, b) { return a + b; }",
     *   "nothing": null,
     *   "not_defined": "::undefined::",
     *   "not_a_number": "::NaN::",
     *   "infinite": "::Infinity::",
     *   "items": [1, 2, "::empty::", 4]
     *   }`;
     *
     *   const deserialized = SipaSerializer.deserialize(serialized);
     *   // deserialized is now a clone of my_example_object with all original values and types
     *   console.log(deserialized); // show the full object
     *   {
     *       name: "My Object",
     *       created: Date, // actual Date object
     *       pattern: RegExp, // actual RegExp object
     *       doSomething: function(a, b) { return a + b; }, //
     *       nothing: null,
     *       not_defined: undefined,
     *       not_a_number: NaN,
     *       infinite: Infinity,
     *       items: [1, 2, empty, 4]
     *   }
     *
     * @param {String|null} value
     * @returns {Boolean|String|Number|Array|Object|RegExp|Date|undefined|NaN|Infinity|null|*}
     */
    static deserialize(value) {
        const self = SipaSerializer;
        if (value === '::undefined::') {
            return undefined;
        } else if (value === '::NaN::') {
            return NaN;
        } else if (value === '::Infinity::') {
            return Infinity;
        } else if (value === '::-Infinity::') {
            return -Infinity;
        } else if (Typifier.isString(value) && value.startsWith('::Date::')) {
            return new Date(value.replace('::Date::', ''));
        } else if (Typifier.isString(value) && value.startsWith('::RegExp::')) {
            let full_regex_string = value.replace('::RegExp::', '');
            let regex_source = full_regex_string.substring(1, full_regex_string.lastIndexOf('/'));
            let regex_flags = full_regex_string.substring(full_regex_string.lastIndexOf('/') + 1, full_regex_string.length);
            return new RegExp(regex_source, regex_flags);
        } else {
            try {
                let parsed = JSON.parse(value);
                if (SipaSerializer.isFunctionString(parsed)) {
                    return SipaSerializer.deserializeFunctionString(parsed);
                } else if (Typifier.isArray(parsed) || Typifier.isObject(parsed)) {
                    return self.deepDeserializeSpecialTypes(parsed);
                } else {
                    return parsed;
                }
            } catch (e) {
                return value;
            }
        }
    }

    /**
     * Check if given string is a valid javascript function.
     *
     * Note: This method does not check if the function makes sense, only if the syntax is valid.
     *
     * @example
     *
     * SipaSerializer.isFunctionString("function(a, b) { return a + b; }"); // true
     * SipaSerializer.isFunctionString("(a, b) => { return a + b; }"); // true
     * SipaSerializer.isFunctionString("a => a * 2"); // true
     * SipaSerializer.isFunctionString("function myFunc(a, b) { return a + b; }"); // true
     * SipaSerializer.isFunctionString("myFunc(a, b) { return a + b; }"); // true, function name without prefix 'function'
     *
     * @param {String} value
     * @returns {boolean}
     */
    static isFunctionString(value) {
        const self = SipaSerializer;
        if (!Typifier.isString(value)) {
            return false;
        }
        // complete function for final evaluation
        if (value.match(self.VALID_FUNCTION_WITHOUT_PREFIX_REGEX)) {
            value = 'function ' + value;
        }
        if (value.match(self.VALID_FUNCTION_WITHOUT_NAME_REGEX)) {
            value = value.replace('function', 'function fn');
        }

        // if complete and valid, make final validation
        if (value.match(self.VALID_FUNCTION_REGEX)) {
            try {
                // finally evaluate correct function syntax
                new Function(value);
                return true;
            } catch (e) {
                return false;
            }
        } else {
            return false;
        }
    }

    /**
     * Check if given string is a valid javascript array.
     *
     * @example
     *
     * SipaSerializer.isArrayString("[1, 2, 3]"); // true
     * SipaSerializer.isArrayString("['a', 'b', 'c']"); // true
     * SipaSerializer.isArrayString("[true, false, null]"); // true
     * SipaSerializer.isArrayString("[1, [2, 3], {a: 4}]"); // true
     * SipaSerializer.isArrayString("{a: 1, b: 2}"); // false
     * SipaSerializer.isArrayString("function() {}"); // false
     * SipaSerializer.isArrayString("not an array"); // false
     *
     * @param {String} value
     * @returns {boolean}
     */
    static isArrayString(value) {
        const self = SipaSerializer;
        if (Typifier.isString(value)) {
            let trimmed = value.trim();
            if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
                try {
                    let array = JSON.parse(trimmed);
                    return Typifier.isArray(array);
                } catch (e) {
                }
            }
        }
        return false;
    }

    /**
     * Check if given string is a valid javascript object.
     *
     * @example
     *
     * SipaSerializer.isObjectString("{a: 1, b: 2}"); // true
     * SipaSerializer.isObjectString("{'a': 1, 'b': 2}"); // true
     * SipaSerializer.isObjectString('{"a": 1, "b": 2}'); // true
     * SipaSerializer.isObjectString("{a: 1, b: {c: 3}}"); // true
     * SipaSerializer.isObjectString("[1, 2, 3]"); // false
     * SipaSerializer.isObjectString("function() {}"); // false
     * SipaSerializer.isObjectString("not an object"); // false
     *
     * @param {String} value
     * @returns {boolean}
     */
    static isObjectString(value) {
        const self = SipaSerializer;
        if (Typifier.isString(value)) {
            let trimmed = value.trim();
            if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
                try {
                    let object = JSON.parse(trimmed);
                    return Typifier.isObject(object);
                } catch (e) {
                }
            }
        }
        return false;
    }

    /**
     * Deserialize a valid javascript string into a callable function.
     *
     * @example
     *
     * const fn1 = SipaSerializer.deserializeFunctionString("function(a, b) { return a + b; }");
     * console.log(fn1(2, 3)); // 5
     *
     * @param {String} value
     * @returns {Function}
     */
    static deserializeFunctionString(value) {
        const self = SipaSerializer;
        let fn = null;
        if (value.match(self.VALID_FUNCTION_WITHOUT_PREFIX_REGEX)) {
            eval('fn = function ' + value);
        } else {
            eval('fn = ' + value);
        }
        return fn;
    }

    /**
     * Serializes (escapes) all special types within an Array or Object
     * to be stored in JSON without data loss.
     *
     * Original Array or Object is cloned and will not be manipulated.
     *
     * @example
     *
     * const my_example_object = {
     *   name: "My Object",
     *   created: new Date(),
     *   pattern: /abc/i,
     *   doSomething: function(a, b) { return a + b; },
     *   nothing: null,
     *   not_defined: undefined,
     *   not_a_number: NaN,
     *   infinite: Infinity,
     *   items: [1, 2, 3, 4]
     * };
     *
     * delete my_example_object.items[2]; // create an empty entry in the array
     * console.log(my_example_object.items); // [1, 2, empty, 4]
     *
     * const escaped = SipaSerializer.deepSerializeSpecialTypes(my_example_object);
     * console.log(escaped);
     * {
     *   name: "My Object",
     *   created: "::Date::2023-10-05T12:34:56.789Z",
     *   pattern: "::RegExp::/abc/i",
     *   doSomething: "function(a, b) { return a + b; }",
     *   nothing: null,
     *   not_defined: "::undefined::",
     *   not_a_number: "::NaN::",
     *   infinite: "::Infinity::",
     *   items: [1, 2, "::empty::", 4]
     * }
     *
     * @param {Array|Object} obj
     * @returns {Array|Object}
     */
    static deepSerializeSpecialTypes(obj) {
        const self = SipaSerializer;
        let copy = self._cloneObject(obj);
        // check if empty entries
        if (Typifier.isArray(copy)) {
            copy = self._serializeEmptyArrayValues(copy);
        }
        Object.entries(copy).forEach((entry, index) => {
            const key = entry[0];
            const value = entry[1];
            // array or object, recursive rerun
            if (Typifier.isArray(value) || Typifier.isObject(value)) {
                return copy[key] = self.deepSerializeSpecialTypes(copy[key]);
            } else if (self._isSpecialType(copy[key])) {
                copy[key] = self.serialize(copy[key]);
            }
        });
        return copy;
    }

    /**
     * Deserializes (unescapes) all special types of the given Array or Object.
     *
     * Original Array or Object is cloned and will not be manipulated.
     *
     * @example
     *
     * const escaped = {
     *   name: "My Object",
     *   created: "::Date::2023-10-05T12:34:56.789Z",
     *   pattern: "::RegExp::/abc/i",
     *   doSomething: "function(a, b) { return a + b; }",
     *   nothing: null,
     *   not_defined: "::undefined::",
     *   not_a_number: "::NaN::",
     *   infinite: "::Infinity::",
     *   items: [1, 2, "::empty::", 4]
     * };
     *
     * const deserialized = SipaSerializer.deepDeserializeSpecialTypes(escaped);
     * console.log(deserialized);
     * {
     *   name: "My Object",
     *   created: Date, // actual Date object
     *   pattern: RegExp, // actual RegExp object
     *   doSomething: function(a, b) { return a + b; }, // actual function
     *   nothing: null,
     *   not_defined: undefined,
     *   not_a_number: NaN,
     *   infinite: Infinity,
     *   items: [1, 2, empty, 4] // note the empty entry at index 2
     * }
     *
     * @param {Array|Object} obj
     * @returns {Array|Object}
     */
    static deepDeserializeSpecialTypes(obj) {
        const self = SipaSerializer;
        let copy = self._cloneObject(obj);
        // check if empty entries
        if (Typifier.isArray(copy)) {
            copy = self._deserializeEmptyArrayValues(copy);
        }
        Object.entries(copy).forEach((entry, index) => {
            const key = entry[0];
            const value = entry[1];
            // array or object, recursive rerun
            if (Typifier.isArray(value) || Typifier.isObject(value)) {
                return copy[key] = self.deepDeserializeSpecialTypes(copy[key]);
            } else if (self._isSerializedSpecialType(copy[key])) {
                copy[key] = self.deserialize(copy[key]);
            }
        });
        return copy;
    }

    /**
     * Serialize (escape) special type 'empty' inside the given Array.
     * Only on first dimension/level, nesting is ignored.
     *
     * Original Array is manipulated (no clone).
     *
     * @example
     *
     * let arr = [1, 2, 3, 4];
     * delete arr[2]; // create an empty entry in the array
     * console.log(arr); // [1, 2, empty, 4]
     * arr = SipaSerializer._serializeEmptyArrayValues(arr);
     * console.log(arr); // [1, 2, "::empty::", 4]
     *
     * @param {Array} array
     * @returns {Array}
     * @private
     */
    static _serializeEmptyArrayValues(array) {
        if (Typifier.isArray(array) && Object.entries(array).length < array.length) {
            for (let i = 0; i < array.length; ++i) {
                if (SipaHelper.isArrayContainingEmptyValue(array.slice(i, i + 1))) {
                    array[i] = '::empty::';
                }
            }
        }
        return array;
    }

    /**
     * Deserialize (unescape) special type 'empty' inside given Array.
     * Only on first dimension/level, nesting is ignored.
     *
     * Original Array is manipulated (no clone).
     *
     * @example
     *
     * let arr = [1, 2, "::empty::", 4];
     * console.log(arr); // [1, 2, "::empty::", 4]
     * arr = SipaSerializer._deserializeEmptyArrayValues(arr);
     * console.log(arr); // [1, 2, empty, 4]
     *
     * @param {Array} array
     * @returns {Array}
     * @private
     */
    static _deserializeEmptyArrayValues(array) {
        for (let i = 0; i < array.length; ++i) {
            if (array[i] === '::empty::') {
                delete array[i];
            }
        }
        return array;
    }

    /**
     * Check if given value is of special type that needs
     * to be escaped before parsing to JSON.
     *
     * @example
     *
     * SipaSerializer._isSpecialType(undefined); // true
     * SipaSerializer._isSpecialType(NaN); // true
     * SipaSerializer._isSpecialType(Infinity); // true
     * SipaSerializer._isSpecialType(new Date()); // true
     * SipaSerializer._isSpecialType(/abc/i); // true
     * SipaSerializer._isSpecialType(function() {}); // true
     * SipaSerializer._isSpecialType(null); // false
     * SipaSerializer._isSpecialType(123); // false
     * SipaSerializer._isSpecialType("string"); // false
     * SipaSerializer._isSpecialType([1, 2, 3]); // false
     * SipaSerializer._isSpecialType({a: 1, b: 2}); // false
     *
     * @param {any} value
     * @returns {boolean} true if special type
     * @private
     */
    static _isSpecialType(value) {
        const self = SipaSerializer;
        return Typifier.isUndefined(value) ||
            Typifier.isNaN(value) ||
            Typifier.isInfinity(value) ||
            Typifier.isNegativeInfinity(value) ||
            Typifier.isDate(value) ||
            Typifier.isRegExp(value) ||
            typeof value === 'function' && self.isFunctionString(value.toString());
    }

    /**
     * Check if given value is a serialized (escaped) special type.
     *
     * @example
     *
     * SipaSerializer._isSerializedSpecialType("::undefined::"); // true
     * SipaSerializer._isSerializedSpecialType("::NaN::"); // true
     * SipaSerializer._isSerializedSpecialType("::Infinity::"); // true
     * SipaSerializer._isSerializedSpecialType("::Date::2023-10-05T12:34:56.789Z"); // true
     * SipaSerializer._isSerializedSpecialType("::RegExp::/abc/i"); // true
     * SipaSerializer._isSerializedSpecialType("function(a, b) { return a + b; }"); // true
     * SipaSerializer._isSerializedSpecialType("not a special type"); // false
     * SipaSerializer._isSerializedSpecialType(123); // false
     * SipaSerializer._isSerializedSpecialType(null); // false
     * SipaSerializer._isSerializedSpecialType(undefined); // false
     * SipaSerializer._isSerializedSpecialType([1, 2, 3]); // false
     * SipaSerializer._isSerializedSpecialType({a: 1, b: 2}); // false
     *
     * @param {any} value
     * @returns {boolean}
     * @private
     */
    static _isSerializedSpecialType(value) {
        const self = SipaSerializer;
        if (!Typifier.isString(value)) {
            return false;
        }
        const special_types = Object.keys(self.STORAGE_PLACEHOLDERS);
        for (let i = 0; i < special_types.length; ++i) {
            if (value.startsWith(special_types[i])) {
                return true;
            }
        }
        // special case for functions
        try {
            if (self.isFunctionString(JSON.parse(value))) {
                return true;
            }
        } catch (e) {
            // is no valid JSON, ignore
        }
        return false;
    }

    /**
     * Clone the given Array or Object.
     *
     * Original Array or Object is not manipulated.
     *
     * @example
     *
     * const originalArray = [1, 2, 3];
     * const clonedArray = SipaSerializer._cloneObject(originalArray);
     * console.log(clonedArray); // [1, 2, 3]
     * clonedArray[0] = 99;
     * console.log(originalArray); // [1, 2, 3] - original
     * console.log(clonedArray); // [99, 2, 3] - cloned
     *
     * @param {Array|Object} obj
     * @returns {Array|Object}
     * @private
     */
    static _cloneObject(obj) {
        let clone = null;
        if (Typifier.isArray(obj)) {
            clone = obj.slice();
        } else if (Typifier.isObject(obj)) {
            clone = Object.assign({}, obj);
        } else {
            throw `Parameter must be of type 'Array' or 'Object'! Given type: '${Typifier.getType(obj)}'`;
        }
        return clone;
    }
}

// Regex to match usual functions and arrow functions
SipaSerializer.VALID_FUNCTION_REGEX = /^\s*(\([^\)]*\)\s*\=\>|function\s*[^\s0-9]+[^\s]*\s*(\([^\)]*\)))\s*\{.*\}\s*$/gms;
// Regex to match valid functions without function name
SipaSerializer.VALID_FUNCTION_WITHOUT_NAME_REGEX = /^(\s*function)(\s*)((\([^\)]*\))\s*\{.*\}\s*)$/gms;
// Regex to match valid function with name but without prefix 'function'
SipaSerializer.VALID_FUNCTION_WITHOUT_PREFIX_REGEX = /^\s*((?!function).)\s*[^\s0-9]+[^\s]*\s*(\([^\)]*\))\s*\{.*\}\s*$/gms;

/**
 * Placeholders for special types when serialized.
 * These placeholders are used to identify and restore the special types during deserialization.
 *
 * @type {{"::undefined::": undefined, "::NaN::": number, "::Infinity::": number, "::empty::": string, "::Date::": DateConstructor, "::RegExp::": RegExpConstructor}}
 */
SipaSerializer.STORAGE_PLACEHOLDERS = {
    '::undefined::': undefined,
    '::NaN::': NaN,
    '::Infinity::': Infinity,
    '::-Infinity::': -Infinity,
    '::empty::': 'SpecialCaseForDeletedArrayEntryThatBehavesSimilarLikeUndefined',
    '::Date::': Date,
    '::RegExp::': RegExp
}
/**
 * Tool class to store global states at different persistence levels.
 *
 * Level 1 (variable): Data will be lost after reload (SipaState.LEVEL.VARIABLE)
 *                     You can even store references and functions!
 *
 * Level 2 (session): Data will be lost when browser is closed (SipaState.LEVEL.SESSION)
 *                    You can not store references but thanks to SipaSerializer isolated functions are possible!
 *
 * Level 3 (storage): Data will be lost when clearing browser cache only (SipaState.LEVEL.STORAGE)
 *                    You can not store references but thanks to SipaSerializer isolated functions are possible!
 *
 */
class SipaState {
    /**
     * Set a value with the given persistence level, by default SipaState.LEVEL.SESSION
     *
     * @example
     *
     * // Set a variable that will be lost after reload
     * SipaState.set("my_var", {a:1, b:2}, {level: SipaState.LEVEL.VARIABLE});
     *
     * // Set a session value that will be lost after closing the browser
     * SipaState.set("my_sess", {a:1, b:2}, {level: SipaState.LEVEL.SESSION});
     * SipaState.set("my_sess", {a:1, b:2});
     *
     * // Set a storage value that
     * SipaState.set("my_store", {a:1, b:2}, {level: SipaState.LEVEL.STORAGE});
     *
     * @param {string} key
     * @param {any} value
     * @param {object} options
     * @param {SipaState.Level} options.level='session'
     * @param {boolean} options.force=false overwrite value, if it is set at another level already
     */
    static set(key, value, options = {}) {
        const self = SipaState;
        SipaHelper.validateParams([
            {param_name: 'key', param_value: key, expected_type: 'string'},
            {param_name: 'options', param_value: options, expected_type: 'Object'},
        ]);
        if (!options) options = {};
        if (typeof options.level === 'undefined') options.level = self.LEVEL.SESSION;
        let store = self._getStoreByLevel(options.level);
        if (self.getLevel(key) === options.level || !self.hasKey(key) || options.force) {
            if (options.level === self.LEVEL.VARIABLE) {
                store[self._makeFinalKey(key)] = value;
            } else {
                store.setItem(self._makeFinalKey(key), SipaSerializer.serialize(value));
            }
        } else {
            self._throwKeyAlreadySetError(key);
        }
    }

    /**
     * Set value in persistence level 1 (variable).
     *
     * @example
     *
     * // Set a variable that will be lost after reload
     * SipaState.setVariable("my_var", {a:1, b:2});
     *
     * @param {string} key
     * @param {any} value
     * @param {object} options
     * @param {boolean} options.force=false overwrite value without throwing error, if it is set at another level already
     */
    static setVariable(key, value, options = {}) {
        const self = SipaState;
        if (!options) options = {};
        options.level = self.LEVEL.VARIABLE;
        self.set(key, value, options);
    }

    /**
     * Set value in persistence level 2 (session).
     *
     * @example
     *
     * // Set a session value that will be lost after closing the browser
     * SipaState.setSession("my_sess", {a:1, b:2});
     *
     * @param {string} key
     * @param {any} value
     * @param {object} options
     * @param {boolean} options.force=false overwrite value without throwing error, if it is set at another level already
     */
    static setSession(key, value, options = {}) {
        const self = SipaState;
        if (!options) options = {};
        options.level = self.LEVEL.SESSION;
        self.set(key, value, options);
    }

    /**
     * Set value in persistence level 3 (storage)
     *
     * @example
     *
     * // Set a storage value that will be lost when clearing browser cache only
     * SipaState.setStorage("my_store", {a:1, b:2});
     *
     * @param {string} key
     * @param {any} value
     * @param {object} options
     * @param {boolean} options.force=false overwrite value without throwing error, if it is set at another level already
     */
    static setStorage(key, value, options = {}) {
        const self = SipaState;
        if (!options) options = {};
        options.level = self.LEVEL.STORAGE;
        self.set(key, value, options);
    }

    /**
     * Get the persistence level of the value stored at the given key.
     * If key is not set at any level, returns null.
     *
     * @example
     *
     * SipaState.setSession("my_sess", {a:1, b:2});
     * SipaState.getLevel("my_sess"); // returns 'session'
     *
     * SipaState.setVariable("my_var", {a:1, b:2});
     * SipaState.getLevel("my_var"); // returns 'variable'
     *
     * SipaState.setStorage("my_store", {a:1, b:2});
     * SipaState.getLevel("my_store"); // returns 'storage'
     *
     * SipaState.getLevel("not_existing_key"); // returns null
     *
     * // If key is set at multiple levels, the highest level is returned (storage > session > variable)
     * SipaState.setStorage("my_key", {a:1, b:2});
     * SipaState.setSession("my_key", {a:1, b:2});
     * SipaState.setVariable("my_key", {a:1, b:2});
     * SipaState.getLevel("my_key"); // returns 'storage'
     *
     * SipaState.remove("my_key");
     * SipaState.setSession("my_key", {a:1, b:2});
     * SipaState.setVariable("my_key", {a:1, b:2});
     * SipaState.getLevel("my_key"); // returns 'session'
     *
     * SipaState.set("my_key", {a:1, b:2}, {level: SipaState.LEVEL.VARIABLE, force: true});
     * SipaState.getLevel("my_key"); // returns 'variable'
     *
     * @param {string} key
     * @returns {SipaState.LEVEL|null}
     */
    static getLevel(key) {
        const self = SipaState;
        if (Object.keys(self.getVariables()).includes(key)) {
            return self.LEVEL.VARIABLE;
        } else if (Object.keys(self.getSession()).includes(key)) {
            return self.LEVEL.SESSION;
        } else if (Object.keys(self.getStorage()).includes(key)) {
            return self.LEVEL.STORAGE;
        } else {
            return null;
        }
    }

    /**
     * Check if key is set already at any persistence level.
     *
     * @example
     *
     * SipaState.setSession("my_sess", {a:1, b:2});
     * SipaState.hasKey("my_sess"); // returns true
     *
     * SipaState.hasKey("not_existing_key"); // returns false
     *
     * SipaState.setStorage("my_store", {a:1, b:2});
     * SipaState.hasKey("my_store"); // returns true
     *
     * @param {string} key
     * @returns {boolean}
     */
    static hasKey(key) {
        const self = SipaState;
        return Object.keys(self.getAll()).includes(key);
    }

    /**
     * Get the value of the given key. Persistence level does not matter and is implicit.
     * The priority is storage > session > variable.
     *
     * @example
     *
     * SipaState.setSession("my_sess", {a:1, b:2});
     * SipaState.get("my_sess"); // returns {a:1, b:2}
     *
     * SipaState.get("not_existing_key"); // returns undefined
     *
     * @param {string} key
     * @returns {any|undefined} value or undefined if key does not exist
     */
    static get(key) {
        const self = SipaState;
        return self.getAll()[key];
    }

    /**
     * Get all entries of persistence level 1 (variables).
     *
     * @example
     *
     * SipaState.setVariable("var1", 1);
     * SipaState.setVariable("var2", 2);
     * SipaState.setSession("sess1", 1);
     * SipaState.setStorage("store1", 1);
     *
     * SipaState.getVariables(); // returns {var1: 1, var2: 2}
     *
     * @returns {Object<String, any>}
     */
    static getVariables() {
        const self = SipaState;
        return self._getAllBy(self.LEVEL.VARIABLE);
    }

    /**
     * Get all entries of persistence level 2 (session).
     *
     * @example
     *
     * SipaState.setVariable("var1", 1);
     * SipaState.setSession("sess1", 1);
     * SipaState.setSession("sess2", 2);
     * SipaState.setStorage("store1", 1);
     *
     * SipaState.getSession(); // returns {sess1: 1, sess2: 2}
     *
     * @returns {Object<String, any>}
     */
    static getSession() {
        const self = SipaState;
        return self._getAllBy(self.LEVEL.SESSION);
    }

    /**
     * Get all entries of persistence level 3 (storage).
     *
     * @example
     *
     * SipaState.setVariable("var1", 1);
     * SipaState.setSession("sess1", 1);
     * SipaState.setStorage("store1", 1);
     * SipaState.setStorage("store2", 2);
     *
     * SipaState.getStorage(); // returns {store1: 1, store2: 2}
     *
     * @returns {Object<String, any>}
     */
    static getStorage() {
        const self = SipaState;
        return self._getAllBy(self.LEVEL.STORAGE);
    }

    /**
     * Get all stored entries.
     *
     * @example
     *
     * SipaState.setVariable("var1", 1);
     * SipaState.setSession("sess1", 1);
     * SipaState.setStorage("store1", 1);
     *
     * SipaState.getAll(); // returns {var1: 1, sess1: 1, store1: 1}
     *
     * @returns {Object<String, any>}
     */
    static getAll() {
        const self = SipaState;
        return Object.assign(Object.assign(self.getVariables(), self.getSession()), self.getStorage());
    }

    /**
     * Get all keys.
     *
     * @example
     *
     * SipaState.setVariable("var1", 1);
     * SipaState.setSession("sess1", 1);
     * SipaState.setStorage("store1", 1);
     *
     * SipaState.getKeys(); // returns ['var1', 'sess1', 'store1']
     *
     * @returns {Array<String>}
     */
    static getKeys() {
        const self = SipaState;
        return Object.keys(self.getAll());
    }

    /**
     * Remove the stored value of the given key(s).
     *
     * @example
     *
     * SipaState.setVariable("var1", 1);
     * SipaState.setSession("sess1", 1);
     * SipaState.setStorage("store1", 1);
     *
     * SipaState.remove("sess1"); // returns true
     * SipaState.getKeys(); // returns ['var1', 'store1']
     *
     * SipaState.remove("not_existing"); // returns false
     *
     * SipaState.remove(["var1", "store1"]); // returns true
     *
     * @param {string|Array} key key or keys to remove
     * @returns {boolean} true if value of any key was set and has been removed. False if no key did exist.
     */
    static remove(key) {
        const self = SipaState;
        let any_key_exists = false;
        let keys = null;
        if (Typifier.isString(key)) {
            keys = [key];
        } else if (Typifier.isArray(key)) {
            keys = key;
        } else {
            throw `Invalid parameter type for key: ${Typifier.getType(key)}`;
        }
        keys.forEach((key) => {
            const key_exists = self.hasKey(key);
            if (key_exists) {
                any_key_exists = true;
                switch (self.getLevel(key)) {
                    case self.LEVEL.VARIABLE:
                        delete self._variables[self._makeFinalKey(key)];
                        break;
                    case self.LEVEL.SESSION:
                        sessionStorage.removeItem(self._makeFinalKey(key));
                        break;
                    case self.LEVEL.STORAGE:
                        localStorage.removeItem((self._makeFinalKey(key)));
                        break;
                }
            }
        });
        return any_key_exists;
    }

    /**
     * Delete all stored data - alias method for reset().
     *
     * @example
     *
     * SipaState.setVariable("var1", 1);
     * SipaState.setSession("sess1", 1);
     * SipaState.setStorage("store1", 1);
     *
     * SipaState.removeAll(); // returns true
     * SipaState.getKeys(); // returns []
     *
     * @returns {boolean} true if one or more entries have been deleted
     */
    static removeAll() {
        const self = SipaState;
        return self.reset();
    }

    /**
     * Delete all stored data.
     *
     * @example
     *
     * SipaState.setVariable("var1", 1);
     * SipaState.setSession("sess1", 1);
     * SipaState.setStorage("store1", 1);
     *
     * SipaState.reset(); // returns true
     * SipaState.getKeys(); // returns []
     *
     * @returns {boolean} true if one or more entries have been deleted
     */
    static reset() {
        const self = SipaState;
        const remove_result = self.remove(self.getKeys());
        return remove_result;
    }

    /**
     * Get all entries by level
     *
     * @example
     *
     * SipaState.setVariable("var1", 1);
     * SipaState.setVariable("var2", 2);
     * SipaState.setSession("sess1", 1);
     * SipaState.setStorage("store1", 1);
     *
     * SipaState._getAllBy(SipaState.LEVEL.VARIABLE); // returns {var1: 1, var2: 2}
     *
     * @param {SipaState.Level} level
     * @return {Object<string, any>}
     * @private
     */
    static _getAllBy(level) {
        const self = SipaState;
        let store = self._getStoreByLevel(level);
        const keys = Object.keys(store).filter((i) => {
            return i.startsWith(self.PERSISTENCE_PREFIX);
        });
        let all = {};
        for (let key of keys) {
            all[self._reduceKey(key)] = SipaSerializer.deserialize(store[key]);
        }
        return all;
    }

    /**
     * Get store by level.
     *
     * @example
     *
     * SipaState._getStoreByLevel(SipaState.LEVEL.VARIABLE); // returns SipaState._variables
     * SipaState._getStoreByLevel(SipaState.LEVEL.SESSION); // returns sessionStorage
     * SipaState._getStoreByLevel(SipaState.LEVEL.STORAGE); // returns localStorage
     *
     * @param {SipaState.Level} level
     * @returns {Storage|object}
     * @private
     */
    static _getStoreByLevel(level) {
        const self = SipaState;
        switch (level) {
            case self.LEVEL.VARIABLE:
                return self._variables;
            case self.LEVEL.SESSION:
                return sessionStorage;
            case self.LEVEL.STORAGE:
                return localStorage;
            default:
                throw `Invalid level '${level}'.`
        }
    }

    /**
     * Ensure key is prefixed.
     *
     * @example
     *
     * SipaState._makeFinalKey("my_key"); // returns "SipaState_my_key"
     * SipaState._makeFinalKey("SipaState_my_key"); // returns "SipaState_my_key"
     *
     * @param {string} key
     * @returns {string}
     * @private
     */
    static _makeFinalKey(key) {
        const self = SipaState;
        if (key.startsWith(self.PERSISTENCE_PREFIX)) {
            return key;
        } else {
            return self.PERSISTENCE_PREFIX + key;
        }
    }

    /**
     * Get key without prefix.
     *
     * @example
     *
     * SipaState._reduceKey("my_key"); // returns "my_key"
     * SipaState._reduceKey("SipaState_my_key"); // returns "my_key"
     *
     * @param key
     * @private
     */
    static _reduceKey(key) {
        const self = SipaState;
        if (key.startsWith(self.PERSISTENCE_PREFIX)) {
            return key.substr(self.PERSISTENCE_PREFIX.length);
        } else {
            return key;
        }
    }

    static _throwKeyAlreadySetError(key) {
        const self = SipaState;
        throw `Key '${key}' has already been set at persistence level '${self.getLevel(key)}'!`;
    }

    static get length() {
        const self = SipaState;
        return self.getKeys().length;
    }
}

/**
 * Persistence levels
 *
 * @type {{VARIABLE: string, SESSION: string, STORAGE: string}}
 */
SipaState.LEVEL = {
    VARIABLE: 'variable',
    SESSION: 'session',
    STORAGE: 'storage',
}

/**
 * Prefix for all keys to avoid conflicts with other data in sessionStorage or localStorage.
 *
 * @type {string}
 */
SipaState.PERSISTENCE_PREFIX = 'SipaState_';

/**
 * In-memory storage for level 1 persistence (variables).
 *
 * @type {{}}
 * @private
 */
SipaState._variables = {}; // Level 1 persistence

/**
 * @typedef {'variable'|'session'|'storage'} SipaState.Level
 */
/**
 * SipaEnv
 *
 * Tool class with environment dependent methods
 */
class SipaEnv {
    /**
     * Get the current version of your app.
     *
     * The returned value within this method will automatically be
     * updated from your package.json at every release build cycle.
     *
     * @example
     *
     * SipaEnv.version()
     * // => '1.0.0'
     *
     * @returns {string}
     */
    static version() {
        const obj = {
            "version": "0.0.1", "unique_id": "SipaEnv.version.selector"
        }
        return obj.version;
    }

    /**
     * Get the current name of your app.
     *
     * The returned value within this method will automatically be
     * updated from your package.json at every release build cycle.
     *
     * @example
     *
     * SipaEnv.name()
     * // => 'My App'
     *
     * @returns {string}
     */
    static name() {
        const obj = {
            "name": "Name", "unique_id": "SipaEnv.name.selector"
        }
        return obj.name;
    }



    /**
     * Get the current description of your app.
     *
     * The returned value within this method will automatically be
     * updated from your package.json at every release build cycle.
     *
     * @example
     *
     * SipaEnv.description()
     * // => 'This is my app'
     *
     * @returns {string}
     */
    static description() {
        const obj = {
            "description": "Description of my app", "unique_id": "SipaEnv.description.selector"
        }
        return obj.description;
    }

    /**
     * Check if Sipa is running at localhost.
     *
     * The address can be either 'localhost' or '127.0.0.1'.
     *
     * @example
     *
     * // running local at localhost
     * SipaEnv.isRunningLocalHost()
     * // => true
     *
     * // running online at example.com
     * SipaEnv.isRunningLocalHost()
     * // => false
     *
     * @returns {boolean} true if localhost, otherwise false
     * @deprecated use SipaEnv.isLocalhost() instead
     */
    static isRunningLocalHost() {
        const self = SipaEnv;
        return self.isLocalhost();
    }

    /**
     * Check if the given URL is a localhost URL.
     * If no URL is given, the current URL will be used.
     *
     * @example
     *
     * // check a specific URL
     * SipaEnv.isLocalhost('http://localhost:8000') // => true
     * SipaEnv.isLocalhost('http://127.0.0.1/path') // => true
     * SipaEnv.isLocalhost('http://example.com') // => false
     * SipaEnv.isLocalhost('http://mysite.local') // => false
     *
     * // check the current URL
     * // running local at localhost
     * SipaEnv.isLocalhost() // => true
     * // running online at example.com
     * SipaEnv.isLocalhost() // => false
     *
     * @param url
     * @return {boolean}
     */
    static isLocalhost(url = null) {
        const self = SipaEnv;
        if(!url) {
            url = SipaUrl.getUrl();
        }
        const host = SipaUrl.getHostNameOfUrl(url);
        return host.indexOf('localhost') !== -1 || host.indexOf('127.0.0.1') !== -1;
    }

    /**
     * Check if debug mode is enabled.
     *
     * The debug mode can be enabled, by adding a query parameter 'debug=true' into your URL.
     *
     * @example
     *
     * // running with debug mode enabled
     * // http://localhost:8000/?debug=true
     * SipaEnv.isDebugMode()
     * // => true
     *
     * // running with debug mode disabled
     * // http://localhost:8000/
     * SipaEnv.isDebugMode()
     * // => false
     *
     * @returns {boolean} true if enabled, otherwise false
     */
    static isDebugMode() {
        return !!SipaUrl.getParams().debug && SipaUrl.getParams().debug !== 'false';
    }

    /**
     * Debug output on console if debug mode is enabled.
     *
     * The debug mode can be enabled, by adding a query parameter 'debug=true' into your URL.
     *
     * @example
     *
     * // running with debug mode enabled
     * // http://localhost:8000/?debug=true
     * SipaEnv.debugLog("This is a debug message");
     * // => "This is a debug message" on console
     *
     * // running with debug mode disabled
     * // http://localhost:8000/
     * SipaEnv.debugLog("This is a debug message");
     * // => no output on console
     *
     * @param {string|any} text
     */
    static debugLog(text) {
        const self = SipaEnv;
        if(self.isDebugMode()) {
            console.warn(text);
        }
    }
}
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





/**
 * SipaHelper
 *
 * Tool helper class with common helper methods
 */
class SipaHelper {
    /**
     * Merge default options (source) with custom options (addition)
     *
     * Works only fine with one level depth, don't merge nested (Object) options, as references are copied then!
     *
     * @example
     * SipaHelper.mergeOptions({ a: 1, b: "two"},{b: "TWO", c: null });
     * // => { a: 1, b: "TWO", c: null }
     *
     * @param {Object} source
     * @param {Object} addition
     * @returns {Object} merged object
     */
    static mergeOptions(source, addition) {
        const self = SipaHelper;
        self.validateParams([
            {param_name: 'source', param_value: source, expected_type: 'Object'},
            {param_name: 'addition', param_value: addition, expected_type: 'Object'},
        ]);
        const merged = Object.assign({}, source);
        return Object.assign(merged, addition);
    }

    /**
     * Check if given value is an array (slice) of size 1 and contains type empty
     *
     * @example
     * let arr = ["one"];
     * delete arr[1]:
     * arr;
     * // => [empty]
     * SipaHelper.isArrayContainingEmptyValue(arr);
     * // => true
     *
     * @param {any} value
     * @returns {boolean} true if a array of size 1 and contains empty => [empty], if size is 1 and not of type empty then false
     * @throws {Error} if array is not of size 1
     */
    static isArrayContainingEmptyValue(value) {
        const self = SipaHelper;
        if(Typifier.isArray(value) && value.length === 1) {
            if(Object.entries(value).length === 0) {
                return true;
            } else {
                return false;
            }
        } else {
            throw new Error()
        }
    }

    /**
     * Check the given parameter to be of the expected type.
     * If it is not valid, throw an exception.
     *
     * @example
     * function Example(param_one, other_param) {
     *     SipaHelper.validateParams([
     *         {param_name: 'param_one', param_value: param_one, expected_type: 'Object'},
     *         {param_name: 'other_param', param_value: other_param, expected_type: 'boolean'},
     *     ]);
     * }
     * Example("one",true);
     * // => Invalid parameter 'param_one' given. Expected type 'Object' but got type 'string'!`
     *
     * @param {Array<SipaParamValidation>} params
     * @throws {Error} throws an error if given parameter is not valid.
     */
    static validateParams(params = []) {
        const self = SipaHelper;
        if (Typifier.getType(params) !== 'Array') {
            self.throwParamError('params', params, 'Array');
        } else {
            params.forEach((elem) => {
                if (Typifier.getType(elem.param_value) !== elem.expected_type) {
                    self.throwParamError(elem.param_name, elem.param_value, elem.expected_type);
                }
            });
        }
    }

    /**
     * Throw an exception for invalid parameter
     *
     * @example
     * SipaHelper.throwParamError('param_one', "one", 'Object');
     * // => Invalid parameter 'param_one' given. Expected type 'Object' but got type 'string'!
     *
     * @param {string} param_name
     * @param {any} param
     * @param {string} expected_type e.g. 'Object', 'string, 'Array', 'number', ...
     * @throws {Error} always throws an error
     */
    static throwParamError(param_name, param, expected_type) {
        throw `Invalid parameter '${param_name}' given. Expected type '${expected_type}' but got type '${Typifier.getType(param)}'!`;
    }

    /**
     * Cut leading characters (string) from given text.
     *
     * @example
     *  .cutLeadingCharacters('/some/path/is/that','/')
     *  // => 'some/path/is/that'
     *
     * @param {string} text to cut
     * @param {string} leading_characters to cut from text
     * @returns {string}
     * @throws {Error} when text or leading_characters are not strings
     */
    static cutLeadingCharacters(text, leading_characters) {
        const self = SipaHelper;
        self.validateParams([
            {param_name: 'text', param_value: text, expected_type: 'string'},
            {param_name: 'leading_characters', param_value: leading_characters, expected_type: 'string'},
        ]);
        if (text.startsWith(leading_characters)) {
            return text.substr(leading_characters.length);
        } else {
            return text;
        }
    }

    /**
     * Cut trailing characters (string) from given text.
     *
     * @example
     *  .cutLeadingCharacters('/some/path/file.ext','.ext')
     *  // => 'some/path/file'
     *
     * @param {string} text to cut
     * @param {string} trailing_characters to cut from text
     * @returns {string}
     * @throws {Error} when text or trailing_characters are not strings
     */
    static cutTrailingCharacters(text, trailing_characters) {
        const self = SipaHelper;
        self.validateParams([
            {param_name: 'text', param_value: text, expected_type: 'string'},
            {param_name: 'trailing_characters', param_value: trailing_characters, expected_type: 'string'},
        ]);
        if (text.endsWith(trailing_characters)) {
            return text.substr(0, text.lastIndexOf(trailing_characters));
        } else {
            return text;
        }
    }

    /**
     * Transform the given string into its constant representation.
     *
     * If the representation does not exist, an exception is thrown.
     *
     * @example
     * class Foo {
     *     static function bar() { console.log("foobar"); }
     * }
     *
     * SipaHelper.constantizeString("Foo").bar();
     * // => foobar
     *
     * @param {string} constant
     * @returns {*}
     * @throws {Error} when constant does not exist or name is invalid
     */
    static constantizeString(constant) {
        const self = SipaHelper;
        if (!self._constant_cache[constant]) {
            // check for valid constant name
            if (constant.match(/^[a-zA-Z0-9_.]+$/)) {
                try {
                    self._constant_cache[constant] = eval(constant);
                } catch(e) {
                    throw new Error(`Constant '${constant}' is not defined`);
                }
            } else {
                throw new Error(`Invalid constant '${constant}'`);
            }
        }
        return self._constant_cache[constant];
    }
}

/**
 * @type {Object.<string, any>}
 * @private
 */
SipaHelper._constant_cache = {};

/**
 * Custom type definitions for excellent IDE auto complete support
 *
 * @typedef {Object} SipaParamValidation
 * @property {any} param_value
 * @property {string} param_name
 * @property {string} expected_type, e.g. 'Object', 'String, 'Array', ...
 */


/**
 * SipaHooks
 *
 * App hook manager
 */

class SipaHooks {

    /**
     * Set, remove or trigger event 'beforeInitPage'
     *
     * @example
     *
     * SipaHooks.beforeInitPage('on', () => {
     *     console.log("This is run before onInit() of any page is executed!");
     * });
     *
     * @param {SipaHooks.HookType} type
     * @param {function} func function to set or remove, ignored if parameter type is 'trigger'
     * @param {string} page_id
     */
    static beforeInitPage(type, func, page_id) {
        const self = SipaHooks;
        switch (type) {
            case 'on':
                self._addFunction(self._before_init_page_functions, func);
                break;
            case 'off':
                self._removeFunction(self._before_init_page_functions, func);
                break;
            case 'trigger':
                self._triggerFunctions(self._before_init_page_functions, page_id);
                break;
            default:
                throw `Invalid type '${type}'`;
        }
    }


    /**
     * Set, remove or trigger event 'beforeShowPage'.
     *
     * @example
     *
     * SipaHooks.beforeShowPage('on', () => {
     *   console.log("This is run before onShow() of any page is executed!");
     * });
     *
     * @param {SipaHooks.HookType} type
     * @param {function} func function to set or remove, ignored if parameter type is 'trigger'
     * @param {string} page_id
     */
    static beforeShowPage(type, func, page_id) {
        const self = SipaHooks;
        switch (type) {
            case 'on':
                self._addFunction(self._before_show_page_functions, func);
                break;
            case 'off':
                self._removeFunction(self._before_show_page_functions, func);
                break;
            case 'trigger':
                self._triggerFunctions(self._before_show_page_functions, page_id);
                break;
            default:
                throw `Invalid type '${type}'`;
        }
    }

    /**
     * Set, remove or trigger event 'beforeDestroyPage'.
     *
     * @example
     *
     * SipaHooks.beforeDestroyPage('on', () => {
     *     console.log("This is run before onDestroy() of any page is executed!");
     * });
     *
     * @param {SipaHooks.HookType} type
     * @param {function} func function to set or remove, ignored if parameter type is 'trigger'
     * @param {string} page_id
     */
    static beforeDestroyPage(type, func, page_id) {
        const self = SipaHooks;
        switch (type) {
            case 'on':
                self._addFunction(self._before_destroy_page_functions, func);
                break;
            case 'off':
                self._removeFunction(self._before_destroy_page_functions, func);
                break;
            case 'trigger':
                self._triggerFunctions(self._before_destroy_page_functions, page_id);
                break;
            default:
                throw `Invalid type '${type}'`;
        }
    }

    /**
     * Set, remove or trigger event 'beforeInitLayout'.
     *
     * @example
     *
     * SipaHooks.beforeInitLayout('on', () => {
     *     console.log("This is run before onInit() of any layout is executed!");
     * });
     *
     * @param {SipaHooks.HookType} type
     * @param {function} func function to set or remove, ignored if parameter type is 'trigger'
     * @param {string} layout_id
     */
    static beforeInitLayout(type, func, layout_id) {
        const self = SipaHooks;
        switch (type) {
            case 'on':
                self._addFunction(self._before_init_layout_functions, func);
                break;
            case 'off':
                self._removeFunction(self._before_init_layout_functions, func);
                break;
            case 'trigger':
                self._triggerFunctions(self._before_init_layout_functions, layout_id);
                break;
            default:
                throw `Invalid type '${type}'`;
        }
    }

    /**
     * Set, remove or trigger event 'beforeDestroyLayout'.
     *
     * @example
     *
     * SipaHooks.beforeDestroyLayout('on', () => {
     *     console.log("This is run before onDestroy() of any layout is executed!");
     * });
     *
     * @param {SipaHooks.HookType} type
     * @param {function} func function to set or remove, ignored if parameter type is 'trigger'
     * @param {string} layout_id
     */
    static beforeDestroyLayout(type, func, layout_id) {
        const self = SipaHooks;
        switch (type) {
            case 'on':
                self._addFunction(self._before_destroy_layout_functions, func);
                break;
            case 'off':
                self._removeFunction(self._before_destroy_layout_functions, func);
                break;
            case 'trigger':
                self._triggerFunctions(self._before_destroy_layout_functions, layout_id);
                break;
            default:
                throw `Invalid type '${type}'`;
        }
    }

    // ------------ reset ------------

    /**
     * Reset all hooks
     */
    static reset() {
        const self = SipaHooks;
        self._before_init_page_functions = [];
        self._before_show_page_functions = [];
        self._before_destroy_page_functions = [];
        self._before_init_layout_functions = [];
        self._before_destroy_layout_functions = [];
    }

    // ------------ helpers ------------

    static _addFunction(array, func) {
        // register only if not already set
        if (array.indexOf(func) === -1) {
            array.push(func);
        }
    }

    static _removeFunction(array, func) {
        if (typeof func === 'function') {
            let index = array.indexOf(func);
            if (index !== -1) {
                delete array[index];
            }
        }
    }

    static _triggerFunctions(array, element_id) {
        array.forEach((fun) => {
            if (typeof fun === 'function') {
                fun(element_id);
            }
        });
    }
}

SipaHooks._before_init_page_functions = [];
SipaHooks._before_show_page_functions = [];
SipaHooks._before_destroy_page_functions = [];
SipaHooks._before_init_layout_functions = [];
SipaHooks._before_destroy_layout_functions = [];


/**
 * @typedef {'on'|'off'|'trigger'} SipaHooks.HookType
 */
/**
 * SipaOnsenHooks
 *
 * @deprecated Use {@link SipaIonicHooks} instead.
 *
 * App hook manager extending SipaHooks with additional hooks for OnsenUI (mobile).
 */

class SipaOnsenHooks extends SipaHooks {

    /**
     * Set, remove or trigger event 'beforeShowPage'.
     *
     * @example
     *
     * SipaOnsenHooks.beforeShowPage('on', () => {
     *   console.log("This is run before onShow() of any page is executed!");
     * });
     *
     * @param {SipaHooks.HookType} type
     * @param {function} func function to set or remove, ignored if parameter type is 'trigger'
     * @param {string} page_id
     */
    static beforeShowPage(type, func, page_id) {
        const self = SipaOnsenHooks;
        switch (type) {
            case 'on':
                self._addFunction(self._before_show_page_functions, func);
                break;
            case 'off':
                self._removeFunction(self._before_show_page_functions, func);
                break;
            case 'trigger':
                self._triggerFunctions(self._before_show_page_functions, page_id);
                break;
            default:
                throw `Invalid type '${type}'`;
        }
    }

    /**
     * Set, remove or trigger event 'beforeHidePage'.
     *
     * @example
     *
     * SipaOnsenHooks.beforeHidePage('on', () => {
     *  console.log("This is run before onHide() of any page is executed!");
     * });
     *
     * @param {SipaHooks.HookType} type
     * @param {function} func function to set or remove, ignored if parameter type is 'trigger'
     * @param {string} page_id
     */
    static beforeHidePage(type, func, page_id) {
        const self = SipaOnsenHooks;
        switch (type) {
            case 'on':
                self._addFunction(self._before_hide_page_functions, func);
                break;
            case 'off':
                self._removeFunction(self._before_hide_page_functions, func);
                break;
            case 'trigger':
                self._triggerFunctions(self._before_hide_page_functions, page_id);
                break;
            default:
                throw `Invalid type '${type}'`;
        }
    }

    // ------------ reset ------------

    static reset() {
        const self = SipaOnsenHooks;
        self._before_hide_page_functions = [];
        super.reset();
    }

    // ------------ helpers ------------

}

SipaOnsenHooks._before_hide_page_functions = [];
/**
 * SipaIonicHooks
 *
 * App hook manager extending SipaHooks with additional hooks for Ionic Framework (mobile).
 */
class SipaIonicHooks extends SipaHooks {

    /**
     * Set, remove or trigger event 'beforeHidePage'.
     *
     * @example
     *
     * SipaIonicHooks.beforeHidePage('on', (page_id) => {
     *   console.log("This is run before onHide() of page", page_id, "is executed!");
     * });
     *
     * @param {SipaHooks.HookType} type
     * @param {function} func function to set or remove, ignored if parameter type is 'trigger'
     * @param {string} page_id
     */
    static beforeHidePage(type, func, page_id) {
        const self = SipaIonicHooks;
        switch (type) {
            case 'on':
                self._addFunction(self._before_hide_page_functions, func);
                break;
            case 'off':
                self._removeFunction(self._before_hide_page_functions, func);
                break;
            case 'trigger':
                self._triggerFunctions(self._before_hide_page_functions, page_id);
                break;
            default:
                throw `Invalid type '${type}'`;
        }
    }

    // ------------ reset ------------

    /**
     * Reset all Ionic and base hooks.
     */
    static reset() {
        const self = SipaIonicHooks;
        self._before_hide_page_functions = [];
        super.reset();
    }
}

SipaIonicHooks._before_hide_page_functions = [];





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





/**
 * SipaTest
 *
 * Helper class for testing with Sipa
 */
class SipaTest {
    /**
        Run this before running tests. Usually this should be called in your `beforeAll()` method of your test.

        It will prepare the Sipa environment for testing.

        For example, it will:
        - SipaComponent: disable performance optimized render limits per period, to ensure instant renderings for instant test runs
     */
    static enableTestingMode() {
        const self = SipaTest;
        self._is_testing_mode = true;
    }

    /**
        Disable testing mode.
    */
    static disableTestingMode() {
        const self = SipaTest;
        self._is_testing_mode = false;
    }

    /**
     *  Check if testing mode is enabled.
     *
     * @return {boolean}
     */
    static isTestingMode() {
        const self = SipaTest;
        return self._is_testing_mode;
    }

    /**
     * Reset all Sipa states to initial state.
     */
    static reset() {
        const self = SipaTest;
        self._is_testing_mode = false;
    }
}

/**
 * @type {boolean}
 * @private
 */
SipaTest._is_testing_mode = false;


/**
 * SipaOnsenPage
 *
 * @deprecated Use {@link SipaIonicPage} instead.
 *
 * Tool class with page loader with included router for OnsenUI (mobile).
 */
class SipaOnsenPage {
    /**
     * Load given page by page_id
     *
     * @example
     *
     * SipaOnsenPage.load('home', {
     *   reset: true,
     *   params: { user_id: 123 },
     *   anchor: 'section2',
     *   keep_params: false,
     *   keep_anchor: false,
     *   fade_effect: true,
     *   onsen: { animation: 'fade' },
     *   success: (data, text, response) => {
     *     console.log("Page loaded successfully");
     *   },
     *   error: (response, text, data) => {
     *     console.error("Error loading page");
     *   }
     * });
     *
     * @param {string} page_id to load
     * @param {Object} options
     * @param {boolean} options.reset=false reset page to given page
     * @param {boolean} options.replace=false replace current page with given page. If reset=true is set, this option will be ignored
     * @param {boolean} options.push=false stack given page over current page, independent if it exists already. If reset=true or replace=true is set, this option will be ignored
     * @param {SipaOnsenPage.OnsenOptions} options.onsen options passed to original OnsenUI bringPageTop / pushPage / replacePage / resetPage
     * @param {boolean} options.init_history_tree=false force to load history tree, default false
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
        return new Promise((resolve, reject) => {
            const self = SipaOnsenPage;
            self._connectOnsenHooks();
            SipaHelper.validateParams([
                {param_name: 'page_id', param_value: page_id, expected_type: 'string'},
                {param_name: 'options', param_value: options, expected_type: 'Object'},
            ]);
            const default_options = {
                layout_id: self.config.default_layout,
                fade_effect: true,
                keep_anchor: Typifier.isBoolean(self.config.keep_anchor) ? self.config.keep_anchor : false,
                keep_params: Typifier.isBoolean(self.config.keep_params) ? self.config.keep_params : true,
            }
            options = SipaHelper.mergeOptions(default_options, options);
            if (!options.anchor && SipaUrl.getAnchorOfUrl(page_id)) {
                options.anchor = SipaUrl.getAnchorOfUrl(page_id);
            } else if (!options.anchor && !options.keep_anchor && !SipaUrl.getAnchorOfUrl(page_id) && !self._is_first_load) {
                SipaUrl.removeAnchor();
            }
            if (!options.params && Object.keys(SipaUrl.getParamsOfUrl(page_id)).length > 0) {
                if (options.keep_params) {
                    options.params = SipaHelper.mergeOptions(SipaUrl.getParams(), SipaUrl.getParamsOfUrl(page_id));
                } else {
                    options.params = SipaUrl.getParamsOfUrl(page_id);
                }
            }
            if (!options.keep_params && !self._is_first_load) {
                SipaUrl.removeParams(Object.keys(SipaUrl.getParams()));
            }
            page_id = self.extractIdOfTemplate(page_id, {type: 'page'});
            const last_page_id = self.currentPageId();
            const layout_id = self.extractIdOfTemplate(options.layout_id, {type: 'layout'});
            const page_path = self._makeFullPath(page_id, {type: 'page'});
            const j_body = $('body');
            j_body.attr('data-page-id', page_id);
            self.loadLayout(layout_id, {
                success: (data, text, response) => {
                    $.ajax({
                        url: page_path,
                        method: 'GET',
                        dataType: 'html',
                        cache: !!self.config.cache_page_layout_requests,
                        success: (data, text, response) => {
                            self._is_first_load = false;
                            const navi = self.getOnsenNavigator();
                            self._current_page = {page_id: page_id, last_page_id: last_page_id, options: options};
                            let current_page_history = _.merge(_.cloneDeep(self._current_page), {params: _.merge(_.merge(SipaUrl.getParams(), {page: self._current_page.page_id}))});
                            current_page_history.anchor = SipaUrl.getAnchor();
                            if (options && options.params) {
                                current_page_history.params = _.merge(current_page_history.params, options.params);
                            }
                            const afterFunction = () => {
                                // get first without data-page-id
                                self._getPageStack().eachWithIndex((page, i) => {
                                    if(!page.getAttribute('data-page-id')) {
                                        page.setAttribute('data-page-id', page_id);
                                        return false;
                                    }
                                });
                                if (options && options.init_history_tree) {
                                    self._history_tree_loaded = false;
                                }
                                self._initStatusBarMock();
                                resolve(page_id);
                            };
                            if (options && options.reset) {
                                self._page_stack_history = [current_page_history];
                                navi.resetToPage(self._makeFullPath(page_id), options.onsen).then(() => {
                                    afterFunction();
                                });
                            } else if (options && options.replace) {
                                self._page_stack_history[self._page_stack_history.length - 1] = current_page_history;
                                navi.replacePage(self._makeFullPath(page_id), options.onsen).then(() => {
                                    afterFunction();
                                });
                            } else if (options && options.push) {
                                self._page_stack_history.push(current_page_history);
                                navi.pushPage(self._makeFullPath(page_id), options.onsen).then(() => {
                                    afterFunction();
                                });
                            } else {
                                if (page_id !== last_page_id) {
                                    self._page_stack_history.push(current_page_history);
                                }
                                SipaUrl.setParams(current_page_history.params); // if page is already loaded, we need to restore params
                                navi.bringPageTop(self._makeFullPath(page_id), options.onsen).then(() => {
                                    afterFunction();
                                });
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
                            reject(page_id);
                        }
                    });
                }
            });
        });
    }

    /**
     * Get the OnsenUI navigator element.
     *
     * @returns {Element}
     */
    static getOnsenNavigator() {
        const self = SipaOnsenPage;
        return document.querySelector(self.page_container_css_selector);
    }

    /**
     * Get the id only of the given template.
     *
     * @example
     *
     * SipaOnsenPage.extractIdOfTemplate('views/pages/test/test.html');
     * // => 'test'
     *
     * SipaOnsenPage.extractIdOfTemplate('views/pages/group/children.html');
     * // => 'group/children'
     *
     * @param {string} template id or path of page or layout
     * @param {Object} options
     * @param {SipaPage.PageType} options.type='page'
     * @returns {string} absolute path
     */
    static extractIdOfTemplate(template, options = {}) {
        const self = SipaOnsenPage;
        return SipaPage.extractIdOfTemplate(template, options);
    }

    /**
     * Get the class name of the given template.
     *
     * @example
     *
     * SipaOnsenPage.getClassNameOfTemplate('views/pages/test/test.html');
     * // => 'TestPage'
     *
     * SipaOnsenPage.getClassNameOfTemplate('views/pages/group/children/children.html');
     * // => 'GroupChildrenPage'
     *
     * SipaOnsenPage.getClassNameOfTemplate('views/layouts/main/main.html', {type: 'layout'});
     * // => 'MainLayout'
     *
     * @param {string} template id or path of page or layout
     * @param {Object} options
     * @param {SipaPage.PageType} options.type='page'
     * @returns {string} class name
     */
    static getClassNameOfTemplate(template, options = {}) {
        const self = SipaOnsenPage;
        return SipaPage.getClassNameOfTemplate(template, options);
    }

    /**
     * Get the options of the given type.
     *
     * @example
     *
     * SipaOnsenPage.typeOptions('page');
     * // => { prefix: 'views/pages/', file_ext: '.html' }
     *
     * SipaOnsenPage.typeOptions('layout');
     * // => { prefix: 'views/layouts/', file_ext: '.html' }
     *
     * @param {SipaPage.PageType} type
     * @returns {TypeOptionsType} type options
     */
    static typeOptions(type) {
        return SipaPage.typeOptions(type);
    }

    /**
     * Get page id of current loaded page.
     *
     * If no page is loaded, return undefined.
     *
     * @example
     *
     * // page 'HomePage' is loaded
     * SipaOnsenPage.currentPageId();
     * // => 'home'
     *
     * @returns {string|undefined} page id
     */
    static currentPageId() {
        const self = SipaOnsenPage;
        const path = self.getOnsenNavigator()?.topPage?._meta?.PageLoader?.page;
        if (path) {
            return self.extractIdOfTemplate(path);
        } else {
            const page_stack = self.getOnsenNavigator()?.querySelectorAll("ons-page");
            if(page_stack?.length > 0) {
                const id = [...page_stack].getLast()?.getAttribute("data-page-id");
                return id;
            }
        }
    }

    /**
     * Get current page class.
     *
     * If no page is loaded, return undefined.
     *
     * @example
     *
     * // page with id 'home' is loaded
     * SipaOnsenPage.currentPageClass();
     * // => HomePage
     *
     * @return {SipaBasicView|undefined}
     */
    static currentPageClass() {
        const self = SipaPage;
        return SipaHelper.constantizeString(SipaOnsenPage.getClassNameOfTemplate(SipaOnsenPage.currentPageId()));
    }

    /**
     * Get layout id of current loaded layout.
     *
     * @example
     *
     * // layout 'DefaultLayout' is loaded
     * SipaOnsenPage.currentLayoutId();
     * // => 'default-layout'
     *
     * @returns {string}
     */
    static currentLayoutId() {
        return $('body').attr('data-layout-id');
    }

    /**
     * Load the given layout.
     *
     * @param {string} layout_id to load
     * @param {Object} options
     * @param {boolean} options.fade_effect=true fade effect on layout change
     * @param {boolean} options.keep_page=false keep the loaded page, but change the layout only
     */
    static loadLayout(layout_id, options = {}) {
        const self = SipaOnsenPage;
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
        if (last_layout_id === layout_id) {
            if (typeof options.success === 'function') {
                options.success();
            }
            if (typeof options.always === 'function') {
                options.always();
            }
        } else {
            j_body.attr('data-layout-id', layout_id);
            /**
             * @param {'success'|'always'} type
             */
            const after_loaded_function = (data, text, response, type) => {
                if (last_layout_id) {
                    SipaOnsenHooks.beforeDestroyLayout('trigger', null, last_layout_id);
                    self.callMethodOfLayout(last_layout_id, 'onDestroy', [{next_layout_id: layout_id}]);
                }
                j_body.hide();
                if(self.config.preserve_script_link_tags) {
                    j_body.children().not('script, link').remove();
                    j_body.prepend(data);
                } else {
                    j_body.html(data);
                }
                SipaOnsenHooks.beforeInitLayout('trigger', null, layout_id);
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
    }

    /**
     * Call the given method of the given page with given (optional) parameters.
     *
     * @example
     *
     * SipaOnsenPage.callMethodOfPage('home', 'myCustomMethod', [param1, param2]);
     *
     * @param {string} page_id
     * @param {string} method_name
     * @param {Array} parameters
     */
    static callMethodOfPage(page_id, method_name, parameters = []) {
        const self = SipaOnsenPage;
        return SipaPage.callMethodOfPage(page_id, method_name, parameters);
    }

    /**
     * Call the given method of the given layout with given (optional) parameters.
     *
     * @example
     *
     * SipaOnsenPage.callMethodOfLayout('default-layout', 'myCustomMethod', [param1, param2]);
     *
     * @param {string} layout_id
     * @param {string} method_name
     * @param {Array} parameters
     */
    static callMethodOfLayout(layout_id, method_name, parameters = []) {
        const self = SipaOnsenPage;
        return SipaPage.callMethodOfPage(layout_id, method_name, parameters);
    }

    /**
     * Set the configuration of pages and layouts.
     *
     * @example
     *   SipaOnsenPage.setConfig({
     *       // default layout for all pages
     *       default_layout: 'default',
     *       // specific layouts for some pages { <page-name>: <layout-name> }
     *       default_layouts: {
     *           // overwrites the layout for the page 'login-page' with layout 'mini-dialog'
     *           'login-page': 'mini-dialog'
     *       }
     *   });
     *
     * @param {Object} config
     * @param {string} config.default_layout
     * @param {Object} config.default_layouts
     */
    static setConfig(config) {
        const self = SipaOnsenPage;
        SipaHelper.validateParams([
            {param_name: 'config', param_value: config, expected_type: 'Object'},
        ]);
        self.config = config;
        if (typeof SipaBasicView !== 'undefined') {
            SipaBasicView._active_navigator = self;
        }
    }

    static isInitialized() {
        const self = SipaOnsenPage;
        return self.config !== null;
    }

    /**
     * Pop the current page from the stack.
     *
     * @example
     *
     * SipaOnsenPage.load("home");
     * // some user interaction later
     *
     * SipaOnsenPage.load("details");
     * // some user interaction later
     *
     * SipaOnsenPage.popPage();
     * // now back to 'home'
     *
     * @param {Object} options
     * @param {SipaOnsenPage.OnsenOptions} options.onsen options passed to original OnsenUI popPage
     * @returns {Promise}
     */
    static popPage(options = {}) {
        const self = SipaOnsenPage;
        options ??= {};
        if (self._page_stack_history.length > 1) {
            const last_page_history = self._page_stack_history.pop();
        }
        if (!self.config.keep_params) {
            SipaUrl.removeParams(Object.keys(SipaUrl.getParams()));
        }
        const current_page_history = self._page_stack_history[self._page_stack_history.length - 1];
        if (current_page_history) {
            SipaUrl.setParams(current_page_history.params);
            if(self.config.keep_anchor && current_page_history.anchor) {
                SipaUrl.setAnchor(current_page_history.anchor);
            } else if(!self.config.keep_anchor) {
                SipaUrl.removeAnchor();
            }
        }
        return self.getOnsenNavigator().popPage(options.onsen);
    }

    /**
     * Add a status bar mock to the app at the top.
     *
     * @example
     *
     * SipaOnsenPage.addStatusBarMock();
     *
     */
    static addStatusBarMock() {
        const self = SipaOnsenPage;
        if (!document.querySelector('div.ons-status-bar-mock') && document.querySelector('body')) {
            document.querySelector('body').prepend(new DOMParser().parseFromString(`<div class="ons-status-bar-mock ios"><div>No SIM <i class="fa fa-wifi"></i></div><div>12:28 PM</div><div>80% <i class="fa fa-battery-three-quarters"></i></div></div>`, "text/html").body.childNodes[0]);
            [...document.querySelectorAll('ons-navigator ons-page')].eachWithIndex((el, i) => {
                el.setAttribute("status-bar-fill", "");
            })
        }
        self._status_bar_mock_enabled = true;
    }

    /**
     * Remove status bar mock of the app at the top if available.
     *
     * @example
     *
     * SipaOnsenPage.removeStatusBarMock();
     */
    static removeStatusBarMock() {
        if (document.querySelector('div.ons-status-bar-mock')) {
            document.querySelector('div.ons-status-bar-mock').remove();
            [...document.querySelectorAll('ons-navigator ons-page')].eachWithIndex((el, i) => {
                el.removeAttribute("status-bar-fill");
            })
        }
        self._status_bar_mock_enabled = false;
    }

    /**
     * Initialize status bar mock - do NOT run before first page is loaded!
     */
    static _initStatusBarMock() {
        const self = SipaOnsenPage;
        if (!self._status_bar_mock_initialized) {
            if (self._status_bar_mock_enabled) {
                self.addStatusBarMock();
            } else {
                self.removeStatusBarMock();
            }
        }
    }

    /**
     * Get the current page stack of ons-navigator.
     *
     * @return {Array<Element>}
     *
     * @private
     */
    static _getPageStack() {
        return [...document.querySelectorAll('ons-navigator ons-page')];
    }

    /**
     * Ensure full path of given template.
     *
     * @example
     *
     * SipaOnsenPage._makeFullPath('home');
     * // => 'views/pages/home/home.html'
     *
     * @param {string} template id or path of page or layout
     * @param {Object} options
     * @param {SipaPage.PageType} options.type='page'
     * @returns {string} absolute path
     * @private
     */
    static _makeFullPath(template, options = {}) {        const self = SipaOnsenPage;
        return SipaPage._makeFullPath(template, options);
    }

    /**
     * Connect OnsenUI page events with SipaOnsenPage methods.
     *
     * This method is called automatically on first page load.
     *
     * @private
     */
    static _connectOnsenHooks() {
        const self = SipaOnsenPage;
        if (!self._onsen_hooks_connected) {
            document.addEventListener('init', function (event) {
                if (self._is_loading_history_tree || self._getPageStack().length === 0) {
                    return;
                }
                const meta_page = event.target?._meta?.PageLoader?.page;
                const page_id = (meta_page ? self.extractIdOfTemplate(meta_page) : event.target.getAttribute("data-page-id")) || self._current_page.page_id;
                let last_page_id = null;
                if(event.target._meta?.PageLoader?.parent?.pages?.length > 1) {
                    last_page_id = self.extractIdOfTemplate(event.target._meta.PageLoader.parent.pages[event.target._meta.PageLoader.parent.pages.length-2]._meta.PageLoader.page);
                } else if (self._current_page.last_page_id) {
                    last_page_id = self._current_page.last_page_id;
                }
                const options = self._current_page.options;
                if (options.params) {
                    SipaUrl.setParams(options.params);
                }
                if (options.remove_params) {
                    SipaUrl.removeParams(options.remove_params);
                }
                self._initPage(page_id, last_page_id, undefined, undefined, event.target);
                if (Typifier.isFunction(options.success)) {
                    options.success(data, text, response);
                }
                if (Typifier.isFunction(options.always)) {
                    options.always(data, text, response);
                }
            }, false);

            document.addEventListener('hide', function (event) {
                const page_id = event.target.getAttribute('data-page-id');
                self._historyPageInit();
                const next_page_id = self._getPageStack()[self._getPageStack().length - 2];
                if (page_id) {
                    SipaOnsenHooks.beforeHidePage("trigger", null, page_id);
                    self.callMethodOfPage(page_id, 'onHide', [{next_page_id: next_page_id}]);
                }
            }, false);

            document.addEventListener('postpop', function (event) {
                const page_id = event.target.getAttribute('data-page-id');
            }, false);

            document.addEventListener('prepop', function (event) {
                const page_id = event.target.getAttribute('data-page-id');
            }, false);

            document.addEventListener('destroy', function (event) {
                const last_page_id = event.target.getAttribute('data-page-id');
                const next_page_id = self._getPageStack()[self._getPageStack().length - 2];
                if (last_page_id) {
                    SipaOnsenHooks.beforeDestroyPage('trigger', null, last_page_id);
                    self.callMethodOfPage(last_page_id, 'onDestroy', [{next_page_id: next_page_id}]);
                }
            }, false);

            document.addEventListener('show', function (event) {
                const page_id = event.target.getAttribute('data-page-id');
                const j_body = $('body');
                // check if it is NOT a tabbar child
                if($(event.target).parents("ons-tabbar").length === 0) {
                    j_body.attr('data-page-id', page_id);
                } else {
                    SipaUrl.setParam('page_tab', page_id);
                }
                if (self._getPageStack().length > 0) {
                    self._initHistoryTree();
                } else {
                    // layout show
                }
                if (page_id) {
                    SipaOnsenHooks.beforeShowPage("trigger", null, page_id);
                    self.callMethodOfPage(page_id, 'onShow');
                }
            }, false);
            self._onsen_hooks_connected = true;
        }
    }

    /**
     * On first load, initialize the history tree if configured.
     *
     * This will load pages into the stack, so that the user can navigate back,
     * for example if you landed on a details page from an external link.
     *
     * @param {boolean} force
     * @private
     */
    static _initHistoryTree(force = false) {
        const self = SipaOnsenPage;
        if (!self._history_tree_loaded || force) {
            self._is_loading_history_tree = true;
            self._history_tree_loaded = true;
            const page_id_param = SipaUrl.getParams().page;
            if (page_id_param) {
                const last_tree_elements = SipaOnsenPage.config.history_trees.map((el) => {
                    return el.getLast();
                });
                if (last_tree_elements.indexOf(page_id_param) !== -1) {
                    const history_tree = self.config.history_trees[last_tree_elements.indexOf(page_id_param)];
                    const without_last_item = _.slice(history_tree, 0, history_tree.length - 1);
                    const history_count = without_last_item.length;
                    without_last_item.reverse().eachWithIndex((page, i) => {
                        const page_id = self.extractIdOfTemplate(page);
                        const page_params = SipaUrl.getParamsOfUrl(page);
                        const page_anchor = SipaUrl.getAnchorOfUrl(page);
                        self._page_stack_history.unshift({
                            page_id: page_id,
                            params: _.merge({page: page_id}, page_params),
                            anchor: page_anchor
                        });
                        self.getOnsenNavigator().insertPage(0, self._makeFullPath(page_id)).then((el) => {
                            el.setAttribute('data-history-tree', 'true');
                            el.setAttribute('data-page-id', page_id);
                            el.setAttribute('data-page-parameters', JSON.stringify(page_params));
                            if (typeof page_anchor !== "undefined") {
                                el.setAttribute('data-page-anchor', page_anchor);
                            }
                            if (self._getPageStack().length === history_count + 1) {
                                self._is_loading_history_tree = false;
                            }
                        });
                    });
                } else {
                    self._is_loading_history_tree = false;
                }
            } else {
                self._is_loading_history_tree = false;
            }
        }
    }

    /**
     * Initialize all ons-back-button elements on the current page if any.
     * Overrides their default behavior to use SipaOnsenPage.popPage()
     *
     * @private
     */
    static _initializeBackButton() {
        const self = SipaOnsenPage;
        const back_buttons = [...document.querySelectorAll('ons-back-button')];
        if (back_buttons && back_buttons.length > 0) {
            back_buttons.eachWithIndex((el, i) => {
                el.onClick = function (event) {
                    event.preventDefault();
                    self.popPage();
                    return;
                };
            });
        }
    }

    /**
     * Check if current page was inserted by history tree.
     * If yes, then run its onInit method and remove its history tree class.
     *
     * This ensures, that the init method of pages is called once when they are displayed first.
     *
     * @private
     */
    static _historyPageInit() {
        const self = SipaOnsenPage;
        const page_stack = self._getPageStack();
        const last_page = page_stack[page_stack.length - 1];
        const new_page = page_stack[page_stack.length - 2];
        if (new_page && new_page.getAttribute('data-history-tree')) {
            const last_page_id = last_page.getAttribute('data-page-id');
            const new_page_id = new_page.getAttribute('data-page-id');
            let new_page_parameters = null;
            if (new_page.getAttribute('data-page-parameters')) {
                new_page_parameters = JSON.parse(new_page.getAttribute('data-page-parameters'));
            }
            let new_page_anchor = new_page.getAttribute('data-page-anchor');
            if (new_page_anchor === null) {
                new_page_anchor = undefined;
            }
            new_page.removeAttribute('data-history-tree');
            self._initPage(new_page_id, last_page_id, new_page_parameters, new_page_anchor, new_page);
            return true;
        }
        return false;
    }

    /**
     * Check if the previous page in the stack is uninitialized and has a history tree attribute.
     *
     * @returns {boolean}
     * @private
     */
    static _hasUninitializedHistoryPage() {
        const self = SipaOnsenPage;
        const page_stack = self._getPageStack();
        const new_page = page_stack[page_stack.length - 2];
        return new_page && new_page.getAttribute('data-history-tree');
    }

    /**
     * Initialize the given page by calling its onInit method and setting url params and anchor.
     *
     * @param {string} page_id
     * @param {string} last_page_id
     * @param {Object} params
     * @param {string} anchor
     * @param {Element} element
     * @private
     */
    static _initPage(page_id, last_page_id, params = {}, anchor, element) {
        const self = SipaOnsenPage;
        if (!params) {
            params = {};
        }
        // change page attribute only if not a tab element
        if($(element).parents("ons-tabbar").length === 0) {
            SipaUrl.setParams(SipaHelper.mergeOptions(params, {page: page_id}));
        }
        if (typeof anchor !== "undefined") {
            SipaUrl.setAnchor(anchor);
        }
        // get first without data-page-id
        self._getPageStack().eachWithIndex((page, i) => {
            if(!page.getAttribute('data-page-id')) {
                page.setAttribute('data-page-id', page_id);
                return false;
            }
        });
        SipaOnsenHooks.beforeInitPage("trigger", null, page_id);
        self.callMethodOfPage(page_id, 'onInit', [{last_page_id: last_page_id}]);
        self._initializeBackButton();
    }

    /**
     * Reset all states
     *
     * Useful for unit testing.
     *
     */
    static reset() {
        $("body").removeAttr('data-page-id');
        $("body").removeAttr('data-layout-id');
    }
}

SipaOnsenPage.page_container_css_selector = 'ons-navigator';

/**
 * @type {SipaOnsenPage.Config}
 */
SipaOnsenPage.config = null;
SipaOnsenPage._onsen_hooks_connected = false;
SipaOnsenPage._history_tree_loaded = false;
SipaOnsenPage._is_first_load = true;
SipaOnsenPage._page_stack_history = [];

/**
 * Custom type definitions for excellent IDE auto complete support
 *
 * @typedef {Object} TypeOptionsType
 * @property {string} prefix
 * @property {string} file_ext
 */

/**
 * @typedef {Object} SipaOnsenPage.Config
 * @param {string} default_layout
 * @param {Object} default_layouts
 *
 */

/**
 * @typedef {Object} SipaOnsenPage.OnsenOptions
 * @param {'slide'|'lift'|'fade'|'none'|'slide-ios'|'lift-ios'|'fade-ios'|'slide-md'|'lift-md'|'fade-md'} animation Animation name. Available animations are "slide", "lift", "fade" and "none". These are platform based animations. For fixed animations, add "-ios" or "-md" suffix to the animation name. E.g. "lift-ios", "lift-md". Defaults values are "slide-ios" and "fade-md".
 * @param {Object} animationOptions Specify the animation’s duration, delay and timing. E.g. {duration: 0.2, delay: 0.4, timing: 'ease-in'}.
 * @param {number} animationOptions.duration
 * @param {number} animationOptions.delay
 * @param {string} animationOptions.timing
 * @param {function} callback Function that is called when the transition has ended.
 * @param {Object} data Custom data that will be stored in the new page element.
 * @param {number} times Number of pages to be popped. Only one animation will be shown. Works only on popPage
 * @param {string} page Only necessary if no page is given.
 * @param {string} pageHTML HTML code that will be computed as a new page. Overwrites page parameter.
 */

// wrap original mock status bar method
if(typeof ons !== 'undefined') {
    ons.mockStatusBar = () => {
        SipaOnsenPage.addStatusBarMock();
    }
}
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



/**
 * SipaUrl
 *
 * Tool class to access and manipulate
 * the current or given URLs
 *
 * All non getter methods return the class itself for chaining.
 *
 * @example
 *
 * SipaUrl.setParam("new","param").setHostName("new-host.com").setAnchor("new-anchor").load();
 *
 */
class SipaUrl {

    //-------------------------------------------------------------------------------------------------
    // Url
    //-------------------------------------------------------------------------------------------------

    /**
     * Get the current URL of the address bar
     *
     * @example
     *
     * SipaUrl.getUrl();
     * // => https://my-website.com/web/?page=abc&param=ok
     *
     * @returns {string}
     */
    static getUrl() {
        return window.location.href;
    }

    /**
     * Get the given url without query parameters and without anchors.
     *
     * @example
     *
     * const url = "https://my-business.com/post?some=stuff&foo=bar#my-anchor";
     * SipaUrl.getUrlWithoutParamsAndAnchor(url);
     * // => https://my-business.com/post
     *
     * @param {string} url
     * @returns {string} url without parameters
     */
    static getUrlWithoutParamsAndAnchor(url) {
        const self = SipaUrl;
        SipaHelper.validateParams([
            {param_value: url, param_name: 'url', expected_type: 'string'}
        ]);
        if (url.indexOf('?') !== -1) {
            return url.substr(0, url.indexOf('?'));
        } else {
            return self.removeAnchorOfUrl(url);
        }
    }

    /**
     * Overwrite the current url with the given url in the address bar,
     * by default without reloading the page, if the hostname did not change.
     *
     * @example
     *
     * // Current URL: https://my-business.com/?some=stuff&foo=bar#my-anchor
     * SipaUrl.setUrl("https://my-business.com/?other=param#new-anchor");
     * // New URL: https://my-business.com/?other=param#new-anchor
     *
     * @param {string} url
     * @param {Object} [options]
     * @param {boolean} [options.force_load=false] if true, the given url will be (re)loaded, default: false
     * @returns {SipaUrl} for chaining
     */
    static setUrl(url, options = {}) {
        const self = SipaUrl;
        options.force_load ??= false;
        SipaHelper.validateParams([
            {param_value: url, param_name: 'url', expected_type: 'string'}
        ]);
        if (options.force_load) {
            window.location.href = url;
        } else {
            try {
                // Check if URLs have the same origin
                const current_origin = new URL(window.location.href).origin;
                const new_origin = new URL(url, window.location.href).origin;

                if (current_origin === new_origin) {
                    window.history.replaceState(window.history.state, '', url);
                } else {
                    // Different origin - fall back to full page load
                    window.location.href = url;
                }
            } catch (e) {
                // If there's any error in origin checking or replaceState, try direct change
                try {
                    window.history.replaceState(window.history.state, '', url);
                } catch (historyError) {
                    // If replaceState fails, fall back to full page load
                    window.location.href = url;
                }
            }
        }
        return self;
    }

    /**
     * Reload the current URL in the address bar.
     *
     * Typically used, when the URL was changed by other URL
     * manipulation methods, that do not reload the page by default.
     *
     * @example
     *
     * // Current URL: https://my-business.com/?some=stuff&foo=bar#my-anchor
     * SipaUrl.setParam("new","param");
     * SipaUrl.setHostName("new-host.com");
     * SipaUrl.setAnchor("new-anchor");
     * SipaUrl.loadCurrentUrl();
     *
     * @returns {SipaUrl} for chaining
     */
    static loadCurrentUrl() {
        const self = SipaUrl;
        self.loadUrl(self.getUrl());
        return self;
    }

    /**
     * Alias for SipaUrl.loadCurrentUrl()
     *
     * @returns {SipaUrl} for chaining
     */
    static load() {
        const self = SipaUrl;
        self.loadCurrentUrl();
        return self;
    }

    /**
     * Load the given URL in the address bar.
     *
     * @example
     *
     * SipaUrl.loadUrl("https://my-business.com/?some=stuff&foo=bar#my-anchor");
     *
     * @param {string} url
     * @returns {SipaUrl} for chaining
     */
    static loadUrl(url) {
        const self = SipaUrl;
        SipaHelper.validateParams([
            {param_value: url, param_name: 'url', expected_type: 'string'}
        ]);
        window.location.href = url;
        return self;
    }

    //-------------------------------------------------------------------------------------------------
    // Protocol
    //-------------------------------------------------------------------------------------------------

    /**
     * Get the protocol of the current url (without colon)
     *
     * @example
     *
     * // URL: https://my-business.com/some-param
     * SipaUrl.getProtocol();
     * // => 'https'
     *
     * // URL: http://my-insecure-business.com/other-param
     * SipaUrl.getProtocol();
     * // => 'http'
     *
     * @returns {string}
     */
    static getProtocol() {
        return window.location.protocol.replace(':', '');
    }

    /**
     * Set the protocol of the current url without reloading the page.
     *
     * @example
     *
     * // URL: http://my-insecure-business.com/other-param
     * SipaUrl.setProtocol("https");
     * // URL: https://my-insecure-business.com/other-param
     * SipaUrl.load();
     *
     * @param {string} protocol
     * @returns {SipaUrl} for chaining
     * @throws {Error} if given protocol is not supported
     */
    static setProtocol(protocol) {
        const self = SipaUrl;
        SipaHelper.validateParams([
            {param_value: protocol, param_name: 'protocol', expected_type: 'string'}
        ]);
        self.setUrl(self.setProtocolOfUrl(self.getUrl(), protocol));
        return self;
    }

    /**
     * Set the protocol of the given url.
     *
     * @example
     *
     * const url = "http://my-insecure-business.com/other-param";
     * SipaUrl.setProtocolOfUrl(url, "https");
     * // => "https://my-insecure-business.com/other-param"
     *
     * @param {string} url
     * @param {string} protocol
     * @returns {string} with given protocol
     * @throws {Error} if given protocol is not supported
     */
    static setProtocolOfUrl(url, protocol) {
        const self = SipaUrl;
        SipaHelper.validateParams([
            {param_value: url, param_name: 'url', expected_type: 'string'},
            {param_value: protocol, param_name: 'protocol', expected_type: 'string'}
        ]);
        if (!self.SUPPORTED_PROTOCOLS.includes(protocol.toLowerCase())) {
            throw new Error("Given protocol '" + protocol + "' is not supported. Supported protocols are: " + supported_protocols.join(', '));
        }
        // check if url starts with supported protocol
        const supported_protocols_regex = new RegExp('^(' + self.SUPPORTED_PROTOCOLS.join('|') + '):\/\/', 'i');
        if (url.match(supported_protocols_regex)) {
            return url.replace(supported_protocols_regex, protocol + '://');
        } else if (url.startsWith(("//"))) {
            return protocol + ':' + url;
        } else {
            return url;
        }
    }

    //-------------------------------------------------------------------------------------------------
    // HostName
    //-------------------------------------------------------------------------------------------------

    /**
     * Get the host name of the current url.
     *
     * @example
     *
     * // URL: https://my-business.com/some-param
     * SipaUrl.getHostName();
     * // => 'my-business.com'
     *
     * // URL https://www.my-business.com/some-param
     * SipaUrl.getHostName();
     * // => 'www.my-business.com'
     *
     * // URL: https://subdomain.my-business.com/some-param
     * SipaUrl.getHostName();
     * // => 'subdomain.my-business.com'
     *
     * // URL: http://localhost:7000/other-param
     * SipaUrl.getHostName();
     * // => 'localhost'
     *
     * // URL: http://127.0.0.1/foo
     * SipaUrl.getHostName();
     * // => '127.0.0.1'
     *
     * // URL: http://localhost/foo
     * SipaUrl.getHostName();
     * // => 'localhost'
     *
     * @returns {string}
     */
    static getHostName() {
        const self = SipaUrl;
        return self.getHostNameOfUrl(self.getUrl());
    }


    /**
     * Get the host name of the given url.
     *
     * Returns an empty string if the given url is not valid or no hostname could be extracted.
     *
     * @example
     *
     * const url = "https://my-business.com/some-param";
     * SipaUrl.getHostNameOfUrl(url);
     * // => 'my-business.com'
     *
     * const url2 = "https://www.my-business.com/some-param";
     * SipaUrl.getHostNameOfUrl(url2);
     * // => 'www.my-business.com'
     *
     * const url3 = "https://subdomain.my-business.com/some-param";
     * SipaUrl.getHostNameOfUrl(url3);
     * // => 'subdomain.my-business.com'
     *
     * @param {string} url
     * @returns {string}
     */
    static getHostNameOfUrl(url) {
        SipaHelper.validateParams([
            {param_value: url, param_name: 'url', expected_type: 'string'}
        ]);
        try {
            // Support file:// protocol
            if (url.startsWith('file://')) {
                // file://hostname/path or file:///path (no hostname)
                const match = url.match(/^file:\/\/([^\/]*)/);
                return match && match[1] ? match[1] : '';
            }
            // Support protocol-relative URLs: //example.com/path
            if (url.startsWith('//')) {
                url = 'http:' + url;
            }
            // Repair URLs with pattern like "http:/example.com"
            url = url.replace(/^(https?:)\/([^\/])/, '$1//$2');
            // Repair URLs with pattern like "http:/example.com" or "http//:example.com" to "http://example.com"
            url = url.replace(/^(https?)\/{1,2}:/, '$1://');
            let u = new URL(url);
            return u.hostname;
        } catch (e) {
            // Support Windows UNC paths: \\hostname\share\path
            const uncMatch = url.match(/^\\\\([^\\\/]+)[\\\/]/);
            if (uncMatch && uncMatch[1]) {
                return uncMatch[1];
            }
            // Fallback: extract hostname from http(s) or protocol-relative URLs
            const hostname_extract_regex = /^(https?:\/\/|\/\/)?([^\/]+)/;
            const match = url.match(hostname_extract_regex);
            if (match && match.length >= 3) {
                const hostname = match[2];
                if (/^[a-zA-Z0-9.\-]+$/.test(hostname)) {
                    return hostname;
                } else {
                    return "";
                }
            } else {
                return "";
            }
        }
    }

    /**
     * Set the host name of the current url without reloading the page.
     *
     * @example
     *
     * // URL: https://my-business.com/some-param
     * SipaUrl.setHostName("new-host.com");
     * // URL: https://new-host.com/some-param
     *
     * @param {string} hostname
     * @returns {SipaUrl}
     */
    static setHostName(hostname) {
        const self = SipaUrl;
        SipaHelper.validateParams([
            {param_value: hostname, param_name: 'hostname', expected_type: 'string'}
        ]);
        self.setUrl(self.setHostNameOfUrl(self.getUrl(), hostname));
        return self;
    }

    /**
     * Set/overwrite the host name of the given url.
     *
     * @example
     *
     * const url = "https://my-business.com/some-param";
     * SipaUrl.setHostNameOfUrl(url, "new-host.com");
     * // => https://new-host.com/some-param
     *
     * const url2 = "https://www.my-business.com/some-param";
     * SipaUrl.setHostNameOfUrl(url2, "other-host.org");
     * // => https://other-host.org/some-param
     *
     * const url3 = "https://subdomain.my-business.com/some-param";
     * SipaUrl.setHostNameOfUrl(url3, "127.0.0.1");
     * // => https://127.0.0.1/some-param
     *
     * @param {string} url
     * @param {string} hostname
     * @returns {string}
     */
    static setHostNameOfUrl(url, hostname) {
        const self = SipaUrl;
        SipaHelper.validateParams([
            {param_value: url, param_name: 'url', expected_type: 'string'},
            {param_value: hostname, param_name: 'hostname', expected_type: 'string'}
        ]);
        // check if hostname is valid
        const hostname_regex = /^(?!:\/\/)([a-zA-Z0-9-_\.]+)$/;
        if (!hostname.match(hostname_regex)) {
            throw `Given hostname is not valid: '${hostname}'`;
        }
        try {
            let u = new URL(url);
            u.hostname = hostname;
            return u.toString();
        } catch (e) {
            let h = self.getHostNameOfUrl(url);
            if (h) {
                return url.replace(h, hostname);
            } else if (url.trim() === "") {
                return hostname;
            } else {
                throw `Given URL is not valid: ${url}`;
            }
        }
    }

    //-------------------------------------------------------------------------------------------------
    // Params
    //-------------------------------------------------------------------------------------------------

    /**
     * Get all params of the current URL.
     *
     * @example
     *
     * // URL: https://my-business.com/?one=1&stat=true
     * SipaUrl.getParams();
     * // => { "one": "1", "stat": "true" }
     *
     * @returns {Object<string, string>}
     */
    static getParams() {
        const self = SipaUrl;
        return self.getParamsOfUrl(self.getUrl());
    }

    /**
     * Set or overwrite given parameters of the current url.
     *
     * @example
     *
     * // URL: https://my-business.com/?one=1&stat=true&that=cool
     * SipaUrl.setParams({ "more": "better", "stat": "false"});
     * // URL: https://my-business.com/?one=1&stat=false&that=cool&more=better
     *
     * @param {Object<string, string>} params in format { param1: value1, param2: value2, ... }
     * @returns {SipaUrl} for chaining
     */
    static setParams(params) {
        const self = SipaUrl;
        SipaHelper.validateParams([{param_value: params, param_name: 'params', expected_type: 'Object'}]);
        const new_url = self.setParamsOfUrl(self.getUrl(), params);
        self.setUrl(new_url);
        self._syncActiveNavigatorSharedParams();
        return self;
    }

    /**
     * Set or overwrite one specific parameter of the current url.
     *
     * @example
     *
     * // URL: https://my-business.com/?super=banana&coca=cola
     * SipaUrl.setParam("pepsi","coke");
     * // URL: https://my-business.com/?super=banana&coca=cola&pepsi=coke
     *
     * @param {string} param_key
     * @param {string} value
     * @returns {SipaUrl} for chaining
     */
    static setParam(param_key, value) {
        const self = SipaUrl;
        SipaHelper.validateParams([{param_value: param_key, param_name: 'param_key', expected_type: 'string'}]);
        let param = {};
        param[param_key] = value;
        self.setParams(param);
        return self;
    }

    /**
     * Remove given params of the current url.
     *
     * @example
     *
     * // URL: https://my-business.com/?some=stuff&foo=bar&more=power
     * SipaUrl.removeParams(["some","more"]);
     * // URL: https://my-business.com/?foo=bar
     *
     * @param {Array<String>} param_keys
     * @returns {SipaUrl} for chaining
     */
    static removeParams(param_keys) {
        const self = SipaUrl;
        SipaHelper.validateParams([{param_value: param_keys, param_name: 'param_keys', expected_type: 'Array'}]);
        const new_url = self.removeParamsOfUrl(self.getUrl(), param_keys);
        self.setUrl(new_url);
        self._syncActiveNavigatorSharedParams();
        return self;
    }

    /**
     * Remove given param of the current url.
     *
     * @example
     *
     * // URL: https://my-business.com/?some=stuff&foo=bar
     * SipaUrl.removeParam("foo");
     * // URL: https://my-business.com/?some=stuff
     *
     * @param {string} param_key
     * @returns {SipaUrl} for chaining
     */
    static removeParam(param_key) {
        const self = SipaUrl;
        SipaHelper.validateParams([{param_value: param_key, param_name: 'param_key', expected_type: 'string'}]);
        self.removeParams([param_key]);
        return self;
    }

    /**
     * Remove all params of the current url.
     * If there is no parameter, nothing happens.
     * If there is an anchor, it will be preserved.
     *
     * @example
     *
     * // URL: https://my-business.com/?some=stuff&foo=bar#my-anchor
     * SipaUrl.resetParams();
     * // URL: https://my-business.com/#my-anchor
     *
     * @returns {SipaUrl} for chaining
     */
    static resetParams() {
        const self = SipaUrl;
        const new_url = self.removeParamsOfUrl(self.getUrl(), Object.keys(self.getParams()));
        self.setUrl(new_url);
        self._syncActiveNavigatorSharedParams();
        return self;
    }

    /**
     * Check if the current url has the given parameter.
     * If the parameter exists, it does not matter if it has a value or not.
     * If the parameter exists multiple times, it also returns true.
     * If the parameter does not exist, it returns false.
     *
     * @param {string} param_key
     * @returns {boolean}
     */
    static hasParam(param_key) {
        const self = SipaUrl;
        SipaHelper.validateParams([{param_value: param_key, param_name: 'param_key', expected_type: 'string'}]);
        const params = self.getParams();
        return typeof params[param_key] !== "undefined";
    }


    /**
     * Creates a URL query string based on the given key<->value object.
     *
     * @example
     *
     * SipaUrl.createUrlParams({ a: 1, b: [1,2,3], c: "test space" })
     * // => 'a=1&b=1&b=2&b=3&c=test%20space'
     *
     * @param {Object<string, string>} params in format { param1: value1, param2: value2, ... }
     * @param {Object} options
     * @param {boolean} options.url_encode url encode parameter keys and values, default: true
     * @param {boolean} options.multi_param_attributes if attribute is of array, make it 'id=1&id=2&id=3' on true, or 'id=1,2,3' on false
     * @returns {string}
     */
    static createUrlParams(params, options = {}) {
        const default_options = {
            url_encode: true,
            multi_param_attributes: true
        }
        options = SipaHelper.mergeOptions(default_options, options);
        const ret = [];
        for (let d in params) {
            let key = d;
            let value = params[d];
            if (Typifier.isArray(value) && options.multi_param_attributes) {
                if (options.url_encode) {
                    ret.push(
                        encodeURIComponent(key) + '=' + value.map(encodeURIComponent).join('&' + encodeURIComponent(key) + '=')
                    );
                } else {
                    ret.push(
                        key + '=' + value.join(key + '=')
                    );
                }
            } else {
                if (options.url_encode) {
                    ret.push(encodeURIComponent(d) + '=' + encodeURIComponent(params[d]));
                } else {
                    ret.push(d + '=' + params[d]);
                }
            }
        }
        return ret.join('&');
    }

    /**
     * Create a JSON, containing the parameters of the given url.
     *
     * @example
     *
     * SipaUrl.getParamsOfUrl("https://my-business.com/?some=stuff&foo=bar");
     * // => { "some": "stuff", "foo": "bar" }
     *
     * @param {string} url the url to extract parameters from
     * @param {Object} options
     * @param {boolean} options.decode_uri decode uri parameter values
     * @returns {Object<string, string>} return a JSON with { param1: value1, param2: value2, ... }
     */
    static getParamsOfUrl(url, options = {}) {
        const self = SipaUrl;
        SipaHelper.validateParams([
            {param_value: url, param_name: 'url', expected_type: 'string'},
            {param_value: options, param_name: 'options', expected_type: 'Object'}
        ]);
        const default_options = {
            decode_uri: true, // decode url variables
        };
        options = SipaHelper.mergeOptions(default_options, options);
        url = self.removeAnchorOfUrl(url);
        let obj = {};
        let query_string = null;
        try {
            query_string = url.indexOf('?') !== -1 ? url.split('?')[1] : (new URL(url)).search.slice(1);
        } catch (e) {
            return obj; // return empty object if it is no valid url
        }
        if (query_string) {
            query_string = self.removeAnchorOfUrl(query_string);
            // split our query string into its parts
            let arr = query_string.split('&');
            for (let i = 0; i < arr.length; i++) {
                // separate the keys and values
                let a = arr[i].split('=');
                // set parameter name and value (use 'true' if empty)
                let param_name = a[0];
                let param_value = typeof (a[1]) === 'undefined' ? true : a[1];
                if (options.decode_uri) {
                    param_value = decodeURIComponent(param_value);
                }
                // if the param_name ends with square brackets, e.g. colors[] or colors[2]
                if (param_name.match(/\[(\d+)?\]$/)) {
                    // create key if it doesn't exist
                    let key = param_name.replace(/\[(\d+)?\]/, '');
                    if (!obj[key]) obj[key] = [];
                    // if it's an indexed array e.g. colors[2]
                    if (param_name.match(/\[\d+\]$/)) {
                        // get the index value and add the entry at the appropriate position
                        let index = /\[(\d+)\]/.exec(param_name)[1];
                        obj[key][index] = param_value;
                    } else {
                        // otherwise add the value to the end of the array
                        obj[key].push(param_value);
                    }
                } else {
                    // we're dealing with a string
                    if (!obj[param_name]) {
                        // if it doesn't exist, create property
                        obj[param_name] = param_value;
                    } else if (obj[param_name] && typeof obj[param_name] === 'string') {
                        // if property does exist and it's a string, convert it to an array
                        obj[param_name] = [obj[param_name]];
                        obj[param_name].push(param_value);
                    } else {
                        // otherwise add the property
                        obj[param_name].push(param_value);
                    }
                }
            }
        }
        return obj;
    }

    /**
     * Remove the given parameters from the given url.
     *
     * @example
     *
     * const url = "https://my-business.com/?some=stuff&foo=bar&more=power";
     * SipaUrl.removeParamsOfUrl(url, ["some","more"]);
     * // => https://my-business.com/?foo=bar
     *
     * @param {string} url to remove the params from
     * @param {Array<String>} param_keys array of keys to remove from the given url, e.g. ['key1','key2'}
     * @returns {string}
     */
    static removeParamsOfUrl(url, param_keys) {
        const self = SipaUrl;
        SipaHelper.validateParams([
            {param_name: 'param_keys', param_value: param_keys, expected_type: 'Array'},
            {param_name: 'url', param_value: url, expected_type: 'string'},
        ]);
        let curr_params = self.getParamsOfUrl(url);
        let anchor = self.getAnchorOfUrl(url, {return_prefixed_hash: true});
        param_keys.forEach((key) => {
            if (typeof curr_params[key] !== "undefined") {
                delete curr_params[key];
            }
        });
        let query_params = self.createUrlParams(curr_params);
        if (query_params) {
            query_params = '?' + query_params;
        }
        if (typeof anchor === "undefined") {
            anchor = "";
        }
        return self.getUrlWithoutParamsAndAnchor(url) + query_params + anchor;
    }

    /**
     * Remove the given one parameter from the given url.
     *
     * @example
     *
     * const url = "https://my-business.com/?some=stuff&foo=bar";
     * SipaUrl.removeParamOfUrl(url, "foo");
     * // => https://my-business.com/?some=stuff
     *
     * @param {string} url
     * @param {string} param_key name of the param
     * @returns {string} with given parameter removed
     */
    static removeParamOfUrl(url, param_key) {
        const self = SipaUrl;
        SipaHelper.validateParams([
            {param_value: param_key, param_name: 'param_key', expected_type: 'string'},
            {param_value: url, param_name: 'url', expected_type: 'string'},
        ]);
        return self.removeParamsOfUrl(url, [param_key]);
    }

    /**
     * Set/overwrite the parameters of the given url.
     *
     * @example
     *
     * const url = "https://my-business.com/?one=1&stat=true&that=cool"
     * SipaUrl.setParamsOfUrl(url, { "more": "better", "stat": "false"});
     * // => https://my-business.com/?one=1&stat=false&that=cool&more=better
     *
     * @param {string} url
     * @param {Object<string, string>} params in format { param1: value1, param2: value2, ... }
     * @returns {string} with given parameters
     */
    static setParamsOfUrl(url, params) {
        const self = SipaUrl;
        SipaHelper.validateParams([
            {param_value: params, param_name: 'params', expected_type: 'Object'},
            {param_value: url, param_name: 'url', expected_type: 'string'},
        ]);
        let curr_params = self.getParamsOfUrl(url);
        let anchor = self.getAnchorOfUrl(url, {return_prefixed_hash: true});
        if (typeof anchor === "undefined") {
            anchor = "";
        }
        for (let key of Object.keys(params)) {
            curr_params[key] = params[key];
        }
        return self.removeAnchorOfUrl(self.getUrlWithoutParamsAndAnchor(url)) + '?' + self.createUrlParams(curr_params) + anchor;
    }

    //-------------------------------------------------------------------------------------------------
    // Anchor
    //-------------------------------------------------------------------------------------------------

    /**
     * Set or overwrite given anchor of the current url.
     *
     * @example
     *
     * // URL: https://my-business.com/?some=stuff#my-anchor
     * SipaUrl.setAnchor("new-anchor");
     * // URL: https://my-business.com/?some=stuff#new-anchor
     *
     * // URL: https://my-business.com/?without=anchor
     * SipaUrl.setAnchor("added-anchor");
     * // URL: https://my-business.com/?without=anchor#added-anchor
     *
     * @param {string} anchor without leading # character
     * @param {boolean} jump jump to anchor
     * @returns {SipaUrl} for chaining
     */
    static setAnchor(anchor, jump = false) {
        const self = SipaUrl;
        SipaHelper.validateParams([
            {param_value: anchor, param_name: 'anchor', expected_type: 'string'},
            {param_value: jump, param_name: 'jump', expected_type: 'boolean'}
        ]);
        if (jump) {
            let state = {};
            if (window.history.state) {
                state = window.history.state;
            }
            let params = {page: state.page_id};
            if (typeof anchor !== "undefined") {
                window.location.href = window.location.href + '#' + anchor;
            } else {
                window.location.href = self.removeAnchorOfUrl(window.location.href);
            }
            window.history.replaceState(state, '', SipaUrl.setParamsOfUrl(SipaUrl.getUrl(), params));
        } else {
            const new_url = self.setAnchorOfUrl(self.getUrl(), anchor);
            self.setUrl(new_url);
        }
        return self;
    }

    /**
     * Remove the anchor of the current URL.
     *
     * @example
     *
     * // URL: https://my-business.com/?some=stuff&foo=bar#my-anchor
     * SipaUrl.removeAnchor();
     * // URL: https://my-business.com/?some=stuff&foo=bar
     *
     * @returns {SipaUrl} for chaining
     */
    static removeAnchor() {
        const self = SipaUrl;
        const new_url = self.removeAnchorOfUrl(self.getUrl());
        self.setUrl(new_url);
        return self;
    }

    /**
     * Get the anchor of the current URL without leading #.
     *
     * Returns undefined if there is no anchor.
     *
     * @example
     *
     * // URL: https://my-business.com/?some=stuff&foo=bar#my-anchor
     * SipaUrl.getAnchor();
     * // => 'my-anchor'
     *
     * // URL: https://my-business.com/?some=stuff&foo=bar
     * SipaUrl.getAnchor();
     * // => undefined
     *
     * @returns {string|undefined}
     */
    static getAnchor() {
        const self = SipaUrl;
        return self.getAnchorOfUrl(self.getUrl());
    }

    /**
     * Set/overwrite the anchor of the given url.
     *
     * @example
     *
     * const url = "https://my-business.com/?some=stuff#my-anchor";
     * SipaUrl.setAnchorOfUrl(url, "new-anchor");
     * // => https://my-business.com/?some=stuff#new-anchor
     *
     * const url2 = "https://my-business.com/?without=anchor";
     * SipaUrl.setAnchorOfUrl(url2, "added-anchor");
     * // => https://my-business.com/?without=anchor#added-anchor
     *
     * @param {string} url
     * @param {string} anchor as string, without leading #
     * @returns {string} with given anchor
     */
    static setAnchorOfUrl(url, anchor) {
        const self = SipaUrl;
        if (typeof anchor === "undefined") {
            return url;
        }
        SipaHelper.validateParams([
            {param_value: anchor, param_name: 'anchor', expected_type: 'string'},
            {param_value: url, param_name: 'url', expected_type: 'string'},
        ]);
        let curr_params = self.getParamsOfUrl(url);
        let final_url = self.getUrlWithoutParamsAndAnchor(url);
        if (Object.keys(curr_params).length > 0) {
            final_url += '?';
        }
        return final_url + self.createUrlParams(curr_params) + '#' + anchor;
    }

    /**
     * Get the anchor of the given url.
     *
     * @example
     *
     * const url = "https://my-business.com/?some=stuff&foo=bar#my-anchor";
     * SipaUrl.getAnchorOfUrl(url);
     * // => 'my-anchor'
     *
     * const url2 = "https://my-business.com/?some=stuff&foo=bar";
     * SipaUrl.getAnchorOfUrl(url2);
     * // => undefined
     *
     * @param {string} url
     * @param {object} options
     * @param {boolean} options.return_prefixed_hash return the prefixed hash
     * @returns {string|undefined} the anchor of the given url
     */
    static getAnchorOfUrl(url, options = {}) {
        SipaHelper.validateParams([
            {param_value: url, param_name: 'url', expected_type: 'string'},
            {param_value: options, param_name: 'options', expected_type: 'Object'}
        ]);
        const default_options = {
            return_prefixed_hash: false
        }
        options = SipaHelper.mergeOptions(default_options, options);
        let prefix = '#';
        if (!options.return_prefixed_hash) {
            prefix = '';
        }
        if (url.indexOf('#') !== -1) {
            return prefix + url.split('#')[1];
        } else {
            return undefined;
        }
    }

    /**
     * Remove the anchor of the given url.
     *
     * @example
     *
     * const url = "https://my-business.com/?some=stuff&foo=bar#my-anchor";
     * SipaUrl.removeAnchorOfUrl(url);
     * // => https://my-business.com/?some=stuff&foo=bar
     *
     * @param {string} url
     * @returns {string} without anchor
     */
    static removeAnchorOfUrl(url) {
        SipaHelper.validateParams([
            {param_value: url, param_name: 'url', expected_type: 'string'}
        ]);
        if (url.indexOf('#') !== -1) {
            return url.split('#')[0];
        } else {
            return url;
        }
    }

    //-------------------------------------------------------------------------------------------------
    // Shared params store (`share_params` for SipaPage and SipaIonicPage)
    //-------------------------------------------------------------------------------------------------

    /**
     * Read the shared params store from `sessionStorage` with in-memory fallback.
     * @returns {Object<string, string>}
     * @private
     */
    static _readSharedParamsStore() {
        const self = SipaUrl;
        try {
            if (typeof window !== 'undefined' && window.sessionStorage) {
                const raw = window.sessionStorage.getItem(self._SHARED_PARAMS_STORAGE_KEY);
                if (!raw) {
                    self._shared_params_memory = {};
                    return {};
                }
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                    self._shared_params_memory = Object.assign({}, parsed);
                    return Object.assign({}, parsed);
                }
            }
        } catch (e) {
            // Fall back to in-memory store if sessionStorage is unavailable or malformed
        }
        return Object.assign({}, self._shared_params_memory);
    }

    /**
     * Write the shared params store to `sessionStorage` and mirror it in memory.
     * @param {Object<string, string>} store
     * @private
     */
    static _writeSharedParamsStore(store) {
        const self = SipaUrl;
        const copy = Object.assign({}, store);
        self._shared_params_memory = copy;
        try {
            if (typeof window !== 'undefined' && window.sessionStorage) {
                window.sessionStorage.setItem(self._SHARED_PARAMS_STORAGE_KEY, JSON.stringify(copy));
            }
        } catch (e) {
            // Ignore storage quota/privacy errors and retain in-memory copy
        }
    }

    /**
     * Clear the shared params store in memory and `sessionStorage`.
     * @private
     */
    static _clearSharedParamsStore() {
        const self = SipaUrl;
        self._shared_params_memory = {};
        try {
            if (typeof window !== 'undefined' && window.sessionStorage) {
                window.sessionStorage.removeItem(self._SHARED_PARAMS_STORAGE_KEY);
            }
        } catch (e) {
            // Ignore storage errors
        }
    }

    /**
     * Normalize a page id for `share_params` matching.
     * @param {string} page_id
     * @returns {string}
     * @private
     */
    static _normalizePageIdForShare(page_id) {
        return String(page_id || '').trim().replace(/^\/+|\/+$/g, '');
    }

    /**
     * Check whether a `share_params` rule matches the given page id.
     * Supports `'global'`, `'*'`, exact page ids, and `*` wildcards (e.g. `'reports/*'`).
     * @param {'global'|'*'|Array<string>} rule
     * @param {string} page_id
     * @returns {boolean}
     * @private
     */
    static _matchesShareRule(rule, page_id) {
        const self = SipaUrl;
        if (rule === 'global' || rule === '*') {
            return true;
        }
        if (!Array.isArray(rule)) {
            return false;
        }
        const norm_page = self._normalizePageIdForShare(page_id);
        for (const entry of rule) {
            const norm_pattern = self._normalizePageIdForShare(entry);
            if (!norm_pattern) {
                continue;
            }
            if (norm_pattern === 'global' || norm_pattern === '*') {
                return true;
            }
            if (norm_pattern === norm_page) {
                return true;
            }
            if (norm_pattern.includes('*')) {
                const regex_src = '^' + norm_pattern
                    .split('*')
                    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
                    .join('.*') + '$';
                if (new RegExp(regex_src).test(norm_page)) {
                    return true;
                }
            }
        }
        return false;
    }

    /**
     * Sync shared params matching `page_id` from a URL parameter map into the store.
     * Non-matching group params remain untouched in storage.
     * @param {Object} share_config
     * @param {string} page_id
     * @param {Object} url_params
     * @private
     */
    static _syncSharedParamsFromPage(share_config, page_id, url_params) {
        const self = SipaUrl;
        if (!share_config || typeof share_config !== 'object' || !page_id) {
            return;
        }
        const store = self._readSharedParamsStore();
        let changed = false;
        const params = url_params && typeof url_params === 'object' ? url_params : {};
        for (const [param_key, rule] of Object.entries(share_config)) {
            if (self._SHARED_PARAMS_PROTECTED_KEYS.includes(param_key)) {
                continue;
            }
            if (!self._matchesShareRule(rule, page_id)) {
                continue;
            }
            if (Object.prototype.hasOwnProperty.call(params, param_key) && params[param_key] !== undefined && params[param_key] !== null) {
                const next_val = String(params[param_key]);
                if (store[param_key] !== next_val) {
                    store[param_key] = next_val;
                    changed = true;
                }
            } else if (Object.prototype.hasOwnProperty.call(store, param_key)) {
                delete store[param_key];
                changed = true;
            }
        }
        if (changed) {
            self._writeSharedParamsStore(store);
        }
    }

    /**
     * Apply explicit `params` and `remove_params` from a `load()` call into the shared store
     * for keys whose rule matches `target_page_id`.
     * @param {Object} share_config
     * @param {string} target_page_id
     * @param {Object} explicit_params
     * @param {Array<string>} remove_params
     * @private
     */
    static _applyExplicitParamsToSharedStore(share_config, target_page_id, explicit_params, remove_params) {
        const self = SipaUrl;
        if (!share_config || typeof share_config !== 'object' || !target_page_id) {
            return;
        }
        const store = self._readSharedParamsStore();
        let changed = false;
        if (explicit_params && typeof explicit_params === 'object') {
            for (const [param_key, val] of Object.entries(explicit_params)) {
                if (self._SHARED_PARAMS_PROTECTED_KEYS.includes(param_key)) {
                    continue;
                }
                if (!Object.prototype.hasOwnProperty.call(share_config, param_key)) {
                    continue;
                }
                if (!self._matchesShareRule(share_config[param_key], target_page_id)) {
                    continue;
                }
                if (val === undefined || val === null) {
                    if (Object.prototype.hasOwnProperty.call(store, param_key)) {
                        delete store[param_key];
                        changed = true;
                    }
                } else {
                    const next_val = String(val);
                    if (store[param_key] !== next_val) {
                        store[param_key] = next_val;
                        changed = true;
                    }
                }
            }
        }
        if (Array.isArray(remove_params)) {
            for (const param_key of remove_params) {
                if (self._SHARED_PARAMS_PROTECTED_KEYS.includes(param_key)) {
                    continue;
                }
                if (!Object.prototype.hasOwnProperty.call(share_config, param_key)) {
                    continue;
                }
                if (!self._matchesShareRule(share_config[param_key], target_page_id)) {
                    continue;
                }
                if (Object.prototype.hasOwnProperty.call(store, param_key)) {
                    delete store[param_key];
                    changed = true;
                }
            }
        }
        if (changed) {
            self._writeSharedParamsStore(store);
        }
    }

    /**
     * Get shared params from the store that apply to the given page id.
     * @param {Object} share_config
     * @param {string} page_id
     * @returns {Object<string, string>}
     * @private
     */
    static _getSharedParamsForPage(share_config, page_id) {
        const self = SipaUrl;
        const result = {};
        if (!share_config || typeof share_config !== 'object' || !page_id) {
            return result;
        }
        const store = self._readSharedParamsStore();
        for (const [param_key, rule] of Object.entries(share_config)) {
            if (self._SHARED_PARAMS_PROTECTED_KEYS.includes(param_key)) {
                continue;
            }
            if (!self._matchesShareRule(rule, page_id)) {
                continue;
            }
            if (Object.prototype.hasOwnProperty.call(store, param_key)) {
                result[param_key] = store[param_key];
            }
        }
        return result;
    }

    /**
     * Return keys present in `existing_params` that are configured as shared for `page_id`
     * but are no longer present in the shared store (i.e. deleted on another page).
     * @param {Object} share_config
     * @param {string} page_id
     * @param {Object} existing_params
     * @returns {Array<string>}
     * @private
     */
    static _getRemovedSharedParamsForPage(share_config, page_id, existing_params) {
        const self = SipaUrl;
        const removed = [];
        if (!share_config || typeof share_config !== 'object' || !page_id || !existing_params || typeof existing_params !== 'object') {
            return removed;
        }
        const store = self._readSharedParamsStore();
        for (const [param_key, rule] of Object.entries(share_config)) {
            if (self._SHARED_PARAMS_PROTECTED_KEYS.includes(param_key)) {
                continue;
            }
            if (!self._matchesShareRule(rule, page_id)) {
                continue;
            }
            if (Object.prototype.hasOwnProperty.call(existing_params, param_key) && !Object.prototype.hasOwnProperty.call(store, param_key)) {
                removed.push(param_key);
            }
        }
        return removed;
    }

    /**
     * Synchronize the active navigator's current page URL params into the shared store.
     * @private
     */
    static _syncActiveNavigatorSharedParams() {
        const self = SipaUrl;
        if (self._suppress_shared_param_sync) {
            return;
        }
        const nav = typeof SipaBasicView !== 'undefined' ? SipaBasicView._active_navigator : null;
        if (nav && nav.config && nav.config.share_params && typeof nav.currentPageId === 'function') {
            const current_page = nav.currentPageId();
            if (current_page) {
                self._syncSharedParamsFromPage(nav.config.share_params, current_page, self.getParams());
            }
        }
    }
}

SipaUrl._SHARED_PARAMS_STORAGE_KEY = '__sipa_shared_params__';
SipaUrl._SHARED_PARAMS_PROTECTED_KEYS = ['page', 'page_tab'];
SipaUrl._shared_params_memory = {};
SipaUrl._suppress_shared_param_sync = false;

SipaUrl.SUPPORTED_PROTOCOLS = [
    "http",
    "https",
    "ftp",
    "file",
    "data",
    "blob",
    "mailto",
    "tel",
    "sms",
    "geo",
    "intent",
    "about"
];

/**
 * Sipa
 *
 * Framework core class to provide core functionality.
 */
class Sipa {
    /**
     * Get the version of the used library
     * @returns {string}
     */
    static getVersion() {
        const self = Sipa;
        return self._version;
    }
    /**
     * Callback function to fire to init the whole Sipa app.
     *
     * This is the entry point for your app. The given callback is called after Sipa is initialized.
     *
     * @example
     * Sipa.init(() => {
     *   SipaPage.load('login');
     * });
     *
     * @param {function} init_function
     */
    static init(init_function) {
        document.addEventListener('DOMContentLoaded', function () {
            // start in new thread, otherwise it
            // will collide with live web server
            setTimeout(init_function,0);
        }, false);
    }
}

/**
 * @type {string}
 * @private
 */
Sipa._version = "0.9.55";

// Alias
var Simpartic = Sipa;
/**
 * SipaOnsen
 *
 * @deprecated Use {@link SipaIonic} instead.
 *
 * Framework core class to provide core functionality for OnsenUI.
 */
class SipaOnsen extends Sipa {
    /**
     * Function to fire to init the whole Sipa OnsenUI based app
     *
     * @param {function} init_function
     */
    static init(init_function) {
        ons.ready(function () {
            setTimeout(init_function,0);
        });
    }
}
/**
 * SipaIonic
 *
 * Framework core class to provide core functionality for Ionic Framework (`@ionic/core`).
 */
class SipaIonic extends Sipa {
    /**
     * Initialize the Sipa Ionic based app once the DOM and core Ionic custom elements are ready.
     *
     * @example
     *
     * SipaIonic.init(() => {
     *   let page = SipaUrl.getParams().page || 'home';
     *   SipaIonicPage.load(page);
     * });
     *
     * @example
     *
     * // Optionally pass Ionic config options (e.g. force 'ios' or 'md' mode)
     * SipaIonic.init(() => {
     *   SipaIonicPage.load('home');
     * }, {
     *   ionic_config: { mode: 'md', animated: true }
     * });
     *
     * @param {function} init_function Callback executed after DOM and Ionic web components are ready
     * @param {Object} [options={}] Optional initialization settings
     * @param {Object} [options.ionic_config] Optional configuration merged into `window.Ionic` before Ionic finishes booting
     * @returns {Promise<void>}
     */
    static init(init_function, options = {}) {
        SipaHelper.validateParams([
            {param_name: 'init_function', param_value: init_function, expected_type: 'function'},
            {param_name: 'options', param_value: options, expected_type: 'Object'},
        ]);
        if (typeof window !== 'undefined' && options.ionic_config) {
            window.Ionic = Object.assign(window.Ionic || {}, options.ionic_config);
        }
        const domReady = new Promise((resolve) => {
            if (typeof document === 'undefined' || document.readyState !== 'loading') {
                resolve();
            } else {
                document.addEventListener('DOMContentLoaded', () => resolve(), {once: true});
            }
        });
        const ionicReady = (typeof customElements !== 'undefined' && typeof customElements.whenDefined === 'function')
            ? Promise.all([
                customElements.whenDefined('ion-app'),
                customElements.whenDefined('ion-nav'),
            ])
            : Promise.resolve();

        return domReady
            .then(() => ionicReady)
            .then(() => new Promise((resolve) => {
                setTimeout(() => {
                    init_function();
                    resolve();
                }, 0);
            }));
    }
}



