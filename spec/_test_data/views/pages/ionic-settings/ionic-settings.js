class IonicSettingsPage extends SipaBasicView {
    static onInit(info) {
        window.__ionicTestLog = window.__ionicTestLog || [];
        window.__ionicTestLog.push({event: 'onInit', page: 'ionic-settings', info});
    }

    static onShow(info) {
        window.__ionicTestLog = window.__ionicTestLog || [];
        window.__ionicTestLog.push({event: 'onShow', page: 'ionic-settings', info});
    }

    static onHide(info) {
        window.__ionicTestLog = window.__ionicTestLog || [];
        window.__ionicTestLog.push({event: 'onHide', page: 'ionic-settings', info});
    }

    static onDestroy(info) {
        window.__ionicTestLog = window.__ionicTestLog || [];
        window.__ionicTestLog.push({event: 'onDestroy', page: 'ionic-settings', info});
    }
}
