#!/usr/bin/env node
/**
 * Сбор образцов для разработки: строки предметов из буфера обмена, новые строки лога клиента,
 * размеры сеток вкладок тайника.
 *
 * Запуск:
 *   node tools/capture-fixtures.mjs session [--auto]   — основной захват (по умолчанию)
 *   node tools/capture-fixtures.mjs tabs                — анкета по сеткам вкладок (задача 0.5)
 *   node tools/capture-fixtures.mjs recover             — вернуть образцы, записанные в поток NTFS
 *   node tools/capture-fixtures.mjs anonymize           — перенос обезличенных копий в fixtures/clipboard
 *   node tools/capture-fixtures.mjs summary             — что уже собрано
 *
 * Сырьё пишется в fixtures/raw/<метка времени>/ — этот каталог в .gitignore. В репозиторий попадают
 * только файлы, прогнанные через anonymize.
 */

import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { promisify } from 'node:util';

const run = promisify(execFile);
const repoRoot = path.resolve(import.meta.dirname, '..');
const rawRoot = path.join(repoRoot, 'fixtures', 'raw');

const SECRET_PATTERNS = [
  { re: /\b(token|api[_-]?key|secret|session|password|POESESSID|auth)\b(\s*[=:]\s*)([^\s;,]+)/gi, to: '$1$2***' },
  { re: /\bBearer\s+[A-Za-z0-9._+/=-]+/gi, to: 'Bearer ***' },
  { re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, to: '***@***' },
  { re: /\b\d{1,3}(\.\d{1,3}){3}(:\d+)?\b/g, to: '***:***' },
  { re: /\b[0-9a-f]{24,}\b/gi, to: '***' },
];

const TRADE_HINTS = /trade|whisper|offer|сделк|торг|запрос/i;

function sanitize(text) {
  let out = text;
  for (const { re, to } of SECRET_PATTERNS) out = out.replace(re, to);
  return out;
}

function stamp() {
  return new Date().toISOString().replaceAll(':', '-').replace(/\..+$/, '');
}

function decode(buffer) {
  for (const encoding of ['utf8', 'windows-1251']) {
    const text = new TextDecoder(encoding, { fatal: false }).decode(buffer);
    if (!text.includes('\uFFFD')) return text;
  }
  return new TextDecoder('utf8').decode(buffer);
}

/** Минимальный поиск клиента: не зависит от сборки приложения. */
async function findGame() {
  const candidates = [];
  for (const [key, value] of [
    ['HKCU\\Software\\Valve\\Steam', 'SteamPath'],
    ['HKLM\\SOFTWARE\\WOW6432Node\\Valve\\Steam', 'InstallPath'],
  ]) {
    try {
      const { stdout } = await run('reg.exe', ['query', key, '/v', value], { encoding: 'utf8' });
      const match = /\s(\S+)\s+REG_[A-Z_0-9]+\s+(.+?)\s*$/m.exec(stdout);
      if (match?.[2]) candidates.push(match[2].replaceAll('/', '\\').replace(/\\+$/, ''));
    } catch {
      /* ключа нет */
    }
  }

  const libraries = new Set(candidates);
  for (const root of candidates) {
    const vdf = path.join(root, 'steamapps', 'libraryfolders.vdf');
    if (fs.existsSync(vdf)) {
      for (const match of fs.readFileSync(vdf, 'utf8').matchAll(/"path"\s+"((?:[^"\\]|\\.)*)"/g)) {
        libraries.add(match[1].replaceAll('\\\\', '\\'));
      }
    }
  }

  for (const library of libraries) {
    const install = path.join(library, 'steamapps', 'common', 'Path of Exile 2');
    if (fs.existsSync(install)) {
      const docs = path.join(os.homedir(), 'Documents', 'My Games', 'Path of Exile 2');
      const config = ['poe2_production_Config.ini']
        .map((name) => path.join(docs, name))
        .find((file) => fs.existsSync(file));
      return {
        install,
        clientLog: path.join(install, 'logs', 'Client.txt'),
        latestLog: path.join(install, 'logs', 'LatestClient.txt'),
        config: config ?? null,
      };
    }
  }
  return null;
}

async function readClipboard() {
  const command = '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-Clipboard -Raw';
  const { stdout } = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], {
    encoding: 'utf8',
    windowsHide: true,
  });
  return stdout.replace(/\r\n$/, '');
}

