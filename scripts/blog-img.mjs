#!/usr/bin/env node
/**
 * blog-img — Windows 下的图片迁移 / 复制工具。
 *
 * 两种用法：
 *   1. 默认交互式：扫描来源目录（不递归）里的图片，按修改时间排列，
 *      用上下键选择；空格可标记多个（不执行），Enter / Tab 一次执行全部标记，
 *      默认移动，-c 改为复制。非交互终端（管道 / CI）下自动改为输入编号。
 *   2. --img_path：直接指定一张或多张图片，不进入交互界面，也不需要 TTY。
 *      支持 D:\...、D:/... 以及相对路径。
 * 文件名原样保留，不做任何重命名。
 *
 * 行为与仓库早期的 Python 版本保持一致；只使用 node: 内置模块，零新增依赖。
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';

const VERSION = '1.2.0';

const DEFAULT_FROM = 'D:\\Download\\temp';
const DEFAULT_TO = './public/images/original/';

// 视为图片的扩展名（小写比较）
const IMAGE_EXTS = new Set([
  '.jpg', '.jpeg', '.jpe', '.jfif',
  '.png', '.webp', '.gif', '.bmp',
  '.tif', '.tiff', '.heic', '.heif',
  '.avif', '.ico', '.svg',
]);

const RESET = '\x1b[0m';

// --------------------------------------------------------------------------- //
// 基础工具
// --------------------------------------------------------------------------- //

/** 展开 ~ 和 %VAR% / $VAR / ${VAR}，与 Python 版 expand_path 对应。 */
function expandPath(input) {
  let value = String(input);

  value = value.replace(/%([^%]+)%/g, (match, name) => {
    const replacement = process.env[name];
    return replacement === undefined ? match : replacement;
  });
  value = value.replace(/\$(\w+)|\$\{([^}]+)\}/g, (match, bare, braced) => {
    const name = bare ?? braced;
    const replacement = process.env[name];
    return replacement === undefined ? match : replacement;
  });

  if (value === '~') {
    value = os.homedir();
  } else if (value.startsWith('~/') || value.startsWith('~\\')) {
    value = path.join(os.homedir(), value.slice(2));
  }
  return value;
}

/**
 * 归一化用户给的路径：展开变量 / ~，再交给 path.resolve。
 * Windows 盘符路径（D:\x 或 D:/x）与相对路径都由 path.resolve 处理。
 */
function resolveInputPath(input) {
  return path.resolve(expandPath(input));
}

function isDir(target) {
  try {
    return fs.statSync(target).isDirectory();
  } catch {
    return false;
  }
}

/** 对应 os.path.lexists：断掉的符号链接也算存在。 */
function lexists(target) {
  try {
    fs.lstatSync(target);
    return true;
  } catch {
    return false;
  }
}

function realpathSafe(target) {
  try {
    return fs.realpathSync(target);
  } catch {
    return path.resolve(target);
  }
}

/** Windows 路径大小写不敏感。 */
function samePath(a, b) {
  if (process.platform === 'win32') {
    return a.toLowerCase() === b.toLowerCase();
  }
  return a === b;
}

const COMBINING_RE = /\p{M}/u;

/**
 * Python unicodedata.east_asian_width 的近似：W / F 算 2 列。
 * 只用于界面排版，覆盖 CJK、全角标点、韩文与常见 emoji 即可。
 */
function isWideCodePoint(cp) {
  return (
    (cp >= 0x1100 && cp <= 0x115f) || // Hangul Jamo
    cp === 0x2329 || cp === 0x232a ||
    (cp >= 0x2e80 && cp <= 0x303e) || // CJK Radicals .. CJK Symbols
    (cp >= 0x3041 && cp <= 0x33ff) || // Hiragana .. CJK Compatibility
    (cp >= 0x3400 && cp <= 0x4dbf) || // CJK Ext A
    (cp >= 0x4e00 && cp <= 0x9fff) || // CJK Unified
    (cp >= 0xa000 && cp <= 0xa4cf) || // Yi
    (cp >= 0xa960 && cp <= 0xa97f) || // Hangul Jamo Ext A
    (cp >= 0xac00 && cp <= 0xd7a3) || // Hangul Syllables
    (cp >= 0xf900 && cp <= 0xfaff) || // CJK Compatibility Ideographs
    (cp >= 0xfe10 && cp <= 0xfe19) || // Vertical forms
    (cp >= 0xfe30 && cp <= 0xfe6f) || // CJK Compatibility Forms
    (cp >= 0xff00 && cp <= 0xff60) || // Fullwidth Forms
    (cp >= 0xffe0 && cp <= 0xffe6) ||
    (cp >= 0x1b000 && cp <= 0x1b001) ||
    cp === 0x1f004 ||
    cp === 0x1f0cf ||
    cp === 0x1f18e ||
    (cp >= 0x1f191 && cp <= 0x1f19a) ||
    (cp >= 0x1f200 && cp <= 0x1f251) ||
    (cp >= 0x1f300 && cp <= 0x1f64f) ||
    (cp >= 0x1f680 && cp <= 0x1f6ff) ||
    (cp >= 0x1f900 && cp <= 0x1f9ff) ||
    (cp >= 0x1fa70 && cp <= 0x1faff) ||
    (cp >= 0x20000 && cp <= 0x3fffd)
  );
}

