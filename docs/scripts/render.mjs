const escape = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

export async function document(template, render, props) {
  const { page } = props
  const title = page.path ? page.title + ' · Steam Plugin 手册' : 'Steam Plugin · 使用手册'
  const tags = [
    '<title>' + escape(title) + '</title>',
    '<meta name="description" content="' + escape(page.description) + '">',
    '<meta property="og:title" content="' + escape(title) + '">',
    '<meta property="og:description" content="' + escape(page.description) + '">'
  ]
  const initial = JSON.stringify(props, (key, value) => (key === 'html' ? undefined : value)).replaceAll(
    '<',
    '\\u003c'
  )
  const content = await render(props)
  return template
    .replace('<!--head-->', () => tags.join('\n    '))
    .replace('<!--content-->', () => content)
    .replace(/(<script id="initial"[^>]*>)\{\}/, (_, open) => open + initial)
}
