function chunks(values, width) {
	return Array.from({ length: values.length / width }, (_, r) =>
		values.slice(r * width, (r + 1) * width),
	);
}

function numericGrid(text, count, max, width = 4) {
	const rows = text.trim().split(/\r?\n/);
	if (
		rows.length !== count ||
		rows.some(
			(row) =>
				row.length !== width ||
				![...row].every(
					(c) => c === "." || (/^[1-9]$/.test(c) && Number(c) <= max),
				),
		)
	)
		throw new Error(
			`Enter ${count} rows of ${width} cells using digits 1–${max} or dots.`,
		);
	return rows
		.join("")
		.split("")
		.map((c) => (c === "." ? 0 : Number(c)));
}
const yakazuLayout = [
	".....#.#.",
	".#.......",
	"#...#..#.",
	".#.......",
	"........#",
	".....#..#",
	"#.#......",
	"...#.#...",
	".#..#....",
];
function yakazuRows(values) {
	let i = 0;
	return yakazuLayout.map((row) =>
		row.replace(/\./g, () => String(values[i++])),
	);
}
function gridRows(p, s, width = 4) {
	return chunks(
		s.map((d, i) => (p[i] ? `${d}!` : String(d))),
		width,
	).map((row) => row.join(""));
}
function list(rows) {
	const ol = document.createElement("ol");
	for (const row of rows) {
		const li = document.createElement("li");
		li.textContent = row;
		ol.append(li);
	}
	return ol;
}
function words(p) {
	return [...new Set(p.join(""))].sort();
}
function equation(p) {
	return `${p.slice(0, -1).join(" + ")} = ${p.at(-1)}`;
}

export const formats = {
	cryptarithm: {
		parse(text) {
			const source = text.toUpperCase().replace(/\s/g, "");
			if (!/^[A-Z]{1,6}(?:\+[A-Z]{1,6}){1,3}=[A-Z]{1,7}$/.test(source))
				throw new Error(
					"Enter an addition with two to four letter words (up to six letters each) and one result.",
				);
			const p = source.split(/[+=]/);
			if (words(p).length > 10)
				throw new Error("At most ten distinct letters can represent digits.");
			return p;
		},
		format: equation,
		labels: words,
		board(el, p, s, given = []) {
			const keys = words(p);
			el.setAttribute("equation", equation(p));
			el.setAttribute(
				"solution",
				equation(
					p.map((w) =>
						[...String(w)]
							.map(
								(c) => `${s[keys.indexOf(c)]}${given.includes(c) ? "!" : ""}`,
							)
							.join(""),
					),
				),
			);
		},
		stages: [
			"Assign different digits and exclude leading zeros.",
			"Require the units digits of the sum and result to match.",
			"Require the whole addition, including carries, to balance.",
		],
	},
	kakuro: {
		parse(text) {
			const rows = text
				.trim()
				.split(/\r?\n/)
				.map((row) => row.trim().split(/\s+/));
			if (rows.length !== 8 || rows.some((row) => row.length !== 8))
				throw new Error("Enter eight rows of eight space-separated cells.");
			return rows.map((row) =>
				row.map((cell) => {
					if (cell === "#") return -1;
					if (cell === ".") return 0;
					if (!/^\d{1,2}\/\d{1,2}$/.test(cell))
						throw new Error(
							"Use #, a dot or a down/across clue such as 17/24.",
						);
					const sums = cell.split("/").map(Number);
					if (sums.every((n) => n === 0) || sums.some((n) => n > 45))
						throw new Error(
							"Use totals up to 45, with zero for an unused direction.",
						);
					return sums;
				}),
			);
		},
		format(p) {
			return p
				.map((row) =>
					row
						.map((cell) =>
							Array.isArray(cell) ? cell.join("/") : cell === 0 ? "." : "#",
						)
						.join(" "),
				)
				.join("\n");
		},
		labels: (p) =>
			p.flatMap((row, r) =>
				row.flatMap((cell, c) => (cell === 0 ? [`R${r + 1}C${c + 1}`] : [])),
			),
		board(el, p) {
			el.setAttribute("puzzle", this.format(p));
		},
		stages: [
			"Apply the across clues and the down clues in the first six columns. Digits in each run must be distinct.",
			"Apply the down clues in column seven.",
			"Apply the down clues in column eight.",
		],
	},
	suguru: {
		parse: (t) => numericGrid(t, 7, 5, 5),
		format: (p) =>
			chunks(
				p.map((d) => d || "."),
				5,
			)
				.map((row) => row.join(""))
				.join("\n"),
		labels: (p) =>
			p.map((_, i) => `${"abcdefg"[Math.floor(i / 5)]}${(i % 5) + 1}`),
		board(el, p, s) {
			el.append(
				list(gridRows(p, s, 5)),
				list([
					"a1c1c2b2a1",
					"a2a3b3a2",
					"c3c4a4a5",
					"b5",
					"d1d3e3e2d1",
					"d4c5e5e4",
					"e1g1g2f2e1",
					"f3g3g4f5",
					"g5",
				]),
			);
		},
		stages: [
			"Fill each region with 1 through its size and enforce all neighbor rules in rows a–e.",
			"Extend the edge-neighbor rule to rows f and g.",
			"Extend the diagonal-neighbor rule to rows f and g.",
		],
	},
	yakazu: {
		parse(text) {
			const rows = text.trim().split(/\r?\n/);
			if (
				rows.length !== 9 ||
				rows.some(
					(row, i) =>
						row.length !== 9 ||
						!/^[1-9.#]+$/.test(row) ||
						row.replace(/[1-9]/g, ".") !== yakazuLayout[i],
				)
			)
				throw new Error(
					"Keep the nine rows and black squares. Use digits 1–9 or dots for the white cells.",
				);
			return [...rows.join("").replaceAll("#", "")].map((c) =>
				c === "." ? 0 : Number(c),
			);
		},
		format(p) {
			return yakazuRows(p.map((d) => d || ".")).join("\n");
		},
		labels: () =>
			yakazuLayout.flatMap((row, r) =>
				[...row].flatMap((c, i) => (c === "#" ? [] : [`R${r + 1}C${i + 1}`])),
			),
		board(el, p, s) {
			el.append(list(yakazuRows(s.map((d, i) => (p[i] ? `${d}!` : d)))));
		},
		stages: [
			"Apply the run rule to every row and the first eight columns.",
			"Apply the vertical run rule to the last column.",
		],
	},
};