function looksLikeItem(text) {
  if (!text || text.length < 30) return false;
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== '');
  return lines.length >= 3;
}

function writeSessionFile(dir, sub, name, content) {
  const target = path.join(dir, sub);
  fs.mkdirSync(target, { recursive: true });
  const file = path.join(target, name);
  fs.writeFileSync(file, content, 'utf8');
  return file;
}

async function cmdSession({ auto }) {
  const game = await findGame();
  if (!game) {
    console.log('Клиент Path of Exile 2 не найден. Запустите игру или проверьте библиотеки Steam.');
    process.exitCode = 1;
    return;
  }

  const dir = path.join(rawRoot, stamp());
  fs.mkdirSync(path.join(dir, 'clipboard'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'log'), { recursive: true });

  const logFile = fs.existsSync(game.latestLog) ? game.latestLog : game.clientLog;
  let offset = fs.existsSync(logFile) ? fs.statSync(logFile).size : 0;

  const session = {
    startedAt: new Date().toISOString(),
    node: process.version,
    platform: `${process.platform} ${os.release()}`,
    game,
    logFile,
    logStartOffset: offset,
    mode: auto ? 'auto' : 'manual',
    captures: 0,
  };
  fs.writeFileSync(path.join(dir, 'session.json'), `${JSON.stringify(session, null, 2)}\n`, 'utf8');

  console.log('=== Захват образцов ===');
  console.log(`Каталог: ${dir}`);
  console.log(`Игра:    ${game.install}`);
  console.log(`Лог:     ${logFile} (с позиции ${offset})`);
  console.log(`Конфиг:  ${game.config ?? 'не найден'}`);
  console.log(`Режим:   ${auto ? 'авто — берёт каждое изменение буфера' : 'вручную — клавиша c'}`);
  console.log('');
  console.log('Команды: c — забрать буфер, l — список, s — состояние, q — выход');
  console.log('В игре: выделите предмет, нажмите Ctrl+C, вернитесь сюда и наберите c, затемEnter.');
  console.log('Не копируйте пароли и ссылки с токенами, пока скрипт работает.');
  console.log('');

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  let lastClipboard = '';

  const pollLog = setInterval(() => {
    if (!fs.existsSync(logFile)) return;
    const size = fs.statSync(logFile).size;
    if (size <= offset) {
      if (size < offset) offset = 0;
      return;
    }
    const handle = fs.openSync(logFile, 'r');
    const buffer = Buffer.alloc(size - offset);
    fs.readSync(handle, buffer, 0, buffer.length, offset);
    fs.closeSync(handle);
    offset = size;

    const lines = decode(buffer).split(/\r?\n/).filter((line) => line.trim() !== '');
    if (lines.length === 0) return;

    fs.appendFileSync(path.join(dir, 'log', 'added-lines.txt'), `${lines.join('\n')}\n`, 'utf8');
    for (const line of lines.filter((candidate) => TRADE_HINTS.test(candidate))) {
      console.log(`ЛОГ: ${sanitize(line).slice(0, 160)}`);
    }
  }, 1000);

  const autoPoll = auto
    ? setInterval(async () => {
        try {
          const text = await readClipboard();
          if (text && text !== lastClipboard && looksLikeItem(text)) {
            lastClipboard = text;
            saveClipboard(text);
          }
        } catch {
          /* буфер занят другим процессом */
        }
      }, 500)
    : null;

  function saveClipboard(text) {
    const index = String(++session.captures).padStart(3, '0');
    const label = session.labels?.[index] ?? '';
    const file = writeSessionFile(dir, 'clipboard', `${index}${label ? `-${slug(label)}` : ''}.txt`, sanitize(text));
    fs.writeFileSync(path.join(dir, 'session.json'), `${JSON.stringify(session, null, 2)}\n`, 'utf8');
    console.log(`СОХРАНЕНО ${path.relative(repoRoot, file)} (${text.split(/\r?\n/).length} строк)`);
    return file;
  }

  rl.on('line', async (line) => {
    const command = line.trim().toLowerCase();

    if (command === 'q') {
      finish();
      return;
    }
    if (command === 'c') {
      try {
        const text = await readClipboard();
        if (!looksLikeItem(text)) {
          console.log('В буфере нет похожего на предмет текста (нужно минимум 3 непустые строки).');
          return;
        }
        const label = await ask('Метка предмета (unique/rare/gem/currency/divination/corrupted…), Enter — пропустить: ');
        session.labels ??= {};
        session.labels[String(session.captures + 1).padStart(3, '0')] = label.trim();
        saveClipboard(text);
      } catch (error) {
        console.log(`Не удалось прочитать буфер: ${error.message}`);
      }
      return;
    }
    if (command === 'l') {
      const files = fs.readdirSync(path.join(dir, 'clipboard'));
      console.log(files.length ? files.join('\n') : 'Пока ничего не сохранено.');
      return;
    }
    if (command === 's') {
      console.log(JSON.stringify({ ...session, logCurrentOffset: fs.statSync(logFile).size }, null, 2));
      return;
    }
    console.log('Команды: c — забрать буфер, l — список, s — состояние, q — выход');
  });

  function ask(question) {
    return new Promise((resolve) => rl.question(question, resolve));
  }

  function finish() {
    clearInterval(pollLog);
    if (autoPoll) clearInterval(autoPoll);
    session.finishedAt = new Date().toISOString();
    fs.writeFileSync(path.join(dir, 'session.json'), `${JSON.stringify(session, null, 2)}\n`, 'utf8');
    console.log('');
    console.log(`Собрано образцов: ${session.captures}`);
    console.log(`Каталог: ${dir}`);
    console.log('Дальше: проверьте файлы и перенесите обезличенные копии командой: node tools/capture-fixtures.mjs anonymize');
    rl.close();
  }
}

