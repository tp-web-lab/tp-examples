export function stylePreviews(page) {
  // Each viewer creates a separate document, including when a tab is reopened.
  page.addEventListener("load", ({ target }) => {
    if (!(target instanceof page.ownerDocument.defaultView.HTMLIFrameElement) || !target.matches("tp-markup-converter iframe[srcdoc]")) return;
    const preview = target.contentDocument;
    if (!preview || preview.URL !== "about:srcdoc") return;
    const link = preview.createElement("link");
    link.rel = "stylesheet";
    link.href = new URL("./docs/preview.css", page.ownerDocument.baseURI).href;
    preview.body.classList.add("tp-markup-multi-pages-html-output");
    preview.head.append(link);
  }, true);
}
