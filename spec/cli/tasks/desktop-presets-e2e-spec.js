const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const CLI_PATH = path.join(REPO_ROOT, 'bin', 'cli', 'cli.js');

describe('Desktop CSS presets e2e CLI workflow', () => {
    let tmpDir;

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

    it('scaffolds, indexes, and builds plain preset (and default when --preset is omitted)', () => {
        const { projectDir, distDir } = scaffoldAndBuild(null, 'plain-default-app');
        expect(fs.existsSync(path.join(projectDir, 'app', 'assets', 'lib', 'bootstrap'))).toBe(false);
        expect(fs.existsSync(path.join(projectDir, 'app', 'assets', 'lib', 'pico'))).toBe(false);
        expect(fs.existsSync(path.join(projectDir, 'app', 'assets', 'style', 'tailwind.input.css'))).toBe(false);
        expect(fs.existsSync(path.join(distDir, 'assets', 'style', 'app.min.css'))).toBe(true);
    }, 30000);

    it('scaffolds, indexes, and builds bootstrap preset offline', () => {
        const { distDir, distIndex } = scaffoldAndBuild('bootstrap', 'bootstrap-e2e-app');
        expect(distIndex).toContain('assets/lib/bootstrap/bootstrap.min.css');
        expect(distIndex).toContain('assets/lib/bootstrap/bootstrap.bundle.min.js');
        expect(fs.existsSync(path.join(distDir, 'assets', 'lib', 'bootstrap', 'bootstrap.min.css'))).toBe(true);
        expect(fs.existsSync(path.join(distDir, 'assets', 'lib', 'bootstrap', 'bootstrap.bundle.min.js'))).toBe(true);
    }, 30000);

    it('scaffolds, indexes, and builds pico preset offline', () => {
        const { distDir, distIndex } = scaffoldAndBuild('pico', 'pico-e2e-app');
        expect(distIndex).toContain('assets/lib/pico/pico.min.css');
        expect(fs.existsSync(path.join(distDir, 'assets', 'lib', 'pico', 'pico.min.css'))).toBe(true);
    }, 30000);

    it('scaffolds, indexes, builds, and recompiles tailwind preset without local node_modules', () => {
        const { projectDir, distDir, distIndex } = scaffoldAndBuild('tailwind', 'tailwind-e2e-app');
        const pkg = JSON.parse(fs.readFileSync(path.join(projectDir, 'package.json'), 'utf8'));
        expect(pkg.devDependencies.tailwindcss).toBeTruthy();
        expect(distIndex).toContain('assets/style/tailwind.css');

        const distTailwindPath = path.join(distDir, 'assets', 'style', 'tailwind.css');
        const initialCss = fs.readFileSync(distTailwindPath, 'utf8');
        expect(initialCss).toContain('bg-lime-600');
        expect(initialCss).toContain('dark\\:bg-zinc-900');

        // Verify Tailwind recompiles newly added utility classes on sipa build
        const homeHtmlPath = path.join(projectDir, 'app', 'views', 'pages', 'home', 'home.html');
        fs.appendFileSync(homeHtmlPath, '\n<div class="bg-fuchsia-700">Recompile test</div>\n', 'utf8');

        execFileSync(process.execPath, [CLI_PATH, 'build'], { cwd: projectDir, stdio: 'pipe' });

        const updatedCss = fs.readFileSync(distTailwindPath, 'utf8');
        expect(updatedCss).toContain('.bg-fuchsia-700');
    }, 30000);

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
