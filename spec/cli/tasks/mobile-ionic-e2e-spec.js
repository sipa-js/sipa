const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const CLI_PATH = path.join(REPO_ROOT, 'bin', 'cli', 'cli.js');

describe('Mobile Ionic template e2e CLI workflow', () => {
    let tmpDir;

    beforeEach(() => {
        tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sipa-ionic-e2e-'));
    });

    afterEach(() => {
        if (tmpDir && fs.existsSync(tmpDir)) {
            fs.rmSync(tmpDir, { recursive: true, force: true });
        }
    });

    it('scaffolds, indexes, generates an Ionic page, and builds a valid offline dist bundle', () => {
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
    }, 30000);
});
