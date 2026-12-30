<a name="SipaIonic"></a>

## SipaIonic
SipaIonic

Framework core class to provide core functionality for Ionic Framework (`@ionic/core`).
<a name="SipaIonic.init"></a>

### SipaIonic.init(init_function, [options]) &rarr; <code>Promise.&lt;void&gt;</code>
Initialize the Sipa Ionic based app once the DOM and core Ionic custom elements are ready.

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| init_function | <code>function</code> |  | Callback executed after DOM and Ionic web components are ready |
| [options] | <code>Object</code> | <code>{}</code> | Optional initialization settings |
| [options.ionic_config] | <code>Object</code> |  | Optional configuration merged into `window.Ionic` before Ionic finishes booting |


**Example**
```js
SipaIonic.init(() => {
  let page = SipaUrl.getParams().page || 'home';
  SipaIonicPage.load(page);
});
```

**Example**
```js
// Optionally pass Ionic config options (e.g. force 'ios' or 'md' mode)
SipaIonic.init(() => {
  SipaIonicPage.load('home');
}, {
  ionic_config: { mode: 'md', animated: true }
});
```
