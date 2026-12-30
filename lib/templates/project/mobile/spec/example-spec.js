//----------------------------------------------------------------------------------------------------

describe('Example', function () {
    beforeAll(function () {
        SipaTest.enableTestingMode();
    });
    it('loads SipaIonic and SipaIonicPage', function () {
        expect(typeof SipaIonic).toEqual('function');
        expect(typeof SipaIonicPage).toEqual('function');
        expect(typeof SipaIonicHooks).toEqual('function');
    });
});

//----------------------------------------------------------------------------------------------------

describe('NestedExample', function () {
    beforeAll(function () {
        SipaTest.enableTestingMode();
    });
    describe('nesting context', function () {
        it('This is a simple nested example', function () {
            expect(false).toEqual(false);
        });
    });
});

//----------------------------------------------------------------------------------------------------
