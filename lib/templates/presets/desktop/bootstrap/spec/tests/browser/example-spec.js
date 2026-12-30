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

describe('Desktop Starter App (Bootstrap 5)', function () {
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
        const modalEl = document.getElementById('demoModal');
        if (modalEl && typeof window.bootstrap !== 'undefined') {
            const instance = window.bootstrap.Modal.getInstance(modalEl);
            if (instance) {
                instance.dispose();
            }
        }
        document.querySelectorAll('.modal-backdrop').forEach((el) => el.remove());
        document.body.classList.remove('modal-open');
        document.body.style.removeProperty('overflow');
        document.body.style.removeProperty('padding-right');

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
        await waitUntil(() => Boolean(document.querySelector('example-counter .badge')));

        const badge = () => document.querySelector('example-counter .badge')?.textContent?.trim();

        expect(badge()).toEqual('0');
        clickCounterButton('Increment');
        await waitUntil(() => badge() === '1');
        expect(badge()).toEqual('1');

        clickCounterButton('−');
        await waitUntil(() => badge() === '0');
        expect(badge()).toEqual('0');

        clickCounterButton('Increment');
        await waitUntil(() => badge() === '1');
        clickCounterButton('Reset');
        await waitUntil(() => badge() === '0');
        expect(badge()).toEqual('0');
    });

    it('loads Bootstrap 5, toggles data-bs-theme, and opens/closes the demo modal', async function () {
        await loadPage('home');
        await waitUntil(() => Boolean(document.getElementById('theme-toggle')));

        expect(typeof window.bootstrap).toEqual('object');

        const beforeTheme = document.documentElement.getAttribute('data-bs-theme');
        document.getElementById('theme-toggle').click();

        const afterTheme = document.documentElement.getAttribute('data-bs-theme');
        expect(afterTheme).not.toEqual(beforeTheme);
        expect(localStorage.getItem('sipa-theme')).toEqual(afterTheme);

        const modalEl = document.getElementById('demoModal');
        const shownPromise = new Promise((resolve) => modalEl.addEventListener('shown.bs.modal', resolve, { once: true }));
        document.querySelector('button[data-bs-target="#demoModal"]').click();
        await shownPromise;
        expect(modalEl.classList.contains('show')).toEqual(true);

        const hiddenPromise = new Promise((resolve) => modalEl.addEventListener('hidden.bs.modal', resolve, { once: true }));
        document.querySelector('#demoModal .btn-close').click();
        await hiddenPromise;
        expect(modalEl.classList.contains('show')).toEqual(false);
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
