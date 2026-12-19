# SCL IDE 2.0 preview

## Try a complete project

Open **Pliki → Demo siłownika → Testy → Uruchom test** in a fresh workspace.
The example adds five sources and selects a 20 ms scan. The OB calls an
instance DB of FB_Silownik. A rising edge calls FC_Dodaj and updates a
shared DB. The isolated test advances an ideal cylinder by one scan at a
time. Its three assertions check valve activation, the counter at the
extended limit and valve shutdown. The feedback model runs in Testy only.

## Editing

- Ctrl+B toggles files, Ctrl+J opens the bottom panel, F8 focuses the editor.
- Drag tabs to reorder them. Middle-click closes a tab. Right-click a tab for rename, close others and a read-only comparison pane.
- Ctrl+Shift+F searches text. F12 goes to a declaration, Shift+F12 lists occurrences, F2 changes a name. The index handles local names and quoted symbols. Review changes in History before export. Partial, ambiguous, shadowed or unquoted cross-file references, comments, DB JSON, tests and watches require manual review.
- Use the ellipsis menu to open Monaco. It edits a temporary copy with a minimap, multiple cursors, folding, suggestions, formatting, diagnostics and search/replace. Apply explicitly to transfer source and breakpoint lines. Discard drops the copy. Browser refresh discards pending Monaco edits. Live PLC values and debugging stay in the regular editor.
- Open multiple UTF-8 or BOM-marked UTF-16 SCL/UDT/DB text files together. Each callable block uses its own file. XML import accepts complete text sources in SCL, Source, SourceCode, StructuredText or SCLSource elements. It does not reconstruct tokenized SimaticML, LAD or FBD networks.

## Execution

Check and Ctrl+Enter analyze a fresh instance without replacing the live one.
Compile and Reset initialize new memory. RUN compiles dirty code first. Switching
to another source creates a new simulation. Clicking the active file preserves
it. F5 pauses/resumes, F10 steps a statement and Shift+F10 completes a scan.
STOP cancels the current generator and preserves prior writes.

RUN in a worker publishes completed scan batches. Pause retains the last
acknowledged scan. Breakpoints, debug directives and partially executed scans
use the foreground interpreter. Scheduling accumulates elapsed time with
bounded catch-up. Browser throttling and expensive scans can make simulation
lag wall time. This is not a real-time PLC.

- Right-click a line number for a side-effect-free BOOL condition. The Debug panel shows breakpoints, the last nested call path and active forces.
- F next to a scalar captures its current value. Forces apply at scan boundaries. Program writes can be visible inside a scan. Recompilation clears forces.
- Three watch groups per source and DEC/HEX/BIN display are available. Click twice on a trace to measure time and value differences. The chart retains 160 samples.
- Tests use a fresh worker and isolated memory. Each step can set signals, run scans and check exact scalar values. A cylinder uses a BOOL valve, extended sensor, optional retracted sensor and travelMs. Tests stop after 15 seconds or 100,000 scans. A run with zero assertions is a simulation only.

## Supported subset

| Construct | Execution limits |
|---|---|
| FC | Positional inputs, named inputs and outputs, return values, VOID, IN_OUT by copy-in/copy-out. Aliasing semantics are limited. |
| FB | Instance DB or static multi-instance, including nested FB state. Child calls run atomically. No step-into. |
| DB | STRUCT, VAR, named UDT or FB instance, constant field defaults, empty BEGIN section. No DB startup statement lists. |
| TYPE | Standalone workspace definitions, nested structures and bounded arrays. |
| Diagnostics | First parser error, partial name validation. Some field, signature and type errors are detected only on execution. |

No hardware interface, safety validation, full Siemens numeric semantics or
TIA Portal/PLCSIM parity is claimed. Verify source on a separate project copy.

## Storage and builds

The existing localStorage v3 workspace and history remain compatible.
IndexedDB stores named local project copies and separate per-file scenarios.
Use **Projekt** to export workspace JSON with history. It excludes scenario
storage, named local copies, active forces and live memory. Browser storage
can disappear, and changing the path of a file URL can change its storage.

Use Node 22.14+ and npm ci. npm run build produces dist including a
scope-specific offline cache. Serve dist over HTTPS or loopback. Reload after
closing other tabs to activate a new worker. npm run portable writes a
single HTML file for current Chromium browsers. The portable packing step
depends on Vite output and should be smoke-tested after dependency updates.
It runs directly from disk and uses no service worker.

## Reviewing the stack

Review from the baseline upward. Integrate in order, preserving commit ancestry
and retargeting each next change to main before retiring its parent branch.
The last branch includes all earlier changes. Roll back with a revert of the
integrated changes in reverse order. Keep exported user JSON separately.