function charWidth(ch) {
  if (COMBINING_RE.test(ch)) return 0;
  return isWideCodePoint(ch.codePointAt(0)) ? 2 : 1;
}

function textWidth(text) {
  let width = 0;
  for (const ch of text) width += charWidth(ch);
  return width;
}

/** 按终端显示宽度截断，末尾补省略号。 */
function truncate(text, maxWidth) {
  if (maxWidth <= 0) return '';
  if (textWidth(text) <= maxWidth) return text;
  const kept = [];
  let width = 0;
  for (const ch of text) {
    const cw = charWidth(ch);
    if (width + cw > maxWidth - 1) break;
    kept.push(ch);
    width += cw;
  }
  return kept.join('') + '…';
}

/** 从左侧截断（保留路径尾部），开头补省略号。 */
function clipLeft(text, maxWidth) {
  if (maxWidth <= 0) return '';
  if (textWidth(text) <= maxWidth) return text;
  const kept = [];
  let width = 0;
  for (const ch of Array.from(text).reverse()) {
    const cw = charWidth(ch);
    if (width + cw > maxWidth - 1) break;
    kept.push(ch);
    width += cw;
  }
  return '…' + kept.reverse().join('');
}

function humanSize(num) {
  let size = Number(num);
  for (const unit of ['B', 'KB', 'MB', 'GB', 'TB']) {
    if (size < 1024 || unit === 'TB') {
      if (unit === 'B') return `${Math.trunc(size)} B`;
      return `${size.toFixed(1)} ${unit}`;
    }
    size /= 1024;
  }
  return `${num} B`;
}

