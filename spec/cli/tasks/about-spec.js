const SipaCliAbout = require('../../../bin/cli/tasks/_about');

describe('SipaCliAbout', () => {
    let logSpy;

    beforeEach(() => {
        logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('prints JSON with --json', () => {
        SipaCliAbout.run(['--json']);
        const logged = logSpy.mock.calls[0][0];
        const parsed = JSON.parse(logged);
        expect(parsed.name).toEqual('sipa');
        expect(parsed.description).toContain('web framework');
        expect(parsed.homepage).toContain('github.com');
    });
});
