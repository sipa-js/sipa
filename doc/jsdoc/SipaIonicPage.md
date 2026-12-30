<a name="SipaIonicPage"></a>

## SipaIonicPage
SipaIonicPage

Tool class with page loader, `<ion-nav>` stack management, `<ion-tabs>` support
(`page_tab`, tab history, and lazy `data-page` views), 1:1 Browser History synchronization
(Android PWA hardware/gesture back button & iOS swipe-back), and automatic overlay back handling
for Ionic Framework (`@ionic/core` v8).

* [SipaIonicPage](#SipaIonicPage)
    * [.config](#SipaIonicPage.config) : [<code>Config</code>](#SipaIonicPage.Config) \| <code>null</code>
    * [.load(page_id, [options])](#SipaIonicPage.load) &rarr; <code>Promise.&lt;string&gt;</code>
    * [.selectTab(tab_id, [options])](#SipaIonicPage.selectTab) &rarr; <code>Promise.&lt;(string\|false)&gt;</code>
    * [.getIonicNavigator()](#SipaIonicPage.getIonicNavigator) &rarr; <code>Element</code> \| <code>null</code>
    * [.extractIdOfTemplate(template, [options])](#SipaIonicPage.extractIdOfTemplate) &rarr; <code>string</code>
    * [.getClassNameOfTemplate(template, [options])](#SipaIonicPage.getClassNameOfTemplate) &rarr; <code>string</code>
    * [.typeOptions(type)](#SipaIonicPage.typeOptions) &rarr; <code>TypeOptionsType</code>
    * [.currentPageId()](#SipaIonicPage.currentPageId) &rarr; <code>string</code> \| <code>undefined</code>
    * [.currentTabId()](#SipaIonicPage.currentTabId) &rarr; <code>string</code> \| <code>undefined</code>
    * [.currentTabPageId()](#SipaIonicPage.currentTabPageId) &rarr; <code>string</code> \| <code>undefined</code>
    * [.currentPageClass()](#SipaIonicPage.currentPageClass) &rarr; <code>SipaBasicView</code>
    * [.currentLayoutId()](#SipaIonicPage.currentLayoutId) &rarr; <code>string</code> \| <code>undefined</code>
    * [.getPageStack()](#SipaIonicPage.getPageStack) &rarr; <code>Array.&lt;{page\_id: string, layout\_id: string, params: Object, anchor: (string\|undefined), element: Element, history\_index: number, base\_history\_index: number, tab: (string\|undefined), loaded\_tabs: Object}&gt;</code>
    * [.callMethodOfPage(page_id, method_name, [parameters])](#SipaIonicPage.callMethodOfPage)
    * [.callMethodOfLayout(layout_id, method_name, [parameters])](#SipaIonicPage.callMethodOfLayout)
    * [.loadLayout(layout_id, [options])](#SipaIonicPage.loadLayout) &rarr; <code>Promise.&lt;string&gt;</code>
    * [.popPage([options])](#SipaIonicPage.popPage) &rarr; <code>Promise.&lt;boolean&gt;</code>
    * [.setConfig(config)](#SipaIonicPage.setConfig)
    * [.isInitialized()](#SipaIonicPage.isInitialized) &rarr; <code>boolean</code>
    * [.reset()](#SipaIonicPage.reset)
    * [.Config](#SipaIonicPage.Config) : <code>Object</code>

<a name="SipaIonicPage.config"></a>

### SipaIonicPage.config : [<code>Config</code>](#SipaIonicPage.Config) \| <code>null</code>
**Kind**: static property of [<code>SipaIonicPage</code>](#SipaIonicPage)  
<a name="SipaIonicPage.load"></a>

### SipaIonicPage.load(page_id, [options]) &rarr; <code>Promise.&lt;string&gt;</code>
Load given page by page_id into `<ion-nav>`.

**Returns**: <code>Promise.&lt;string&gt;</code> - resolves with loaded `page_id`  

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| page_id | <code>string</code> |  | to load |
| [options] | <code>Object</code> | <code>{}</code> |  |
| [options.layout_id] | <code>string</code> |  | layout id (defaults to `config.default_layouts[page_id]` or `config.default_layout`) |
| [options.tab] | <code>string</code> |  | initial or target tab id if the page contains `<ion-tabs>` |
| [options.reset] | <code>boolean</code> | <code>false</code> | reset navigation stack and browser history depth to given page |
| [options.replace] | <code>boolean</code> | <code>false</code> | replace current top page with given page (ignored if `reset=true`) |
| [options.push] | <code>boolean</code> | <code>false</code> | always push given page onto stack even if it already exists (ignored if `reset=true` or `replace=true`) |
| [options.ionic] | <code>Object</code> |  | options passed to Ionic `<ion-nav>` (`animated`, `animationBuilder`, `direction`, etc.) |
| [options.init_history_tree] | <code>boolean</code> | <code>false</code> | force initializing configured `history_trees` parents on this load |
| [options.params] | <code>Object</code> |  | query parameters to set on the target page URL |
| [options.keep_params] | <code>boolean</code> |  | keep current query parameters when navigating |
| [options.remove_params] | <code>Array.&lt;string&gt;</code> |  | query parameter keys to remove on the target page URL |
| [options.anchor] | <code>string</code> |  | URL anchor (without `#`) to set on the target page URL |
| [options.keep_anchor] | <code>boolean</code> |  | keep current URL anchor when navigating |
| [options.success] | <code>function</code> |  | callback called after successful page load |
| [options.error] | <code>function</code> |  | callback called when loading fails |
| [options.always] | <code>function</code> |  | callback called after load succeeds or fails |


**Example**
```js
SipaIonicPage.load('settings', {
  params: { user_id: 123 },
  anchor: 'section2',
  keep_params: true,
  keep_anchor: false,
  ionic: { animated: true },
  success: (data, text, response) => {
    console.log("Page loaded successfully");
  },
  error: (response, text, data) => {
    console.error("Error loading page");
  }
});
```

**Example**
```js
// Load a tabbed page directly on a specific tab
SipaIonicPage.load('home', { tab: 'elements' });
```
<a name="SipaIonicPage.selectTab"></a>

### SipaIonicPage.selectTab(tab_id, [options]) &rarr; <code>Promise.&lt;(string\|false)&gt;</code>
Switch the active tab of the current top page if it contains `<ion-tabs>`.
Lazy-loads the target tab's `data-page` view if configured, updates `?page_tab=<tab_id>`,
synchronizes Browser History (according to `config.push_tab_history` or `options.replace`),
and dispatches `onHide` / `onInit` / `onShow` lifecycle hooks.

**Returns**: <code>Promise.&lt;(string\|false)&gt;</code> - resolves with the selected `tab_id`, or `false` if no matching tab exists  

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| tab_id | <code>string</code> |  | value of the target `<ion-tab tab="...">` attribute |
| [options] | <code>Object</code> | <code>{}</code> |  |
| [options.replace] | <code>boolean</code> | <code>false</code> | force `history.replaceState` instead of pushing a new history entry |


**Example**
```js
SipaIonicPage.selectTab('elements');
```
<a name="SipaIonicPage.getIonicNavigator"></a>

### SipaIonicPage.getIonicNavigator() &rarr; <code>Element</code> \| <code>null</code>
Get the Ionic `<ion-nav>` element.
<a name="SipaIonicPage.extractIdOfTemplate"></a>

### SipaIonicPage.extractIdOfTemplate(template, [options]) &rarr; <code>string</code>
Get the id only of the given template.

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| template | <code>string</code> |  | id or path of page or layout |
| [options] | <code>Object</code> | <code>{}</code> |  |
| [options.type] | <code>SipaPage.PageType</code> | <code>&#x27;page&#x27;</code> |  |

<a name="SipaIonicPage.getClassNameOfTemplate"></a>

### SipaIonicPage.getClassNameOfTemplate(template, [options]) &rarr; <code>string</code>
Get the class name of the given template.

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| template | <code>string</code> |  | id or path of page or layout |
| [options] | <code>Object</code> | <code>{}</code> |  |
| [options.type] | <code>SipaPage.PageType</code> | <code>&#x27;page&#x27;</code> |  |

<a name="SipaIonicPage.typeOptions"></a>

### SipaIonicPage.typeOptions(type) &rarr; <code>TypeOptionsType</code>
Get the type options of the given view type.

| Param | Type |
| --- | --- |
| type | <code>SipaPage.PageType</code> | 

<a name="SipaIonicPage.currentPageId"></a>

### SipaIonicPage.currentPageId() &rarr; <code>string</code> \| <code>undefined</code>
Get page id of current loaded page.
<a name="SipaIonicPage.currentTabId"></a>

### SipaIonicPage.currentTabId() &rarr; <code>string</code> \| <code>undefined</code>
Get active tab id of the current loaded page if it contains `<ion-tabs>`.
<a name="SipaIonicPage.currentTabPageId"></a>

### SipaIonicPage.currentTabPageId() &rarr; <code>string</code> \| <code>undefined</code>
Get the `data-page` page id of the active tab on the current loaded page, if any.
<a name="SipaIonicPage.currentPageClass"></a>

### SipaIonicPage.currentPageClass() &rarr; <code>SipaBasicView</code>
Get class reference of current loaded page.
<a name="SipaIonicPage.currentLayoutId"></a>

### SipaIonicPage.currentLayoutId() &rarr; <code>string</code> \| <code>undefined</code>
Get layout id of current loaded layout.
<a name="SipaIonicPage.getPageStack"></a>

### SipaIonicPage.getPageStack() &rarr; <code>Array.&lt;{page\_id: string, layout\_id: string, params: Object, anchor: (string\|undefined), element: Element, history\_index: number, base\_history\_index: number, tab: (string\|undefined), loaded\_tabs: Object}&gt;</code>
Get a shallow copy of the current page stack.
<a name="SipaIonicPage.callMethodOfPage"></a>

### SipaIonicPage.callMethodOfPage(page_id, method_name, [parameters])
Call a static method of the given page class if defined.

| Param | Type | Default |
| --- | --- | --- |
| page_id | <code>string</code> |  | 
| method_name | <code>string</code> |  | 
| [parameters] | <code>Array</code> | <code>[]</code> | 

<a name="SipaIonicPage.callMethodOfLayout"></a>

### SipaIonicPage.callMethodOfLayout(layout_id, method_name, [parameters])
Call a static method of the given layout class if defined.

| Param | Type | Default |
| --- | --- | --- |
| layout_id | <code>string</code> |  | 
| method_name | <code>string</code> |  | 
| [parameters] | <code>Array</code> | <code>[]</code> | 

<a name="SipaIonicPage.loadLayout"></a>

### SipaIonicPage.loadLayout(layout_id, [options]) &rarr; <code>Promise.&lt;string&gt;</code>
Load the given layout into `<body>`.
If the requested layout is already loaded and `<ion-nav>` exists, resolves immediately without reloading.

| Param | Type | Default |
| --- | --- | --- |
| layout_id | <code>string</code> |  | 
| [options] | <code>Object</code> | <code>{}</code> | 
| [options.success] | <code>function</code> |  | 
| [options.error] | <code>function</code> |  | 
| [options.always] | <code>function</code> |  | 

<a name="SipaIonicPage.popPage"></a>

### SipaIonicPage.popPage([options]) &rarr; <code>Promise.&lt;boolean&gt;</code>
Pop one or more pages from the `<ion-nav>` stack.
Even if the top page(s) pushed tab history entries, computes the exact history offset
so Browser History and `<ion-nav>` stay 100% synchronized.

**Returns**: <code>Promise.&lt;boolean&gt;</code> - resolves to `true` if at least one page was popped, `false` at root  

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| [options] | <code>Object</code> | <code>{}</code> |  |
| [options.times] | <code>number</code> | <code>1</code> | number of pages to pop |
| [options.ionic] | <code>Object</code> |  | options passed to `<ion-nav>.pop()` / `popTo()` |
| [options.callback] | <code>function</code> |  | optional callback executed after pop completes |

<a name="SipaIonicPage.setConfig"></a>

### SipaIonicPage.setConfig(config)
Configure SipaIonicPage and initialize History API & overlay back-button listeners.

| Param | Type |
| --- | --- |
| config | [<code>Config</code>](#SipaIonicPage.Config) | 

<a name="SipaIonicPage.isInitialized"></a>

### SipaIonicPage.isInitialized() &rarr; <code>boolean</code>
Check if SipaIonicPage was initialized with a config.
<a name="SipaIonicPage.reset"></a>

### SipaIonicPage.reset()
Reset all SipaIonicPage internal state and detach listeners.
Primarily useful for unit testing.
<a name="SipaIonicPage.Config"></a>

### SipaIonicPage.Config : <code>Object</code>
**Kind**: static typedef of [<code>SipaIonicPage</code>](#SipaIonicPage)  
**Properties**

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| default_layout | <code>string</code> |  | Default layout id for all pages |
| [default_layouts] | <code>Object.&lt;string, string&gt;</code> |  | Optional per-page layout overrides |
| [history_trees] | <code>Array.&lt;Array.&lt;string&gt;&gt;</code> |  | Parent stack trees for deep-linked pages |
| [keep_anchor] | <code>boolean</code> | <code>false</code> | Keep URL anchor across page loads |
| [keep_params] | <code>boolean</code> | <code>true</code> | Keep URL query parameters across page loads |
| [share_params] | <code>Object.&lt;string, (&#x27;global&#x27;\|&#x27;\*&#x27;\|Array.&lt;string&gt;)&gt;</code> | <code>{}</code> | Share specific query parameters globally (`'global'` / `'*'`) or across selected pages (supports `*` wildcards such as `'reports/*'`), persisted per tab in `sessionStorage` |
| [cache_page_layout_requests] | <code>boolean</code> | <code>false</code> | Enable jQuery AJAX cache for view requests |
| [preserve_script_link_tags] | <code>boolean</code> | <code>true</code> | Preserve `<script>` and `<link>` children of `<body>` on layout change |
| [sync_history] | <code>boolean</code> | <code>true</code> | Synchronize `<ion-nav>` stack with Browser History API for Android PWA back button support |
| [push_tab_history] | <code>boolean</code> | <code>true</code> | Push a Browser History entry on each `<ion-tabs>` tab switch (`?page=...&page_tab=...`) so Back/Forward step through visited tabs |
| [handle_overlay_back_button] | <code>boolean</code> | <code>true</code> | Close open Ionic overlays/menus before popping `<ion-nav>` on back press |
| [animated] | <code>boolean</code> | <code>true</code> | Enable page transition animations (disabled automatically in `SipaTest` testing mode) |