function formatMtime(timestamp) {
  const date = new Date(timestamp * 1000);
  const pad = (value) => String(value).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

function makePainter(enabled) {
  return (text, ...codes) => {
    const clean = codes.filter(Boolean);
    if (!enabled || clean.length === 0) return text;
    return `\x1b[${clean.join(';')}m${text}${RESET}`;
  };
}

// --------------------------------------------------------------------------- //
// 数据与扫描
// --------------------------------------------------------------------------- //

/**
 * 扫描目录第一层的图片文件，返回 {files, ignored}。
 * 排序规则与原脚本一致：先按文件名（码点顺序），再按 mtime 稳定排序。
 */
function scanImages(fromDir, oldestFirst) {
  const files = [];
  let ignored = 0;

  const entries = fs.readdirSync(fromDir, { withFileTypes: true });
  for (const entry of entries) {
    const name = entry.name;
    if (name.startsWith('.')) continue;

    const fullPath = path.join(fromDir, name);
    let isFile = false;
    try {
      if (entry.isFile()) {
        isFile = true;
      } else if (entry.isSymbolicLink()) {
        // Python 的 entry.is_file() 默认跟随符号链接
        isFile = fs.statSync(fullPath).isFile();
      }
    } catch {
      continue;
    }
    if (!isFile) continue;

    if (!IMAGE_EXTS.has(path.extname(name).toLowerCase())) {
      ignored += 1;
      continue;
    }

    let stat;
    try {
      stat = fs.statSync(fullPath);
    } catch {
      continue;
    }
    files.push({
      name,
      path: fullPath,
      size: stat.size,
      mtime: stat.mtimeMs / 1000,
    });
  }

  // UTF-8 字节序与码点顺序一致，等价于 Python 的字符串比较
  files.sort((a, b) => Buffer.compare(Buffer.from(a.name), Buffer.from(b.name)));
  files.sort((a, b) => (oldestFirst ? a.mtime - b.mtime : b.mtime - a.mtime));
  return { files, ignored };
}

// --------------------------------------------------------------------------- //
// 执行迁移
// --------------------------------------------------------------------------- //

/** 对应 shutil.copy2：复制内容，并尽量保留权限与时间戳。 */
function copyFile2(source, target) {
  fs.copyFileSync(source, target);
  try {
    const stat = fs.statSync(source);
    fs.chmodSync(target, stat.mode);
    fs.utimesSync(target, stat.atime, stat.mtime);
  } catch {
    // 元数据保留失败不影响文件内容，与原脚本的容错精神一致
  }
}

/** 对应 shutil.move：同盘 rename，跨盘退回 copy2 + unlink。 */
function moveFile(source, target) {
  try {
    fs.renameSync(source, target);
  } catch (error) {
    if (error && error.code === 'EXDEV') {
      copyFile2(source, target);
      fs.unlinkSync(source);
      return;
    }
    throw error;
  }
}

function perform(files, toDir, copyMode, overwrite, dryRun) {
  const results = [];
  const destination = path.resolve(toDir);

  if (!dryRun) {
    try {
      fs.mkdirSync(destination, { recursive: true });
    } catch (error) {
      return files.map((item) => ({
        status: 'error',
        item,
        message: `无法创建目标目录：${error.message}`,
      }));
    }
  }

  for (const item of files) {
    const target = path.join(destination, item.name);
    try {
      if (lexists(target)) {
        if (samePath(realpathSafe(target), realpathSafe(item.path))) {
          results.push({ status: 'skip-same', item, message: '已存在于目标目录' });
          continue;
        }
        if (!overwrite) {
          results.push({ status: 'skip-exists', item, message: '目标已有同名文件' });
          continue;
        }
        const targetStat = fs.lstatSync(target);
        if (targetStat.isDirectory() && !targetStat.isSymbolicLink()) {
          results.push({ status: 'error', item, message: '目标位置是同名目录，无法覆盖' });
          continue;
        }
        if (!dryRun) fs.unlinkSync(target);
      }

      if (dryRun) {
        results.push({ status: 'dry', item, message: '' });
        continue;
      }

      if (copyMode) {
        copyFile2(item.path, target);
      } else {
        moveFile(item.path, target);
      }
      results.push({ status: 'ok', item, message: '' });
    } catch (error) {
      results.push({ status: 'error', item, message: error.message });
    }
  }
  return results;
}

function report(results, toDir, copyMode, dryRun) {
  const action = copyMode ? '复制' : '移动';
  const done = results
    .filter((result) => result.status === 'ok' || result.status === 'dry')
    .map((result) => result.item);
  const skippedSame = results
    .filter((result) => result.status === 'skip-same')
    .map((result) => result.item);
  const skippedExists = results
    .filter((result) => result.status === 'skip-exists')
    .map((result) => result.item);
  const errors = results
    .filter((result) => result.status === 'error')
    .map((result) => [result.item, result.message]);

  if (dryRun) {
    console.log(`（dry-run，未改动任何文件）将${action} ${done.length} 个图片到 ${toDir}`);
  } else if (done.length > 0) {
    console.log(`✓ 已${action} ${done.length} 个图片 → ${toDir}`);
  }
  for (const item of done) console.log(`   ${item.name}`);
  for (const item of skippedSame) {
    console.log(`   · 已存在于目标目录，跳过：${item.name}`);
  }
  for (const item of skippedExists) {
    console.log(`   · 跳过（目标已有同名文件）：${item.name}`);
  }
  for (const [item, message] of errors) {
    console.error(`   ✗ ${item.name}: ${message}`);
  }

  if (skippedExists.length > 0) {
    console.log('   提示：需要覆盖同名文件时加 --overwrite。');
  }
  if (!dryRun && done.length > 0) {
    console.log('   提示：重启 dev 或 npm run images 才会生成 WebP 变体。');
  }
  if (done.length === 0 && skippedSame.length === 0 && skippedExists.length === 0 && errors.length === 0) {
    console.log('没有执行任何操作。');
  }
  return errors.length > 0 ? 1 : 0;
}

// --------------------------------------------------------------------------- //
// 终端尺寸 / 配色
// --------------------------------------------------------------------------- //

function terminalSize() {
  let cols = Number.parseInt(process.env.COLUMNS ?? '', 10);
  let lines = Number.parseInt(process.env.LINES ?? '', 10);
  if (!Number.isFinite(cols) || cols <= 0) cols = process.stdout.columns || 80;
  if (!Number.isFinite(lines) || lines <= 0) lines = process.stdout.rows || 24;
  return { cols, lines };
}

// --------------------------------------------------------------------------- //
// 交互选择器
// --------------------------------------------------------------------------- //

const HEADER_LINES = 6;
const FOOTER_LINES = 2;
const OVERHEAD = HEADER_LINES + FOOTER_LINES;

class Picker {
  constructor(files, fromDir, toDir, copyMode, oldestFirst, ignored, colors) {
    this.files = files;
    this.fromDir = fromDir;
    this.toDir = toDir;
    this.copyMode = copyMode;
    this.oldestFirst = oldestFirst;
    this.ignored = ignored;
    this.paint = makePainter(colors);

    this.cursor = 0;
    this.marked = new Set();
    this.scroll = 0;
    this.visible = 10;
    this.cols = 80;
    this.lines = 24;
  }

  // ----- 主循环 ----- //

  async run() {
    const stdin = process.stdin;
    const stdout = process.stdout;

    // 默认要等 ~500ms 才把单独的 Esc 解析成 keypress；缩短到 50ms，
    // 让 Esc 取消足够跟手，同时仍能合并被拆开的转义序列。
    readline.emitKeypressEvents(stdin, { escapeCodeTimeout: 50 });

    let settled = false;
    let cleaned = false;
    let resolveDone;
    const donePromise = new Promise((resolve) => {
      resolveDone = resolve;
    });

    // 只结算一次；之后的按键 / resize 全部忽略
    const settle = (value) => {
      if (settled) return;
      settled = true;
      resolveDone(value);
    };

    const onKeypress = (_str, key) => {
      if (settled) return;
      const action = this.handleKey(key, _str);
      if (action === 'confirm') {
        settle(this.chosenFiles());
      } else if (action === 'cancel') {
        settle(null);
      } else if (action === 'render') {
        this.render();
      }
    };
    const onResize = () => {
      if (!settled) this.render();
    };
    const onEnd = () => settle(null);

    // 最后一道保险：即使有未捕获异常导致 process 退出，也把终端还回去
    const restoreOnExit = () => {
      if (cleaned) return;
      try {
        stdout.write(`${RESET}\x1b[?25h\x1b[?1049l`);
      } catch {
        // stdout 已关闭时忽略
      }
      try {
        if (stdin.isTTY) stdin.setRawMode(false);
      } catch {
        // 已不是 TTY 时忽略
      }
    };

    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      try { stdin.off('keypress', onKeypress); } catch { /* noop */ }
      try { stdout.off('resize', onResize); } catch { /* noop */ }
      try { stdin.off('end', onEnd); } catch { /* noop */ }
      try { process.off('exit', restoreOnExit); } catch { /* noop */ }
      try { this.leaveScreen(); } catch { /* noop */ }
      try { if (stdin.isTTY) stdin.setRawMode(false); } catch { /* noop */ }
      try { stdin.pause(); } catch { /* noop */ }
    };

    process.on('exit', restoreOnExit);

    try {
      stdin.setRawMode(true);
      stdin.on('keypress', onKeypress);
      stdout.on('resize', onResize);
      stdin.once('end', onEnd);
      stdin.resume();
      this.enterScreen();
      this.render();
      return await donePromise;
    } finally {
      cleanup();
    }
  }

  // ----- 按键 ----- //

  /** 返回 'render' | 'confirm' | 'cancel'。 */
  handleKey(key, rawSequence) {
    const sequence = typeof rawSequence === 'string' ? rawSequence : (key?.sequence ?? '');
    const name = key?.name ?? '';
    const ctrl = Boolean(key?.ctrl);

    // 方向键 / Home / End 的常见转义序列（含 Windows 终端的两种形式）
    if (sequence === '\x1b[A' || sequence === '\x1bOA') return this.moveBy(-1);
    if (sequence === '\x1b[B' || sequence === '\x1bOB') return this.moveBy(1);
    if (sequence === '\x1b[H' || sequence === '\x1b[1~') return this.moveTo(0);
    if (sequence === '\x1b[F' || sequence === '\x1b[4~') return this.moveTo(this.files.length - 1);

    // 无法识别的 ESC 序列：与原脚本一样当作取消
    if (sequence.startsWith('\x1b')) return 'cancel';

    // 某些 Windows / readline 组合只给 key.name
    if (name === 'up') return this.moveBy(-1);
    if (name === 'down') return this.moveBy(1);
    if (name === 'home') return this.moveTo(0);
    if (name === 'end') return this.moveTo(this.files.length - 1);

    if (ctrl && (name === 'c' || name === 'd')) return 'cancel';

    if (name === 'return' || name === 'enter' || sequence === '\r' || sequence === '\n') {
      return 'confirm';
    }
    if (name === 'tab' || sequence === '\t') return 'confirm';
    if (name === 'escape' || sequence === '\x1b') return 'cancel';
    if (name === 'space' || sequence === ' ') {
      this.toggleMark(this.cursor);
      this.cursor = Math.min(this.files.length - 1, this.cursor + 1);
      return 'render';
    }

    let ch = '';
    if (sequence.length > 0) ch = String.fromCodePoint(sequence.codePointAt(0));
    if (!ch && name.length === 1) ch = name;

    if (ch === 'k' || ch === 'K') return this.moveBy(-1);
    if (ch === 'j' || ch === 'J') return this.moveBy(1);
    if (ch === 'g') return this.moveTo(0);
    if (ch === 'G') return this.moveTo(this.files.length - 1);
    if (ch === 'q' || ch === 'Q') return 'cancel';
    if (ch === 'a' || ch === 'A') {
      if (this.marked.size === this.files.length) {
        this.marked.clear();
      } else {
        this.marked = new Set(this.files.map((_item, index) => index));
      }
      return 'render';
    }
    return 'noop';
  }

  moveBy(delta) {
    this.cursor = Math.max(0, Math.min(this.files.length - 1, this.cursor + delta));
    return 'render';
  }

  moveTo(index) {
    this.cursor = Math.max(0, Math.min(this.files.length - 1, index));
    return 'render';
  }

  toggleMark(index) {
    if (this.marked.has(index)) {
      this.marked.delete(index);
    } else {
      this.marked.add(index);
    }
  }

  chosenFiles() {
    if (this.marked.size > 0) {
      return [...this.marked].sort((a, b) => a - b).map((index) => this.files[index]);
    }
    return [this.files[this.cursor]];
  }

  // ----- 屏幕 ----- //

  enterScreen() {
    process.stdout.write('\x1b[?1049h\x1b[?25l\x1b[H\x1b[2J');
  }

  leaveScreen() {
    process.stdout.write(`${RESET}\x1b[?25h\x1b[?1049l`);
  }

  render() {
    const size = terminalSize();
    this.cols = Math.max(40, size.cols) | 0;
    this.lines = Math.max(12, size.lines) | 0;
    this.visible = Math.max(1, this.lines - OVERHEAD);
    this.scrollIntoView();

    const paint = this.paint;
    const mode = this.copyMode ? '复制' : '移动';
    const modeColor = this.copyMode ? '1;33' : '1;32';
    const sortLabel = this.oldestFirst ? '旧→新' : '新→旧';

    const out = [];
    const titlePlain = ` blog-img  图片${mode}  ·  ${this.files.length} 张图片`;
    let title =
      paint(' blog-img', '1;36') +
      paint(`  图片${mode}`, '1', modeColor) +
      paint(`  ·  ${this.files.length} 张图片`, '2');
    if (this.marked.size > 0) {
      const extra = `  ·  已选 ${this.marked.size}`;
      if (textWidth(titlePlain + extra) <= this.cols - 1) {
        title += paint(extra, '1;32');
      }
    }
    out.push(title);
    out.push('  ' + paint('从', '2') + '  ' + clipLeft(this.fromDir, this.cols - 8));
    out.push('  ' + paint('到', '2') + '  ' + clipLeft(this.toDir, this.cols - 8));

    let stats = `  修改时间 ${sortLabel}`;
    if (this.ignored) stats += `  ·  已忽略 ${this.ignored} 个非图片文件`;
    if (!isDir(this.toDir)) stats += '  ·  目标目录不存在，执行时自动创建';
    out.push(paint(stats, '2'));

    const hint =
      this.cols >= 64
        ? '  ↑↓ 移动  ·  空格 多选/取消  ·  Enter/Tab 执行  ·  a 全选/取消  ·  q 退出'
        : '  ↑↓ 选择  ·  空格 多选  ·  Enter/Tab 执行  ·  q 退出';
    out.push(paint(truncate(hint, Math.max(1, this.cols - 1)), '2'));
    // 前 5 行长度不固定：补 \x1b[K 清掉上一帧可能残留的行尾
    for (let index = 0; index < out.length; index += 1) out[index] += '\x1b[K';
    out.push(paint('  ' + '─'.repeat(Math.max(1, this.cols - 2)), '2'));

    const start = this.scroll;
    const end = Math.min(this.files.length, start + this.visible);
    const indexWidth = String(this.files.length).length;

    for (let pos = start; pos < end; pos += 1) {
      const item = this.files[pos];
      const isCurrent = pos === this.cursor;
      const isMarked = this.marked.has(pos);
      const parts = [
        [isCurrent ? ' ❯ ' : '   ', null],
        [isMarked ? '● ' : '○ ', isMarked ? '1;32' : '2'],
        [String(pos + 1).padStart(indexWidth) + '  ', '2'],
        [formatMtime(item.mtime) + '  ', '2'],
        [humanSize(item.size).padStart(9) + '  ', '2'],
      ];
      const prefixWidth = parts.reduce((sum, [part]) => sum + textWidth(part), 0);
      const name = truncate(item.name, Math.max(1, this.cols - prefixWidth - 1));
      const plain = parts.map(([part]) => part).join('') + name;
      const padding = ' '.repeat(Math.max(0, this.cols - textWidth(plain)));
      if (isCurrent) {
        out.push('\x1b[7m' + plain + padding + RESET);
      } else {
        out.push(parts.map(([part, code]) => paint(part, code)).join('') + name + padding);
      }
    }

    for (let index = 0; index < this.visible - (end - start); index += 1) {
      out.push(' '.repeat(this.cols));
    }

    const markedCount = this.marked.size;
    const position = `${start + 1}–${end} / ${this.files.length}`;
    let leftPlain;
    let leftColor;
    if (markedCount > 0) {
      leftPlain = ` 已选 ${markedCount} 个  ·  继续空格多选  ·  Enter/Tab 执行${mode}`;
      leftColor = '1;32';
    } else {
      leftPlain = ` 空格 可多选  ·  Enter/Tab 执行${mode}光标处的图片`;
      leftColor = '2';
    }
    const available = Math.max(1, this.cols - textWidth(position) - 2);
    leftPlain = truncate(leftPlain, available);
    const gap = Math.max(1, this.cols - textWidth(leftPlain) - textWidth(position));
    out.push(paint(leftPlain, leftColor) + ' '.repeat(gap) + paint(position, '2'));

    const currentName = this.files[this.cursor].name;
    out.push(
      paint(' 光标：' + truncate(currentName, Math.max(1, this.cols - 6)), '2') + '\x1b[J',
    );

    // raw 模式关闭了 OPOST，换行必须显式写成 \r\n
    process.stdout.write('\x1b[H' + out.join('\r\n'));
  }

  scrollIntoView() {
    if (this.cursor < this.scroll) {
      this.scroll = this.cursor;
    } else if (this.cursor >= this.scroll + this.visible) {
      this.scroll = this.cursor - this.visible + 1;
    }
    const maxScroll = Math.max(0, this.files.length - this.visible);
    this.scroll = Math.max(0, Math.min(this.scroll, maxScroll));
  }
}

