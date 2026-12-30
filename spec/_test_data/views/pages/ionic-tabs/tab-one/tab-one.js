class IonicTabsTabOnePage extends SipaBasicView {
    static onInit(info) {
        window.__ionicTestLog = window.__ionicTestLog || [];
        window.__ionicTestLog.push({event: 'onInit', page: 'ionic-tabs/tab-one', info});
    }

    static onShow(info) {
        window.__ionicTestLog = window.__ionicTestLog || [];
        window.__ionicTestLog.push({event: 'onShow', page: 'ionic-tabs/tab-one', info});
    }

    static onHide(info) {
        window.__ionicTestLog = window.__ionicTestLog || [];
        window.__ionicTestLog.push({event: 'onHide', page: 'ionic-tabs/tab-one', info});
    }

    static onDestroy(info) {
        window.__ionicTestLog = window.__ionicTestLog || [];
        window.__ionicTestLog.push({event: 'onDestroy', page: 'ionic-tabs/tab-one', info});
    }
}
