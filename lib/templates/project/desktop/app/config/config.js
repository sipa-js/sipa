
SipaPage.setConfig({
    /* default layout for all pages */
    default_layout: 'default',
    /* specific layouts for some pages { <page-name>: <layout-name> } */
    default_layouts: {
       /* @example overwrites the layout for the page 'login-page' with layout 'mini-dialog' */
       // 'login-page': 'mini-dialog'
    },
    /* keep URL anchor when loading other page */
    keep_anchor: false,
    /* keep query params when loading other page */
    keep_params: false,
    /*
        Share specific URL query parameters independently of keep_params.
        Each entry maps a parameter name to:
          - 'global' (or '*'): preserved across all pages
          - Array<string>: shared only between the listed page IDs (supports '*' wildcards, e.g. 'reports/*')
        Values are synced with sessionStorage (per browser tab), so group parameters survive detours
        through non-participating pages and reloads on other pages, and updates apply on Browser Back/Forward.
    */
    share_params: {
        // locale: 'global',
        // backend: 'global',
        // date_from: ['dashboard', 'reports', 'reports/*'],
        // date_to: ['dashboard', 'reports', 'reports/*'],
    },
    /* use jQuery cache: true/false.

       when disabled, jQuery will add a underscore parameter ?_=<number> on
       page and layout requests, to avoid browser caching
     */
    cache_page_layout_requests: false,
    /*
        Preserve <link> and <script> children tags of body on layout loading
        Useful when you inject scripts or stylesheets on the body dynamically
    */
    preserve_script_link_tags: true,
});