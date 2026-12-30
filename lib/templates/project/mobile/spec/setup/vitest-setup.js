import { scripts, styles } from 'virtual:sipa-test-assets';

function loadStylesheet(href) {
    return new Promise((resolve) => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = href;
        link.onload = () => resolve();
        link.onerror = () => {
            console.warn(`Optional stylesheet failed to load: ${href}`);
            resolve();
        };
        document.head.appendChild(link);
    });
}

function loadScript(entry) {
    const src = typeof entry === 'string' ? entry : entry.src;
    const type = typeof entry === 'string' ? 'text/javascript' : (entry.type || 'text/javascript');
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.type = type;
        script.src = `/__sipa_raw__/${src}`;
        script.async = false;
        script.onload = () => resolve();
        script.onerror = (err) => reject(new Error(`Failed to load script: ${src} (${err})`));
        document.head.appendChild(script);
    });
}

if (!window.__sipaVitestSetupDone) {
    for (const href of styles) {
        await loadStylesheet(`/__sipa_raw__/${href}`);
    }
    for (const entry of scripts) {
        await loadScript(entry);
    }
    if (typeof customElements !== 'undefined' && typeof customElements.whenDefined === 'function') {
        await Promise.all([
            customElements.whenDefined('ion-app'),
            customElements.whenDefined('ion-nav'),
        ]);
    }
    window.__sipaVitestSetupDone = true;
}
