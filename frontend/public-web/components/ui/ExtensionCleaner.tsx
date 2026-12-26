/**
 * Development only. Some browser extensions (Bitdefender, for one) add `bis_skin_checked` to every div
 * before React starts, which React reports as a hydration mismatch. An effect would run after that
 * comparison, so this is an inline script in <head> that removes the attribute as soon as it appears.
 * Only this attribute is touched, so real mismatches are still reported.
 */
const script = `(() => {
  const name = 'bis_skin_checked';
  const clean = () => document.querySelectorAll('[' + name + ']').forEach((el) => el.removeAttribute(name));
  const observer = new MutationObserver(clean);
  observer.observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: [name] });
  // Hydration is long done by then; leave the extension alone afterwards.
  addEventListener('load', () => setTimeout(() => observer.disconnect(), 10000));
})();`;

export default function ExtensionCleaner() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
