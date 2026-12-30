//----------------------------------------------------------------------------------------------------

let SipaPageSpec = {};
SipaPageSpec.options = {};

//----------------------------------------------------------------------------------------------------

describe('SipaPage', () => {
    beforeEach(() => {
        SipaState.reset();
    });
    describe('.extractIdOfTemplate', () => {
        it('page level 1 full path', function () {
            expect(SipaPage.extractIdOfTemplate('views/pages/test/test.html')).toEqual('test');
            expect(SipaPage.extractIdOfTemplate('views/pages/quark/quark.html')).toEqual('quark');
        });
        it('page level 1 relative path', function () {
            expect(SipaPage.extractIdOfTemplate('test/test.html')).toEqual('test');
            expect(SipaPage.extractIdOfTemplate('quark/quark.html')).toEqual('quark');
        });
        it('page level 1 incomplete path', function () {
            expect(SipaPage.extractIdOfTemplate('views/pages/test/')).toEqual('test');
            expect(SipaPage.extractIdOfTemplate('views/pages/quark/')).toEqual('quark');
        });
        it('page level 2 full path', function () {
            expect(SipaPage.extractIdOfTemplate('views/pages/test/suppe/suppe.html')).toEqual('test/suppe');
            expect(SipaPage.extractIdOfTemplate('views/pages/quark/stark/stark.html')).toEqual('quark/stark');
        });
        it('page level 2 relative path', function () {
            expect(SipaPage.extractIdOfTemplate('test/best/best.html')).toEqual('test/best');
            expect(SipaPage.extractIdOfTemplate('quark/gut/gut.html')).toEqual('quark/gut');
        });
        it('page level 2 incomplete path', function () {
            expect(SipaPage.extractIdOfTemplate('views/pages/test/kist')).toEqual('test/kist');
            expect(SipaPage.extractIdOfTemplate('views/pages/quark/kist')).toEqual('quark/kist');
        });
    });

    describe('.stackHistoryState', () => {
        it('strips function callbacks from options before storing history state without mutating caller options', function () {
            const prevHref = window.location.href;
            const prevState = window.history.state;
            const onSuccess = () => {};
            const options = {
                fade_effect: false,
                params: { tab: 'info' },
                success: onSuccess,
                error: () => {},
                always: () => {},
            };
            try {
                expect(() => {
                    SipaPage.stackHistoryState({
                        page_id: 'home',
                        layout_id: 'default',
                        options,
                    }, true);
                }).not.toThrow();

                expect(window.history.state).toEqual({
                    page_id: 'home',
                    layout_id: 'default',
                    options: {
                        fade_effect: false,
                        params: { tab: 'info' },
                    },
                });
                expect(window.history.state.options.success).toBeUndefined();
                expect(window.history.state.options.error).toBeUndefined();
                expect(window.history.state.options.always).toBeUndefined();
                expect(options.success).toBe(onSuccess);
            } finally {
                window.history.replaceState(prevState, '', prevHref);
            }
        });
    });

    describe('keep_params: false per-page isolation', () => {
        it('keeps initial deep-link params, strips them on navigation, and restores them on browser Back', async function () {
            const prevHref = window.location.href;
            const prevState = window.history.state;
            const prevConfig = SipaPage.config;
            const prevOnPopstate = window.onpopstate;

            const loadPageAsync = (pageId, opts = {}) =>
                new Promise((resolve, reject) => {
                    SipaPage.load(pageId, Object.assign({
                        fade_effect: false,
                        success: () => resolve(),
                        error: (err) => reject(err || new Error(`Failed to load '${pageId}'`)),
                    }, opts));
                });

            const waitForPopstate = (action) =>
                new Promise((resolve, reject) => {
                    const timer = setTimeout(() => reject(new Error('Timed out waiting for popstate')), 5000);
                    window.addEventListener('popstate', () => {
                        clearTimeout(timer);
                        resolve();
                    }, { once: true });
                    action();
                });

            try {
                SipaPage.reset();
                window.history.replaceState(null, '', SipaUrl.setParamsOfUrl(SipaUrl.getUrlWithoutParamsAndAnchor(prevHref), { page: 'test', tab: 'info' }));
                SipaPage.setConfig({
                    default_layout: 'default',
                    default_layouts: {},
                    keep_anchor: false,
                    keep_params: false,
                    cache_page_layout_requests: false,
                    preserve_script_link_tags: true,
                });

                await loadPageAsync('test');
                expect(SipaPage.currentPageId()).toEqual('test');
                expect(SipaUrl.getParams()).toEqual({ page: 'test', tab: 'info' });

                await loadPageAsync('sample');
                expect(SipaPage.currentPageId()).toEqual('sample');
                expect(SipaUrl.getParams()).toEqual({ page: 'sample' });

                await waitForPopstate(() => window.history.back());
                await new Promise((resolve) => setTimeout(resolve, 150));
                expect(SipaPage.currentPageId()).toEqual('test');
                expect(SipaUrl.getParams()).toEqual({ page: 'test', tab: 'info' });
            } finally {
                window.onpopstate = prevOnPopstate;
                SipaPage.config = prevConfig;
                SipaPage.reset();
                window.history.replaceState(prevState, '', prevHref);
            }
        });
    });

    describe('share_params', () => {
        const makeLoadPageAsync = () => (pageId, opts = {}) =>
            new Promise((resolve, reject) => {
                SipaPage.load(pageId, Object.assign({
                    fade_effect: false,
                    success: () => resolve(),
                    error: (err) => reject(err || new Error(`Failed to load '${pageId}'`)),
                }, opts));
            });

        const waitForPopstate = (action) =>
            new Promise((resolve, reject) => {
                const timer = setTimeout(() => reject(new Error('Timed out waiting for popstate')), 5000);
                window.addEventListener('popstate', () => {
                    clearTimeout(timer);
                    resolve();
                }, { once: true });
                action();
            });

        it('shares global and wildcard-grouped params across pages, live updates, detours, and Browser Back', async function () {
            const prevHref = window.location.href;
            const prevState = window.history.state;
            const prevConfig = SipaPage.config;
            const prevOnPopstate = window.onpopstate;
            const loadPageAsync = makeLoadPageAsync();
            const baseUrl = SipaUrl.getUrlWithoutParamsAndAnchor(prevHref);

            try {
                SipaPage.reset();
                window.history.replaceState(null, '', SipaUrl.setParamsOfUrl(baseUrl, { page: 'test', locale: 'de', backend: 'staging', date_from: '2026-01-01', tab: 'overview' }));
                SipaPage.setConfig({
                    default_layout: 'default',
                    default_layouts: {},
                    keep_anchor: false,
                    keep_params: false,
                    share_params: {
                        locale: 'global',
                        backend: '*',
                        date_from: ['test', 'reports/*'],
                        page: 'global',
                    },
                    cache_page_layout_requests: false,
                    preserve_script_link_tags: true,
                });

                // Wildcard rule helper checks
                expect(SipaUrl._matchesShareRule(['test', 'reports/*'], 'reports/monthly')).toEqual(true);
                expect(SipaUrl._matchesShareRule(['test', 'reports/*'], 'reports-old')).toEqual(false);

                // Initial load seeds global and matching group params
                await loadPageAsync('test');
                expect(SipaUrl.getParams()).toEqual({ page: 'test', locale: 'de', backend: 'staging', date_from: '2026-01-01', tab: 'overview' });

                // Detour to non-participating page keeps globals, hides date_from, drops page-local tab
                await loadPageAsync('sample');
                expect(SipaUrl.getParams()).toEqual({ page: 'sample', locale: 'de', backend: 'staging' });

                // Live update of global param on sample propagates on Back to test, while date_from survives detour
                SipaUrl.setParam('locale', 'en');
                await waitForPopstate(() => window.history.back());
                await new Promise((resolve) => setTimeout(resolve, 150));
                expect(SipaPage.currentPageId()).toEqual('test');
                expect(SipaUrl.getParams()).toEqual({ page: 'test', locale: 'en', backend: 'staging', date_from: '2026-01-01', tab: 'overview' });

                // Removing a shared param via SipaUrl.removeParam propagates and does not resurrect
                SipaUrl.removeParam('date_from');
                await loadPageAsync('sample');
                await waitForPopstate(() => window.history.back());
                await new Promise((resolve) => setTimeout(resolve, 150));
                expect(SipaUrl.getParams()).toEqual({ page: 'test', locale: 'en', backend: 'staging', tab: 'overview' });

                // Protected key 'page' is never overwritten by share_params
                await loadPageAsync('sample');
                expect(SipaUrl.getParams().page).toEqual('sample');
            } finally {
                window.onpopstate = prevOnPopstate;
                SipaPage.config = prevConfig;
                SipaPage.reset();
                window.history.replaceState(prevState, '', prevHref);
            }
        });

        it('persists group params in sessionStorage across simulated reload on a foreign page and obeys start-URL authority on participating reload', async function () {
            const prevHref = window.location.href;
            const prevState = window.history.state;
            const prevConfig = SipaPage.config;
            const prevOnPopstate = window.onpopstate;
            const loadPageAsync = makeLoadPageAsync();
            const baseUrl = SipaUrl.getUrlWithoutParamsAndAnchor(prevHref);
            const config = {
                default_layout: 'default',
                default_layouts: {},
                keep_anchor: false,
                keep_params: false,
                share_params: {
                    locale: 'global',
                    date_from: ['test'],
                },
                cache_page_layout_requests: false,
                preserve_script_link_tags: true,
            };

            try {
                SipaPage.reset();
                window.history.replaceState(null, '', SipaUrl.setParamsOfUrl(baseUrl, { page: 'test', locale: 'de', date_from: '2026-02-15' }));
                SipaPage.setConfig(config);
                await loadPageAsync('test');
                await loadPageAsync('sample');
                expect(SipaUrl.getParams()).toEqual({ page: 'sample', locale: 'de' });
                expect(JSON.parse(window.sessionStorage.getItem(SipaUrl._SHARED_PARAMS_STORAGE_KEY))).toEqual({
                    locale: 'de',
                    date_from: '2026-02-15',
                });

                // Simulate full browser reload on non-participating 'sample' (DOM reset + memory cleared, sessionStorage retained)
                $("body").removeAttr('data-page-id').removeAttr('data-layout-id');
                SipaUrl._shared_params_memory = {};
                SipaPage.setConfig(config);
                await loadPageAsync('sample');
                expect(SipaUrl.getParams()).toEqual({ page: 'sample', locale: 'de' });

                await loadPageAsync('test');
                expect(SipaUrl.getParams()).toEqual({ page: 'test', locale: 'de', date_from: '2026-02-15' });

                // Simulate reload directly on participating 'test' with date_from removed from start URL (no zombie!)
                $("body").removeAttr('data-page-id').removeAttr('data-layout-id');
                SipaUrl._shared_params_memory = {};
                window.history.replaceState(null, '', SipaUrl.setParamsOfUrl(baseUrl, { page: 'test', locale: 'de' }));
                SipaPage.setConfig(config);
                await loadPageAsync('test');
                expect(SipaUrl.getParams()).toEqual({ page: 'test', locale: 'de' });
                expect(JSON.parse(window.sessionStorage.getItem(SipaUrl._SHARED_PARAMS_STORAGE_KEY))).toEqual({
                    locale: 'de',
                });
            } finally {
                window.onpopstate = prevOnPopstate;
                SipaPage.config = prevConfig;
                SipaPage.reset();
                window.history.replaceState(prevState, '', prevHref);
            }
        });

        it('applies updated/removed shared params on Browser Back even when stale options.params exist in history state', async function () {
            const prevHref = window.location.href;
            const prevState = window.history.state;
            const prevConfig = SipaPage.config;
            const prevOnPopstate = window.onpopstate;
            const loadPageAsync = makeLoadPageAsync();
            const baseUrl = SipaUrl.getUrlWithoutParamsAndAnchor(prevHref);

            try {
                SipaPage.reset();
                window.history.replaceState(null, '', baseUrl);
                SipaPage.setConfig({
                    default_layout: 'default',
                    default_layouts: {},
                    keep_anchor: false,
                    keep_params: false,
                    share_params: {
                        date_from: ['test', 'sample'],
                    },
                    cache_page_layout_requests: false,
                    preserve_script_link_tags: true,
                });

                await loadPageAsync('test', { params: { date_from: '2026-01-01' } });
                expect(SipaUrl.getParams()).toEqual({ page: 'test', date_from: '2026-01-01' });

                await loadPageAsync('sample', { params: { date_from: '2026-05-05' } });
                expect(SipaUrl.getParams()).toEqual({ page: 'sample', date_from: '2026-05-05' });

                await waitForPopstate(() => window.history.back());
                await new Promise((resolve) => setTimeout(resolve, 150));
                expect(SipaPage.currentPageId()).toEqual('test');
                expect(SipaUrl.getParams()).toEqual({ page: 'test', date_from: '2026-05-05' });

                await loadPageAsync('sample', { remove_params: ['date_from'] });
                expect(SipaUrl.getParams()).toEqual({ page: 'sample' });

                await waitForPopstate(() => window.history.back());
                await new Promise((resolve) => setTimeout(resolve, 150));
                expect(SipaPage.currentPageId()).toEqual('test');
                expect(SipaUrl.getParams()).toEqual({ page: 'test' });
            } finally {
                window.onpopstate = prevOnPopstate;
                SipaPage.config = prevConfig;
                SipaPage.reset();
                window.history.replaceState(prevState, '', prevHref);
            }
        });
    });
});

//----------------------------------------------------------------------------------------------------
