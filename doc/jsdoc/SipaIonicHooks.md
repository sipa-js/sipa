<a name="SipaIonicHooks"></a>

## SipaIonicHooks
SipaIonicHooks

App hook manager extending SipaHooks with additional hooks for Ionic Framework (mobile).

* [SipaIonicHooks](#SipaIonicHooks)
    * [.beforeHidePage(type, func, page_id)](#SipaIonicHooks.beforeHidePage)
    * [.reset()](#SipaIonicHooks.reset)

<a name="SipaIonicHooks.beforeHidePage"></a>

### SipaIonicHooks.beforeHidePage(type, func, page_id)
Set, remove or trigger event 'beforeHidePage'.

| Param | Type | Description |
| --- | --- | --- |
| type | <code>SipaHooks.HookType</code> |  |
| func | <code>function</code> | function to set or remove, ignored if parameter type is 'trigger' |
| page_id | <code>string</code> |  |


**Example**
```js
SipaIonicHooks.beforeHidePage('on', (page_id) => {
  console.log("This is run before onHide() of page", page_id, "is executed!");
});
```
<a name="SipaIonicHooks.reset"></a>

### SipaIonicHooks.reset()
Reset all Ionic and base hooks.
