# Разработка / Development

Windows, Node.js 24, npm, Rust MSVC и WebView2. x86-сборка использует собственный Node.js x86 runtime.

```powershell
npm ci
npm run typecheck
npx vitest run --pool=threads --maxWorkers=4
npm run build
npm run tauri:full:test
npm run tauri:build:windows
```

EXE появляются в release/windows. Имена: ExileCompass-X.Y.Z-win-x64.exe / win-x86.exe. Проверяйте версии ресурсов PE, архитектуру, runtime-аудит и SHA-256. Сборка не публикует релиз.

Builds appear in release/windows. Verify PE versions, architectures, bundled runtimes and SHA-256. Building does not publish a release.

Не добавляйте личные настройки, Client.txt, токены, игровые пути, калибровки и реальные переписки. Скриншоты используют демонстрационные данные. / Do not commit personal settings, logs, tokens, game paths, calibrations or real conversations. Screenshots use demonstration data.

[Главная / Home](../README.md) · [Руководства / Guides](README.md)
