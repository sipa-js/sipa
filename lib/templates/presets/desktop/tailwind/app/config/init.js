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
// restore saved Tailwind dark mode class before first render
//
(function () {
    const savedTheme = localStorage.getItem('sipa-theme') || 'dark';
    document.documentElement.classList.toggle('dark', savedTheme === 'dark');
})();

//
// load initial page
//
Sipa.init(() => {
    const page = SipaUrl.getParams().page || 'home';
    SipaPage.load(page);
});
