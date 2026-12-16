import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";

// The standalone converter has no multi-page reader to fill the empty links.
// Use the first chapter's counters, keeping the HTML outside the labels intact.
export async function numberChapter(html, bookIndex, runtime) {
	const { BookNumbering } = await import(
		pathToFileURL(runtime + "/utilities/book-numbering.js").href
	);
	const book = new JSDOM(await readFile(bookIndex, "utf8"));
	const chapter = new JSDOM(html, { includeNodeLocations: true });
	try {
		const reader = book.window.document.querySelector("tp-html-multi-pages");
		reader.getGlobalListPages = () => [{ href: "lois.html" }];
		const number = await new BookNumbering(reader).forPage("lois.html");
		const body = chapter.window.document.body;
		number(body);

		// Keep the labels and equation numbers, without the reader's runtime metadata.
		const labels = [];
		for (const marker of body.querySelectorAll(
			"a[data-numbering-ref] > [data-tp-numbering-generated], figcaption > [data-object-number], caption > [data-object-number]",
		)) {
			const parent = marker.parentElement;
			const location = chapter.nodeLocation(parent);
			const offset = parent.localName === "a"
				? location.endTag.startOffset
				: location.startTag.endOffset;
			labels.push({ offset, text: marker.innerHTML });
		}
		for (const equation of body.querySelectorAll(
			'tp-equanum[data-tp-numbering-attribute="number"]',
		)) {
			const offset = chapter.nodeLocation(equation).startTag.endOffset - 1;
			const value = equation.getAttribute("number").replaceAll("&", "&amp;").replaceAll('"', "&quot;");
			labels.push({ offset, text: ` number="${value}"` });
		}
		for (const { offset, text } of labels.sort((a, b) => b.offset - a.offset))
			html = html.slice(0, offset) + text + html.slice(offset);
		return html;
	} finally {
		chapter.window.close();
		book.window.close();
	}
}
