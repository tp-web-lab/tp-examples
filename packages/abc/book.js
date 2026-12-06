// Split this collection at reference fields, preserving each tune's headers.
export function readBook(text) {
	return text
		.replaceAll("\r", "")
		.split(/(?=^X:)/m)
		.filter((block) => block.startsWith("X:"))
		.map((block) => {
			const field = (name) =>
				block.match(new RegExp(`^${name}:(.+)$`, "m"))?.[1].trim();
			return {
				id: field("X"),
				title: field("T"),
				composer: field("C"),
				region: field("G"),
				style: field("R"),
				key: field("K"),
				meter: field("M"),
				tempo: field("Q"),
				source: block.trim(),
			};
		});
}