// --------------------------------------------------------------------------- //
// 非 TTY 降级：编号列表 + readline
// --------------------------------------------------------------------------- //

async function pickNumbered(files, fromDir, toDir, copyMode, oldestFirst, ignored) {
  const mode = copyMode ? '复制' : '移动';
  const sortLabel = oldestFirst ? '旧→新' : '新→旧';

  console.log(` blog-img  图片${mode}  ·  ${files.length} 张图片`);
  console.log(`  从  ${fromDir}`);
  console.log(`  到  ${toDir}`);
  let stats = `  修改时间 ${sortLabel}`;
  if (ignored) stats += `  ·  已忽略 ${ignored} 个非图片文件`;
  if (!isDir(toDir)) stats += '  ·  目标目录不存在，执行时自动创建';
  console.log(stats);
  console.log('  （非交互终端：输入编号选择，不会进入全屏界面）');

  const indexWidth = String(files.length).length;
  files.forEach((item, index) => {
    const number = String(index + 1).padStart(indexWidth);
    console.log(
      `  ${number}  ${item.name}  (${formatMtime(item.mtime)}, ${humanSize(item.size)})`,
    );
  });

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false,
  });
  let closed = false;
  rl.on('close', () => {
    closed = true;
  });

  const ask = (prompt) =>
    new Promise((resolve) => {
      if (closed) {
        resolve(null);
        return;
      }
      let answered = false;
      const onClose = () => {
        if (answered) return;
        answered = true;
        resolve(null);
      };
      rl.once('close', onClose);
      rl.question(prompt, (answer) => {
        if (answered) return;
        answered = true;
        rl.off('close', onClose);
        resolve(answer);
      });
    });

  try {
    for (;;) {
      const answer = await ask('输入编号（空格分隔，回车执行，直接回车取消）：');
      if (answer === null) return null;
      const trimmed = answer.trim();
      if (trimmed === '') return null;

      const tokens = trimmed.split(/[\s,，]+/).filter(Boolean);
      const picked = new Set();
      let valid = true;
      for (const token of tokens) {
        if (!/^\d+$/.test(token)) {
          valid = false;
          break;
        }
        const number = Number(token);
        if (number < 1 || number > files.length) {
          valid = false;
          break;
        }
        picked.add(number - 1);
      }
      if (valid) {
        return [...picked].sort((a, b) => a - b).map((index) => files[index]);
      }
      console.error(`编号需在 1–${files.length} 之间，用空格分隔。`);
    }
  } finally {
    rl.close();
  }
}

