const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const SipaCliDelete = require('../../../bin/cli/tasks/_delete');
const SipaCliIndexManager = require('../../../bin/cli/_index-manager');
const SipaCliTools = require('../../../bin/cli/_tools');

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const CLI_PATH = path.join(REPO_ROOT, 'bin', 'cli', 'cli.js');

describe('SipaCliDelete', () => {
    let tmpDir;

    beforeEach(() => {
        tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sipa-delete-spec-'));
    });

    afterEach(() => {
        if (tmpDir && fs.existsSync(tmpDir)) {
            fs.rmSync(tmpDir, { recursive: true, force: true });
        }
        SipaCliTools.cached_config = null;
    });

    const scaffoldProject = (type = 'desktop', preset = null, name = 'del-app') => {
        const args = [
            CLI_PATH, 'new',
            '--type', type,
            '--name', name,
            '--version', '0.1.0',
            '--author', 'Test',
            '--email', 'test@example.com',
        ];
        if (preset) {
            args.push('--preset', preset);
        }
        execFileSync(process.execPath, args, { cwd: tmpDir, stdio: 'pipe' });
        return path.join(tmpDir, name);
    };

    const runCli = (cwd, args) =>
        spawnSync(process.execPath, [CLI_PATH, ...args], {
            cwd,
            encoding: 'utf8',
        });

    describe('.optionDefinitions()', () => {
        it('includes long-only delete options with no aliases', () => {
            const defs = SipaCliDelete.optionDefinitions();
            expect(defs.map((d) => d.name).sort()).toEqual(['dry-run', 'help', 'name', 'type', 'yes']);
            defs.forEach((def) => expect(def.alias).toBeUndefined());
        });
    });

    it('supports sipa delete --help and sipa help delete', () => {
        const res1 = runCli(tmpDir, ['delete', '--help']);
        expect(res1.status).toBe(0);
        expect(res1.stdout).toContain('sipa delete');
        expect(res1.stdout).toContain('dry-run');

        const res2 = runCli(tmpDir, ['help', 'delete']);
        expect(res2.status).toBe(0);
        expect(res2.stdout).toContain('sipa delete');
        expect(res2.stdout).toContain('yes');
    });

    it('previews changes accurately on --dry-run (overriding --yes) without deleting or firing hooks', () => {
        const projectDir = scaffoldProject('desktop', 'plain', 'dry-run-app');
        const hookMarker = path.join(projectDir, '.hook-ran');
        const sipaJsonPath = path.join(projectDir, 'sipa.json');
        const sipaJson = JSON.parse(fs.readFileSync(sipaJsonPath, 'utf8'));
        sipaJson.hooks.before_delete = `node -e "require('fs').appendFileSync('.hook-ran', 'before\\n')"`;
        sipaJson.hooks.after_delete = `node -e "require('fs').appendFileSync('.hook-ran', 'after\\n')"`;
        fs.writeFileSync(sipaJsonPath, JSON.stringify(sipaJson, null, 2));

        execFileSync(process.execPath, [CLI_PATH, 'generate', '--type', 'page', '--name', 'admin/deep/users'], { cwd: projectDir, stdio: 'pipe' });

        const res = runCli(projectDir, ['delete', '--type', 'page', '--name', 'admin/deep/users', '--yes', '--dry-run']);
        expect(res.status).toBe(0);
        expect(res.stdout).toContain('Dry run: no files or index.html entries were deleted.');
        expect(res.stdout).toContain('app/views/pages/admin/deep/users/users.html');
        expect(res.stdout).toContain('app/views/pages/admin/deep/users');
        expect(res.stdout).toContain('app/views/pages/admin/deep');
        expect(res.stdout).toContain('app/views/pages/admin');
        expect(fs.existsSync(path.join(projectDir, 'app/views/pages/admin/deep/users/users.html'))).toBe(true);
        expect(fs.existsSync(hookMarker)).toBe(false);
    });

    it('deletes all 6 asset types with --yes, prunes empty parents, keeps roots, cleans index.html, and fires hooks', () => {
        const projectDir = scaffoldProject('desktop', 'plain', 'all-types-app');
        const hookLog = path.join(projectDir, '.delete-hooks.log');
        const sipaJsonPath = path.join(projectDir, 'sipa.json');
        const sipaJson = JSON.parse(fs.readFileSync(sipaJsonPath, 'utf8'));
        sipaJson.hooks.before_delete = `node -e "require('fs').appendFileSync('.delete-hooks.log', 'before\\n')"`;
        sipaJson.hooks.after_delete = `node -e "require('fs').appendFileSync('.delete-hooks.log', 'after\\n')"`;
        fs.writeFileSync(sipaJsonPath, JSON.stringify(sipaJson, null, 2));

        execFileSync(process.execPath, [CLI_PATH, 'generate', '--type', 'page', '--name', 'reports/monthly'], { cwd: projectDir, stdio: 'pipe' });
        execFileSync(process.execPath, [CLI_PATH, 'generate', '--type', 'layout', '--name', 'dialogs/mini'], { cwd: projectDir, stdio: 'pipe' });
        execFileSync(process.execPath, [CLI_PATH, 'generate', '--type', 'element', '--name', 'widgets/dropdown'], { cwd: projectDir, stdio: 'pipe' });
        execFileSync(process.execPath, [CLI_PATH, 'generate', '--type', 'component', '--name', 'legacy/old-box'], { cwd: projectDir, stdio: 'pipe' });
        execFileSync(process.execPath, [CLI_PATH, 'generate', '--type', 'style', '--name', 'modes/print-mode'], { cwd: projectDir, stdio: 'pipe' });
        execFileSync(process.execPath, [CLI_PATH, 'generate', '--type', 'javascript', '--name', 'helpers/math-helper'], { cwd: projectDir, stdio: 'pipe' });

        // Add references to verify warnings appear for single-word element and style
        fs.appendFileSync(path.join(projectDir, 'app/views/pages/home/home.html'), '\n<dropdown-element></dropdown-element>\n');
        fs.appendFileSync(path.join(projectDir, 'app/assets/style/app.scss'), '\n@use "modes/print-mode";\n');

        const cases = [
            { args: ['delete', '--type', 'page', '--name', 'reports/monthly', '--yes'], absent: 'app/views/pages/reports', keepRoot: 'app/views/pages' },
            { args: ['d', '--type', 'layout', '--name', 'dialogs/mini', '--yes'], absent: 'app/views/layouts/dialogs', keepRoot: 'app/views/layouts' },
            { args: ['--delete', '--type', 'element', '--name', 'widgets/dropdown', '--yes'], absent: 'app/assets/elements/widgets', keepRoot: 'app/assets/elements', expectOut: 'home.html' },
            { args: ['-d', '--type', 'component', '--name', 'legacy/old-box', '--yes'], absent: 'app/assets/components/legacy', keepRoot: 'app/assets/components' },
            { args: ['delete', '--type', 'style', '--name', 'modes/print-mode', '--yes'], absent: 'app/assets/style/modes', keepRoot: 'app/assets/style', expectOut: 'app.scss' },
            { args: ['delete', '--type', 'javascript', '--name', 'helpers/math-helper', '--yes'], absent: 'app/assets/js/helpers', keepRoot: 'app/assets/js' },
        ];

        for (const c of cases) {
            const res = runCli(projectDir, c.args);
            expect(res.status, `Failed for ${c.args.join(' ')}: ${res.stdout}\n${res.stderr}`).toBe(0);
            expect(fs.existsSync(path.join(projectDir, c.absent))).toBe(false);
            expect(fs.existsSync(path.join(projectDir, c.keepRoot))).toBe(true);
            if (c.expectOut) {
                expect(res.stdout).toContain(c.expectOut);
            }
        }

        const indexerOutput = execFileSync(process.execPath, [CLI_PATH, 'indexer', '--list'], { cwd: projectDir, encoding: 'utf8' });
        expect(indexerOutput).not.toContain('[0]');
        expect(indexerOutput).not.toContain('  - ');

        const hookEntries = fs.readFileSync(hookLog, 'utf8').trim().split('\n');
        expect(hookEntries.filter((x) => x === 'before').length).toBe(6);
        expect(hookEntries.filter((x) => x === 'after').length).toBe(6);
    }, 30000);

    it('preserves nested sub-pages when deleting mobile home page and preserves extra unknown files', () => {
        const projectDir = scaffoldProject('mobile', null, 'nested-mobile-app');
        const extraFile = path.join(projectDir, 'app/views/pages/home/custom-note.txt');
        fs.writeFileSync(extraFile, 'keep me');

        const res = runCli(projectDir, ['delete', '--type', 'page', '--name', 'home', '--yes']);
        expect(res.status).toBe(0);
        expect(res.stdout).toContain('Preserved entries inside');
        expect(fs.existsSync(path.join(projectDir, 'app/views/pages/home/home.html'))).toBe(false);
        expect(fs.existsSync(extraFile)).toBe(true);
        expect(fs.existsSync(path.join(projectDir, 'app/views/pages/home/overview/overview.html'))).toBe(true);
        expect(fs.existsSync(path.join(projectDir, 'app/views/pages/home/elements/elements.html'))).toBe(true);
        expect(fs.existsSync(path.join(projectDir, 'app/views/pages/home/info/info.html'))).toBe(true);

        const indexHtml = fs.readFileSync(path.join(projectDir, 'app/index.html'), 'utf8');
        expect(indexHtml).not.toContain('views/pages/home/home.js');
        expect(indexHtml).toContain('views/pages/home/overview/overview.js');
    });

    it('warns when deleting the default layout or a referenced page', () => {
        const projectDir = scaffoldProject('desktop', 'plain', 'warn-app');

        const pageRes = runCli(projectDir, ['delete', '--type', 'page', '--name', 'settings', '--dry-run']);
        expect(pageRes.status).toBe(0);
        expect(pageRes.stdout).toContain('Possible remaining references found');
        expect(pageRes.stdout).toContain('app/views/pages/home/home.html');

        const layoutRes = runCli(projectDir, ['delete', '--type', 'layout', '--name', 'default', '--dry-run']);
        expect(layoutRes.status).toBe(0);
        expect(layoutRes.stdout).toContain("Deleting default layout 'default'");
    });

    it('refuses path traversal, invalid names, and protected Tailwind style files with exit code 1', () => {
        const projectDir = scaffoldProject('desktop', 'tailwind', 'guard-app');

        for (const bad of ['../../config/init', '..', '/etc/passwd', '']) {
            const res = runCli(projectDir, ['delete', '--type', 'page', '--name', bad, '--yes']);
            expect(res.status, `Expected exit != 0 for '${bad}'`).toBe(1);
        }

        const twInput = runCli(projectDir, ['delete', '--type', 'style', '--name', 'tailwind.input', '--yes']);
        expect(twInput.status).toBe(1);
        expect(twInput.stdout).toContain('protected style');

        const twOutput = runCli(projectDir, ['delete', '--type', 'style', '--name', 'tailwind', '--yes']);
        expect(twOutput.status).toBe(1);
        expect(twOutput.stdout).toContain('protected style');

        expect(fs.existsSync(path.join(projectDir, 'app/assets/style/tailwind.input.css'))).toBe(true);
        expect(fs.existsSync(path.join(projectDir, 'app/assets/style/tailwind.css'))).toBe(true);
    });

    it('fails fast in non-TTY mode without --yes or --dry-run', () => {
        const projectDir = scaffoldProject('desktop', 'plain', 'nontty-app');
        const res = runCli(projectDir, ['delete', '--type', 'page', '--name', 'settings']);
        expect(res.status).toBe(1);
        expect(res.stdout).toContain('--yes');
        expect(fs.existsSync(path.join(projectDir, 'app/views/pages/settings/settings.html'))).toBe(true);
    });

    describe('SipaCliIndexManager.removeEntry() edge cases', () => {
        it('preserves CRLF endings and surrounding blank lines, escapes metacharacters, handles defer/reordered attrs, and returns boolean', () => {
            const projectDir = path.join(tmpDir, 'idx-crlf');
            fs.mkdirSync(path.join(projectDir, 'app'), { recursive: true });
            fs.writeFileSync(path.join(projectDir, 'sipa.json'), JSON.stringify({ type: 'desktop', base_app_dir: 'app' }));

            const indexPath = path.join(projectDir, 'app/index.html');
            const initial = [
                '<!DOCTYPE html>',
                '<html><head>',
                '<!-- LIB-JS -->',
                '    <script src="assets/js/a+b.v1.js" defer></script>',
                '',
                '    <script type="text/javascript" src="assets/js/keep.js"></script>',
                '    <script type="text/javascript" src="assets/js/aXb.v1.js"></script>',
                '    <link href="assets/style/custom.css" rel="stylesheet" />',
                '    <link rel="stylesheet" href="assets/style/keep.css">',
                '</head><body></body></html>',
            ].join('\r\n');
            fs.writeFileSync(indexPath, initial);

            const prevCwd = process.cwd();
            try {
                process.chdir(projectDir);
                SipaCliTools.cached_config = null;

                expect(SipaCliIndexManager.hasEntry('assets/js/a+b.v1.js')).toBe(true);
                expect(SipaCliIndexManager.removeEntry('assets/js/a+b.v1.js')).toBe(true);
                expect(SipaCliIndexManager.removeEntry('assets/js/a+b.v1.js')).toBe(false);
                expect(SipaCliIndexManager.removeEntry('assets/style/custom.css')).toBe(true);

                const updated = fs.readFileSync(indexPath, 'utf8');
                expect(updated).toContain('\r\n');
                expect(updated.replace(/\r\n/g, '')).not.toContain('\n');
                expect(updated).not.toContain('a+b.v1.js');
                expect(updated).not.toContain('custom.css');
                expect(updated).toContain('aXb.v1.js');
                expect(updated).toContain('keep.js');
                expect(updated).toContain('keep.css');
                // Preserved blank line between LIB-JS and keep.js
                expect(updated).toContain('<!-- LIB-JS -->\r\n\r\n    <script type="text/javascript" src="assets/js/keep.js"></script>');
            } finally {
                process.chdir(prevCwd);
            }
        });
    });
});
