import { useEffect, useMemo, useRef, type CSSProperties } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import rehypeRaw from 'rehype-raw'
import rehypeHighlight from 'rehype-highlight'
import Filmstrip, { type FilmstripImage } from './Filmstrip'
import Callout, { type CalloutKind } from './Callout'
import ResponsiveImage from './ResponsiveImage'
import { addCjkSpacing } from '../utils/cjkSpacing'

import 'katex/dist/katex.min.css'

/* ── 定制引用块 ───────────────────────────────────────────────
   两种写法，任选：

   1) 直接写 div（推荐，正文照常用 Markdown）：
        <div class="callout callout--axolotl" data-title="世上无完美恋人">
        正文
        </div>

      短的也可以写成一行：
        <div class="callout--gpt" title="标题">一句话</div>

   2) 块引用 + 标记行：
        > [!axolotl] 世上无完美恋人
        > 正文

   div 形式先在 `expandCalloutDivs` 里改写成块引用（于是正文仍走
   Markdown 解析），再由 remarkCallout 换成带 class 的 div，
   交给下面的 components.div 渲染成 <Callout>。
   ─────────────────────────────────────────────────────────── */

const CALLOUT_KINDS = ['axolotl', 'gpt'] as const

/** 读一个属性，容忍 `class = "x"` 这种等号两边的空格与单双引号 */
function readAttr(attrs: string, name: string): string | undefined {
  const re = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')
  const m = attrs.match(re)
  return m ? (m[1] ?? m[2] ?? m[3] ?? '') : undefined
}

/** 从 `<div class="..." data-title="...">` 的属性里认出种类与标题 */
function readCalloutAttrs(
  attrs: string,
): { kind: CalloutKind; title: string; modifiers: string[] } | null {
  const cls = readAttr(attrs, 'class') ?? ''
  const kind = CALLOUT_KINDS.find((k) => cls.includes(k))
  if (!kind) return null
  const title = readAttr(attrs, 'data-title') ?? readAttr(attrs, 'title') ?? ''
  // `callout--small` 这类修饰词原样带到最终节点上
  const modifiers = cls
    .split(/\s+/)
    .filter((c) => c.startsWith('callout--') && c !== `callout--${kind}`)
    .map((c) => c.slice('callout--'.length))
  return { kind, title, modifiers }
}

/**
 * 把 `<div class="callout ...">…</div>` 改写成块引用，好让里面的内容
 * 继续按 Markdown 解析。没被认出来的 div 原样放回去。
 */
function expandCalloutDivs(source: string): string {
  if (!source.includes('<div')) return source

  const lines = source.split('\n')
  const out: string[] = []

  const emit = (kind: CalloutKind, title: string, body: string[], modifiers: string[] = []) => {
    const tag = [kind, ...modifiers].join(' ')
    out.push(`> [!${tag}]${title ? ` ${title}` : ''}`)
    if (body.length) out.push('>')
    for (const line of body) out.push(line.trim() === '' ? '>' : `> ${line}`)
    // 空行收尾：否则紧跟其后的段落会被当成块引用的续行吞进引用块
    out.push('')
  }

  let fence: string | null = null

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const trimmed = line.trim()

    // 代码块里原样保留，免得把示例当引用块吃掉
    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})/)
    if (fenceMatch) {
      const mark = fenceMatch[1][0]
      if (!fence) fence = mark
      else if (fence === mark) fence = null
      out.push(line)
      continue
    }
    if (fence) {
      out.push(line)
      continue
    }

    if (!trimmed.startsWith('<div')) {
      out.push(line)
      continue
    }

    // 一行写完的：<div ...>内容</div>
    const inline = trimmed.match(/^<div\b([^>]*)>([\s\S]*?)<\/div>$/)
    if (inline) {
      const attrs = readCalloutAttrs(inline[1])
      if (attrs) {
        emit(attrs.kind, attrs.title, [inline[2]], attrs.modifiers)
        continue
      }
      out.push(line)
      continue
    }

    // 多行的：开标签单独一行，配对的 </div> 也单独一行
    const open = trimmed.match(/^<div\b([^>]*)>$/)
    const attrs = open ? readCalloutAttrs(open[1]) : null
    if (!attrs) {
      out.push(line)
      continue
    }

    let depth = 1
    let j = i + 1
    let closed = false
    const body: string[] = []

    for (; j < lines.length; j++) {
      const current = lines[j]
      const opens = current.match(/<div\b/g)?.length ?? 0
      const closes = current.match(/<\/div>/g)?.length ?? 0
      depth += opens - closes

      if (depth <= 0) {
        const before = current.slice(0, current.indexOf('</div>')).trimEnd()
        if (before) body.push(before)
        closed = true
        break
      }
      body.push(current)
    }

    if (!closed) {
      out.push(line)
      continue
    }

    emit(attrs.kind, attrs.title, body, attrs.modifiers)
    i = j
  }

  return out.join('\n')
}

/**
 * 图片单独占一行时，前后补一个空行。
 * 否则紧挨着正文的图片会被 Markdown 当成段落里的行内内容，
 * 最终出现 <figure> 嵌在 <p> 里的非法结构。
 */
