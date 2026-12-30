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
// so you are able to parse your URLs the following way: CurlyBracketParser.parse('{{protocol}}://{{host}}/api/my-service')

//
// restore saved theme preference before first render
//
(function () {
    const savedTheme = localStorage.getItem('sipa-theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
})();

//
// load initial page
//
Sipa.init(() => {
    const page = SipaUrl.getParams().page || 'home';
    SipaPage.load(page);
});
