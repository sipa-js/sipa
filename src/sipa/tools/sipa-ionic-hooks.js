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

//<!-- MODULE -->//
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SipaIonicHooks;
}
//<!-- /MODULE -->//
