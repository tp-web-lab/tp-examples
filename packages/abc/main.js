import { readBook } from "./book.js";

const collections = new Set([
	"miniatures",
	"classiques",
	"valses",
	"irlande",
	"berceuses",
]);
const site = new URL("./", location.href);
const legacyTune = location.hash.match(/^#(\d+)$/)?.[1];
if (legacyTune) location.replace("#/miniatures.rst");

class AbcRecueil extends HTMLElement {
	async connectedCallback() {
		this.request?.abort();
		const request = new AbortController();
		this.request = request;
		const collection = this.getAttribute("collection");
		if (!collections.has(collection)) return;
		const url = new URL(`${collection}.abc`, site);
		try {
			const response = await fetch(url, { signal: request.signal });
			if (!response.ok) throw Error(`HTTP ${response.status}`);
			const tunes = readBook(await response.text());
			if (!tunes.length) throw Error("recueil vide");
			if (request.signal.aborted) return;
			const menu = document.createElement("select");
			const label = document.createElement("label");
			label.append("Morceau ", menu);
			const groups = new Map();
			for (const tune of tunes) {
				const groupName =
					tune.region ||
					(collection === "classiques" ? tune.composer : tune.style);
				if (groupName && !groups.has(groupName)) {
					const group = document.createElement("optgroup");
					group.label = groupName;
					menu.append(group);
					groups.set(groupName, group);
				}
				(groups.get(groupName) ?? menu).append(new Option(tune.title, tune.id));
			}
			if (collection === "miniatures" && tunes.some((t) => t.id === legacyTune))
				menu.value = legacyTune;
			const stage = document.createElement("div");
			const download = document.createElement("a");
			download.href = url.href;
			download.download = `${collection}.abc`;
			download.textContent = "Télécharger le recueil ABC";
			const footer = document.createElement("p");
			footer.append(download);
			this.replaceChildren(label, stage, footer);
			const show = () => {
				const tune = tunes.find((t) => t.id === menu.value);
				const viewer = document.createElement("tp-abc-music-viewer");
				viewer.setAttribute("value", tune.source);
				viewer.setAttribute("play", "");
				viewer.setAttribute("cursor", "");
				stage.replaceChildren(viewer);
			};
			menu.addEventListener("change", show);
			show();
		} catch (error) {
			if (!request.signal.aborted)
				this.textContent = `Recueil indisponible (${error.message}).`;
		}
	}
	disconnectedCallback() {
		this.request?.abort();
	}
}
customElements.define("abc-recueil", AbcRecueil);
