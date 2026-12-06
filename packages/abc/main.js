// Preserve bookmarks from the original single-page collection of miniatures.
const reference = location.hash.match(/^#(\d+)$/)?.[1];
if (reference) {
	location.replace("#/miniatures.rst");
	const observer = new MutationObserver(() => {
		const viewer = document.querySelector("tp-abc-music-viewer");
		if (!viewer) return;
		observer.disconnect();
		viewer.setAttribute("tune-id", reference);
	});
	observer.observe(document.body, { childList: true, subtree: true });
}
