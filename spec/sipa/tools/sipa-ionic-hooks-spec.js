describe('SipaIonicHooks', () => {
    let order = [];
    const baseUrl = window.location.pathname;

    beforeAll(() => {
        SipaTest.enableTestingMode();
    });

    beforeEach(() => {
        order = [];
        window.__ionicTestLog = [];
        SipaIonicPage.reset();
        SipaIonicHooks.reset();
        SipaIonicPage.setConfig({
            default_layout: 'ionic',
            history_trees: [],
            keep_anchor: false,
            keep_params: true,
            cache_page_layout_requests: false,
            preserve_script_link_tags: true,
            sync_history: true,
            handle_overlay_back_button: true,
        });
        SipaIonicHooks.beforeInitLayout('on', (id) => order.push(`init_layout:${id}`));
        SipaIonicHooks.beforeDestroyLayout('on', (id) => order.push(`destroy_layout:${id}`));
        SipaIonicHooks.beforeInitPage('on', (id) => order.push(`init_page:${id}`));
        SipaIonicHooks.beforeShowPage('on', (id) => order.push(`show_page:${id}`));
        SipaIonicHooks.beforeHidePage('on', (id) => order.push(`hide_page:${id}`));
        SipaIonicHooks.beforeDestroyPage('on', (id) => order.push(`destroy_page:${id}`));
    });

    afterEach(() => {
        SipaIonicPage.reset();
        SipaIonicHooks.reset();
        document.querySelectorAll('ion-app, ion-modal, ion-alert, ion-action-sheet, ion-popover').forEach((el) => el.remove());
        window.history.replaceState(null, '', baseUrl);
    });

    it('fires hooks in expected order on first load, push, pop, and reset', async () => {
        await SipaIonicPage.load('ionic-home');
        expect(SipaIonicPage.currentPageId()).toEqual('ionic-home');
        expect(order).toEqual([
            'init_layout:ionic',
            'init_page:ionic-home',
            'show_page:ionic-home',
        ]);

        order = [];
        await SipaIonicPage.load('ionic-details');
        expect(SipaIonicPage.currentPageId()).toEqual('ionic-details');
        expect(order).toEqual([
            'hide_page:ionic-home',
            'init_page:ionic-details',
            'show_page:ionic-details',
        ]);

        order = [];
        const popped = await SipaIonicPage.popPage();
        expect(popped).toEqual(true);
        expect(SipaIonicPage.currentPageId()).toEqual('ionic-home');
        expect(order).toEqual([
            'hide_page:ionic-details',
            'destroy_page:ionic-details',
            'show_page:ionic-home',
        ]);

        order = [];
        await SipaIonicPage.load('ionic-settings', { reset: true });
        expect(SipaIonicPage.currentPageId()).toEqual('ionic-settings');
        expect(order).toEqual([
            'hide_page:ionic-home',
            'destroy_page:ionic-home',
            'init_page:ionic-settings',
            'show_page:ionic-settings',
        ]);
    });

    it('supports unregistering beforeHidePage hook with off', () => {
        SipaIonicHooks.reset();
        order = [];
        const fn = (id) => order.push(`extra:${id}`);
        SipaIonicHooks.beforeHidePage('on', fn);
        SipaIonicHooks.beforeHidePage('trigger', null, 'ionic-home');
        expect(order).toEqual(['extra:ionic-home']);

        SipaIonicHooks.beforeHidePage('off', fn);
        SipaIonicHooks.beforeHidePage('trigger', null, 'ionic-details');
        expect(order).toEqual(['extra:ionic-home']);
    });

    it('throws on invalid hook type', () => {
        expect(() => SipaIonicHooks.beforeHidePage('invalid')).toThrow();
    });
});
