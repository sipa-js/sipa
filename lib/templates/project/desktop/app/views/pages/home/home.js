class HomePage extends SipaBasicView {
    static onInit() {
        // called when page has been loaded, before fade animation
    }

    static onShow() {
        DefaultLayout.setActiveNav('home');
    }

    static onDestroy() {
        // called when leaving page, before next page will be loaded
    }
}
