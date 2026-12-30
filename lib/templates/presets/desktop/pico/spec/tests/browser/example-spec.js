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

function loadPage(pageId) {
    return new Promise((resolve, reject) => {
        SipaPage.load(pageId, {
            fade_effect: false,
            stack_page: false,
            success: () => resolve(),
            error: (err) => reject(err || new Error(`Failed to load page '${pageId}'`)),
        });
    });
}

function clickCounterButton(label) {
    const buttons = [...document.querySelectorAll('example-counter button')];
    const button = buttons.find((el) => el.textContent.includes(label));
    if (!button) {
        throw new Error(`Counter button '${label}' not found`);
    }
    button.click();
}

//----------------------------------------------------------------------------------------------------

describe('Desktop Starter App (Pico CSS v2)', function () {
    let initialHref;
    let initialState;
    let initialTheme;

    beforeAll(function () {
        SipaTest.enableTestingMode();
    });

    beforeEach(function () {
        initialHref = window.location.href;
        initialState = window.history.state;
        initialTheme = localStorage.getItem('sipa-theme');
        localStorage.removeItem('sipa-theme');
        SipaPage.reset();
    });

    afterEach(function () {
        const dialogEl = document.getElementById('pico-demo-dialog');
        if (dialogEl && dialogEl.open) {
            dialogEl.close();
        }
        SipaPage.reset();
        if (initialTheme === null) {
            localStorage.removeItem('sipa-theme');
        } else {
            localStorage.setItem('sipa-theme', initialTheme);
        }
        window.history.replaceState(initialState, '', initialHref);
    });

    it('renders HomePage and updates the interactive <example-counter>', async function () {
        await loadPage('home');
        await waitUntil(() => Boolean(document.querySelector('example-counter .pico-counter__value strong')));

        const value = () => document.querySelector('example-counter .pico-counter__value strong')?.textContent?.trim();

        expect(value()).toEqual('0');
        clickCounterButton('Increment');
        await waitUntil(() => value() === '1');
        expect(value()).toEqual('1');

        clickCounterButton('−');
        await waitUntil(() => value() === '0');
        expect(value()).toEqual('0');

        clickCounterButton('Increment');
        await waitUntil(() => value() === '1');
        clickCounterButton('Reset');
        await waitUntil(() => value() === '0');
        expect(value()).toEqual('0');
    });

    it('loads Pico CSS v2, toggles data-theme, and opens/closes the native dialog', async function () {
        await loadPage('home');
        await waitUntil(() => Boolean(document.getElementById('theme-toggle')));

        const picoBg = getComputedStyle(document.documentElement).getPropertyValue('--pico-background-color').trim();
        expect(picoBg.length).toBeGreaterThan(0);

        const beforeTheme = document.documentElement.getAttribute('data-theme');
        document.getElementById('theme-toggle').click();

        const afterTheme = document.documentElement.getAttribute('data-theme');
        expect(afterTheme).not.toEqual(beforeTheme);
        expect(localStorage.getItem('sipa-theme')).toEqual(afterTheme);

        const openDialogBtn = [...document.querySelectorAll('button')].find((el) => el.textContent.includes('Open Dialog'));
        openDialogBtn.click();
        await waitUntil(() => document.getElementById('pico-demo-dialog')?.hasAttribute('open'));

        document.querySelector('#pico-demo-dialog button.secondary').click();
        await waitUntil(() => !document.getElementById('pico-demo-dialog')?.hasAttribute('open'));
    });

    it('navigates to SettingsPage and synchronizes tabs with the URL', async function () {
        await loadPage('settings');
        await waitUntil(() => Boolean(document.querySelector('[data-tab-btn="info"]')));

        document.querySelector('[data-tab-btn="info"]').click();
        await waitUntil(() => document.querySelector('[data-tab-panel="info"]')?.hidden === false);

        expect(document.querySelector('[data-tab-panel="info"]').hidden).toEqual(false);
        expect(document.getElementById('settings-sipa-version').textContent.trim()).toEqual(Sipa.getVersion());
        expect(SipaUrl.getParams().tab).toEqual('info');
    });
});

//----------------------------------------------------------------------------------------------------
