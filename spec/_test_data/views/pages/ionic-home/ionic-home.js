class IonicHomePage extends SipaBasicView {
    static onInit(info) {
        window.__ionicTestLog = window.__ionicTestLog || [];
        window.__ionicTestLog.push({event: 'onInit', page: 'ionic-home', info});
    }

    static onShow(info) {
        window.__ionicTestLog = window.__ionicTestLog || [];
        window.__ionicTestLog.push({event: 'onShow', page: 'ionic-home', info});
    }

    static onHide(info) {
        window.__ionicTestLog = window.__ionicTestLog || [];
        window.__ionicTestLog.push({event: 'onHide', page: 'ionic-home', info});
    }

    static onDestroy(info) {
        window.__ionicTestLog = window.__ionicTestLog || [];
        window.__ionicTestLog.push({event: 'onDestroy', page: 'ionic-home', info});
    }
}
