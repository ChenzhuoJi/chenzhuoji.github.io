#!/usr/bin/env node
// 构建并同步 dist/ 到阿里云 ECS（tar over SSH）。
// 用法：npm run deploy [-- --skip-build] [--dry-run]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..');
const proxyScript = path.join(scriptDir, 'ssh-proxy.mjs');

const HELP = `用法: npm run deploy [-- --skip-build] [--dry-run]

  --skip-build  跳过构建，直接上传现有 dist/
  --dry-run     只显示将要同步的文件，不写入服务器

私有文章默认不部署；要一起上传，在 .deploy.env 里设 DEPLOY_INCLUDE_PRIVATE=1。
`;

// ---------------------------------------------------------------- 参数

function parseArgs(argv) {
  const opts = { skipBuild: false, dryRun: false, help: false };
  for (const arg of argv) {
    if (arg === '--skip-build') opts.skipBuild = true;
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '-h' || arg === '--help') opts.help = true;
    else {
      console.error(`未知参数: ${arg}`);
      process.exitCode = 1;
      return null;
    }
  }
  return opts;
}

// ---------------------------------------------------------------- 配置

// 行内注释：`#` 只有在行首（整行已提前跳过）或空白之后才开始。
function stripComment(value) {
  let quote = null;
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    if (quote) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '#' && /\s/.test(value[i - 1] || '')) return value.slice(0, i);
  }
  return value;
}

