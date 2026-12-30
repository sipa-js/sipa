class DefaultLayout extends SipaBasicView {
    static onInit() {
        DefaultLayout.applyTheme(DefaultLayout.getTheme());
        DefaultLayout.setActiveNav(SipaUrl.getParams().page || 'home');
    }

    static onDestroy() {
        // called when leaving layout, before next page will be loaded
    }

    static getTheme() {
        return localStorage.getItem('sipa-theme') || 'dark';
    }

    static applyTheme(theme) {
        const nextTheme = theme === 'light' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', nextTheme);
        localStorage.setItem('sipa-theme', nextTheme);
        const label = document.querySelector('#theme-toggle [data-theme-label]');
        if (label) {
            label.textContent = nextTheme === 'dark' ? 'Light Mode' : 'Dark Mode';
        }
        const toggle = document.getElementById('settings-theme-toggle');
        if (toggle) {
            toggle.checked = nextTheme === 'dark';
        }
    }

    static toggleTheme() {
        const nextTheme = DefaultLayout.getTheme() === 'dark' ? 'light' : 'dark';
        DefaultLayout.applyTheme(nextTheme);
    }

    static setActiveNav(pageId) {
        document.querySelectorAll('[data-nav-page]').forEach((link) => {
            const isActive = link.getAttribute('data-nav-page') === pageId;
            link.classList.toggle('is-active', isActive);
            if (isActive) {
                link.setAttribute('aria-current', 'page');
            } else {
                link.removeAttribute('aria-current');
            }
        });
    }
}
