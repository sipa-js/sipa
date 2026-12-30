class SettingsPage extends SipaBasicView {
    static onInit() {
        const versionEl = document.getElementById('settings-sipa-version');
        if (versionEl) {
            versionEl.textContent = Sipa.getVersion();
        }
    }

    static onShow() {
        DefaultLayout.setActiveNav('settings');
        DefaultLayout.applyTheme(DefaultLayout.getTheme());
        const tab = SipaUrl.getParams().tab || 'general';
        SettingsPage.selectTab(tab, false);
    }

    static onDestroy() {
        // called when leaving page, before next page will be loaded
    }

    static selectTab(tabId, updateUrl = true) {
        const validTabs = ['general', 'info'];
        const activeTab = validTabs.includes(tabId) ? tabId : 'general';
        const activeClasses = ['bg-white', 'text-slate-900', 'shadow-sm', 'dark:bg-zinc-900', 'dark:text-zinc-100'];
        const idleClasses = ['text-slate-600', 'dark:text-zinc-400'];
        document.querySelectorAll('[data-tab-btn]').forEach((btn) => {
            const isActive = btn.getAttribute('data-tab-btn') === activeTab;
            activeClasses.forEach((cls) => btn.classList.toggle(cls, isActive));
            idleClasses.forEach((cls) => btn.classList.toggle(cls, !isActive));
            btn.setAttribute('aria-selected', String(isActive));
        });
        document.querySelectorAll('[data-tab-panel]').forEach((panel) => {
            panel.hidden = panel.getAttribute('data-tab-panel') !== activeTab;
        });
        if (updateUrl) {
            SipaUrl.setParam('tab', activeTab);
        }
    }
}
