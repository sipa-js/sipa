const SipaCliUpdate = require('../../../bin/cli/tasks/_update');
const SipaCliTools = require('../../../bin/cli/_tools');
const SipaCliMigrations = require('../../../bin/cli/_migrations');

describe('SipaCliUpdate', () => {
    describe('.optionDefinitions()', () => {
        it('includes update options', () => {
            const defs = SipaCliUpdate.optionDefinitions().map(d => d.name).sort();
            expect(defs).toEqual(['check', 'dry-run', 'help', 'project']);
        });

        it('uses snake-case option names only', () => {
            SipaCliUpdate.optionDefinitions().forEach(def => {
                expect(def.alias).toBeUndefined();
            });
        });
    });

    describe('.run()', () => {
        // resolve on the macrotask queue, so a caller that does not await us is
        // guaranteed to run ahead of the result instead of accidentally in order
        const delayed = (value) => new Promise((resolve) => setTimeout(() => resolve(value), 10));

        it('returns a promise for --help, so the cli can await it', () => {
            spyOn(console, 'log');
            expect(SipaCliUpdate.run(['--help']) instanceof Promise).toBeTrue();
        });

        it('returns a promise that settles after the update finished', async () => {
            spyOn(SipaCliTools, 'isRunningInsideValidSipaProject').and.returnValue(true);
            let project_updated = false;
            spyOn(SipaCliUpdate, '_updateCli').and.returnValue(delayed(false));
            spyOn(SipaCliUpdate, '_updateProject').and.callFake(() => project_updated = true);
            const result = SipaCliUpdate.run([]);
            expect(project_updated).toBeFalse();
            await result;
            expect(project_updated).toBeTrue();
        });

        it('sets the exit code instead of killing the process on --check', async () => {
            const original_exit_code = process.exitCode;
            spyOn(SipaCliTools, 'isRunningInsideValidSipaProject').and.returnValue(true);
            spyOn(SipaCliUpdate, '_check').and.returnValue(delayed(true));
            const result = SipaCliUpdate.run(['--check']);
            expect(process.exitCode).toEqual(original_exit_code);
            await result;
            expect(process.exitCode).toEqual(1);
            process.exitCode = original_exit_code;
        });
    });

    describe('._missingLibEntries()', () => {
        const TEMPLATE = [
            'assets/lib/jquery/jquery-3.5.1.js',
            'assets/lib/lodash/lodash.js',
            'assets/lib/sipa/sipa.js',
        ];

        it('returns nothing when the project has all template entries', () => {
            expect(SipaCliUpdate._missingLibEntries(TEMPLATE, TEMPLATE)).toEqual([]);
        });

        it('reports a missing entry with its template predecessor', () => {
            const project = ['assets/lib/jquery/jquery-3.5.1.js', 'assets/lib/sipa/sipa.js'];
            expect(SipaCliUpdate._missingLibEntries(TEMPLATE, project)).toEqual([
                {path: 'assets/lib/lodash/lodash.js', after: 'assets/lib/jquery/jquery-3.5.1.js'},
            ]);
        });

        it('uses null for an entry that is first in the template', () => {
            const project = ['assets/lib/lodash/lodash.js', 'assets/lib/sipa/sipa.js'];
            expect(SipaCliUpdate._missingLibEntries(TEMPLATE, project)).toEqual([
                {path: 'assets/lib/jquery/jquery-3.5.1.js', after: null},
            ]);
        });

        it('chains consecutive missing entries, so they keep the template order', () => {
            const project = ['assets/lib/sipa/sipa.js'];
            expect(SipaCliUpdate._missingLibEntries(TEMPLATE, project)).toEqual([
                {path: 'assets/lib/jquery/jquery-3.5.1.js', after: null},
                {path: 'assets/lib/lodash/lodash.js', after: 'assets/lib/jquery/jquery-3.5.1.js'},
            ]);
        });

        it('ignores entries outside of assets/lib', () => {
            const template = ['views/pages/home/home.js'].concat(TEMPLATE);
            const project = ['assets/lib/jquery/jquery-3.5.1.js', 'assets/lib/lodash/lodash.js', 'assets/lib/sipa/sipa.js'];
            expect(SipaCliUpdate._missingLibEntries(template, project)).toEqual([]);
        });

        it('never reports entries the user added on their own', () => {
            const project = TEMPLATE.concat(['assets/lib/bootstrap/bootstrap.js']);
            expect(SipaCliUpdate._missingLibEntries(TEMPLATE, project)).toEqual([]);
        });

        it('handles css entries alongside js entries', () => {
            const template = ['assets/lib/onsenui/css/onsenui.min.css'].concat(TEMPLATE);
            expect(SipaCliUpdate._missingLibEntries(template, TEMPLATE)).toEqual([
                {path: 'assets/lib/onsenui/css/onsenui.min.css', after: null},
            ]);
        });
    });

    describe('._updateProject()', () => {
        let printed = null;

        const run = (project_version, args = {}) => {
            spyOn(SipaCliUpdate, '_detectProjectSipaVersion').and.returnValue(project_version);
            SipaCliUpdate._updateProject(args);
        };

        beforeEach(() => {
            printed = [];
            spyOn(SipaCliTools, 'printLine').and.callFake((line) => printed.push(line));
            spyOn(SipaCliTools, 'readProjectSipaConfig').and.returnValue({type: 'desktop'});
            spyOn(SipaCliTools, 'readProjectPackageJson').and.returnValue({devDependencies: {sipa: '^0.0.1'}});
            spyOn(SipaCliTools, 'writeProjectPackageJson');
            spyOn(SipaCliTools, 'writeProjectSipaConfig');
            spyOn(SipaCliUpdate, '_updateLibFiles');
            spyOn(SipaCliUpdate, '_updateLibIndexEntries');
            spyOn(SipaCliMigrations, 'run');
        });

        it('changes nothing on a dry run', () => {
            run('0.0.1', {'dry-run': true});
            expect(SipaCliTools.writeProjectSipaConfig).not.toHaveBeenCalled();
            expect(SipaCliTools.writeProjectPackageJson).not.toHaveBeenCalled();
            expect(SipaCliMigrations.run).not.toHaveBeenCalled();
        });

        it('announces the sipa_version change on a dry run', () => {
            run('0.0.1', {'dry-run': true});
            expect(printed.join('\n')).toContain('sipa_version 0.0.1');
        });

        it('warns when the project is newer than the installed cli', () => {
            run('999.0.0');
            expect(printed.join('\n')).toContain('downgraded');
        });

        it('does not warn when the project is older than the installed cli', () => {
            run('0.0.1');
            expect(printed.join('\n')).not.toContain('downgraded');
        });

        it('does not warn when the project version is unknown', () => {
            run(null);
            expect(printed.join('\n')).not.toContain('downgraded');
        });

        it('fails before touching anything on an unreadable project version', () => {
            expect(() => run('unknown')).toThrowError(/unknown/);
            expect(SipaCliUpdate._updateLibFiles).not.toHaveBeenCalled();
            // must fail before announcing an update it cannot perform
            expect(printed.join('\n')).not.toContain('Updating project');
        });
    });

    describe('._check()', () => {
        let printed = null;

        const check = (project_version) => {
            spyOn(SipaCliUpdate, '_detectProjectSipaVersion').and.returnValue(project_version);
            return SipaCliUpdate._check();
        };

        beforeEach(() => {
            printed = [];
            spyOn(SipaCliTools, 'printLine').and.callFake((line) => printed.push(line));
            spyOn(SipaCliUpdate, '_fetchLatestVersion').and.returnValue(Promise.resolve(null));
        });

        it('reports an unreadable version instead of throwing', async () => {
            const stale = await check('unknown');
            expect(printed.join('\n')).toContain('invalid');
            expect(printed.join('\n')).toContain('unknown');
            expect(stale).toBeTrue();
        });

        it('cannot determine pending migrations for an unreadable version', async () => {
            await check('unknown');
            expect(printed.join('\n')).toContain('cannot be determined');
        });

        it('reports normally for a valid version', async () => {
            const stale = await check('0.0.1');
            expect(printed.join('\n')).not.toContain('invalid');
            expect(stale).toBeFalse();
        });

        it('treats an unversioned project as valid', async () => {
            await check(null);
            expect(printed.join('\n')).not.toContain('invalid');
        });
    });
});
