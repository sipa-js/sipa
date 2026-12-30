class HomeInfoPage extends SipaBasicView {
    static onInit() {
        HomeInfoPage._updateInfo();
    }

    static onDestroy() {
        // called when the host home page is destroyed
    }

    static onHide() {
        // called when switching away from the info tab
    }

    static onShow() {
        HomeInfoPage._updateInfo();
    }

    static _updateInfo() {
        const version_el = document.getElementById('home-info-sipa-version');
        if (version_el && typeof Sipa !== 'undefined') {
            version_el.textContent = Sipa.getVersion();
        }
        const tab_el = document.getElementById('home-info-active-tab');
        if (tab_el) {
            tab_el.textContent = SipaIonicPage.currentTabId() || '-';
        }
        const depth_el = document.getElementById('home-info-stack-depth');
        if (depth_el) {
            depth_el.textContent = String(SipaIonicPage.getPageStack().length);
        }
    }
}
