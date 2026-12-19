# SCL IDE 2.0 preview

[Workbench, examples, compatibility and offline builds](docs/STUDIO.md)


<p align="center">Built with <strong>Vite, HTML, CSS, TypeScript and JavaScript</strong>.<br><a href="https://tentypcic.github.io/scl-ide/">Open the app</a> · <a href="https://github.com/tentypcic/scl-ide/issues">Report Bug</a></p>

## 🧠 About The Project

**SCL IDE** is a browser workspace for writing, analysing and testing Siemens SCL before checking it in TIA Portal. The repository is named **scl-ide**; the app was previously called SCL Lab.

This interpreter executes a documented subset. It does not compile PLC machine code or establish full Siemens compatibility.

## 🛠 Features

- Grouped multi-file explorer, tabs, source navigation, optional Monaco editing and background diagnostics.
- Linked FCs, FB instances, DB sources, worker execution, conditional breakpoints and isolated test scenarios.
- Offline installation and portable HTML. Try the cylinder example from the Files panel.

- Programs, JSON import/export, recoverable trash and source history with comparison and restore.
- Syntax highlighting, completion, signatures, snippets, indentation and formatting.
- Nested IF / CASE / loop / REGION / VAR folding, preserving source through editing, copy and undo.
- PLC scans, simulated timers, typed variables, arrays, inline structures and named UDTs.
- Editable inputs during RUN, stepping, breakpoints, watches, inline values and signal traces.
- Resizable panels, focus mode, keyboard controls and a ready-to-run SCL sample.
- TYPE files shared by programs, nested UDT arrays, field defaults and type/member completion. See [UDT support](docs/UDT.md).
- Source-range diagnostics and parser regressions for nested CASE, literals and block endings.

## 🚀 Getting Started

Node.js 22.14+ and npm.

```sh
npm ci
npm test
npm run lint
npm run build
npx playwright install chromium
npm run e2e
npm run portable
python3 -m http.server 8080 --directory dist
```

Open `http://localhost:8080`. ES modules require HTTP. Check a program, set inputs and run; **F10** steps an instruction, **Shift+F10** steps a scan. The hosted app is publicly accessible.

## 💾 Data and Recovery

Programs stay in browser storage for the current origin. No device or GitHub sync. Clearing site data can remove them: export project JSON regularly. Git history protects application source, not programs written in the browser. GitHub Pages uses a different origin from Sites: export project JSON from the old address and import it on Pages to move your programs. See [development and recovery](docs/DEVELOPMENT.md).

## 🧪 Tests and Limits

Tests cover interpreter behaviour, parser errors, completion, folding, history, failed writes, live inputs and workspace controls.

One selected block executes cyclically and can call other blocks. Hardware, Motion Control, communication and safety instructions remain unsupported. Numeric semantics are incomplete; timers use simulation time. The parser stops at its first error. TIA Portal / PLCSIM remain the reference.

## 📂 Documentation and Next Steps

[Architecture](docs/ARCHITECTURE.md) · [Roadmap](docs/ROADMAP.md) · [Parser audit](docs/M2-PARSER-AUDIT.md) · [Interface audit](docs/INTERFACE-AUDIT.md)

Named TYPE definitions now resolve from the active source and standalone TYPE files in the workspace. See the preview notes for linked DB and block execution limits.

## 🧑‍💻 Author

Created by [tentypcic](https://github.com/tentypcic). Public source repository; no open-source licence is granted.
