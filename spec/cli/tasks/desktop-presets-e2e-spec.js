const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const {
    startStaticServer,
    launchTemplateBrowser,
    openTrackedPage,
} = require('../helpers/template-browser-helper');

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const CLI_PATH = path.join(REPO_ROOT, 'bin', 'cli', 'cli.js');

const COUNTER_VALUE_SELECTORS = {
    plain: 'example-counter .example-counter__badge',
    bootstrap: 'example-counter .badge',
    pico: 'example-counter .pico-counter__value strong',
    tailwind: 'example-counter span.rounded-full',
};

async function verifyDesktopPresetInBrowser(browser, dir, { preset, label, expectFuchsia = false }) {
    const server = await startStaticServer(dir);
    try {
        const tracked = await openTrackedPage(browser, server.url);
        const { page } = tracked;
        try {
            // Wait for initial home page render
            await page.locator('h1').waitFor({ state: 'visible', timeout: 10000 });
            await page.locator('example-counter').waitFor({ state: 'visible', timeout: 10000 });

            tracked.assertNoErrors(`${label} (initial load)`);

            // Interactive SipaElement counter checks
            const valueLocator = page.locator(COUNTER_VALUE_SELECTORS[preset]);
            const incBtn = page.locator('example-counter button', { hasText: 'Increment' });
            const decBtn = page.locator('example-counter button', { hasText: '−' });
            const resetBtn = page.locator('example-counter button', { hasText: 'Reset' });

            expect((await valueLocator.textContent()).trim()).toBe('0');
            await incBtn.click();
            await page.waitForFunction(
                (sel) => document.querySelector(sel)?.textContent?.trim() === '1',
                COUNTER_VALUE_SELECTORS[preset]
            );
            await decBtn.click();
            await page.waitForFunction(
                (sel) => document.querySelector(sel)?.textContent?.trim() === '0',
                COUNTER_VALUE_SELECTORS[preset]
            );
            await incBtn.click();
            await incBtn.click();
            await page.waitForFunction(
                (sel) => document.querySelector(sel)?.textContent?.trim() === '2',
                COUNTER_VALUE_SELECTORS[preset]
            );
            await resetBtn.click();
            await page.waitForFunction(
                (sel) => document.querySelector(sel)?.textContent?.trim() === '0',
                COUNTER_VALUE_SELECTORS[preset]
            );

            // Theme toggle checks
            const readThemeState = () => page.evaluate((p) => {
                const html = document.documentElement;
                return {
                    stored: localStorage.getItem('sipa-theme'),
                    active: p === 'bootstrap'
                        ? html.getAttribute('data-bs-theme')
                        : p === 'tailwind'
                            ? (html.classList.contains('dark') ? 'dark' : 'light')
                            : html.getAttribute('data-theme'),
                };
            }, preset);

            const beforeTheme = await readThemeState();
            await page.locator('#theme-toggle').click();
            const afterTheme = await readThemeState();
            expect(afterTheme.stored).not.toBe(beforeTheme.stored);
            expect(afterTheme.active).toBe(afterTheme.stored);
            expect(afterTheme.active).not.toBe(beforeTheme.active);

            // Preset-specific checks
            if (preset === 'plain') {
                const sipaBg = await page.evaluate(() =>
                    getComputedStyle(document.documentElement).getPropertyValue('--sipa-bg').trim()
                );
                expect(sipaBg.length).toBeGreaterThan(0);
            } else if (preset === 'bootstrap') {
                const hasBootstrap = await page.evaluate(() => typeof window.bootstrap === 'object');
                expect(hasBootstrap).toBe(true);
                await page.locator('button[data-bs-target="#demoModal"]').click();
                await page.locator('#demoModal.show').waitFor({ state: 'visible', timeout: 5000 });
                await page.locator('#demoModal .btn-close').click();
                await page.locator('#demoModal.show').waitFor({ state: 'hidden', timeout: 5000 });
            } else if (preset === 'pico') {
                const picoBg = await page.evaluate(() =>
                    getComputedStyle(document.documentElement).getPropertyValue('--pico-background-color').trim()
                );
                expect(picoBg.length).toBeGreaterThan(0);
                await page.locator('button', { hasText: 'Open Dialog' }).click();
                await page.waitForFunction(() => document.getElementById('pico-demo-dialog')?.hasAttribute('open'));
                await page.locator('#pico-demo-dialog button.secondary').click();
                await page.waitForFunction(() => !document.getElementById('pico-demo-dialog')?.hasAttribute('open'));
            } else if (preset === 'tailwind') {
                const headerPos = await page.evaluate(() =>
                    getComputedStyle(document.querySelector('header')).position
                );
                expect(headerPos).toBe('sticky');
                if (expectFuchsia) {
                    const bgColor = await page.evaluate(() => {
                        const el = document.querySelector('.bg-fuchsia-700');
                        return el ? getComputedStyle(el).backgroundColor : null;
                    });
                    expect(bgColor).toBeTruthy();
                    expect(bgColor).not.toBe('rgba(0, 0, 0, 0)');
                }
            }

            // Navigate to settings and switch tabs
            await page.locator('[data-nav-page="settings"]').click();
            await page.locator('[data-tab-btn="info"]').waitFor({ state: 'visible', timeout: 10000 });
            await page.locator('[data-tab-btn="info"]').click();
            await page.locator('[data-tab-panel="info"]').waitFor({ state: 'visible', timeout: 5000 });

            const versionInfo = await page.evaluate(() => ({
                displayed: document.getElementById('settings-sipa-version')?.textContent?.trim(),
                expected: Sipa.getVersion(),
                url: window.location.href,
            }));
            expect(versionInfo.displayed).not.toBe('-');
            expect(versionInfo.displayed).toBe(versionInfo.expected);
            expect(versionInfo.url).toContain('tab=info');

            // Navigate back to home — tab=info must not leak from Settings to Home
            await page.locator('[data-nav-page="home"]').click();
            await page.locator('example-counter').waitFor({ state: 'visible', timeout: 10000 });
            expect(page.url()).not.toContain('tab=info');

            // Browser Back restores Settings with its own tab=info parameter intact
            await page.goBack();
            await page.locator('[data-tab-panel="info"]').waitFor({ state: 'visible', timeout: 10000 });
            expect(page.url()).toContain('tab=info');

            tracked.assertNoErrors(`${label} (after interactions)`);
        } finally {
            await tracked.close();
        }

        // Direct deep-link to ?page=settings&tab=info
        const deepLink = await openTrackedPage(browser, `${server.url}/?page=settings&tab=info`);
        try {
            await deepLink.page.locator('[data-tab-panel="info"]').waitFor({ state: 'visible', timeout: 10000 });
            deepLink.assertNoErrors(`${label} (deep link)`);
        } finally {
            await deepLink.close();
        }
    } finally {
        await server.close();
    }
}

