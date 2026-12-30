const { execFileSync } = require('child_process');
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

async function verifyMobileIonicInBrowser(browser, dir, label) {
    const server = await startStaticServer(dir);
    try {
        const tracked = await openTrackedPage(browser, server.url);
        const { page } = tracked;
        try {
            // Initial load reaches home/overview tab
            await page.waitForFunction(
                () =>
                    window.location.href.includes('page=home') &&
                    window.location.href.includes('page_tab=overview') &&
                    document.querySelector('ion-tab[tab="overview"]')?.innerText?.includes('Welcome Home'),
                null,
                { timeout: 15000 }
            );
            tracked.assertNoErrors(`${label} (initial load)`);

            // Switch to elements tab and exercise <example-counter>
            await page.locator('ion-tab-button[tab="elements"]').click();
            await page.waitForFunction(
                () =>
                    window.location.href.includes('page_tab=elements') &&
                    document.querySelector('example-counter ion-badge')?.textContent?.trim() === '0',
                null,
                { timeout: 10000 }
            );
            await page.locator('example-counter ion-button', { hasText: 'Increment' }).click();
            await page.waitForFunction(
                () => document.querySelector('example-counter ion-badge')?.textContent?.trim() === '1',
                null,
                { timeout: 5000 }
            );

            // Switch to info tab and verify page lifecycle populated real Sipa version
            await page.locator('ion-tab-button[tab="info"]').click();
            await page.waitForFunction(
                () =>
                    window.location.href.includes('page_tab=info') &&
                    document.getElementById('home-info-sipa-version')?.textContent?.trim() === Sipa.getVersion(),
                null,
                { timeout: 10000 }
            );

            // Navigate to settings and toggle dark mode
            await page.evaluate(() => SipaIonicPage.load('settings'));
            await page.locator('#settings-dark-mode-toggle').waitFor({ state: 'visible', timeout: 10000 });
            const hadDarkBefore = await page.evaluate(() =>
                document.documentElement.classList.contains('ion-palette-dark')
            );
            await page.locator('#settings-dark-mode-toggle').click();
            await page.waitForFunction(
                (prev) => document.documentElement.classList.contains('ion-palette-dark') !== prev,
                hadDarkBefore,
                { timeout: 5000 }
            );

            tracked.assertNoErrors(`${label} (after interactions)`);
        } finally {
            await tracked.close();
        }
    } finally {
        await server.close();
    }
}

describe('Mobile Ionic template e2e CLI workflow', () => {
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
        tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sipa-ionic-e2e-'));
    });

    afterEach(() => {
        if (tmpDir && fs.existsSync(tmpDir)) {
            fs.rmSync(tmpDir, { recursive: true, force: true });
        }
    });

    it('scaffolds, indexes, generates an Ionic page, builds dist, and runs in Chromium (dev + dist)', async () => {
        execFileSync(
            process.execPath,
            [
                CLI_PATH,
                'new',
                '--type', 'mobile',
                '--name', 'ionic-e2e-app',
                '--version', '0.1.0',
                '--author', 'Test Author',
                '--email', 'test@example.com',
            ],
            { cwd: tmpDir, stdio: 'pipe' }
        );

        const projectDir = path.join(tmpDir, 'ionic-e2e-app');
        expect(fs.existsSync(path.join(projectDir, 'sipa.json'))).toBe(true);
        expect(fs.existsSync(path.join(projectDir, 'app', 'assets', 'lib', 'ionic', 'ionic.esm.js'))).toBe(true);
        expect(fs.existsSync(path.join(projectDir, 'app', 'assets', 'lib', 'ionicons', 'svg', 'home-outline.svg'))).toBe(true);
        expect(fs.existsSync(path.join(projectDir, 'app', 'assets', 'lib', 'onsenui'))).toBe(false);

        const indexerOutput = execFileSync(
            process.execPath,
            [CLI_PATH, 'indexer', '--list'],
            { cwd: projectDir, encoding: 'utf8' }
        );
        expect(indexerOutput).not.toContain('[0]');
        expect(indexerOutput).not.toContain('  - ');

        execFileSync(
            process.execPath,
            [CLI_PATH, 'generate', '--type', 'page', '--name', 'profile'],
            { cwd: projectDir, stdio: 'pipe' }
        );
        const profileHtml = fs.readFileSync(
            path.join(projectDir, 'app', 'views', 'pages', 'profile', 'profile.html'),
            'utf8'
        );
        expect(profileHtml).toContain('<ion-header>');
        expect(profileHtml).toContain('<ion-content');

        // Clear before_build hook so test does not bump version or invoke npm
        const sipaJsonPath = path.join(projectDir, 'sipa.json');
        const sipaJson = JSON.parse(fs.readFileSync(sipaJsonPath, 'utf8'));
        sipaJson.hooks.before_build = '';
        fs.writeFileSync(sipaJsonPath, JSON.stringify(sipaJson, null, 2));

        execFileSync(
            process.execPath,
            [CLI_PATH, 'build'],
            { cwd: projectDir, stdio: 'pipe' }
        );

        const distDir = path.join(projectDir, 'dist', 'default');
        const distIndex = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
        expect(distIndex).toContain('assets/lib/ionic/css/ionic.bundle.css');
        expect(distIndex).toContain('assets/lib/ionic/css/palettes/dark.class.css');
        expect(distIndex).toContain('<script type="module" src="assets/lib/ionic/ionic.esm.js"></script>');
        expect(distIndex).toContain('<script type="module" src="assets/lib/ionicons/ionicons.esm.js"></script>');
        expect(distIndex).toContain('assets/js/app.min.js');
        expect(distIndex).toContain('assets/style/app.min.css');

        expect(fs.existsSync(path.join(distDir, 'assets', 'lib', 'ionic', 'ionic.esm.js'))).toBe(true);
        expect(fs.existsSync(path.join(distDir, 'assets', 'lib', 'ionicons', 'svg', 'home-outline.svg'))).toBe(true);

        const minJs = fs.readFileSync(path.join(distDir, 'assets', 'js', 'app.min.js'), 'utf8');
        expect(minJs).toContain('SipaIonicPage');
        expect(minJs).not.toMatch(/^\s*import\s+/m);
        expect(() => new Function(minJs)).not.toThrow();

        await verifyMobileIonicInBrowser(browser, path.join(projectDir, 'app'), 'mobile-ionic-dev');
        await verifyMobileIonicInBrowser(browser, distDir, 'mobile-ionic-dist');
    }, 60000);
});
