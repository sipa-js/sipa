describe('SipaIonicPage', () => {
    const baseUrl = window.location.pathname;

    const waitFor = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    const waitUntil = async (predicate, timeout = 2000, step = 15) => {
        const start = Date.now();
        while (Date.now() - start < timeout) {
            if (await predicate()) {
                return true;
            }
            await waitFor(step);
        }
        return Boolean(await predicate());
    };

    const waitForPopstate = (triggerFn, timeout = 1000) => {
        return new Promise((resolve) => {
            let done = false;
            const finish = () => {
                if (done) return;
                done = true;
                window.removeEventListener('popstate', finish);
                clearTimeout(timer);
                resolve();
            };
            const timer = setTimeout(finish, timeout);
            window.addEventListener('popstate', finish, { once: true });
            triggerFn();
        });
    };

    beforeAll(() => {
        SipaTest.enableTestingMode();
    });

    beforeEach(() => {
        window.__ionicTestLog = [];
        window.history.replaceState(null, '', baseUrl);
        SipaIonicPage.reset();
        SipaIonicHooks.reset();
        SipaIonicPage.setConfig({
            default_layout: 'ionic',
            history_trees: [
                ['ionic-home', 'ionic-details', 'ionic-settings'],
            ],
            keep_anchor: false,
            keep_params: true,
            cache_page_layout_requests: false,
            preserve_script_link_tags: true,
            sync_history: true,
            handle_overlay_back_button: true,
        });
    });

    afterEach(() => {
        SipaIonicPage.reset();
        SipaIonicHooks.reset();
        document.querySelectorAll('ion-app, ion-modal, ion-alert, ion-action-sheet, ion-popover').forEach((el) => el.remove());
        window.history.replaceState(null, '', baseUrl);
    });

    describe('SipaIonic.init', () => {
        it('waits for custom elements and invokes init callback', async () => {
            let called = false;
            await SipaIonic.init(() => {
                called = true;
            });
            expect(called).toEqual(true);
        });
    });

    describe('Navigation & URL handling', () => {
        it('loads pages, tracks currentPageId/currentLayoutId/currentPageClass and SipaBasicView.isLoaded', async () => {
            await SipaIonicPage.load('ionic-home');
            expect(SipaIonicPage.currentLayoutId()).toEqual('ionic');
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-home');
            expect(SipaIonicPage.currentPageClass()).toEqual(IonicHomePage);
            expect(IonicHomePage.isLoaded()).toEqual(true);
            expect(IonicDetailsPage.isLoaded()).toEqual(false);
            expect(IonicLayout.isLoaded()).toEqual(true);
            expect(SipaUrl.getParams().page).toEqual('ionic-home');
        });

        it('handles params, keep_params, remove_params, and anchors', async () => {
            await SipaIonicPage.load('ionic-home', { params: { foo: 'bar', temp: '1' }, anchor: 'top' });
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-home', foo: 'bar', temp: '1' });
            expect(SipaUrl.getAnchor()).toEqual('top');

            await SipaIonicPage.load('ionic-details', { remove_params: ['temp'], keep_anchor: true });
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-details', foo: 'bar' });
            expect(SipaUrl.getAnchor()).toEqual('top');

            await SipaIonicPage.load('ionic-settings', { keep_params: false, keep_anchor: false });
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-settings' });
            expect(SipaUrl.getAnchor()).toEqual(undefined);
        });

        it('preserves initial deep-link params and restores them on popPage when config.keep_params is false', async () => {
            SipaIonicPage.reset();
            SipaIonicPage.setConfig({
                default_layout: 'ionic',
                keep_anchor: false,
                keep_params: false,
                sync_history: true,
                push_tab_history: true,
                handle_overlay_back_button: true,
            });
            window.history.replaceState(null, '', SipaUrl.setParamsOfUrl(SipaUrl.getUrlWithoutParamsAndAnchor(SipaUrl.getUrl()), { page: 'ionic-home', ref: 'deep' }));

            await SipaIonicPage.load('ionic-home');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-home', ref: 'deep' });

            await SipaIonicPage.load('ionic-details');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-details' });

            await SipaIonicPage.popPage();
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-home');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-home', ref: 'deep' });
        });

        it('supports replace: true without growing stack depth', async () => {
            await SipaIonicPage.load('ionic-home');
            await SipaIonicPage.load('ionic-details');
            expect(SipaIonicPage.getPageStack().length).toEqual(2);

            await SipaIonicPage.load('ionic-settings', { replace: true });
            expect(SipaIonicPage.getPageStack().length).toEqual(2);
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-settings');
            expect(window.history.state.sipaIonicIndex).toEqual(1);

            await SipaIonicPage.popPage();
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-home');
        });

        it('supports reset: true and rewinds browser history cleanly', async () => {
            await SipaIonicPage.load('ionic-home');
            await SipaIonicPage.load('ionic-details');
            await SipaIonicPage.load('ionic-settings');
            expect(SipaIonicPage.getPageStack().length).toEqual(3);
            expect(window.history.state.sipaIonicIndex).toEqual(2);

            await SipaIonicPage.load('ionic-home', { reset: true });
            expect(SipaIonicPage.getPageStack().length).toEqual(1);
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-home');
            expect(window.history.state.sipaIonicIndex).toEqual(0);
            expect(await SipaIonicPage.popPage()).toEqual(false);
        });
    });

    describe('Android PWA Back button & Browser History sync', () => {
        it('pops stack on window.history.back() and restores on window.history.forward()', async () => {
            await SipaIonicPage.load('ionic-home');
            await SipaIonicPage.load('ionic-details');
            await SipaIonicPage.load('ionic-settings');
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-settings');
            expect(SipaIonicPage.getPageStack().length).toEqual(3);

            window.__ionicTestLog = [];
            await waitForPopstate(() => window.history.back());
            await waitUntil(() => SipaIonicPage.currentPageId() === 'ionic-details');
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-details');
            expect(SipaUrl.getParams().page).toEqual('ionic-details');
            expect(SipaIonicPage.getPageStack().length).toEqual(2);
            expect(window.__ionicTestLog.map((e) => `${e.event}:${e.page}`)).toEqual([
                'onHide:ionic-settings',
                'onDestroy:ionic-settings',
                'onShow:ionic-details',
            ]);

            await waitForPopstate(() => window.history.back());
            await waitUntil(() => SipaIonicPage.currentPageId() === 'ionic-home');
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-home');
            expect(SipaUrl.getParams().page).toEqual('ionic-home');
            expect(SipaIonicPage.getPageStack().length).toEqual(1);

            await waitForPopstate(() => window.history.forward());
            await waitUntil(() => SipaIonicPage.currentPageId() === 'ionic-details');
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-details');
            expect(SipaUrl.getParams().page).toEqual('ionic-details');
            expect(SipaIonicPage.getPageStack().length).toEqual(2);
        });

        it('keeps history synced when clicking <ion-back-button>', async () => {
            await SipaIonicPage.load('ionic-home');
            await SipaIonicPage.load('ionic-details');
            expect(window.history.state.sipaIonicIndex).toEqual(1);

            const backBtn = document.getElementById('details-back-button');
            expect(backBtn).not.toBeNull();
            await waitForPopstate(() => backBtn.click());
            await waitUntil(() => SipaIonicPage.currentPageId() === 'ionic-home');
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-home');
            expect(window.history.state.sipaIonicIndex).toEqual(0);
            expect(SipaIonicPage.getPageStack().length).toEqual(1);
        });

        it('seeds both ion-nav and browser history for deep-link history_trees', async () => {
            await SipaIonicPage.load('ionic-settings');
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-settings');
            expect(SipaIonicPage.getPageStack().map((p) => p.page_id)).toEqual([
                'ionic-home',
                'ionic-details',
                'ionic-settings',
            ]);
            expect(window.history.state.sipaIonicIndex).toEqual(2);

            await waitForPopstate(() => window.history.back());
            await waitUntil(() => SipaIonicPage.currentPageId() === 'ionic-details');
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-details');
            expect(SipaUrl.getParams().page).toEqual('ionic-details');

            await waitForPopstate(() => window.history.back());
            await waitUntil(() => SipaIonicPage.currentPageId() === 'ionic-home');
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-home');
            expect(SipaUrl.getParams().page).toEqual('ionic-home');
        });
    });

    describe('Overlay back-button priority', () => {
        it('closes an open ion-modal on history.back() without popping the page', async () => {
            await SipaIonicPage.load('ionic-home');
            await SipaIonicPage.load('ionic-details');

            const modal = document.createElement('ion-modal');
            modal.innerHTML = '<div class="ion-page"><ion-content>Modal</ion-content></div>';
            document.body.appendChild(modal);
            await customElements.whenDefined('ion-modal');
            let dismissed = false;
            modal.addEventListener('ionModalDidDismiss', () => {
                dismissed = true;
            });
            await modal.present();
            expect(window.history.state.type).toEqual('overlay');

            await waitForPopstate(() => window.history.back());
            await waitUntil(() => dismissed);
            expect(dismissed).toEqual(true);
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-details');
            expect(SipaIonicPage.getPageStack().length).toEqual(2);

            // Next Back immediately pops the page (no extra ghost entry)
            await waitForPopstate(() => window.history.back());
            await waitUntil(() => SipaIonicPage.currentPageId() === 'ionic-home');
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-home');
        });

        it('cleans up overlay history marker when ion-modal is dismissed via UI', async () => {
            await SipaIonicPage.load('ionic-home');
            await SipaIonicPage.load('ionic-details');

            const modal = document.createElement('ion-modal');
            modal.innerHTML = '<div class="ion-page"><ion-content>Modal</ion-content></div>';
            document.body.appendChild(modal);
            await customElements.whenDefined('ion-modal');
            await modal.present();
            expect(window.history.state.type).toEqual('overlay');

            await waitForPopstate(() => modal.dismiss());
            await waitUntil(() => window.history.state && window.history.state.type === 'page');
            expect(window.history.state.type).toEqual('page');
            expect(window.history.state.page_id).toEqual('ionic-details');

            // Single Back pops straight to home
            await waitForPopstate(() => window.history.back());
            await waitUntil(() => SipaIonicPage.currentPageId() === 'ionic-home');
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-home');
        });

        it('closes an open ion-alert on history.back() without popping the page', async () => {
            await SipaIonicPage.load('ionic-home');
            await SipaIonicPage.load('ionic-details');

            const alertEl = document.createElement('ion-alert');
            alertEl.header = 'Test Alert';
            alertEl.buttons = ['OK'];
            let dismissed = false;
            alertEl.addEventListener('ionAlertDidDismiss', () => {
                dismissed = true;
            });
            document.body.appendChild(alertEl);
            await customElements.whenDefined('ion-alert');
            await alertEl.present();
            expect(window.history.state.type).toEqual('overlay');

            await waitForPopstate(() => window.history.back());
            await waitUntil(() => dismissed);
            expect(dismissed).toEqual(true);
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-details');
        });

        it('closes an open ion-menu on history.back() and navigates cleanly from an open menu', async () => {
            await SipaIonicPage.load('ionic-home');
            const menu = document.querySelector('ion-menu[menu-id="test-menu"]');
            expect(menu).not.toBeNull();
            await customElements.whenDefined('ion-menu');
            await menu.open();
            await waitUntil(() => window.history.state && window.history.state.overlayKind === 'menu');

            await waitForPopstate(() => window.history.back());
            await waitUntil(async () => !(await menu.isOpen()));
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-home');

            // Re-open menu and navigate directly to ionic-settings
            await menu.open();
            await waitUntil(() => window.history.state && window.history.state.overlayKind === 'menu');
            await SipaIonicPage.load('ionic-settings');
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-settings');
            expect(window.history.state.type).toEqual('page');
            expect(window.history.state.page_id).toEqual('ionic-settings');

            // A single Back returns cleanly to ionic-home (no leftover menu marker)
            await waitForPopstate(() => window.history.back());
            await waitUntil(() => SipaIonicPage.currentPageId() === 'ionic-home');
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-home');
        });
    });

    describe('Offline Ionicons', () => {
        it('renders ion-icon SVG from local assets without CDN', async () => {
            await SipaIonicPage.load('ionic-home');
            await customElements.whenDefined('ion-icon');
            const icon = document.getElementById('test-home-icon');
            expect(icon).not.toBeNull();
            const rendered = await waitUntil(() => Boolean(icon.shadowRoot && icon.shadowRoot.querySelector('svg')), 2000);
            expect(rendered).toEqual(true);
        });
    });

    describe('Tabs (page_tab, history & data-page)', () => {
        it('lazy-loads default tab data-page, updates page_tab URL, and exposes currentTabId/isLoaded', async () => {
            await SipaIonicPage.load('ionic-tabs');
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-tabs');
            expect(SipaIonicPage.currentTabId()).toEqual('tab-one');
            expect(SipaIonicPage.currentTabPageId()).toEqual('ionic-tabs/tab-one');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-tabs', page_tab: 'tab-one' });
            expect(IonicTabsPage.isLoaded()).toEqual(true);
            expect(IonicTabsTabOnePage.isLoaded()).toEqual(true);
            expect(IonicTabsTabTwoPage.isLoaded()).toEqual(false);
            expect(document.getElementById('tab-one-marker')).not.toBeNull();
            expect(document.getElementById('tab-two-marker')).toBeNull();
        });

        it('switches tabs via selectTab and ion-tab-button click with lifecycle, DOM preservation, and Back/Forward history', async () => {
            await SipaIonicPage.load('ionic-tabs');
            const input = document.getElementById('tab-one-input');
            input.value = 'keep-me';

            window.__ionicTestLog = [];
            await SipaIonicPage.selectTab('tab-two');
            expect(SipaIonicPage.currentTabId()).toEqual('tab-two');
            expect(SipaIonicPage.currentTabPageId()).toEqual('ionic-tabs/tab-two');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-tabs', page_tab: 'tab-two' });
            expect(window.history.state.sipaIonicIndex).toEqual(1);
            expect(document.getElementById('tab-two-marker')).not.toBeNull();
            expect(window.__ionicTestLog.map((e) => `${e.event}:${e.page}`)).toEqual([
                'onHide:ionic-tabs/tab-one',
                'onInit:ionic-tabs/tab-two',
                'onShow:ionic-tabs/tab-two',
            ]);

            // Browser Back steps back to tab-one without destroying tab-one DOM state
            window.__ionicTestLog = [];
            await waitForPopstate(() => window.history.back());
            await waitUntil(() => SipaIonicPage.currentTabId() === 'tab-one');
            expect(SipaIonicPage.currentTabId()).toEqual('tab-one');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-tabs', page_tab: 'tab-one' });
            expect(document.getElementById('tab-one-input').value).toEqual('keep-me');
            expect(window.__ionicTestLog.map((e) => `${e.event}:${e.page}`)).toEqual([
                'onHide:ionic-tabs/tab-two',
                'onShow:ionic-tabs/tab-one',
            ]);

            // Browser Forward steps forward to tab-two (without re-running onInit)
            window.__ionicTestLog = [];
            await waitForPopstate(() => window.history.forward());
            await waitUntil(() => SipaIonicPage.currentTabId() === 'tab-two');
            expect(SipaIonicPage.currentTabId()).toEqual('tab-two');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-tabs', page_tab: 'tab-two' });
            expect(window.__ionicTestLog.map((e) => `${e.event}:${e.page}`)).toEqual([
                'onHide:ionic-tabs/tab-one',
                'onShow:ionic-tabs/tab-two',
            ]);

            // Clicking <ion-tab-button> updates page_tab and pushes history too
            const btnOne = document.querySelector('ion-tab-button[tab="tab-one"]');
            expect(btnOne).not.toBeNull();
            btnOne.click();
            await waitUntil(() => SipaIonicPage.currentTabId() === 'tab-one' && window.history.state.sipaIonicIndex === 2);
            expect(SipaIonicPage.currentTabId()).toEqual('tab-one');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-tabs', page_tab: 'tab-one' });
            expect(window.history.state.sipaIonicIndex).toEqual(2);
        });

        it('mixes tabbed and non-tabbed pages cleanly on the stack and strips page_tab on non-tabbed pages', async () => {
            await SipaIonicPage.load('ionic-tabs');
            await SipaIonicPage.selectTab('tab-two');
            await SipaIonicPage.load('ionic-settings');
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-settings');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-settings' });
            expect(SipaIonicPage.currentTabId()).toEqual(undefined);

            await waitForPopstate(() => window.history.back());
            await waitUntil(() => SipaIonicPage.currentPageId() === 'ionic-tabs');
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-tabs');
            expect(SipaIonicPage.currentTabId()).toEqual('tab-two');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-tabs', page_tab: 'tab-two' });

            await waitForPopstate(() => window.history.back());
            await waitUntil(() => SipaIonicPage.currentTabId() === 'tab-one');
            expect(SipaIonicPage.currentTabId()).toEqual('tab-one');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-tabs', page_tab: 'tab-one' });
        });

        it('pops a tabbed page with multiple visited tabs back to the previous page in a single popPage() call', async () => {
            await SipaIonicPage.load('ionic-home');
            await SipaIonicPage.load('ionic-tabs');
            await SipaIonicPage.selectTab('tab-two');
            expect(window.history.state.sipaIonicIndex).toEqual(2);

            const popped = await SipaIonicPage.popPage();
            expect(popped).toEqual(true);
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-home');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-home' });
            expect(window.history.state.sipaIonicIndex).toEqual(0);
        });

        it('supports deep-linking via ?page=ionic-tabs&page_tab=tab-two and load({ tab })', async () => {
            window.history.replaceState(null, '', `${baseUrl}?page=ionic-tabs&page_tab=tab-two`);
            await SipaIonicPage.load('ionic-tabs');
            expect(SipaIonicPage.currentTabId()).toEqual('tab-two');
            expect(SipaIonicPage.currentTabPageId()).toEqual('ionic-tabs/tab-two');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-tabs', page_tab: 'tab-two' });
            expect(document.getElementById('tab-two-marker')).not.toBeNull();

            await SipaIonicPage.load('ionic-tabs', { tab: 'tab-one' });
            expect(SipaIonicPage.currentTabId()).toEqual('tab-one');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-tabs', page_tab: 'tab-one' });
        });

        it('initializes default tab lazily when revealing a tabbed parent from history_trees', async () => {
            SipaIonicPage.reset();
            SipaIonicPage.setConfig({
                default_layout: 'ionic',
                history_trees: [['ionic-tabs', 'ionic-settings']],
                sync_history: true,
                push_tab_history: true,
                handle_overlay_back_button: true,
            });
            await SipaIonicPage.load('ionic-settings');
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-settings');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-settings' });

            await waitForPopstate(() => window.history.back());
            await waitUntil(() => SipaIonicPage.currentPageId() === 'ionic-tabs' && SipaIonicPage.currentTabId() === 'tab-one');
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-tabs');
            expect(SipaIonicPage.currentTabId()).toEqual('tab-one');
            expect(SipaIonicPage.currentTabPageId()).toEqual('ionic-tabs/tab-one');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-tabs', page_tab: 'tab-one' });
            expect(document.getElementById('tab-one-marker')).not.toBeNull();
        });

        it('uses replaceState instead of pushing history when push_tab_history is false', async () => {
            SipaIonicPage.reset();
            SipaIonicPage.setConfig({
                default_layout: 'ionic',
                sync_history: true,
                push_tab_history: false,
                handle_overlay_back_button: true,
            });
            await SipaIonicPage.load('ionic-tabs');
            expect(window.history.state.sipaIonicIndex).toEqual(0);

            await SipaIonicPage.selectTab('tab-two');
            expect(SipaIonicPage.currentTabId()).toEqual('tab-two');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-tabs', page_tab: 'tab-two' });
            expect(window.history.state.sipaIonicIndex).toEqual(0);
        });

        it('syncs page_tab and Back/Forward history for inline ion-tabs without data-page', async () => {
            await SipaIonicPage.load('ionic-inline-tabs');
            expect(SipaIonicPage.currentTabId()).toEqual('alpha');
            expect(SipaIonicPage.currentTabPageId()).toEqual(undefined);
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-inline-tabs', page_tab: 'alpha' });

            const btnBeta = document.querySelector('ion-tab-button[tab="beta"]');
            expect(btnBeta).not.toBeNull();
            btnBeta.click();
            await waitUntil(() => SipaIonicPage.currentTabId() === 'beta' && window.history.state.sipaIonicIndex === 1);
            expect(SipaIonicPage.currentTabId()).toEqual('beta');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-inline-tabs', page_tab: 'beta' });

            await waitForPopstate(() => window.history.back());
            await waitUntil(() => SipaIonicPage.currentTabId() === 'alpha');
            expect(SipaIonicPage.currentTabId()).toEqual('alpha');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-inline-tabs', page_tab: 'alpha' });
        });
    });

    describe('_enqueue error propagation', () => {
        it('rejects failed tasks without stalling subsequent queued tasks', async () => {
            const boom = new Error('enqueue failure');
            const first = SipaIonicPage._enqueue(async () => {
                throw boom;
            });
            const second = SipaIonicPage._enqueue(async () => 'recovered');

            await expect(first).rejects.toThrow('enqueue failure');
            await expect(second).resolves.toEqual('recovered');
        });
    });

    describe('share_params', () => {
        it('shares global and grouped params across pages, updates on popPage, removes cleanly, and survives simulated reload on a foreign page', async () => {
            const config = {
                default_layout: 'ionic',
                keep_anchor: false,
                keep_params: false,
                share_params: {
                    locale: 'global',
                    date_from: ['ionic-home', 'ionic-details'],
                },
                sync_history: true,
                push_tab_history: true,
                handle_overlay_back_button: true,
            };
            SipaIonicPage.reset();
            SipaIonicPage.setConfig(config);
            window.history.replaceState(null, '', SipaUrl.setParamsOfUrl(SipaUrl.getUrlWithoutParamsAndAnchor(SipaUrl.getUrl()), {
                page: 'ionic-home',
                locale: 'de',
                date_from: '2026-01-01',
            }));

            await SipaIonicPage.load('ionic-home');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-home', locale: 'de', date_from: '2026-01-01' });

            // Foreign page ionic-settings keeps global locale but hides date_from
            await SipaIonicPage.load('ionic-settings');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-settings', locale: 'de' });

            // Navigating onward to participating ionic-details restores date_from
            await SipaIonicPage.load('ionic-details');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-details', locale: 'de', date_from: '2026-01-01' });

            // Updating shared params on ionic-details propagates back to ionic-home via popPage
            SipaUrl.setParam('locale', 'en');
            SipaUrl.setParam('date_from', '2026-03-15');
            await SipaIonicPage.popPage({ times: 2 });
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-home');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-home', locale: 'en', date_from: '2026-03-15' });

            // Removing a shared param on ionic-details removes it on ionic-home upon popPage
            await SipaIonicPage.load('ionic-details');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-details', locale: 'en', date_from: '2026-03-15' });
            SipaUrl.removeParam('date_from');
            await SipaIonicPage.popPage();
            expect(SipaIonicPage.currentPageId()).toEqual('ionic-home');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-home', locale: 'en' });

            // Simulate reload on non-participating ionic-settings with date_from stored in sessionStorage
            SipaUrl.setParam('date_from', '2026-04-20');
            await SipaIonicPage.load('ionic-settings');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-settings', locale: 'en' });

            SipaIonicPage._detachGlobalListeners();
            SipaIonicPage._disconnectNavigatorListeners();
            SipaIonicPage._stack = [];
            SipaIonicPage._is_first_load = true;
            SipaIonicPage._history_tree_loaded = false;
            SipaUrl._shared_params_memory = {};
            SipaIonicPage.setConfig(config);

            await SipaIonicPage.load('ionic-settings');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-settings', locale: 'en' });
            await SipaIonicPage.load('ionic-home');
            expect(SipaUrl.getParams()).toEqual({ page: 'ionic-home', locale: 'en', date_from: '2026-04-20' });
        });
    });
});
