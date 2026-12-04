const rules = {
	balance:
		"One digit fills half the line, so the remaining cells take the other digit.",
	pair: "The two equal neighbors form a pair. Extending it would make three in a row.",
	gap: "Two equal digits surround the empty cell. The opposite digit must fill the gap.",
};

function readClues(text, size) {
	const rows = text.trim().split(/\r?\n/);
	if (
		rows.length !== size ||
		rows.some((row) => row.length !== size || !/^[01.]+$/.test(row))
	)
		throw new Error(
			`Enter ${size} rows of ${size} characters, using 0, 1 or a dot.`,
		);
	return rows.map((row) =>
		Array.from(row, (d) => (d === "." ? -1 : Number(d))),
	);
}

function formatClues(grid) {
	return grid
		.map((row) => row.map((d) => (d === -1 ? "." : d)).join(""))
		.join("\n");
}

function showBoard(host, clues, solution, reveal = false) {
	const board = document.createElement("tp-binary");
	board.setAttribute(
		"puzzle",
		solution
			.map((row, r) =>
				row.map((d, c) => (clues[r][c] === -1 ? d : `${d}!`)).join(""),
			)
			.join("\n"),
	);
	const mode = host.closest("[data-binary]")?.dataset.binary;
	const teaching = mode === "walk" || mode === "practice";
	if (teaching || reveal) board.setAttribute("player", "prolog");
	if (mode === "play" || mode === "solve")
		board.setAttribute("player-disabled", "");
	host.replaceChildren(board);
	if (teaching) {
		for (const control of board.querySelectorAll(
			"tp-button, tp-icon-button, tp-fullscreen, tp-theme, tp-color",
		))
			if (!control.closest(".tp-binary-playback"))
				control.setAttribute("disabled", "");
	}
}

function describe([rule, r, c, d, axis]) {
	return `${rules[rule]} In ${axis} ${axis === "row" ? r : c}, place ${d} at row ${r}, column ${c}.`;
}

export function registerBinary(loadProgram, componentUrl) {
	let ready;
	function runtime() {
		ready ??= Promise.all([
			loadProgram(),
			import(/* @vite-ignore */ componentUrl.href),
		])
			.then(([prolog]) => prolog)
			.catch((error) => {
				ready = undefined;
				throw error;
			});
		return ready;
	}

	// Both activities on a page share one SWI interpreter.
	let pending = Promise.resolve();
	function query(goal) {
		const result = pending.then(async () => {
			const prolog = await runtime();
			const [answer] = await prolog.forEach(`once((${goal}))`);
			if (!answer)
				throw new Error("No matching puzzle or deduction was found.");
			return answer;
		});
		pending = result.then(
			() => {},
			() => {},
		);
		return result;
	}

	customElements.define(
		"binary-demo",
		class extends HTMLElement {
			connectedCallback() {
				const panel = this.closest("[data-binary]");
				const output = panel.querySelector("output");
				const editor = panel.querySelector("tp-textfield");
				const target = panel.querySelector("[data-target]");
				const ruleSelect = panel.querySelector("[data-rule]");
				const sizeSelect = panel.querySelector("[data-size]");
				const controls = [...panel.querySelectorAll("[data-action]")];
				const controller = new AbortController();
				this.controller = controller;
				let busy = false;
				const active = () => !controller.signal.aborted;
				const sync = () => {
					for (const button of controls)
						button.toggleAttribute("disabled", busy);
					if (editor) editor.readOnly = busy;
					sizeSelect.disabled = busy;
					if (target) target.disabled = busy;
					if (ruleSelect) ruleSelect.disabled = busy;
				};
				const run = async (action) => {
					if (busy) return;
					busy = true;
					sync();
					try {
						const size = Number(sizeSelect.value);
						if (![6, 8, 10, 12].includes(size))
							throw new Error("Choose a supported grid size.");
						const example = `example(${size},Clues)`;
						if (action === "sample") {
							const { Clues, Min } = await query(
								`${example}, clue_count(Clues,Min)`,
							);
							if (!active()) return;
							editor.setAttribute("rows", String(size));
							editor.value = formatClues(Clues);
							if (target) {
								target.min = Min;
								target.max = size * size;
								target.value = Min + 4;
								panel.querySelector("label[for=binary-target]").textContent =
									`Number of clues (${Min}–${target.max})`;
							}
						} else if (action === "preview") {
							const { Clues, Solution } = await query(
								`${example}, solve(Clues,Solution)`,
							);
							if (!active()) return;
							showBoard(this, Clues, Solution);
							output.textContent = ruleSelect
								? "Choose Apply technique to see one deduction."
								: "";
						} else if (action === "practice") {
							const rule = ruleSelect.value;
							if (!Object.hasOwn(rules, rule)) return;
							const result = await query(
								`${example}, solve(Clues,Solution), step(Clues,${rule},R,C,D,Axis)`,
							);
							if (!active()) return;
							result.Clues[result.R - 1][result.C - 1] = result.D;
							showBoard(this, result.Clues, result.Solution);
							output.textContent = describe([
								rule,
								result.R,
								result.C,
								result.D,
								result.Axis,
							]);
						} else if (action === "generate") {
							let goal = `example(${size},Seed), clue_count(Seed,Min), Target is Min+2`;
							if (target) {
								const count = target.valueAsNumber;
								if (
									!Number.isInteger(count) ||
									count < Number(target.min) ||
									count > Number(target.max)
								)
									throw new Error(
										`Choose ${target.min} to ${target.max} clues.`,
									);
								goal = `Target = ${count}`;
							}
							const { Clues, Solution, Target } = await query(
								`${goal}, generate_puzzle(${size},Target,Clues,Solution)`,
							);
							if (!active()) return;
							if (editor) editor.value = formatClues(Clues);
							showBoard(this, Clues, Solution);
							output.textContent = `Your puzzle has ${Target} clues and one solution.`;
						} else {
							const clues = readClues(editor.value, size);
							const { Count, First } = await query(
								`evaluate(${JSON.stringify(clues)},Count,First)`,
							);
							if (!active()) return;
							if (Count === 1)
								showBoard(this, clues, First, action === "solve");
							else this.replaceChildren();
							output.textContent = [
								"No solution satisfies these clues.",
								"These clues have a unique solution.",
								"At least two solutions fit. Add clues to make the puzzle unique.",
							][Count];
						}
					} catch (error) {
						if (active()) {
							this.replaceChildren();
							output.textContent = error.message;
						}
					} finally {
						busy = false;
						if (active()) sync();
					}
				};
				panel.addEventListener(
					"click",
					(event) => {
						const button = event.target.closest("[data-action]");
						if (
							button &&
							controls.includes(button) &&
							!button.hasAttribute("disabled")
						)
							void run(button.dataset.action);
					},
					{ signal: controller.signal },
				);
				const clearResult = () => {
					this.replaceChildren();
					output.textContent = "";
				};
				editor?.addEventListener("input", clearResult, {
					signal: controller.signal,
				});
				const initialize = () => {
					clearResult();
					if (editor) void run("sample");
					else if (ruleSelect || panel.dataset.binary === "walk")
						void run("preview");
					else sync();
				};
				sizeSelect.addEventListener("change", initialize, {
					signal: controller.signal,
				});
				ruleSelect?.addEventListener("change", () => void run("preview"), {
					signal: controller.signal,
				});
				initialize();
			}
			disconnectedCallback() {
				this.controller?.abort();
			}
		},
	);
}
