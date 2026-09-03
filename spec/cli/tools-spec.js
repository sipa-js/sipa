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
});
