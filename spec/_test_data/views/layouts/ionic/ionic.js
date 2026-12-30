class IonicLayout extends SipaBasicView {
    static onInit(info) {
        window.__ionicTestLog = window.__ionicTestLog || [];
        window.__ionicTestLog.push({event: 'layout:onInit', id: 'ionic', info});
    }

    static onDestroy(info) {
        window.__ionicTestLog = window.__ionicTestLog || [];
        window.__ionicTestLog.push({event: 'layout:onDestroy', id: 'ionic', info});
    }
}
