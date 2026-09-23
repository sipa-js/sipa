const fs = require('fs');
const os = require('os');

const SipaCliMigrations = require('../../bin/cli/_migrations');
const SipaCliTools = require('../../bin/cli/_tools');

describe('SipaCliMigrations', () => {
    describe('._isValidVersion()', () => {
        // an empty version means 'project predates sipa_version', which is a valid
        // state and must not be rejected, otherwise sipa update breaks for exactly
        // those projects it is meant to fix
        [null, undefined, ''].forEach((value) => {
            it(`accepts ${JSON.stringify(value)} as unversioned project`, () => {
                expect(SipaCliMigrations._isValidVersion(value)).toBeTrue();
            });
        });

        ['0.9.55', '0.9', '1', '1.2.3.4', '10.20.30'].forEach((value) => {
            it(`accepts '${value}'`, () => {
                expect(SipaCliMigrations._isValidVersion(value)).toBeTrue();
            });
        });

        ['v0.9.55', '0.9.55-beta.1', 'unknown', '{{sipa_version}}', 'latest', '0.9.x', '0..1'].forEach((value) => {
            it(`rejects '${value}'`, () => {
                expect(SipaCliMigrations._isValidVersion(value)).toBeFalse();
            });
        });
    });

    describe('._assertVersion()', () => {
        it('turns an empty version into 0.0.0', () => {
            expect(SipaCliMigrations._assertVersion(null)).toEqual('0.0.0');
        });

        it('returns a valid version unchanged', () => {
            expect(SipaCliMigrations._assertVersion('0.9.55')).toEqual('0.9.55');
        });

        it('names the offending value in the error', () => {
            expect(() => SipaCliMigrations._assertVersion('unknown')).toThrowError(/unknown/);
        });

        it('names the context in the error', () => {
            expect(() => SipaCliMigrations._assertVersion('unknown', 'npm registry')).toThrowError(/npm registry/);
        });
    });

    describe('._compareVersions()', () => {
        it('treats an empty version as lower than anything', () => {
            expect(SipaCliMigrations._compareVersions(null, '0.0.1')).toEqual(-1);
        });

        it('pads missing segments with zero', () => {
            expect(SipaCliMigrations._compareVersions('0.9', '0.9.0')).toEqual(0);
        });

        // would break with a lexicographic comparison
        it('compares segments numerically', () => {
            expect(SipaCliMigrations._compareVersions('0.10.0', '0.9.55')).toEqual(1);
        });

        it('throws instead of silently treating garbage as 0.0.0', () => {
            expect(() => SipaCliMigrations._compareVersions('unknown', '0.9.55')).toThrowError(/unknown/);
        });

        it('throws on a prerelease, as sipa never produces one', () => {
            expect(() => SipaCliMigrations._compareVersions('0.9.55-beta.1', '0.9.55')).toThrowError();
        });
    });

    describe('.pendingFor()', () => {
        const all = [
            { version: '0.9.54', description: 'a', migrate: () => {} },
            { version: '0.9.55', description: 'b', migrate: () => {} },
            { version: '0.9.56', description: 'c', migrate: () => {} },
        ];
        it('returns migrations between ist and soll, ascending', () => {
            const r = SipaCliMigrations.pendingFor('0.9.54', '0.9.56', all);
            expect(r.map(m => m.version)).toEqual(['0.9.55', '0.9.56']);
        });
        it('returns empty when already current', () => {
            expect(SipaCliMigrations.pendingFor('0.9.56', '0.9.56', all)).toEqual([]);
        });
        it('includes boundary versions correctly', () => {
            const r = SipaCliMigrations.pendingFor('0.9.53', '0.9.55', all);
            expect(r.map(m => m.version)).toEqual(['0.9.54', '0.9.55']);
        });
        it('excludes migrations above soll', () => {
            const r = SipaCliMigrations.pendingFor('0.9.54', '0.9.55', all);
            expect(r.map(m => m.version)).toEqual(['0.9.55']);
        });
        it('throws on an unreadable current version', () => {
            expect(() => SipaCliMigrations.pendingFor('unknown', '0.9.56', all)).toThrowError(/unknown/);
        });
    });

    describe('._loadAll()', () => {
        let tmp_dir = null;

        const writeMigration = (file, version) => {
            fs.writeFileSync(`${tmp_dir}/${file}`, `module.exports = {version: ${JSON.stringify(version)}, description: 'x', migrate: () => {}};`);
        };

        beforeEach(() => {
            tmp_dir = fs.mkdtempSync(`${os.tmpdir()}/sipa-migrations-`);
        });

        afterEach(() => {
            fs.rmSync(tmp_dir, {recursive: true, force: true});
        });

        it('accepts the migrations shipped in lib/migrations', () => {
            expect(() => SipaCliMigrations._loadAll()).not.toThrow();
        });

        it('returns migrations with a version and a migrate function', () => {
            SipaCliMigrations._loadAll().forEach((migration) => {
                expect(SipaCliMigrations._isValidVersion(migration.version)).toBeTrue();
                expect(typeof migration.migrate).toEqual('function');
            });
        });

        it('every shipped migration matches its file name', () => {
            const dir = `${__dirname}/../../lib/migrations`;
            fs.readdirSync(dir).filter((f) => f.endsWith('.js')).forEach((file) => {
                expect(require(`${dir}/${file}`).version).toEqual(file.replace(/\.js$/, ''));
            });
        });

        it('loads a well formed migration directory', () => {
            writeMigration('0.9.55.js', '0.9.55');
            expect(SipaCliMigrations._loadAll(tmp_dir).map((m) => m.version)).toEqual(['0.9.55']);
        });

        it('throws when a migration declares an invalid version', () => {
            writeMigration('0.9.55.js', 'v0.9.55');
            expect(() => SipaCliMigrations._loadAll(tmp_dir)).toThrowError(/0\.9\.55\.js/);
        });

        it('throws when a migration has no version at all', () => {
            fs.writeFileSync(`${tmp_dir}/0.9.55.js`, `module.exports = {description: 'x', migrate: () => {}};`);
            expect(() => SipaCliMigrations._loadAll(tmp_dir)).toThrowError(/invalid version/);
        });

        it('throws when version and file name disagree', () => {
            writeMigration('0.9.55.js', '0.9.56');
            expect(() => SipaCliMigrations._loadAll(tmp_dir)).toThrowError(/must match/);
        });

        it('returns nothing when the directory does not exist', () => {
            expect(SipaCliMigrations._loadAll(`${tmp_dir}/nope`)).toEqual([]);
        });
    });

    describe('.run()', () => {
        let config = null;
        let written_versions = null;

        const migration = (version) => ({version, description: version, migrate: () => {}});

        beforeEach(() => {
            config = {type: 'desktop', sipa_version: '0.9.53'};
            written_versions = [];
            spyOn(SipaCliTools, 'printLine');
            spyOn(SipaCliTools, 'projectRootPath').and.returnValue('/project');
            spyOn(SipaCliTools, 'projectBaseAppPath').and.returnValue('/project/app');
            spyOn(SipaCliTools, 'readProjectSipaConfig').and.callFake(() => Object.assign({}, config));
            spyOn(SipaCliTools, 'writeProjectSipaConfig').and.callFake((c) => {
                config = c;
                written_versions.push(c.sipa_version);
            });
        });

        it('sets sipa_version to the target version when nothing is pending', () => {
            spyOn(SipaCliMigrations, '_loadAll').and.returnValue([]);
            SipaCliMigrations.run('0.9.53', '0.9.56');
            expect(written_versions).toEqual(['0.9.56']);
        });

        it('writes the intermediate version after every migration and the target at the end', () => {
            spyOn(SipaCliMigrations, '_loadAll').and.returnValue([migration('0.9.54'), migration('0.9.55')]);
            SipaCliMigrations.run('0.9.53', '0.9.56');
            expect(written_versions).toEqual(['0.9.54', '0.9.55', '0.9.56']);
        });

        it('does not write again when the version is already the target', () => {
            spyOn(SipaCliMigrations, '_loadAll').and.returnValue([migration('0.9.56')]);
            SipaCliMigrations.run('0.9.53', '0.9.56');
            expect(written_versions).toEqual(['0.9.56']);
        });

        it('stops at the last successful migration when one fails', () => {
            const failing = {version: '0.9.55', description: 'boom', migrate: () => { throw new Error('boom'); }};
            spyOn(SipaCliMigrations, '_loadAll').and.returnValue([migration('0.9.54'), failing]);
            spyOn(console, 'error');
            spyOn(process, 'exit').and.throwError('exit');
            expect(() => SipaCliMigrations.run('0.9.53', '0.9.56')).toThrowError('exit');
            expect(written_versions).toEqual(['0.9.54']);
        });
    });
});
