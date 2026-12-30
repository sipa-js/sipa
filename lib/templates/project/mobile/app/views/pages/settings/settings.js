class SettingsPage extends SipaBasicView {
    static onInit() {
        const toggle = document.getElementById('settings-dark-mode-toggle');
        if (toggle) {
            toggle.checked = document.documentElement.classList.contains('ion-palette-dark');
            toggle.addEventListener('ionChange', (event) => {
                SettingsPage.toggleDarkMode(Boolean(event.detail && event.detail.checked));
            });
        }
    }

    static onDestroy() {
        // called when leaving page
    }

    static onHide() {
        // called when hiding page
    }

    static onShow() {
        const toggle = document.getElementById('settings-dark-mode-toggle');
        if (toggle) {
            toggle.checked = document.documentElement.classList.contains('ion-palette-dark');
        }
    }

    static toggleDarkMode(enabled) {
        document.documentElement.classList.toggle('ion-palette-dark', Boolean(enabled));
    }
}