function isolateImageBlocks(source: string): string {
  const lines = source.split('\n')
  const out: string[] = []
  let fence: string | null = null

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const trimmed = line.trim()

    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})/)
    if (fenceMatch) {
      const mark = fenceMatch[1][0]
      if (!fence) fence = mark
      else if (fence === mark) fence = null
      out.push(line)
      continue
    }
    if (fence) {
      out.push(line)
      continue
    }

    const isImageLine = /^!\[[^\]]*\]\([^)]*\)\s*$/.test(line)
    if (!isImageLine) {
      out.push(line)
      continue
    }

    if (out.length && out[out.length - 1].trim() !== '') out.push('')
    out.push(line)
    if (lines[i + 1] !== undefined && lines[i + 1].trim() !== '') out.push('')
  }

  return out.join('\n')
}

const CALLOUT_DEFAULT_TITLES: Record<CalloutKind, string> = {
  axolotl: '美西螈说',
  gpt: 'GPT 回复',
}

const CALLOUT_MARKER = /^\[!(axolotl|gpt)((?:\s+[a-z0-9-]+)*)\](?:[ \t]+([^\n]*))?(?:\n|$)/

interface MdNode {
  type: string
  value?: string
  children?: MdNode[]
  data?: Record<string, unknown>
}

function remarkCallout() {
  return (tree: MdNode) => {
    visitCallouts(tree)
  }
}

function visitCallouts(node: MdNode) {
  if (!node.children) return
  for (const child of node.children) {
    if (child.type === 'blockquote') transformCallout(child)
    visitCallouts(child)
  }
}

function transformCallout(node: MdNode) {
  const blocks = node.children
  if (!blocks?.length) return

  const first = blocks[0]
  if (first.type !== 'paragraph' || !first.children?.length) return

  const text = first.children[0]
  if (text.type !== 'text' || !text.value) return

  const match = CALLOUT_MARKER.exec(text.value)
  if (!match) return

  const kind = match[1] as CalloutKind
  const modifiers = (match[2] ?? '').trim().split(/\s+/).filter(Boolean)
  const title = (match[3] ?? '').trim() || CALLOUT_DEFAULT_TITLES[kind]
  const rest = text.value.slice(match[0].length)

  // 摘掉标记行；整段只有标记时把这个空段落删掉
  if (rest.trim()) {
    text.value = rest
  } else {
    first.children.shift()
    if (first.children[0]?.type === 'break') first.children.shift()
    if (!first.children.length) blocks.shift()
  }

  node.data = {
    hName: 'div',
    hProperties: {
      className: ['callout', `callout--${kind}`, ...modifiers.map((m) => `callout--${m}`)],
      'data-callout-kind': kind,
      'data-callout-title': title,
    },
  }
}

function headingId(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
}

function getClassNames(node: any): string[] {
  const c = node?.properties?.className
  if (Array.isArray(c)) return c.map(String)
  if (typeof c === 'string') return c.split(/\s+/)
  return []
}

function imagesFromNode(node: any): FilmstripImage[] {
  const nodes = node?.children ?? []
  return nodes
    .filter((n: any) => n.type === 'element' && n.tagName === 'img')
    .map((n: any) => ({
      src: String(n.properties?.src ?? ''),
      alt: n.properties?.alt != null ? String(n.properties.alt) : undefined,
    }))
    .filter((i: FilmstripImage) => i.src)
}

/* ── 正文图片尺寸与图文混排 ───────────────────────────────────
   在 alt 后面用 | 追加指令，图注本身仍写在 alt 最前面：

     ![图注|60%]        宽度 60%，居中
     ![图注|320px]      固定像素宽度，居中
     ![图注|s|left]     预设小图（s/m/l），左浮动，文字绕排
     ![图注|38%|right]  右浮动
     ![图注]            不写宽度 = 现在这样的全宽

   多图并排用原始 HTML（和 .filmstrip 一样）：

     <div class="media-grid">     两列
     <div class="media-grid--3">  三列
       <img src="..." alt="图注">
     </div>

   样式在 src/index.css 末尾「正文图片：尺寸与图文混排」。
   ─────────────────────────────────────────────────────────── */

type MediaPlacement = 'left' | 'right' | 'center'

interface ImageDirective {
  caption: string
  width?: string
  placement: MediaPlacement
}

const MEDIA_WIDTH_PRESETS: Record<string, string> = {
  s: '18rem',
  m: '26rem',
  l: '34rem',
}

const MEDIA_WIDTH_TOKEN = /^\d+(?:\.\d+)?(?:%|px|rem|em|vw)$/
const MEDIA_PLACEMENTS: MediaPlacement[] = ['left', 'right', 'center']
/** 正文栏宽 760px，用来把百分比换算成 srcset 的 sizes */
const PROSE_WIDTH = 760

