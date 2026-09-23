const SipaCliDelete = require('../../../bin/cli/tasks/_delete');

describe('SipaCliDelete', () => {
    describe('.optionDefinitions()', () => {
        it('includes delete options', () => {
            const defs = SipaCliDelete.optionDefinitions().map(d => d.name).sort();
            expect(defs).toEqual(['dry-run', 'force', 'help', 'name', 'type']);
        });

        it('uses snake-case option names only', () => {
            SipaCliDelete.optionDefinitions().forEach(def => {
                expect(def.alias).toBeUndefined();
            });
        });
    });
});
