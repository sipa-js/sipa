<a name="String"></a>

## SipaElement
SipaElement is the native Custom Elements successor of SipaComponent.

Key characteristics:
 - extends HTMLElement using Light DOM (no Shadow DOM)
 - uses Eta v4 (it.*, cached per subclass) instead of EJS
 - uses morphdom for minimal-invasive DOM patching with child component boundaries
 - unidirectional data flow ("Data Down, Events Up")
 - automatic workaround-modding preservation (template-owned diffing, data-ignore, data-keep, data-key)
 - Light DOM <slot> composition with live DOM nodes

* [SipaElement](#SipaElement)
    * [new SipaElement([initialData])](#new_SipaElement_new)
    * _instance_
        * [.defaults](#SipaElement+defaults) : <code>Object.&lt;string, \*&gt;</code>
        * [.extraAttributes](#SipaElement+extraAttributes) : <code>Array.&lt;string&gt;</code>
        * [.renderPeriod](#SipaElement+renderPeriod) : <code>number</code> \| <code>&#x27;frame&#x27;</code>
        * [.template()](#SipaElement+template) &rarr; <code>string</code>
        * [.connectedCallback()](#SipaElement+connectedCallback)
        * [.attributeChangedCallback(name, oldValue, newValue)](#SipaElement+attributeChangedCallback)
        * [.disconnectedCallback()](#SipaElement+disconnectedCallback)
        * [.update([data], [options])](#SipaElement+update) &rarr; [<code>Promise.&lt;SipaElement&gt;</code>](#SipaElement)
        * [.render()](#SipaElement+render) &rarr; [<code>SipaElement</code>](#SipaElement)
        * [.emit(name, [detail], [options])](#SipaElement+emit) &rarr; <code>CustomEvent</code>
        * [.show()](#SipaElement+show) &rarr; [<code>SipaElement</code>](#SipaElement)
        * [.hide()](#SipaElement+hide) &rarr; [<code>SipaElement</code>](#SipaElement)
        * [.isHidden()](#SipaElement+isHidden) &rarr; <code>boolean</code>
        * [.isVisible()](#SipaElement+isVisible) &rarr; <code>boolean</code>
        * [.addClass(names)](#SipaElement+addClass) &rarr; [<code>SipaElement</code>](#SipaElement)
        * [.removeClass(names)](#SipaElement+removeClass) &rarr; [<code>SipaElement</code>](#SipaElement)
        * [.hasClass(names)](#SipaElement+hasClass) &rarr; <code>boolean</code>
        * [.parent()](#SipaElement+parent) &rarr; [<code>SipaElement</code>](#SipaElement) \| <code>undefined</code>
        * [.parentTop([targetClass])](#SipaElement+parentTop) &rarr; [<code>SipaElement</code>](#SipaElement)
        * [.child(alias)](#SipaElement+child) &rarr; [<code>SipaElement</code>](#SipaElement) \| <code>undefined</code>
        * [.childElements()](#SipaElement+childElements) &rarr; [<code>Array.&lt;SipaElement&gt;</code>](#SipaElement)
        * [.alias()](#SipaElement+alias) &rarr; <code>string</code> \| <code>undefined</code>
        * [.slots()](#SipaElement+slots) &rarr; <code>Object.&lt;string, HTMLSlotElement&gt;</code>
        * [.dataTree([options])](#SipaElement+dataTree) &rarr; <code>Object</code>
        * [.cloneData()](#SipaElement+cloneData) &rarr; <code>Object</code>
        * [.value()](#SipaElement+value) &rarr; <code>\*</code>
        * [.appendTo(target)](#SipaElement+appendTo) &rarr; [<code>SipaElement</code>](#SipaElement)
        * [.prependTo(target)](#SipaElement+prependTo) &rarr; [<code>SipaElement</code>](#SipaElement)
        * [.replace(target)](#SipaElement+replace) &rarr; [<code>SipaElement</code>](#SipaElement)
        * [.destroy()](#SipaElement+destroy) &rarr; [<code>SipaElement</code>](#SipaElement)
    * _static_
        * [.observedAttributes](#SipaElement.observedAttributes) &rarr; <code>Array.&lt;string&gt;</code>
        * [.registerSource(tagName, urlPath)](#SipaElement.registerSource) &rarr; <code>string</code>
        * [.define(ElementClass, [tagName])](#SipaElement.define) &rarr; <code>function</code>
        * [.tagName()](#SipaElement.tagName) &rarr; <code>string</code>
        * [.instanceOfElement(element)](#SipaElement.instanceOfElement) &rarr; [<code>SipaElement</code>](#SipaElement) \| <code>undefined</code>
        * [.prop(value)](#SipaElement.prop) &rarr; <code>string</code>

<a name="new_SipaElement_new"></a>

### new SipaElement([initialData])
Create a new SipaElement instance.
Note: Per Web Components spec, no DOM attributes or childNodes are read/modified here.


| Param | Type | Default |
| --- | --- | --- |
| [initialData] | <code>Object.&lt;string, \*&gt;</code> | <code>{}</code> | 

<a name="SipaElement+defaults"></a>

### sipaElement.defaults : <code>Object.&lt;string, \*&gt;</code>
Default state values for each new instance (deep-cloned per instance).
Subclasses declare their defaults here; observedAttributes are derived automatically.
<a name="SipaElement+extraAttributes"></a>

### sipaElement.extraAttributes : <code>Array.&lt;string&gt;</code>
Additional native HTML attributes to observe (e.g. ['disabled']).
<a name="SipaElement+renderPeriod"></a>

### sipaElement.renderPeriod : <code>number</code> \| <code>&#x27;frame&#x27;</code>
Render batching/throttling strategy:
 - 0 (default): queueMicrotask batching
 - 'frame': requestAnimationFrame throttling
 - <number > 0>: safe trailing-edge throttle in milliseconds
<a name="SipaElement+template"></a>

### sipaElement.template() &rarr; <code>string</code>
Returns the Eta HTML template string for this element.
Subclasses override this method.
<a name="SipaElement+connectedCallback"></a>

### sipaElement.connectedCallback()
Native Custom Elements lifecycle callback when inserted into the DOM.
<a name="SipaElement+attributeChangedCallback"></a>

### sipaElement.attributeChangedCallback(name, oldValue, newValue)
Native Custom Elements lifecycle callback when an observed attribute changes.

| Param | Type |
| --- | --- |
| name | <code>string</code> | 
| oldValue | <code>string</code> \| <code>null</code> | 
| newValue | <code>string</code> \| <code>null</code> | 

<a name="SipaElement+disconnectedCallback"></a>

### sipaElement.disconnectedCallback()
Native Custom Elements lifecycle callback when removed from the DOM.
Defers onDestroy() by a microtask so DOM moves do not trigger destruction.
<a name="SipaElement+update"></a>

### sipaElement.update([data], [options]) &rarr; [<code>Promise.&lt;SipaElement&gt;</code>](#SipaElement)
Update element state and schedule a batched re-render.

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| [data] | <code>Object.&lt;string, \*&gt;</code> | <code>{}</code> |  |
| [options] | <code>Object</code> | <code>{}</code> |  |
| [options.sync] | <code>boolean</code> | <code>false</code> | Render synchronously instead of batching |
| [options.reset] | <code>boolean</code> | <code>false</code> | Replace state instead of merging |
| [options.render] | <code>boolean</code> | <code>true</code> | Whether to schedule/run a render |

<a name="SipaElement+render"></a>

### sipaElement.render() &rarr; [<code>SipaElement</code>](#SipaElement)
Force an immediate synchronous render.
<a name="SipaElement+emit"></a>

### sipaElement.emit(name, [detail], [options]) &rarr; <code>CustomEvent</code>
Dispatch a CustomEvent from this element.

| Param | Type | Default |
| --- | --- | --- |
| name | <code>string</code> |  | 
| [detail] | <code>\*</code> |  | 
| [options] | <code>Object</code> | <code>{}</code> | 
| [options.bubbles] | <code>boolean</code> | <code>true</code> | 
| [options.cancelable] | <code>boolean</code> | <code>false</code> | 
| [options.composed] | <code>boolean</code> | <code>false</code> | 

<a name="SipaElement+show"></a>

### sipaElement.show() &rarr; [<code>SipaElement</code>](#SipaElement)
Show this element using native `hidden`.
<a name="SipaElement+hide"></a>

### sipaElement.hide() &rarr; [<code>SipaElement</code>](#SipaElement)
Hide this element using native `hidden`.
<a name="SipaElement+isHidden"></a>

### sipaElement.isHidden() &rarr; <code>boolean</code>
Check whether this element is currently hidden.
<a name="SipaElement+isVisible"></a>

### sipaElement.isVisible() &rarr; <code>boolean</code>
Check whether this element is currently visible.
<a name="SipaElement+addClass"></a>

### sipaElement.addClass(names) &rarr; [<code>SipaElement</code>](#SipaElement)
Add one or more space-separated CSS classes.

| Param | Type |
| --- | --- |
| names | <code>string</code> | 

<a name="SipaElement+removeClass"></a>

### sipaElement.removeClass(names) &rarr; [<code>SipaElement</code>](#SipaElement)
Remove one or more space-separated CSS classes.

| Param | Type |
| --- | --- |
| names | <code>string</code> | 

<a name="SipaElement+hasClass"></a>

### sipaElement.hasClass(names) &rarr; <code>boolean</code>
Check whether this element has all given space-separated CSS classes.

| Param | Type |
| --- | --- |
| names | <code>string</code> | 

<a name="SipaElement+parent"></a>

### sipaElement.parent() &rarr; [<code>SipaElement</code>](#SipaElement) \| <code>undefined</code>
Return the nearest ancestor SipaElement in the DOM, or undefined.
<a name="SipaElement+parentTop"></a>

### sipaElement.parentTop([targetClass]) &rarr; [<code>SipaElement</code>](#SipaElement)
Return the topmost ancestor SipaElement in the DOM (or the nearest matching targetClass).

| Param | Type | Default |
| --- | --- | --- |
| [targetClass] | <code>function</code> \| <code>null</code> | <code></code> | 

<a name="SipaElement+child"></a>

### sipaElement.child(alias) &rarr; [<code>SipaElement</code>](#SipaElement) \| <code>undefined</code>
Return the first direct child SipaElement matching the given `data-alias`.

| Param | Type |
| --- | --- |
| alias | <code>string</code> | 

<a name="SipaElement+childElements"></a>

### sipaElement.childElements() &rarr; [<code>Array.&lt;SipaElement&gt;</code>](#SipaElement)
Return all direct child SipaElement instances via live DOM walk.
Stops at each child SipaElement boundary (does not descend into grandchildren).
<a name="SipaElement+alias"></a>

### sipaElement.alias() &rarr; <code>string</code> \| <code>undefined</code>
Return this element's optional `data-alias` attribute value.
<a name="SipaElement+slots"></a>

### sipaElement.slots() &rarr; <code>Object.&lt;string, HTMLSlotElement&gt;</code>
Return a map `{ [slotName]: slotElement }` for all own `<slot>` elements.
<a name="SipaElement+dataTree"></a>

### sipaElement.dataTree([options]) &rarr; <code>Object</code>
Collect an on-demand snapshot of this element's state and child SipaElement states
directly from the DOM. Separates `state` and `children` to prevent key collisions.

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| [options] | <code>Object</code> | <code>{}</code> |  |
| [options.includeUnaliased] | <code>boolean</code> | <code>false</code> | Include children without `data-alias` |

<a name="SipaElement+cloneData"></a>

### sipaElement.cloneData() &rarr; <code>Object</code>
Return a deep-cloned snapshot of `this.state`.
<a name="SipaElement+value"></a>

### sipaElement.value() &rarr; <code>\*</code>
Value representation of this element. Subclasses may override this method.
<a name="SipaElement+appendTo"></a>

### sipaElement.appendTo(target) &rarr; [<code>SipaElement</code>](#SipaElement)
Append this element to the target element or CSS selector.

| Param | Type |
| --- | --- |
| target | <code>string</code> \| <code>Element</code> | 

<a name="SipaElement+prependTo"></a>

### sipaElement.prependTo(target) &rarr; [<code>SipaElement</code>](#SipaElement)
Prepend this element to the target element or CSS selector.

| Param | Type |
| --- | --- |
| target | <code>string</code> \| <code>Element</code> | 

<a name="SipaElement+replace"></a>

### sipaElement.replace(target) &rarr; [<code>SipaElement</code>](#SipaElement)
Replace the target element or CSS selector with this element.

| Param | Type |
| --- | --- |
| target | <code>string</code> \| <code>Element</code> | 

<a name="SipaElement+destroy"></a>

### sipaElement.destroy() &rarr; [<code>SipaElement</code>](#SipaElement)
Trigger destruction lifecycle once and remove this element from the DOM.
<a name="SipaElement.observedAttributes"></a>

### SipaElement.observedAttributes &rarr; <code>Array.&lt;string&gt;</code>
Automatically derives observed attribute names (kebab-case and snake_case/lowercase)
from `static defaults` plus optional `static extraAttributes`.
<a name="SipaElement.registerSource"></a>

### SipaElement.registerSource(tagName, urlPath) &rarr; <code>string</code>
Register the script source URL of a custom element tag for Hot Reload (HMR).
Automatically invoked by `SipaElement.define()` via `document.currentScript.src`,
and exposed for dynamic scripts and tests.

**Returns**: <code>string</code> - Normalized pathname  

| Param | Type |
| --- | --- |
| tagName | <code>string</code> | 
| urlPath | <code>string</code> | 

<a name="SipaElement.define"></a>

### SipaElement.define(ElementClass, [tagName]) &rarr; <code>function</code>
Register a SipaElement subclass idempotently via customElements.define.
During an active HMR re-evaluation, collects the newly defined class instead
of calling `customElements.define()` a second time.

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| ElementClass | <code>function</code> |  |  |
| [tagName] | <code>string</code> \| <code>null</code> | <code>null</code> | Optional explicit custom element tag name |

<a name="SipaElement.tagName"></a>

### SipaElement.tagName() &rarr; <code>string</code>
Return the default dash-case tag name for this element class.
<a name="SipaElement.instanceOfElement"></a>

### SipaElement.instanceOfElement(element) &rarr; [<code>SipaElement</code>](#SipaElement) \| <code>undefined</code>
Find the nearest ancestor (including element itself) that is an instance of this class.

| Param | Type |
| --- | --- |
| element | <code>Node</code> \| <code>null</code> | 

<a name="SipaElement.prop"></a>

### SipaElement.prop(value) &rarr; <code>string</code>
Register a JavaScript value in the active render prop scope and return a compact token.
Available inside Eta templates as `prop(value)`.

| Param | Type |
| --- | --- |
| value | <code>\*</code> | 

<a name="instance"></a>

## instance(element, [options]) &rarr; [<code>SipaElement</code>](#SipaElement) \| <code>SipaComponent</code> \| <code>undefined</code>
Get the component instance enclosing the given element (for usage in inline event handlers).
Checks each DOM level step by step from inside out so mixed SipaElement / SipaComponent
nesting resolves to the closest component instance.

| Param | Type | Default |
| --- | --- | --- |
| element | <code>Node</code> \| <code>null</code> |  | 
| [options] | <code>Object</code> | <code>{ console_error_if_not_found: true }</code> | 
| [options.console_error_if_not_found] | <code>boolean</code> | <code>true</code> | 