// --------------------------------------------------------------------------- //
// 命令行入口
// --------------------------------------------------------------------------- //

const EPILOG = `\
按键（交互模式）:
  ↑ / ↓ 或 k / j      上下移动
  空格                 多选：标记 / 取消标记（不执行，标记后自动下移一行）
  Enter 或 Tab         执行：有标记则操作全部已选文件，否则操作光标处文件
  a                    全选 / 取消全选
  q / Esc / Ctrl-C     取消

说明:
  非交互终端（管道 / CI）下不进入全屏界面，改为列出编号后输入
  （空格分隔，回车执行，直接回车取消）。

例子:
  blog-img                                             # 移动，默认来源 D:\\Download\\temp
  blog-img -c                                          # 复制，不删除来源文件
  blog-img --from_dir_path D:\\Download\\pic
  blog-img --to_dir_path ./public/images/art
  blog-img --oldest-first --overwrite
  blog-img --img_path D:\\Download\\temp\\IMG_7502.JPG   # 直接迁移单张，无交互
  blog-img -c --img_path "D:/Download/IMG_7502.JPG"       # Windows 路径也可以
  blog-img --img_path a.jpg b.png --dry-run               # 一次多张，只预演
`;

const USAGE = `\
usage: blog-img [-h] [-c] [--img_path PATH [PATH ...]] [--from_dir_path DIR]
                [--to_dir_path DIR] [--overwrite] [--oldest-first] [--dry-run]
                [--version]
`;

