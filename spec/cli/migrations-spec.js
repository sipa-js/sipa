const SipaCliMigrations = require('../../bin/cli/_migrations');

describe('SipaCliMigrations', () => {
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
    });
});
