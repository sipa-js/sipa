const fs = require('fs');
const os = require('os');

const SipaCliIndexManager = require('../../bin/cli/_index-manager');
const SipaCliTools = require('../../bin/cli/_tools');

describe('SipaCliIndexManager', () => {
    describe('.appendEntry()', () => {
        let index_content = null;
        let tmp_dir = null;

        const INDEX = [
            '<html>',
            '<head>',
            '    <!-- LIB-JS -->',
            '    <script type="text/javascript" src="assets/lib/jquery/jquery-3.5.1.js"></script>',
            '    <script type="text/javascript" src="assets/lib/sipa/sipa.js"></script>',
            '    <!-- /LIB-JS -->',
            '</head>',
            '</html>',
        ].join('\n');

        const libEntries = () => index_content.split('\n')
            .filter((line) => line.includes('src="assets/lib'))
            .map((line) => line.match(/src="([^"]+)"/)[1]);

        beforeEach(() => {
            index_content = INDEX;
            tmp_dir = fs.mkdtempSync(`${os.tmpdir()}/sipa-index-manager-`);
            // _makePath() verifies that the asset really exists in the project
            fs.mkdirSync(`${tmp_dir}/app/assets/lib/new-lib`, {recursive: true});
            fs.writeFileSync(`${tmp_dir}/app/assets/lib/new-lib/new-lib.js`, '');
            spyOn(SipaCliTools, 'projectRootPath').and.returnValue(tmp_dir);
            spyOn(SipaCliTools, 'projectBaseAppDir').and.returnValue('app');
            spyOn(SipaCliTools, 'projectBaseAppPath').and.returnValue(`${tmp_dir}/app`);
            spyOn(SipaCliTools, 'readProjectIndexFile').and.callFake(() => index_content);
            spyOn(SipaCliTools, 'writeProjectIndexFile').and.callFake((c) => index_content = c);
        });

        afterEach(() => {
            fs.rmSync(tmp_dir, {recursive: true, force: true});
        });

        it('appends at the end of the section when no position is given', () => {
            SipaCliIndexManager.appendEntry('LIB-JS', 'assets/lib/new-lib/new-lib.js');
            expect(libEntries()).toEqual([
                'assets/lib/jquery/jquery-3.5.1.js',
                'assets/lib/sipa/sipa.js',
                'assets/lib/new-lib/new-lib.js',
            ]);
        });

        it('inserts behind the given entry', () => {
            SipaCliIndexManager.appendEntry('LIB-JS', 'assets/lib/new-lib/new-lib.js', {after: 'assets/lib/jquery/jquery-3.5.1.js'});
            expect(libEntries()).toEqual([
                'assets/lib/jquery/jquery-3.5.1.js',
                'assets/lib/new-lib/new-lib.js',
                'assets/lib/sipa/sipa.js',
            ]);
        });

        it('inserts at the beginning of the section when after is null', () => {
            SipaCliIndexManager.appendEntry('LIB-JS', 'assets/lib/new-lib/new-lib.js', {after: null});
            expect(libEntries()).toEqual([
                'assets/lib/new-lib/new-lib.js',
                'assets/lib/jquery/jquery-3.5.1.js',
                'assets/lib/sipa/sipa.js',
            ]);
        });

        it('falls back to the beginning of the section when the predecessor is missing', () => {
            SipaCliIndexManager.appendEntry('LIB-JS', 'assets/lib/new-lib/new-lib.js', {after: 'assets/lib/gone/gone.js'});
            expect(libEntries()).toEqual([
                'assets/lib/new-lib/new-lib.js',
                'assets/lib/jquery/jquery-3.5.1.js',
                'assets/lib/sipa/sipa.js',
            ]);
        });

        it('keeps the indentation of the section', () => {
            SipaCliIndexManager.appendEntry('LIB-JS', 'assets/lib/new-lib/new-lib.js', {after: 'assets/lib/jquery/jquery-3.5.1.js'});
            index_content.split('\n')
                .filter((line) => line.includes('<script'))
                .forEach((line) => expect(line.startsWith('    <script')).toBeTrue());
        });
    });
});