function printHelp() {
  process.stdout.write(
    `${USAGE}
交互式选择来源目录下的图片，或用 --img_path 直接指定图片，移动（默认）或复制到目标目录；文件名保持不变。

options:
  -h, --help            show this help message and exit
  -c, --copy            复制文件而不是移动（默认移动）
  --img_path PATH [PATH ...]
                        直接迁移指定图片（可一次给多个），跳过交互选择；指定后忽略 --from_dir_path
  --from_dir_path DIR   来源目录（默认：${DEFAULT_FROM}，不存在时用 %USERPROFILE%\\Downloads），只扫描第一层，不递归
  --to_dir_path DIR     目标目录（默认：${DEFAULT_TO}，相对当前目录）
  --overwrite           目标已有同名文件时覆盖（默认跳过并提示）
  --oldest-first        按修改时间旧→新排列（默认新→旧）
  --dry-run             只显示将执行的操作，不实际改动文件
  --version             show program's version number and exit

${EPILOG}`,
  );
}

function argError(message) {
  process.stderr.write(`${USAGE}\nblog-img: error: ${message}\n`);
  process.exit(2);
}

function parseArgs(argv) {
  const options = {
    copy: false,
    img_path: null,
    from_dir_path: null,
    to_dir_path: DEFAULT_TO,
    overwrite: false,
    oldest_first: false,
    dry_run: false,
  };
  const unrecognized = [];

  const takeValue = (index, flag, inline) => {
    if (inline !== undefined) return { value: inline, next: index + 1 };
    const next = argv[index + 1];
    if (next === undefined || (next.startsWith('-') && next !== '-')) {
      argError(`argument ${flag}: expected one argument`);
    }
    return { value: next, next: index + 2 };
  };

  let index = 0;
  while (index < argv.length) {
    const arg = argv[index];

    if (arg === '--') {
      unrecognized.push(...argv.slice(index + 1));
      break;
    }
    if (arg === '-h' || arg === '--help') {
      printHelp();
      return { handled: 0 };
    }
    if (arg === '--version') {
      console.log(`blog-img ${VERSION}`);
      return { handled: 0 };
    }
    if (arg === '-c' || arg === '--copy') {
      options.copy = true;
      index += 1;
      continue;
    }
    if (arg === '--overwrite') {
      options.overwrite = true;
      index += 1;
      continue;
    }
    if (arg === '--oldest-first') {
      options.oldest_first = true;
      index += 1;
      continue;
    }
    if (arg === '--dry-run') {
      options.dry_run = true;
      index += 1;
      continue;
    }

    if (arg === '--from_dir_path' || arg.startsWith('--from_dir_path=')) {
      const inline = arg.startsWith('--from_dir_path=') ? arg.slice('--from_dir_path='.length) : undefined;
      const { value, next } = takeValue(index, '--from_dir_path', inline);
      options.from_dir_path = value;
      index = next;
      continue;
    }
    if (arg === '--to_dir_path' || arg.startsWith('--to_dir_path=')) {
      const inline = arg.startsWith('--to_dir_path=') ? arg.slice('--to_dir_path='.length) : undefined;
      const { value, next } = takeValue(index, '--to_dir_path', inline);
      options.to_dir_path = value;
      index = next;
      continue;
    }

    if (arg === '--img_path') {
      const values = [];
      let next = index + 1;
      while (next < argv.length && !(argv[next].startsWith('-') && argv[next] !== '-')) {
        values.push(argv[next]);
        next += 1;
      }
      if (values.length === 0) {
        argError('argument --img_path: expected at least one argument');
      }
      // argparse 的 store 语义：重复给 --img_path 时后一次覆盖前一次
      options.img_path = values;
      index = next;
      continue;
    }
    if (arg.startsWith('--img_path=')) {
      options.img_path = [arg.slice('--img_path='.length)];
      index += 1;
      continue;
    }

    if (arg.startsWith('-') && arg !== '-') {
      unrecognized.push(arg);
      index += 1;
      continue;
    }

    unrecognized.push(arg);
    index += 1;
  }

  if (unrecognized.length > 0) {
    argError(`unrecognized arguments: ${unrecognized.join(' ')}`);
  }
  return options;
}