function unquote(value) {
  if (
    value.length >= 2 &&
    ((value[0] === '"' && value[value.length - 1] === '"') ||
      (value[0] === "'" && value[value.length - 1] === "'"))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

function parseEnvFile(text) {
  const out = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    if (!key) continue;
    const value = unquote(stripComment(line.slice(eq + 1)).trim());
    out[key] = value;
  }
  return out;
}

function loadConfig() {
  let fileEnv = {};
  const envFile = path.join(repoRoot, '.deploy.env');
  if (fs.existsSync(envFile)) {
    fileEnv = parseEnvFile(fs.readFileSync(envFile, 'utf8'));
  }
  // 优先级：.deploy.env > 进程环境变量 > 默认值（与 bash 里 source 后覆盖一致）。
  const pick = (key, fallback) =>
    fileEnv[key] !== undefined
      ? fileEnv[key]
      : process.env[key] !== undefined
        ? process.env[key]
        : fallback;

  return {
    host: String(pick('DEPLOY_HOST', '')).trim(),
    user: String(pick('DEPLOY_USER', 'root') || 'root').trim(),
    port: String(pick('DEPLOY_PORT', '22') || '22').trim(),
    target: String(pick('DEPLOY_PATH', '/var/www/axolotl-king') || '/var/www/axolotl-king').trim(),
    key: String(pick('DEPLOY_SSH_KEY', '')).trim(),
    proxy: String(pick('DEPLOY_SSH_PROXY', '')).trim(),
    siteUrl: String(pick('SITE_URL', '')).trim(),
    includePrivate: String(pick('DEPLOY_INCLUDE_PRIVATE', '0') || '0').trim() === '1',
  };
}

// ~/.ssh/x、%USERPROFILE%\...、$HOME/... 展开成当前用户目录。
function expandKey(key) {
  if (!key) return key;
  const home = () => os.homedir();
  let value = key.replace(/^~(?=[\\/]|$)/, home);
  value = value.replace(/%USERPROFILE%/gi, () => process.env.USERPROFILE || home());
  value = value.replace(/^\$HOME(?=[\\/]|$)/, home);
  value = value.replace(/^\$\{HOME\}(?=[\\/]|$)/, home);
  return value;
}

// ---------------------------------------------------------------- 私有目录

function moveDir(src, dest) {
  try {
    fs.renameSync(src, dest);
    return;
  } catch (err) {
    // 临时目录可能在另一个盘（D: 仓库 / C: TEMP），rename 会 EXDEV；退回复制再删。
    try {
      fs.cpSync(src, dest, { recursive: true, preserveTimestamps: true, force: true });
      fs.rmSync(src, { recursive: true, force: true });
    } catch {
      throw err;
    }
  }
}

function hidePrivate(cfg, state) {
  if (cfg.includePrivate) return;
  const postsSrc = path.join(repoRoot, 'content', 'posts', 'private');
  const imagesSrc = path.join(repoRoot, 'public', 'images', 'private');
  const hasPosts = fs.existsSync(postsSrc) && fs.statSync(postsSrc).isDirectory();
  const hasImages = fs.existsSync(imagesSrc) && fs.statSync(imagesSrc).isDirectory();
  if (!hasPosts && !hasImages) return;

  state.dir = fs.mkdtempSync(path.join(os.tmpdir(), 'axolotl-private-'));
  if (hasPosts) {
    moveDir(postsSrc, path.join(state.dir, 'posts'));
    state.posts = true;
  }
  if (hasImages) {
    moveDir(imagesSrc, path.join(state.dir, 'images'));
    state.images = true;
  }
}

function restorePrivate(state) {
  if (!state.dir || !fs.existsSync(state.dir)) return;
  const restore = (flag, name, dest) => {
    if (!flag) return;
    const src = path.join(state.dir, name);
    if (!fs.existsSync(src)) return;
    try {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      moveDir(src, dest);
    } catch (err) {
      console.error(`✗ 无法移回私有内容：${src} → ${dest}（${err.message}）`);
      console.error(`  请手动检查并移回，临时目录：${state.dir}`);
    }
  };
  restore(state.posts, 'posts', path.join(repoRoot, 'content', 'posts', 'private'));
  restore(state.images, 'images', path.join(repoRoot, 'public', 'images', 'private'));
  try {
    fs.rmSync(state.dir, { recursive: true, force: true });
  } catch {
    /* 忽略 */
  }
}

// ---------------------------------------------------------------- 构建

function build(cfg) {
  return new Promise((resolve, reject) => {
    const env = { ...process.env };
    if (cfg.siteUrl) {
      env.SITE_URL = cfg.siteUrl;
      console.log(`→ 构建（SITE_URL=${cfg.siteUrl}）`);
    } else {
      console.log('→ 构建（未设置 SITE_URL，RSS 将使用 GitHub Pages 地址）');
    }
    // Windows 上 npm 是 npm.cmd，必须经 shell 才能找到。
    const child = spawn('npm', ['run', 'build'], {
      cwd: repoRoot,
      stdio: 'inherit',
      shell: true,
      env,
    });
    child.on('error', reject);
    child.on('close', (code) =>
      code === 0 ? resolve() : reject(new Error(`npm run build 失败（退出码 ${code}）`)),
    );
  });
}

// ---------------------------------------------------------------- SSH / 部署

const sshQuote = (value) => `'${value.replace(/'/g, "'\\''")}'`;

function sshOpts(cfg) {
  const args = [
    '-p',
    cfg.port,
    '-o',
    'StrictHostKeyChecking=accept-new',
    '-o',
    'KexAlgorithms=curve25519-sha256',
    '-o',
    'IdentitiesOnly=yes',
  ];
  if (cfg.key) args.push('-i', cfg.key);
  if (cfg.proxy) {
    // Windows 没有 nc，改用 ssh-proxy.mjs 做 ProxyCommand。
    // 路径用双引号包住（允许空格）；不要用 JSON.stringify，那会把反斜杠写成 \\。
    args.push('-o', `ProxyCommand=node "${proxyScript}" %h %p`);
  }
  return args;
}

function sshEnv(cfg) {
  const env = { ...process.env };
  if (cfg.proxy) env.DEPLOY_SSH_PROXY = cfg.proxy;
  return env;
}

function runSsh(args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn('ssh', args, { stdio: 'inherit', env });
    child.on('error', reject);
    child.on('close', (code) =>
      code === 0 ? resolve() : reject(new Error(`ssh 失败（退出码 ${code}）`)),
    );
  });
}

