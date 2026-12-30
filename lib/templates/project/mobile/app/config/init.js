/**
 *
 * This is your initialization file to run the app
 *
 */


//
// register default variables
//
CurlyBracketParser.registerDefaultVar('host', () => {
    return SipaUrl.getHostName();
});
CurlyBracketParser.registerDefaultVar('protocol', () => {
    return SipaUrl.getProtocol();
});

//
// load initial page
//
SipaIonic.init(() => {
    const page = SipaUrl.getParams().page || 'home';
    SipaIonicPage.load(page);
});
