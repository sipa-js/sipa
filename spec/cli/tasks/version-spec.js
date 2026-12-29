const SipaCliVersion = require('../../../bin/cli/tasks/_version');

describe('SipaCliVersion', () => {
    let logSpy;

    beforeEach(() => {
        logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('prints JSON with --json', () => {
        SipaCliVersion.run(['--json']);
        const logged = logSpy.mock.calls[0][0];
        const parsed = JSON.parse(logged);
        expect(parsed.name).toEqual('sipa');
        expect(parsed.version).toMatch(/^\d+\.\d+\.\d+$/);
        expect(parsed.date).toBeDefined();
    });

    it('prints full version without --json', () => {
        SipaCliVersion.run([]);
        const logged = logSpy.mock.calls[0][0];
        expect(logged).toContain('sipa');
    });
});
