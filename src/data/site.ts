export const site = {
  name: 'Axolotl King',
  /** 首页与标题里用的短名 */
  handle: 'AxoKing',
  since: 2026,
  description: 'Axolotl King：文章与照片。',

  /** 页脚图标：只有这里列出的才会出现 */
  social: [
    {
      label: 'GitHub',
      href: 'https://github.com/ChenzhuoJi/chenzhuoji.github.io',
    },
    { label: 'RSS', href: '/rss.xml' },
  ],
} as const