describe('Desktop CSS presets e2e CLI workflow', () => {
    let tmpDir;
    let browser;

    beforeAll(async () => {
        browser = await launchTemplateBrowser();
    }, 30000);

    afterAll(async () => {
        if (browser) {
            await browser.close();
        }
    });

    beforeEach(() => {
        tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sipa-desktop-presets-'));
    });

    afterEach(() => {
        if (tmpDir && fs.existsSync(tmpDir)) {
            fs.rmSync(tmpDir, { recursive: true, force: true });
        }
    });

    const scaffoldAndBuild = (preset, appName) => {
        const args = [
            CLI_PATH,
            'new',
            '--type', 'desktop',
            '--name', appName,
            '--version', '0.1.0',
            '--author', 'Test Author',
            '--email', 'test@example.com',
        ];
        if (preset !== null) {
            args.push('--preset', preset);
        }
        execFileSync(process.execPath, args, { cwd: tmpDir, stdio: 'pipe' });

        const projectDir = path.join(tmpDir, appName);
        expect(fs.existsSync(path.join(projectDir, 'node_modules'))).toBe(false);
        expect(fs.existsSync(path.join(projectDir, 'app', 'assets', 'components', 'example'))).toBe(false);
        expect(fs.existsSync(path.join(projectDir, 'app', 'assets', 'elements', 'example-counter', 'example-counter.js'))).toBe(true);
        expect(fs.existsSync(path.join(projectDir, 'app', 'views', 'pages', 'settings', 'settings.html'))).toBe(true);

        const indexerOutput = execFileSync(
            process.execPath,
            [CLI_PATH, 'indexer', '--list'],
            { cwd: projectDir, encoding: 'utf8' }
        );
        expect(indexerOutput).not.toContain('[0]');
        expect(indexerOutput).not.toContain('  - ');

        const sipaJsonPath = path.join(projectDir, 'sipa.json');
        const sipaJson = JSON.parse(fs.readFileSync(sipaJsonPath, 'utf8'));
        sipaJson.hooks.before_build = '';
        sipaJson.hooks.after_build = '';
        fs.writeFileSync(sipaJsonPath, JSON.stringify(sipaJson, null, 2));

        execFileSync(process.execPath, [CLI_PATH, 'build'], { cwd: projectDir, stdio: 'pipe' });

        const distDir = path.join(projectDir, 'dist', 'default');
        const distIndex = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
        const minJs = fs.readFileSync(path.join(distDir, 'assets', 'js', 'app.min.js'), 'utf8');
        expect(distIndex).toContain('assets/js/app.min.js');
        expect(distIndex).toContain('assets/style/app.min.css');
        expect(minJs).toContain('ExampleCounter');
        expect(minJs).toContain('SettingsPage');
        expect(minJs).toContain('DefaultLayout');
        expect(() => new Function(minJs)).not.toThrow();

        return { projectDir, distDir, distIndex, minJs };
    };

    it('scaffolds, indexes, builds, and runs plain preset in Chromium (dev + dist)', async () => {
        const { projectDir, distDir } = scaffoldAndBuild(null, 'plain-default-app');
        expect(fs.existsSync(path.join(projectDir, 'app', 'assets', 'lib', 'bootstrap'))).toBe(false);
        expect(fs.existsSync(path.join(projectDir, 'app', 'assets', 'lib', 'pico'))).toBe(false);
        expect(fs.existsSync(path.join(projectDir, 'app', 'assets', 'style', 'tailwind.input.css'))).toBe(false);
        expect(fs.existsSync(path.join(distDir, 'assets', 'style', 'app.min.css'))).toBe(true);

        await verifyDesktopPresetInBrowser(browser, path.join(projectDir, 'app'), { preset: 'plain', label: 'plain-dev' });
        await verifyDesktopPresetInBrowser(browser, distDir, { preset: 'plain', label: 'plain-dist' });
    }, 60000);

    it('scaffolds, indexes, builds, and runs bootstrap preset offline in Chromium (dev + dist)', async () => {
        const { projectDir, distDir, distIndex } = scaffoldAndBuild('bootstrap', 'bootstrap-e2e-app');
        expect(distIndex).toContain('assets/lib/bootstrap/bootstrap.min.css');
        expect(distIndex).toContain('assets/lib/bootstrap/bootstrap.bundle.min.js');
        expect(fs.existsSync(path.join(distDir, 'assets', 'lib', 'bootstrap', 'bootstrap.min.css'))).toBe(true);
        expect(fs.existsSync(path.join(distDir, 'assets', 'lib', 'bootstrap', 'bootstrap.bundle.min.js'))).toBe(true);

        await verifyDesktopPresetInBrowser(browser, path.join(projectDir, 'app'), { preset: 'bootstrap', label: 'bootstrap-dev' });
        await verifyDesktopPresetInBrowser(browser, distDir, { preset: 'bootstrap', label: 'bootstrap-dist' });
    }, 60000);

    it('scaffolds, indexes, builds, and runs pico preset offline in Chromium (dev + dist)', async () => {
        const { projectDir, distDir, distIndex } = scaffoldAndBuild('pico', 'pico-e2e-app');
        expect(distIndex).toContain('assets/lib/pico/pico.min.css');
        expect(fs.existsSync(path.join(distDir, 'assets', 'lib', 'pico', 'pico.min.css'))).toBe(true);

        await verifyDesktopPresetInBrowser(browser, path.join(projectDir, 'app'), { preset: 'pico', label: 'pico-dev' });
        await verifyDesktopPresetInBrowser(browser, distDir, { preset: 'pico', label: 'pico-dist' });
    }, 60000);

    it('scaffolds, indexes, builds, recompiles, and runs tailwind preset in Chromium (dev + dist)', async () => {
        const { projectDir, distDir, distIndex } = scaffoldAndBuild('tailwind', 'tailwind-e2e-app');
        const pkg = JSON.parse(fs.readFileSync(path.join(projectDir, 'package.json'), 'utf8'));
        expect(pkg.devDependencies.tailwindcss).toBeTruthy();
        expect(distIndex).toContain('assets/style/tailwind.css');

        const distTailwindPath = path.join(distDir, 'assets', 'style', 'tailwind.css');
        const initialCss = fs.readFileSync(distTailwindPath, 'utf8');
        expect(initialCss).toContain('bg-lime-600');
        expect(initialCss).toContain('dark\\:bg-zinc-900');

        await verifyDesktopPresetInBrowser(browser, path.join(projectDir, 'app'), { preset: 'tailwind', label: 'tailwind-dev' });

        // Verify Tailwind recompiles newly added utility classes on sipa build and applies them in Chromium
        const homeHtmlPath = path.join(projectDir, 'app', 'views', 'pages', 'home', 'home.html');
        fs.appendFileSync(homeHtmlPath, '\n<div class="bg-fuchsia-700">Recompile test</div>\n', 'utf8');

        execFileSync(process.execPath, [CLI_PATH, 'build'], { cwd: projectDir, stdio: 'pipe' });

        const updatedCss = fs.readFileSync(distTailwindPath, 'utf8');
        expect(updatedCss).toContain('.bg-fuchsia-700');

        await verifyDesktopPresetInBrowser(browser, distDir, {
            preset: 'tailwind',
            label: 'tailwind-dist',
            expectFuchsia: true,
        });
    }, 60000);

    it('exits non-zero when an invalid --preset is passed', () => {
        const result = spawnSync(
            process.execPath,
            [
                CLI_PATH,
                'new',
                '--type', 'desktop',
                '--preset', 'bulma',
                '--name', 'invalid-preset-app',
                '--version', '0.1.0',
                '--author', 'Test',
                '--email', 'test@example.com',
            ],
            { cwd: tmpDir, encoding: 'utf8' }
        );
        expect(result.status).not.toBe(0);
        expect(result.stdout + result.stderr).toContain("Invalid preset 'bulma'");
    });
});