/** --img_path 直传模式：不进入交互界面，也不需要 TTY。 */
function runDirect(rawPaths, toDir, copyMode, overwrite, dryRun) {
  const files = [];
  for (const raw of rawPaths) {
    const target = resolveInputPath(raw);
    if (!fs.existsSync(target)) {
      console.error(`blog-img: 文件不存在：${target}`);
      return 2;
    }
    if (isDir(target)) {
      console.error(
        `blog-img: 「${target}」是目录，不是图片文件。` +
          '要迁移整个目录请直接运行 blog-img，或用 --from_dir_path 指定来源目录。',
      );
      return 2;
    }

    let stat;
    try {
      stat = fs.statSync(target);
    } catch (error) {
      console.error(`blog-img: 无法读取文件：${target}（${error.message}）`);
      return 2;
    }
    if (!stat.isFile()) {
      console.error(`blog-img: 不是普通文件：${target}`);
      return 2;
    }

    const suffix = path.extname(target).toLowerCase();
    if (!IMAGE_EXTS.has(suffix)) {
      console.error(`blog-img: 不是支持的图片格式（${suffix || '无扩展名'}）：${target}`);
      console.error('支持的格式：' + [...IMAGE_EXTS].sort().join(' '));
      return 2;
    }

    files.push({
      name: path.basename(target),
      path: target,
      size: stat.size,
      mtime: stat.mtimeMs / 1000,
    });
  }

  const results = perform(files, toDir, copyMode, overwrite, dryRun);
  return report(results, toDir, copyMode, dryRun);
}

