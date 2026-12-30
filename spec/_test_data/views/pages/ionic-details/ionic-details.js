class IonicDetailsPage extends SipaBasicView {
    static onInit(info) {
        window.__ionicTestLog = window.__ionicTestLog || [];
        window.__ionicTestLog.push({event: 'onInit', page: 'ionic-details', info});
    }

    static onShow(info) {
        window.__ionicTestLog = window.__ionicTestLog || [];
        window.__ionicTestLog.push({event: 'onShow', page: 'ionic-details', info});
    }

    static onHide(info) {
        window.__ionicTestLog = window.__ionicTestLog || [];
        window.__ionicTestLog.push({event: 'onHide', page: 'ionic-details', info});
    }

    static onDestroy(info) {
        window.__ionicTestLog = window.__ionicTestLog || [];
        window.__ionicTestLog.push({event: 'onDestroy', page: 'ionic-details', info});
    }
}
