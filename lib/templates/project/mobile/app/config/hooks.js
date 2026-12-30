SipaIonicHooks.beforeInitPage('on', (page_id) => {
    // executed before onInit() of every page
    // SipaElement custom elements initialize automatically via native Custom Elements lifecycle
});

SipaIonicHooks.beforeShowPage('on', (page_id) => {
    // executed before onShow() of every page
});

SipaIonicHooks.beforeHidePage('on', (page_id) => {
    // executed before onHide() of every page
});

SipaIonicHooks.beforeDestroyPage('on', (page_id) => {
    // executed before onDestroy() of every page
});

SipaIonicHooks.beforeInitLayout('on', (layout_id) => {
    // executed before onInit() of every layout
});

SipaIonicHooks.beforeDestroyLayout('on', (layout_id) => {
    // executed before onDestroy() of every layout
});