/** 默认来源目录：D:\Download\temp → %USERPROFILE%\Downloads → 提示用参数。 */
function resolveDefaultFromDir() {
  const candidates = [DEFAULT_FROM, path.join(os.homedir(), 'Downloads')];
  for (const candidate of candidates) {
    const resolved = path.resolve(candidate);
    if (isDir(resolved)) return { dir: resolved, candidates, found: true };
  }
  return { dir: null, candidates, found: false };
}

async function main(argv) {
  const options = parseArgs(argv);
  if (options.handled !== undefined) return options.handled;

  const toDir = resolveInputPath(options.to_dir_path);

  if (fs.existsSync(toDir) && !isDir(toDir)) {
    console.error(`blog-img: 目标路径已存在且不是目录：${toDir}`);
    return 2;
  }

  // --img_path 直传模式：不扫描来源目录，也不需要交互终端
  if (options.img_path) {
    return runDirect(
      options.img_path,
      toDir,
      options.copy,
      options.overwrite,
      options.dry_run,
    );
  }

  let fromDir;
  if (options.from_dir_path !== null) {
    fromDir = resolveInputPath(options.from_dir_path);
  } else {
    const fallback = resolveDefaultFromDir();
    if (!fallback.found) {
      console.error(
        'blog-img: 默认来源目录不存在：' +
          fallback.candidates.join('、') +
          '；请用 --from_dir_path 指定来源目录。',
      );
      return 2;
    }
    fromDir = fallback.dir;
  }

  if (!isDir(fromDir)) {
    console.error(`blog-img: 来源目录不存在或不是目录：${fromDir}`);
    return 2;
  }
  if (isDir(toDir) && samePath(realpathSafe(fromDir), realpathSafe(toDir))) {
    console.error('blog-img: 来源目录与目标目录相同，无需迁移。');
    return 2;
  }

  let files;
  let ignored;
  try {
    ({ files, ignored } = scanImages(fromDir, options.oldest_first));
  } catch (error) {
    console.error(`blog-img: 无法读取来源目录：${error.message}`);
    return 2;
  }

  if (files.length === 0) {
    let message = `blog-img: 「${fromDir}」下没有可用的图片文件`;
    if (ignored) message += `（另有 ${ignored} 个非图片文件被忽略）`;
    console.error(message);
    return 1;
  }

  const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY);
  let chosen;
  if (interactive) {
    const picker = new Picker(
      files,
      fromDir,
      toDir,
      options.copy,
      options.oldest_first,
      ignored,
      !('NO_COLOR' in process.env),
    );
    try {
      chosen = await picker.run();
    } catch (error) {
      console.error(`blog-img: 交互界面出错：${error.message}`);
      return 2;
    }
  } else {
    chosen = await pickNumbered(
      files,
      fromDir,
      toDir,
      options.copy,
      options.oldest_first,
      ignored,
    );
  }

  if (chosen === null) {
    console.log('已取消，未做任何改动。');
    return 130;
  }

  const results = perform(chosen, toDir, options.copy, options.overwrite, options.dry_run);
  return report(results, toDir, options.copy, options.dry_run);
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  console.error(`blog-img: ${error && error.message ? error.message : error}`);
  process.exitCode = 2;
}
