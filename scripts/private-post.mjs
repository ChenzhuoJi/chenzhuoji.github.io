#!/usr/bin/env node
/**
 * 私有文章：把文章移进 content/posts/private/（已被 .gitignore 忽略），
 * 不提交、不推送，dev 与线上都不展示——只是留在磁盘上的存档。
 *
 * 用法：
 *   npm run private-post -- list             # 看当前有哪些私有文章
 *   npm run private-post -- hide poem        # content/posts/poem.md → private/poem.md
 *   npm run private-post -- restore poem     # 移回 content/posts/ 并加入 git 索引
 *
 * 文件被 git 跟踪过时，hide 会顺带 `git rm --cached`，否则忽略规则对已跟踪文件无效。
 * 只处理 .md 本身；私有文章的配图请放到 public/images/private/ 并在正文引用。
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, renameSync } from 'node:fs'
import path from 'node:path'

const POSTS_DIR = path.join(process.cwd(), 'content/posts')
const PRIVATE_DIR = path.join(POSTS_DIR, 'private')

const [command, ...rest] = process.argv.slice(2)

function fail(message) {
  console.error(`✗ ${message}`)
  process.exit(1)
}

function git(args) {
  execFileSync('git', args, { cwd: process.cwd(), stdio: 'inherit' })
}

function isTracked(relPath) {
  try {
    execFileSync('git', ['ls-files', '--error-unmatch', '--', relPath], {
      cwd: process.cwd(),
      stdio: 'ignore',
    })
    return true
  } catch {
    return false
  }
}

/** 只保留文件名，容忍 `content/posts/poem.md`、`poem.md`、`poem` 几种写法。 */
function toFileName(input) {
  if (!input) fail('缺少文章名，例如：npm run private-post -- hide poem')
  const base = input.trim().replace(/\\/g, '/').split('/').pop() ?? ''
  if (!base) fail(`无法识别文章名：${input}`)
  return base.replace(/\.md$/i, '') + '.md'
}

function list() {
  if (!existsSync(PRIVATE_DIR)) {
    console.log('（还没有私有文章）')
    return
  }

  const files = readdirSync(PRIVATE_DIR)
    .filter((file) => file.endsWith('.md'))
    .sort()

  if (files.length === 0) {
    console.log('（还没有私有文章）')
    return
  }

  for (const file of files) console.log(`· ${file.replace(/\.md$/, '')}`)
}

function hide(input) {
  const file = toFileName(input)
  const from = path.join(POSTS_DIR, file)
  const to = path.join(PRIVATE_DIR, file)

  if (!existsSync(from)) {
    if (existsSync(to)) {
      console.log(`· ${file} 已经在 content/posts/private/ 里了。`)
      return
    }
    fail(`找不到 content/posts/${file}`)
  }

  if (existsSync(to)) fail(`content/posts/private/${file} 已存在，先处理重名。`)

  mkdirSync(PRIVATE_DIR, { recursive: true })
  renameSync(from, to)

  const relPath = `content/posts/${file}`
  if (isTracked(relPath)) {
    git(['rm', '--cached', '--quiet', '--', relPath])
    console.log(`✓ ${file} 已移入 content/posts/private/，并从 git 索引移除。`)
    console.log('  站点上不再展示（dev 与线上一致）；提交后远程也不包含它。')
  } else {
    console.log(`✓ ${file} 已移入 content/posts/private/（本来就没被跟踪，不会推送）。`)
  }
}

function restore(input) {
  const file = toFileName(input)
  const from = path.join(PRIVATE_DIR, file)
  const to = path.join(POSTS_DIR, file)

  if (!existsSync(from)) fail(`content/posts/private/${file} 不存在。`)
  if (existsSync(to)) fail(`content/posts/${file} 已存在，先改名再恢复。`)

  renameSync(from, to)

  if (existsSync(path.join(process.cwd(), '.git'))) {
    git(['add', '--', `content/posts/${file}`])
    console.log(`✓ ${file} 已恢复，并加入 git 索引，下次提交就会推送。`)
  } else {
    console.log(`✓ ${file} 已恢复。`)
  }
}

function help() {
  console.log(`私有文章存档（不提交、不推送、任何环境都不展示）

  npm run private-post -- list            看当前有哪些私有文章
  npm run private-post -- hide <文章>     移入 content/posts/private/
  npm run private-post -- restore <文章>  移回 content/posts/ 并加入索引

文章名可写 poem、poem.md 或 content/posts/poem.md。
私有文章在 dev 和线上都不展示；想看内容直接打开 content/posts/private/ 里的 .md。
私有文章的配图放 public/images/private/（已忽略），正文引用 /images/private/xxx。`)
}

switch (command) {
  case 'list':
  case 'ls':
    list()
    break
  case 'hide':
  case 'off':
    hide(rest[0])
    break
  case 'restore':
  case 'on':
    restore(rest[0])
    break
  case undefined:
  case '-h':
  case '--help':
  case 'help':
    help()
    break
  default:
    fail(`不认识的命令：${command}（试试 --help）`)
}
