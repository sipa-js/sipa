const SipaCliUpdate = require('../../../bin/cli/tasks/_update');

describe('SipaCliUpdate', () => {
    describe('.optionDefinitions()', () => {
        it('includes update options', () => {
            const defs = SipaCliUpdate.optionDefinitions().map(d => d.name).sort();
            expect(defs).toEqual(['check', 'help', 'project', 'yes']);
        });

        it('uses snake-case option names only', () => {
            SipaCliUpdate.optionDefinitions().forEach(def => {
                expect(def.alias).toBeUndefined();
            });
        });
    });
});
