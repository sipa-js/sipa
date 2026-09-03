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
});
