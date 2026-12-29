const SipaCliLicense = require('../../../bin/cli/tasks/_license');

describe('SipaCliLicense', () => {
    let logSpy;

    beforeEach(() => {
        logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('prints JSON with --json', () => {
        SipaCliLicense.run(['--json']);
        const logged = logSpy.mock.calls[0][0];
        const parsed = JSON.parse(logged);
        expect(parsed.license).toBeDefined();
    });
});