function streamDeploy(sshArgs, env) {
  return new Promise((resolve, reject) => {
    const tar = spawn('tar.exe', ['-czf', '-', '-C', 'dist', '.'], {
      cwd: repoRoot,
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    const ssh = spawn('ssh', sshArgs, { stdio: ['pipe', 'inherit', 'inherit'], env });

    let failed = false;
    const fail = (err) => {
      if (failed) return;
      failed = true;
      for (const child of [tar, ssh]) {
        try {
          child.kill();
        } catch {
          /* 忽略 */
        }
      }
      reject(err);
    };

    tar.on('error', fail);
    ssh.on('error', fail);
    tar.stdout.on('error', (err) => {
      if (!failed && err.code !== 'EPIPE') fail(err);
    });
    ssh.stdin.on('error', () => {
      /* 远端提前关闭时 tar 侧会 EPIPE，由 close 判定 */
    });

    tar.stdout.pipe(ssh.stdin);

    tar.on('close', (code) => {
      if (!failed && code !== 0) fail(new Error(`tar 失败（退出码 ${code}）`));
    });
    ssh.on('close', (code) => {
      if (failed) return;
      if (code === 0) resolve();
      else reject(new Error(`ssh 失败（退出码 ${code}）`));
    });
  });
}

function distStats(dir) {
  let files = 0;
  let bytes = 0;
  const stack = [dir];
  while (stack.length) {
    const current = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.isFile()) {
        files++;
        try {
          bytes += fs.statSync(full).size;
        } catch {
          /* 忽略 */
        }
      }
    }
  }
  return { files, bytes };
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

async function deploy(cfg, dryRun) {
  const target = `${cfg.user}@${cfg.host}`;
  const env = sshEnv(cfg);
  const opts = sshOpts(cfg);
  const remoteMkdir = `mkdir -p ${sshQuote(cfg.target)}`;
  const remoteSync = `rm -rf ${sshQuote(cfg.target)}/* && tar -xzf - -C ${sshQuote(cfg.target)}`;

  if (dryRun) {
    const stats = distStats(path.join(repoRoot, 'dist'));
    console.log(`→ 远端目录：${target}:${cfg.target}`);
    console.log('  （演练，不建立任何 SSH 连接）');
    console.log(`  ssh ${[...opts, target].join(' ')} "${remoteMkdir}"`);
    console.log(`  tar.exe -czf - -C dist . | ssh ${[...opts, target].join(' ')} "${remoteSync}"`);
    console.log(`  dist/: ${stats.files} 个文件，${formatBytes(stats.bytes)}`);
    console.log('✓ 演练完成（未写入服务器）');
    return;
  }

  console.log(`→ 确认远端目录：${target}:${cfg.target}`);
  await runSsh([...opts, target, remoteMkdir], env);

  console.log(`→ 同步 dist/ → ${target}:${cfg.target}`);
  await streamDeploy([...opts, target, remoteSync], env);

  console.log(cfg.siteUrl ? `✓ 部署完成：${cfg.siteUrl}` : '✓ 部署完成');
}

// ---------------------------------------------------------------- 入口

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts) return;
  if (opts.help) {
    process.stdout.write(HELP);
    return;
  }

  const cfg = loadConfig();
  if (!cfg.host) {
    console.error('✗ 缺少 DEPLOY_HOST：复制 .deploy.env.example 为 .deploy.env 并填写服务器地址。');
    process.exitCode = 1;
    return;
  }

  if (cfg.key) {
    cfg.key = expandKey(cfg.key);
    if (!path.isAbsolute(cfg.key)) cfg.key = path.resolve(repoRoot, cfg.key);
    if (!fs.existsSync(cfg.key)) {
      console.error(`! 警告：SSH 私钥不存在，继续尝试 ssh-agent：${cfg.key}`);
    }
  }

  const state = { dir: null, posts: false, images: false };
  try {
    if (!opts.skipBuild) {
      hidePrivate(cfg, state);
      await build(cfg);
    }

    if (!fs.existsSync(path.join(repoRoot, 'dist', 'index.html'))) {
      throw new Error('dist/index.html 不存在，构建可能失败了。');
    }

    await deploy(cfg, opts.dryRun);
  } finally {
    // 与 bash 的 trap EXIT 等价：无论构建/部署成功与否都移回私有内容。
    restorePrivate(state);
  }
}

main().catch((err) => {
  console.error(`✗ ${err.message}`);
  process.exitCode = 1;
});
