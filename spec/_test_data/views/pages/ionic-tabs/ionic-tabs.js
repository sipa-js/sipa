class IonicTabsPage extends SipaBasicView {
    static onInit(info) {
        window.__ionicTestLog = window.__ionicTestLog || [];
        window.__ionicTestLog.push({event: 'onInit', page: 'ionic-tabs', info});
    }

    static onShow(info) {
        window.__ionicTestLog = window.__ionicTestLog || [];
        window.__ionicTestLog.push({event: 'onShow', page: 'ionic-tabs', info});
    }

    static onHide(info) {
        window.__ionicTestLog = window.__ionicTestLog || [];
        window.__ionicTestLog.push({event: 'onHide', page: 'ionic-tabs', info});
    }

    static onDestroy(info) {
        window.__ionicTestLog = window.__ionicTestLog || [];
        window.__ionicTestLog.push({event: 'onDestroy', page: 'ionic-tabs', info});
    }
}
