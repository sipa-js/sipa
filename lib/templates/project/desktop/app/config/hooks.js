SipaHooks.beforeInitPage('on', () => {
    // executed before onInit() of every page
    // SipaElement custom elements initialize automatically via native Custom Elements lifecycle
});

SipaHooks.beforeShowPage('on', () => {
    // executed before onShow() of every page
});

SipaHooks.beforeDestroyPage('on', () => {
    // executed before onDestroy() of every page
});

SipaHooks.beforeInitLayout('on', () => {
    // executed before onInit() of every layout
});

SipaHooks.beforeDestroyLayout('on', () => {
    // executed before onDestroy() of every layout
});
