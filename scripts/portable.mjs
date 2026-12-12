// Preserve Strapi Blocks as editable Portable Text, with stable keys within each document.
export function portable(blocks = []) {
  let id = 0
  const key = () => 's' + (++id).toString(36)
  function block(node, listItem) {
    const markDefs = []
    function spans(child, extra = []) {
      if (child.type === 'link') {
        const _key = key()
        markDefs.push({ _type: 'link', _key, href: child.url })
        return child.children.flatMap((x) => spans(x, [...extra, _key]))
      }
      if (child.type !== 'text') throw Error('Unsupported inline block ' + child.type)
      const marks = Object.entries({
        bold: 'strong',
        italic: 'em',
        underline: 'underline',
        strikethrough: 'strike-through',
        code: 'code',
      })
        .filter(([attr]) => child[attr])
        .map(([, name]) => name)
      return [{ _type: 'span', _key: key(), text: child.text, marks: [...marks, ...extra] }]
    }
    if (!['heading', 'paragraph', 'quote', 'list-item'].includes(node.type))
      throw Error('Unsupported block ' + node.type)
    return {
      _type: 'block',
      _key: key(),
      style:
        node.type === 'heading' ? 'h' + node.level : node.type === 'quote' ? 'blockquote' : 'normal',
      ...(listItem ? { listItem, level: 1 } : {}),
      children: node.children.flatMap((c) => spans(c)),
      markDefs,
    }
  }
  return (blocks ?? []).flatMap((x) =>
    x.type === 'list'
      ? x.children.map((row) => block(row, x.format === 'ordered' ? 'number' : 'bullet'))
      : [block(x)],
  )
}
