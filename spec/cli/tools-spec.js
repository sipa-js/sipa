const fs = require('fs');
const os = require('os');
const path = require('path');

const SipaCliTools = require('../../bin/cli/_tools');

describe('SipaCliTools', () => {
    describe('.normalizeAssetId()', () => {
        it('converts segments to dash-case', () => {
            expect(SipaCliTools.normalizeAssetId('MyAdmin/UserList')).toEqual('my-admin/user-list');
        });
        it('keeps nested paths', () => {
            expect(SipaCliTools.normalizeAssetId('admin/users')).toEqual('admin/users');
        });
        it('converts backslashes to slashes', () => {
            expect(SipaCliTools.normalizeAssetId('admin\\users')).toEqual('admin/users');
        });
        it('cuts leading and trailing slashes', () => {
            expect(SipaCliTools.normalizeAssetId('/admin/users/')).toEqual('admin/users');
        });
        it('throws on empty result', () => {
            expect(() => SipaCliTools.normalizeAssetId('///')).toThrow();
        });
        it('throws on parent traversal', () => {
            expect(() => SipaCliTools.normalizeAssetId('../etc/passwd')).toThrow();
        });
    });

    describe('.assetPathsFor()', () => {
        beforeEach(() => {
            spyOn(SipaCliTools, 'readProjectSipaConfig').and.returnValue({ type: 'desktop' });
        });
        it('returns a directory for page', () => {
            const r = SipaCliTools.assetPathsFor('page', 'settings/my-account');
            expect(r.dirs).toEqual(['app/views/pages/settings/my-account']);
            expect(r.files).toEqual([]);
            expect(r.index_entries).toEqual(['views/pages/settings/my-account/my-account.js', 'views/pages/settings/my-account/my-account.css']);
        });
        it('returns a directory for layout', () => {
            const r = SipaCliTools.assetPathsFor('layout', 'errors/info');
            expect(r.dirs).toEqual(['app/views/layouts/errors/info']);
            expect(r.index_entries).toEqual(['views/layouts/errors/info/info.js', 'views/layouts/errors/info/info.css']);
        });
        it('returns a directory for component', () => {
            const r = SipaCliTools.assetPathsFor('component', 'dropdown');
            expect(r.dirs).toEqual(['app/assets/components/dropdown']);
            expect(r.index_entries).toEqual(['assets/components/dropdown/dropdown.js', 'assets/components/dropdown/dropdown.css']);
        });
        it('returns only files for style, no directory', () => {
            const r = SipaCliTools.assetPathsFor('style', 'modes/dark-mode');
            expect(r.dirs).toEqual([]);
            expect(r.files).toEqual(['app/assets/style/modes/dark-mode.css', 'app/assets/style/modes/dark-mode.scss']);
            expect(r.index_entries).toEqual(['assets/style/modes/dark-mode.css']);
        });
        it('returns only files for javascript, no directory', () => {
            const r = SipaCliTools.assetPathsFor('javascript', 'services/hyper-service');
            expect(r.dirs).toEqual([]);
            expect(r.files).toEqual(['app/assets/js/services/hyper-service.js']);
            expect(r.index_entries).toEqual(['assets/js/services/hyper-service.js']);
        });
        it('throws on unknown type', () => {
            expect(() => SipaCliTools.assetPathsFor('image', 'x')).toThrow();
        });
    });

    describe('.assetExists()', () => {
        beforeEach(() => {
            spyOn(SipaCliTools, 'readProjectSipaConfig').and.returnValue({ type: 'desktop' });
        });
        it('returns false when nothing exists', () => {
            spyOn(SipaCliTools, 'pathExists').and.returnValue(false);
            expect(SipaCliTools.assetExists('page', 'new-page')).toBeFalse();
        });
        it('returns true when the directory exists', () => {
            spyOn(SipaCliTools, 'pathExists').and.callFake((p) => p.endsWith('app/views/pages/settings'));
            expect(SipaCliTools.assetExists('page', 'settings')).toBeTrue();
        });
        it('returns true when any single file exists', () => {
            spyOn(SipaCliTools, 'pathExists').and.callFake((p) => p.endsWith('.css'));
            expect(SipaCliTools.assetExists('style', 'modes/dark')).toBeTrue();
        });
    });

    describe('.diffDirectory()', () => {
        let tmp_dir = null;

        const write = (file, content) => {
            const full_path = `${tmp_dir}/${file}`;
            fs.mkdirSync(path.dirname(full_path), {recursive: true});
            fs.writeFileSync(full_path, content);
        };

        beforeEach(() => {
            tmp_dir = fs.mkdtempSync(`${os.tmpdir()}/sipa-diff-dir-`);
        });

        afterEach(() => {
            fs.rmSync(tmp_dir, {recursive: true, force: true});
        });

        it('sorts files into added, changed and unchanged', () => {
            write('src/same.js', 'a');
            write('dest/same.js', 'a');
            write('src/other.js', 'new');
            write('dest/other.js', 'old');
            write('src/fresh.js', 'x');
            const result = SipaCliTools.diffDirectory(`${tmp_dir}/src`, `${tmp_dir}/dest`);
            expect(result.unchanged).toEqual(['same.js']);
            expect(result.changed).toEqual(['other.js']);
            expect(result.added).toEqual(['fresh.js']);
        });

        it('walks nested directories and returns paths relative to src', () => {
            write('src/nested/deep/lib.js', 'a');
            write('dest/nested/deep/lib.js', 'b');
            const result = SipaCliTools.diffDirectory(`${tmp_dir}/src`, `${tmp_dir}/dest`);
            expect(result.changed).toEqual(['nested/deep/lib.js']);
        });

        it('ignores files that only exist in dest', () => {
            write('src/a.js', 'a');
            write('dest/a.js', 'a');
            write('dest/leftover.js', 'old');
            const result = SipaCliTools.diffDirectory(`${tmp_dir}/src`, `${tmp_dir}/dest`);
            expect(result.added).toEqual([]);
            expect(result.changed).toEqual([]);
            expect(result.unchanged).toEqual(['a.js']);
        });

        it('reports everything as added when dest does not exist', () => {
            write('src/a.js', 'a');
            write('src/b/c.js', 'c');
            const result = SipaCliTools.diffDirectory(`${tmp_dir}/src`, `${tmp_dir}/nope`);
            expect(result.added).toEqual(['a.js', 'b/c.js']);
        });

        it('returns empty lists when src does not exist', () => {
            expect(SipaCliTools.diffDirectory(`${tmp_dir}/nope`, `${tmp_dir}/dest`))
                .toEqual({added: [], changed: [], unchanged: []});
        });

        it('compares binary content, not file size', () => {
            write('src/a.js', 'aaa');
            write('dest/a.js', 'bbb');
            const result = SipaCliTools.diffDirectory(`${tmp_dir}/src`, `${tmp_dir}/dest`);
            expect(result.changed).toEqual(['a.js']);
        });
    });

    describe('.detectProjectSipaVersion()', () => {
        let config = null;
        let sipa_js = null;

        beforeEach(() => {
            config = '{"type":"desktop","sipa_version":"0.9.50"}';
            sipa_js = 'Sipa._version = "0.9.40";';
            spyOn(SipaCliTools, 'sipaConfigFilePath').and.returnValue('/project/sipa.json');
            spyOn(SipaCliTools, 'projectBaseAppPath').and.returnValue('/project/app');
            spyOn(SipaCliTools, 'pathExists').and.callFake((p) => {
                if (p === '/project/sipa.json') return config !== null;
                if (p === '/project/app/assets/lib/sipa/sipa.js') return sipa_js !== null;
                return false;
            });
            spyOn(SipaCliTools, 'readFile').and.callFake((p) => p.endsWith('sipa.json') ? config : sipa_js);
        });

        it('prefers sipa_version of sipa.json', () => {
            expect(SipaCliTools.detectProjectSipaVersion()).toEqual('0.9.50');
        });

        it('falls back to Sipa._version of sipa.js when the field is missing', () => {
            config = '{"type":"desktop"}';
            expect(SipaCliTools.detectProjectSipaVersion()).toEqual('0.9.40');
        });

        it('falls back when sipa_version is null', () => {
            config = '{"type":"desktop","sipa_version":null}';
            expect(SipaCliTools.detectProjectSipaVersion()).toEqual('0.9.40');
        });

        it('returns null when neither source reveals a version', () => {
            config = '{"type":"desktop"}';
            sipa_js = null;
            expect(SipaCliTools.detectProjectSipaVersion()).toBeNull();
        });
    });

    describe('.writeProjectSipaConfig()', () => {
        let written = null;

        beforeEach(() => {
            written = null;
            spyOn(SipaCliTools, 'sipaConfigFilePath').and.returnValue('/project/sipa.json');
            spyOn(SipaCliTools, 'writeFile').and.callFake((p, content) => written = JSON.parse(content));
            spyOn(SipaCliTools, 'detectProjectSipaVersion').and.returnValue('0.9.40');
        });

        it('replaces a null sipa_version with the detected one', () => {
            SipaCliTools.writeProjectSipaConfig({type: 'desktop', sipa_version: null});
            expect(written.sipa_version).toEqual('0.9.40');
        });

        it('adds sipa_version when it is missing entirely', () => {
            SipaCliTools.writeProjectSipaConfig({type: 'desktop'});
            expect(written.sipa_version).toEqual('0.9.40');
        });

        it('keeps an existing sipa_version untouched', () => {
            SipaCliTools.writeProjectSipaConfig({type: 'desktop', sipa_version: '0.9.55'});
            expect(written.sipa_version).toEqual('0.9.55');
        });

        it('leaves sipa_version out when it cannot be detected', () => {
            SipaCliTools.detectProjectSipaVersion.and.returnValue(null);
            SipaCliTools.writeProjectSipaConfig({type: 'desktop'});
            expect(written.sipa_version).toBeUndefined();
        });
    });
});
