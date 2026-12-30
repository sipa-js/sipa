//----------------------------------------------------------------------------------------------------

function waitUntil(predicate, timeoutMs = 5000, intervalMs = 25) {
    return new Promise((resolve, reject) => {
        const deadline = Date.now() + timeoutMs;
        const tick = () => {
            if (predicate()) {
                resolve();
                return;
            }
            if (Date.now() >= deadline) {
                reject(new Error(`Timed out waiting for condition after ${timeoutMs}ms`));
                return;
            }
            setTimeout(tick, intervalMs);
        };
        tick();
    });
}

//----------------------------------------------------------------------------------------------------

describe('Mobile Ionic Starter App', function () {
    let initialHref;
    let initialState;

    beforeAll(function () {
        SipaTest.enableTestingMode();
    });

    beforeEach(function () {
        initialHref = window.location.href;
        initialState = window.history.state;
        document.documentElement.classList.remove('ion-palette-dark');
        SipaIonicPage.reset();
    });

    afterEach(function () {
        SipaIonicPage.reset();
        document.documentElement.classList.remove('ion-palette-dark');
        window.history.replaceState(initialState, '', initialHref);
    });

    it('loads SipaIonic runtime and renders the Home overview tab', async function () {
        expect(typeof SipaIonic).toEqual('function');
        expect(typeof SipaIonicPage).toEqual('function');
        expect(typeof SipaIonicHooks).toEqual('function');

        await SipaIonicPage.load('home');
        await waitUntil(() =>
            document.querySelector('ion-tab[tab="overview"]')?.innerText?.includes('Welcome Home')
        );

        expect(SipaIonicPage.currentPageId()).toEqual('home');
        expect(SipaIonicPage.currentTabId()).toEqual('overview');
    });

    it('switches tabs, updates <example-counter>, and populates Info lifecycle data', async function () {
        await SipaIonicPage.load('home');
        await waitUntil(() => Boolean(document.querySelector('ion-tab[tab="overview"]')));

        await SipaIonicPage.selectTab('elements');
        await waitUntil(() =>
            document.querySelector('example-counter ion-badge')?.textContent?.trim() === '0'
        );

        const badge = () => document.querySelector('example-counter ion-badge')?.textContent?.trim();
        const incBtn = [...document.querySelectorAll('example-counter ion-button')].find((el) =>
            el.textContent.includes('Increment')
        );
        const resetBtn = [...document.querySelectorAll('example-counter ion-button')].find((el) =>
            el.textContent.includes('Reset')
        );

        incBtn.click();
        await waitUntil(() => badge() === '1');
        expect(badge()).toEqual('1');

        resetBtn.click();
        await waitUntil(() => badge() === '0');
        expect(badge()).toEqual('0');

        await SipaIonicPage.selectTab('info');
        await waitUntil(() =>
            document.getElementById('home-info-sipa-version')?.textContent?.trim() === Sipa.getVersion()
        );
        expect(SipaIonicPage.currentTabId()).toEqual('info');
    });

    it('navigates to SettingsPage and toggles dark mode', async function () {
        await SipaIonicPage.load('settings');
        await waitUntil(() => Boolean(document.getElementById('settings-dark-mode-toggle')));

        const toggle = document.getElementById('settings-dark-mode-toggle');
        if (typeof customElements !== 'undefined' && typeof customElements.whenDefined === 'function') {
            await customElements.whenDefined('ion-toggle');
        }
        if (typeof toggle.componentOnReady === 'function') {
            await toggle.componentOnReady();
        }
        await waitUntil(() => Boolean(toggle.shadowRoot));

        const hadDarkBefore = document.documentElement.classList.contains('ion-palette-dark');
        toggle.click();
        await waitUntil(() =>
            document.documentElement.classList.contains('ion-palette-dark') !== hadDarkBefore
        );
        expect(document.documentElement.classList.contains('ion-palette-dark')).toEqual(!hadDarkBefore);
    });
});

//----------------------------------------------------------------------------------------------------
