function loadStylesheet(href) {
    return new Promise((resolve, reject) => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = href;
        link.onload = () => resolve();
        link.onerror = (err) => reject(new Error(`Failed to load stylesheet: ${href} (${err})`));
        document.head.appendChild(link);
    });
}

function loadScript(src) {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.type = 'text/javascript';
        script.src = src;
        script.async = false;
        script.onload = () => resolve();
        script.onerror = (err) => reject(new Error(`Failed to load script: ${src} (${err})`));
        document.head.appendChild(script);
    });
}

const STYLESHEETS = [
    'lib/templates/project/mobile/app/assets/style/app.css',
    'lib/templates/project/mobile/app/assets/lib/onsenui/css/onsenui-core.min.css',
    'lib/templates/project/mobile/app/assets/lib/onsenui/css/onsen-css-components.min.css',
    'spec/_test_data/views/layouts/default/default.css',
    'spec/_test_data/views/layouts/mobile/mobile.css',
    'spec/_test_data/views/pages/mobile-sample/mobile-sample.css',
    'spec/_test_data/views/pages/mobile-test/mobile-test.css',
    'spec/_test_data/views/pages/sample/sample.css',
    'spec/_test_data/views/pages/test/test.css',
];

const SCRIPTS = [
    'lib/templates/project/desktop/app/assets/lib/curly-bracket-parser/curly-bracket-parser.js',
    'lib/templates/project/desktop/app/assets/lib/ejs/ejs.js',
    'lib/templates/project/desktop/app/assets/lib/eta/eta.js',
    'lib/templates/project/desktop/app/assets/lib/morphdom/morphdom.js',
    'lib/templates/project/desktop/app/assets/lib/fire-once/fire-once.js',
    'lib/templates/project/desktop/app/assets/lib/jquery/jquery-3.5.1.js',
    'lib/templates/project/desktop/app/assets/lib/lucky-case/lucky-case.js',
    'lib/templates/project/desktop/app/assets/lib/typifier/typifier.js',
    'lib/templates/project/desktop/app/assets/lib/ruby-nice/ruby-nice.js',
    'lib/templates/project/desktop/app/assets/lib/lodash/lodash.js',
    'lib/templates/project/mobile/app/assets/lib/onsenui/js/onsenui.magynhard.min.js',
    'src/sipa/core/sipa-basic-view.js',
    'src/sipa/core/sipa-events.js',
    'src/sipa/core/sipa-component.js',
    'src/sipa/core/sipa-element.js',
    'src/sipa/core/sipa-serializer.js',
    'src/sipa/core/sipa-state.js',
    'src/sipa/tools/sipa-env.js',
    'src/sipa/tools/sipa-hmr.js',
    'src/sipa/tools/sipa-helper.js',
    'src/sipa/tools/sipa-hooks.js',
    'src/sipa/tools/sipa-onsen-hooks.js',
    'src/sipa/tools/sipa-page.js',
    'src/sipa/tools/sipa-test.js',
    'src/sipa/tools/sipa-onsen-page.js',
    'src/sipa/tools/sipa-url.js',
    'src/sipa/sipa.js',
    'src/sipa/sipa-onsen.js',
    'src/playground/assets/elements/sipa-checkbox/sipa-checkbox.js',
    'spec/_test_data/views/pages/test/test.js',
    'spec/_test_data/views/pages/sample/sample.js',
];

if (!window.__sipaVitestSetupDone) {
    for (const href of STYLESHEETS) {
        await loadStylesheet(`/__sipa_raw__/${href}`);
    }
    for (const src of SCRIPTS) {
        await loadScript(`/__sipa_raw__/${src}`);
    }
    window.__sipaVitestSetupDone = true;
}
