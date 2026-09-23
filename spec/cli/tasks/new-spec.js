const fs = require('fs');
const CurlyBracketParser = require('curly-bracket-parser');

const SipaCliNew = require('../../../bin/cli/tasks/_new');
const SipaCliVersion = require('../../../bin/cli/tasks/_version');

describe('SipaCliNew', () => {
    describe('.optionDefinitions()', () => {
        it('includes all new project options', () => {
            const defs = SipaCliNew.optionDefinitions().map(d => d.name).sort();
            expect(defs).toEqual(['author', 'email', 'help', 'name', 'type', 'version']);
        });

        it('uses snake-case option names only', () => {
            SipaCliNew.optionDefinitions().forEach(def => {
                expect(def.alias).toBeUndefined();
            });
        });
    });

    describe('._fileVariables()', () => {
        const package_json = {
            name: 'my-project',
            description: 'My project',
            version: '0.0.1',
            author: {name: 'Jane'},
        };

        it('provides the cli version as sipa_version', () => {
            expect(SipaCliNew._fileVariables(package_json).sipa_version).toEqual(SipaCliVersion.getVersion());
        });

        // guards the whole chain: without it, a new project would keep the raw
        // {{sipa_version}} placeholder and every version comparison of sipa update
        // would silently treat the project as 0.0.0
        ['desktop', 'mobile'].forEach((type) => {
            it(`resolves every placeholder of the ${type} sipa.json template`, () => {
                const template = fs.readFileSync(`${__dirname}/../../../lib/templates/project/${type}/sipa.json`, 'utf8');
                const parsed = CurlyBracketParser.parse(template, SipaCliNew._fileVariables(package_json), {unresolved_vars: 'keep'});
                expect(parsed).not.toContain('{{');
                expect(JSON.parse(parsed).sipa_version).toEqual(SipaCliVersion.getVersion());
            });
        });
    });
});
