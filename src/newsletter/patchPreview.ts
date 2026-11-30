/**
 * Makes `from` equal to `to` by changing only what differs, so the Studio's
 * preview can follow an editor's typing without reloading its frame (which
 * flashes, and loses the scroll position).
 */
export function patchNode(from: Node, to: Node): void {
  if (from.isEqualNode(to)) return;

  if (from.nodeType !== to.nodeType || from.nodeName !== to.nodeName) {
    const fresh = (from.ownerDocument as Document).importNode(to, true);
    from.parentNode?.replaceChild(fresh, from);
    return;
  }

  if (from.nodeType !== 1 /* element */) {
    from.nodeValue = to.nodeValue;
    return;
  }

  const a = from as Element;
  const b = to as Element;
  for (const { name } of Array.from(a.attributes)) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const { name, value } of Array.from(b.attributes)) if (a.getAttribute(name) !== value) a.setAttribute(name, value);

  const before = Array.from(a.childNodes);
  const after = Array.from(b.childNodes);
  after.forEach((child, i) => {
    if (before[i]) patchNode(before[i], child);
    else a.appendChild((a.ownerDocument as Document).importNode(child, true));
  });
  before.slice(after.length).forEach((child) => a.removeChild(child));
}
