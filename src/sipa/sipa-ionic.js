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

//<!-- MODULE -->//
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SipaIonic;
}
//<!-- /MODULE -->//
