SipaIonicHooks.beforeInitPage('on', (page_id) => {
    // executed before onInit() of every page
    if (typeof SipaComponent !== 'undefined') {
        SipaComponent.init();
    }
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
    if (typeof SipaComponent !== 'undefined') {
        SipaComponent.destroyAll();
    }
});
