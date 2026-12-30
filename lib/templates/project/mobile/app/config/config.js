
SipaIonicPage.setConfig({
    /* default layout for all pages */
    default_layout: 'default',
    /*
        Optional history trees for deep links:
        When a user opens a sub-page directly via a link or bookmark (e.g. ?page=settings),
        there would otherwise be no parent page underneath it and no default Back button.
        With ['home', 'settings'], 'home' is seeded onto the stack below 'settings' so
        closing 'settings' (via <ion-back-button> or Android Back) returns cleanly to 'home'
        instead of stranding the user or closing the PWA.
    */
    history_trees: [
        ['home', 'settings'],
    ],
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

       when disabled, jQuery will add an underscore parameter ?_=<number> on
       page and layout requests, to avoid browser caching
     */
    cache_page_layout_requests: false,
    /*
        Preserve <link> and <script> children tags of body on layout loading.
        Useful when you inject scripts or stylesheets on the body dynamically.
    */
    preserve_script_link_tags: true,
    /*
        Synchronize <ion-nav> stack with Browser History API so the Android PWA
        hardware/gesture Back button pops pages naturally instead of exiting the app.
    */
    sync_history: true,
    /*
        Push a Browser History entry on each <ion-tabs> tab switch (?page=...&page_tab=...)
        so Android/Browser Back and Forward step through visited tabs.
    */
    push_tab_history: true,
    /*
        Close open overlays (ion-modal, ion-alert, ion-action-sheet, ion-popover, ion-menu)
        before popping the page stack when pressing Back.
    */
    handle_overlay_back_button: true,
});
