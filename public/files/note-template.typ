#import "@preview/cetz:0.5.2"
#import "@preview/theorion:0.6.0": *
#import cosmos.simple: * // 选择一种视觉风格
#show: show-theorion

#set page(margin: 2cm, numbering: "1 / 1")
#set text(font: ("Libertinus Serif", "Noto Serif SC"), size: 12pt)
#set par(justify: true, leading: 1em, spacing: 1.5em)
// pt 磅 绝对长度
// em 相对字长 相对长度
// code
#show raw: set text(font: ("JetBrains Mono NL","Microsoft YaHei"))

// emph
#show emph: set text(font: ("Libertinus Serif","KaiTi"))

// figure settings
#show figure: figure_body => {
  figure_body
}
#show figure.caption: figure_caption_text => {
  v(0.8em)
  set text(size:11pt, font: ("Libertinus Serif", "FangSong"))
  figure_caption_text
}

// numbering: level 2 uses 1, 2, 3; level 3 uses 1.1, 1.2, ...
#set heading(numbering: (..nums) => {
  let n = nums.pos()
  if n.len() == 2 {
    numbering("1", n.at(1))
  } else if n.len() == 3 {
    numbering("1.1", n.at(1), n.at(2))
  } else {
    none
  }
})

// define h1
#show heading.where(level: 1): h1_body => {
  set align(center)
  set text(size: 18pt, weight: "bold",font: ("Microsoft YaHei UI","SimHei"))
  set block(below: 2em)
  h1_body
}

// define h2
#show heading.where(level: 2): it => {
  set align(left)
  set text(size:16pt, weight: "bold",font: ("Microsoft YaHei UI","SimHei"))
  set block(below: 1.5em)
  let num = counter(heading).display(it.numbering)
  box(
    width: 1.3em,
    height: 1.3em,
    fill: rgb("#ff8d8d"),
    stroke: none,
    radius: 2pt,
    inset: 0pt,
  )[#align(center + horizon)[#text(size: 0.9em)[#num]]]
  h(0.5em)
  it.body
}

// define h3
#show heading.where(level: 3): it => {
  set align(left)
  set text(size:14pt, weight: "bold",font: ("Libertinus Serif", "Noto Serif SC"))
  set block(below: 1.5em)
  let num = counter(heading).display(it.numbering)
  [#num#h(0.4em)#it.body]
}

// Abstract block
#let abstract(abstract_body) = [
  #align(center)[
    #text(size: 14pt, weight: "bold")[Abstract]
  ]
  #v(0.5em)
  #text(font: ("Libertinus Serif","FangSong"))[#abstract_body]
]

#abstract[Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.]

= Lorem Ipsum Notes

== Dolor Sit Amet

#definition("Lorem")[$
  "lorem"(x) = sum_(i=1)^n x_i^2, quad x in RR^n
$]

Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.

$ integral_0^infinity e^(-x^2) dif x = sqrt(pi)/2 $

Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.

#figure(
  cetz.canvas({
    import cetz.draw: *
    set-style(content: (padding: 2pt))
    content((0,0),[Lorem],name: "a")
    content((rel:(2,0)),[Ipsum],anchor: "west",name: "b")
    content((rel:(2,0),to: "b"),[Dolor],anchor: "west",name: "c")
    line("a.east","b.west",mark: (end: "straight"))
    line("b.east","c.west",mark: (end: "straight"))
  })
)

=== Consectetur Adipiscing

Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium, totam rem aperiam, eaque ipsa quae ab illo inventore veritatis et quasi architecto beatae vitae dicta sunt explicabo.

#theorem(title: "Ipsum")[Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit aut fugit, sed quia consequuntur magni dolores eos qui ratione voluptatem sequi nesciunt.]

*Proof*~~Neque porro quisquam est, qui dolorem ipsum quia dolor sit amet, consectetur, adipisci velit, sed quia non numquam eius modi tempora incidunt ut labore et dolore magnam aliquam quaerat voluptatem. Ut enim ad minima veniam, quis nostrum exercitationem ullam corporis suscipit laboriosam.

== Tempor Incididunt

#table(
  columns: 3,
  align: left,
  [*Lorem*], [*Ipsum*], [*Dolor*],
  [sit], [amet], [consectetur],
  [adipiscing], [elit], [sed do],
)

Ut enim ad minima veniam, quis nostrum exercitationem ullam corporis suscipit laboriosam, nisi ut aliquid ex ea commodi consequatur. Quis autem vel eum iure reprehenderit qui in ea voluptate velit esse quam nihil molestiae consequatur.

+ Lorem ipsum dolor sit amet, consectetur adipiscing elit
+ Sed do eiusmod tempor incididunt ut labore
+ Ut enim ad minim veniam, quis nostrud exercitation

#figure(
  table(
    columns: (1fr, 1fr),
    [Lorem], [Ipsum],
    [Dolor], [Sit],
    [Amet], [Consectetur],
  ),
  caption: [Lorem ipsum dolor sit amet, consectetur adipiscing elit.],
)