async function cmdTabs() {
  const game = await findGame();
  const dir = path.join(rawRoot, stamp());
  fs.mkdirSync(dir, { recursive: true });
  const target = path.join(dir, 'tab-grids-measured.json');

  console.log('=== Замер сеток вкладок (задача 0.5) ===');
  console.log('Откройте тайник в игре. Для каждой вкладки: посмотрите число колонок и строк, затем внесите их.');
  console.log('Пустая строка в вопросе «kind» завершает ввод. Прогресс сохраняется после каждой вкладки.');
  if (game?.config) console.log(`Config.ini: ${game.config} — сверьте divination_stash_zoom и unique_stash_zoom.`);
  console.log('');

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const ask = (question) => new Promise((resolve) => rl.question(question, resolve));
  const rows = fs.existsSync(target) ? JSON.parse(fs.readFileSync(target, 'utf8')) : [];

  for (;;) {
    const kind = (await ask('Тип вкладки (currency/stack/essence/fragment/quad/maps/flask/unique/gem/cabinet): ')).trim();
    if (kind === '') break;
    const columns = Number.parseInt((await ask('Колонок: ')).trim(), 10);
    const rowsCount = Number.parseInt((await ask('Строк: ')).trim(), 10);
    const zoom = Number.parseInt((await ask('Зум из Config.ini (число, если видели): ')).trim(), 10) || null;
    const note = (await ask('Особенности (можно пусто): ')).trim();

    if (!Number.isInteger(columns) || !Number.isInteger(rowsCount) || columns <= 0 || rowsCount <= 0) {
      console.log('Размеры не записаны: нужны целые числа больше нуля.');
      continue;
    }

    rows.push({ kind, columns, rows: rowsCount, zoom, note, capturedAt: new Date().toISOString() });
    fs.writeFileSync(target, `${JSON.stringify(rows, null, 2)}\n`, 'utf8');
    console.log(`Записано (${rows.length}). Файл: ${path.relative(repoRoot, target)}`);
  }

  rl.close();
  console.log('Готово. После проверки перенесите значения в data/tab-grids.json и поставьте verified: true.');
}