function parseImageAlt(rawAlt?: string): ImageDirective {
  const directive: ImageDirective = { caption: (rawAlt ?? '').trim(), placement: 'center' }
  if (!rawAlt || !rawAlt.includes('|')) return directive

  const [head, ...rest] = rawAlt.split('|')
  const extra: string[] = []
  directive.caption = head.trim()

  for (const raw of rest) {
    const token = raw.trim()
    if (!token) continue
    if (MEDIA_WIDTH_TOKEN.test(token)) {
      directive.width = token
    } else if (token in MEDIA_WIDTH_PRESETS) {
      directive.width = MEDIA_WIDTH_PRESETS[token]
    } else if (MEDIA_PLACEMENTS.includes(token as MediaPlacement)) {
      directive.placement = token as MediaPlacement
    } else {
      // 不认识的指令当图注的一部分，别把内容吃掉
      extra.push(token)
    }
  }

  if (extra.length) {
    directive.caption = directive.caption
      ? `${directive.caption}｜${extra.join('｜')}`
      : extra.join('｜')
  }
  return directive
}

function imageSizes(width?: string): string {
  const fallback = '(min-width: 720px) 600px, 100vw'
  if (!width) return fallback
  const match = width.match(/^(\d+(?:\.\d+)?)(%|px|rem|em)$/)
  if (!match) return fallback
  const value = parseFloat(match[1])
  const unit = match[2]
  const px =
    unit === 'px' ? value : unit === '%' ? (value * PROSE_WIDTH) / 100 : value * 16
  return `(min-width: 720px) ${Math.round(px)}px, 100vw`
}

interface Props {
  content: string
}

export default function MarkdownRenderer({ content }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const source = useMemo(() => expandCalloutDivs(isolateImageBlocks(content)), [content])

  useEffect(() => {
    if (!ref.current) return
    addCjkSpacing(ref.current)

    const hash = window.location.hash
    if (hash) {
      const id = hash.slice(1)
      const el = ref.current.querySelector(`[id="${id}"]`) ?? document.getElementById(id)
      el?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [content])

  return (
    <div ref={ref} className="prose-ink">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath, remarkCallout]}
        rehypePlugins={[rehypeKatex, rehypeRaw, rehypeHighlight]}
        components={{
          div: ({ node, children, ...props }: any) => {
            const classes = getClassNames(node)
            if (classes.includes('filmstrip')) {
              return <Filmstrip images={imagesFromNode(node)} />
            }
            if (classes.includes('callout')) {
              // hast 会把 data-* 属性转成 camelCase
              const props = node?.properties ?? {}
              const classKind = classes
                .map((c) => c.replace(/^callout--/, ''))
                .find((c) => c === 'axolotl' || c === 'gpt')
              const kind = String(props.dataCalloutKind ?? classKind ?? 'axolotl') as CalloutKind
              const title = String(props.dataCalloutTitle ?? props.dataTitle ?? props.title ?? '')
              const extraClass = classes
                .filter((c) => c.startsWith('callout--') && c !== `callout--${kind}`)
                .join(' ')
              return (
                <Callout kind={kind} title={title} extraClass={extraClass}>
                  {children}
                </Callout>
              )
            }
            return <div {...props}>{children}</div>
          },
          h2: ({ children, ...props }) => {
            const text = children?.toString() ?? ''
            return <h2 id={headingId(text)} {...props}>{children}</h2>
          },
          h3: ({ children, ...props }) => {
            const text = children?.toString() ?? ''
            return <h3 id={headingId(text)} {...props}>{children}</h3>
          },
          a: ({ href, children, ...props }) => (
            <a
              href={href}
              target={href?.startsWith('http') ? '_blank' : undefined}
              rel="noopener noreferrer"
              {...props}
            >
              {children}
            </a>
          ),
          // 整段只有一张图时，img 会渲染成 <figure>；不能再套一层 <p>，
          // 否则会出现 <figure> 嵌在 <p> 里的非法结构（React 会警告）
          p: ({ node, children, ...props }: any) => {
            const onlyMedia =
              node?.children?.length > 0 &&
              node.children.every(
                (child: any) => child.type === 'element' && child.tagName === 'img',
              )
            if (onlyMedia) return <>{children}</>
            return <p {...props}>{children}</p>
          },
          img: ({ alt, src, title, width: attrWidth }) => {
            const directive = parseImageAlt(alt)
            // 也接受原始 HTML 的 <img width="320"> 写法
            const width =
              directive.width ??
              (attrWidth != null && attrWidth !== '' ? `${attrWidth}px` : undefined)
            const floatSide =
              directive.placement === 'left' || directive.placement === 'right'
                ? directive.placement
                : null
            const classes = ['media']
            if (width) classes.push('media--sized')
            if (floatSide) classes.push(`media--float-${floatSide}`)
            const style = width
              ? ({ '--media-width': width } as CSSProperties)
              : undefined

            return (
              <figure className={classes.join(' ')} style={style}>
                <ResponsiveImage
                  src={src ?? ''}
                  alt={directive.caption}
                  title={title}
                  sizes={imageSizes(width)}
                />
                {directive.caption && <figcaption>{directive.caption}</figcaption>}
              </figure>
            )
          },
          table: ({ children, ...props }) => (
            <div className="table-wrap">
              <table {...props}>{children}</table>
            </div>
          ),
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  )
}
