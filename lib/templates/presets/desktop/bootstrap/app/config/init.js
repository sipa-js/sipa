/**
 *
 * This is your initialization file to run the app
 *
 */


//
//  register default variables
//
CurlyBracketParser.registerDefaultVar('host', () => {
    return SipaUrl.getHostName();
});
CurlyBracketParser.registerDefaultVar('protocol', () => {
    return SipaUrl.getProtocol();
});

//
// restore saved Bootstrap theme preference before first render
//
(function () {
    const savedTheme = localStorage.getItem('sipa-theme') || 'dark';
    document.documentElement.setAttribute('data-bs-theme', savedTheme);
})();

//
// load initial page
//
Sipa.init(() => {
    const page = SipaUrl.getParams().page || 'home';
    SipaPage.load(page);
});