/** Имя файла для метки: без символов, которые NTFS трактует как альтернативный поток. */
function slug(label) {
  return label
    .replace(/[<>:"/\\|?*]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}

/**
 * Восстановление образцов, записанных в альтернативный поток из-за двоеточия в метке.
 * Node читает путь вида `файл:поток` напрямую, поэтому содержимое не потеряно.
 */
async function cmdRecover() {
  if (!fs.existsSync(rawRoot)) {
    console.log('Нет fixtures/raw — восстанавливать нечего.');
    return;
  }

  let recovered = 0;
  for (const session of fs.readdirSync(rawRoot).sort()) {
    const clipDir = path.join(rawRoot, session, 'clipboard');
    const metaFile = path.join(rawRoot, session, 'session.json');
    if (!fs.existsSync(clipDir) || !fs.existsSync(metaFile)) continue;

    const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
    for (const [index, label] of Object.entries(meta.labels ?? {})) {
      const legacy = path.join(clipDir, `${index}-${label}.txt`);
      const target = path.join(clipDir, `${index}-${slug(label)}.txt`);
      if (!fs.existsSync(legacy) || fs.existsSync(target)) continue;

      const text = fs.readFileSync(legacy, 'utf8');
      if (text.trim() === '') {
        console.log(`Пустой поток у ${index}: ${label}`);
        continue;
      }
      fs.writeFileSync(target, text, 'utf8');
      fs.rmSync(legacy, { force: true });
      recovered += 1;
      console.log(`Восстановлено ${path.relative(repoRoot, target)} (${text.length} символов)`);
    }
  }

  console.log(recovered > 0 ? `Восстановлено образцов: ${recovered}` : 'Новых образцов не найдено.');
}

/**
 * Класс предмета из первой строки: «Класс предмета: Валюта» или «Item Class: Sceptres».
 * Метка, введённая пользователем, для имени не используется: на живой сессии она оказалась
 * сдвинута на один образец относительно содержимого, а первая строка — authoritative.
 */
function classFromText(text) {
  const match = /^(?:Класс предмета|Item Class)\s*:\s*(.+)$/m.exec(text);
  return match?.[1] ? slug(match[1]) : null;
}

async function cmdAnonymize() {
  const sessions = fs.existsSync(rawRoot) ? fs.readdirSync(rawRoot).sort() : [];
  if (sessions.length === 0) {
    console.log('Нет сырых данных: сначала выполните node tools/capture-fixtures.mjs session');
    return;
  }

  const outDir = path.join(repoRoot, 'fixtures', 'clipboard');
  fs.mkdirSync(outDir, { recursive: true });
  let copied = 0;

  for (const session of sessions) {
    const source = path.join(rawRoot, session, 'clipboard');
    if (!fs.existsSync(source)) continue;

    for (const file of fs.readdirSync(source)) {
      if (!file.endsWith('.txt')) continue;
      const raw = fs.readFileSync(path.join(source, file), 'utf8');
      if (raw.trim() === '') continue;

      const withoutNick = sanitize(raw)
        .split(/\r?\n/)
        .map((line) => line.replace(/^@?(От кого|From|To)\s+\S+:/i, '@$1 ***:'))
        .join('\n');

      const index = file.slice(0, 3);
      const cls = classFromText(withoutNick) ?? 'unknown';
      const target = path.join(outDir, `${session}__${index}-${cls}.txt`);
      if (!fs.existsSync(target)) {
        fs.writeFileSync(target, withoutNick, 'utf8');
        copied += 1;
        console.log(`  ${path.basename(target)}`);
      }
    }
  }

  console.log(`Обезличенных образцов добавлено: ${copied} в ${path.relative(repoRoot, outDir)}`);
  console.log('Проверьте файлы глазами: имена персонажей и ссылки на листинги должны быть удалены.');
}

function cmdSummary() {
  console.log(`Node ${process.version}, ${process.platform} ${os.release()}`);
  console.log(`fixtures/raw: ${fs.existsSync(rawRoot) ? `${fs.readdirSync(rawRoot).length} сессий` : 'нет'}`);

  const clip = path.join(repoRoot, 'fixtures', 'clipboard');
  if (fs.existsSync(clip)) {
    const files = fs.readdirSync(clip);
    console.log(`fixtures/clipboard: ${files.length} обезличенных образцов`);
    for (const file of files.slice(0, 10)) console.log(`  ${file}`);
  } else {
    console.log('fixtures/clipboard: пусто');
  }

  const grids = path.join(repoRoot, 'data', 'tab-grids.json');
  const parsed = JSON.parse(fs.readFileSync(grids, 'utf8'));
  const verified = parsed.tabs.filter((tab) => tab.verified).length;
  console.log(`data/tab-grids.json: типов ${parsed.tabs.length}, подтверждено ${verified}`);
}

const command = process.argv[2] ?? 'session';
const flags = process.argv.slice(3);

if (command === 'session') await cmdSession({ auto: flags.includes('--auto') });
else if (command === 'tabs') await cmdTabs();
else if (command === 'recover') await cmdRecover();
else if (command === 'anonymize') await cmdAnonymize();
else if (command === 'summary') cmdSummary();
else {
  console.log(`Неизвестная команда: ${command}`);
  console.log('Доступны: session [--auto], tabs, anonymize, summary');
  process.exitCode = 2;
}
