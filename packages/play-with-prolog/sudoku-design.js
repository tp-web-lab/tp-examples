import { strategyName } from "./sudoku-steps.js";

function ratingReport(count, { steps, remaining, level }) {
	if (!steps.length && !remaining)
		return "81 clues. The grid is complete and valid.";
	const uses = new Map();
	for (const [, technique] of steps) {
		uses.set(technique, (uses.get(technique) ?? 0) + 1);
	}
	const estimate = remaining
		? `Unrated: the implemented techniques leave ${remaining} cells open.`
		: `Estimated difficulty: ${level}.`;
	const summary = [...uses]
		.map(([key, n]) => `${strategyName(key)} × ${n}`)
		.join(", ");
	return `${count} clues. Unique solution. ${estimate} ${steps.length} logical steps.${summary ? ` ${summary}.` : ""}`;
}

export function registerSudokuDesign({ readSudokuClues, showSudokuBoard }) {
	document.addEventListener("input", (event) => {
		const panel = event.target.closest("[data-sudoku-design]");
		if (!panel) return;
		if (event.target.matches("#design-target")) {
			panel.querySelector("#design-target-value").value = event.target.value;
		} else if (event.target.matches("textarea")) {
			panel.querySelector("[data-rating]").textContent = "";
			panel.querySelector("[data-board]").replaceChildren();
		}
	});

	document.addEventListener("click", async (event) => {
		const action = event.target.closest("[data-design-action]")?.dataset
			.designAction;
		const panel = event.target.closest("[data-sudoku-design]");
		if (!action || !panel || panel.hasAttribute("aria-busy")) return;
		const editor = panel.querySelector("textarea");
		const target = panel.querySelector("#design-target");
		const difficulty = panel.querySelector("#design-difficulty");
		const output = panel.querySelector("[data-rating]");
		const board = panel.querySelector("[data-board]");
		const buttons = panel.querySelectorAll("[data-design-action]");
		editor.readOnly = true;
		target.disabled = true;
		difficulty.disabled = true;
		panel.setAttribute("aria-busy", "true");
		for (const button of buttons) button.setAttribute("disabled", "");
		try {
			output.textContent =
				action === "generate"
					? "Generating a unique puzzle…"
					: "Checking solutions…";
			const clues = action === "rate" ? readSudokuClues(editor.value) : null;
			if (action === "generate") {
				const requested = difficulty.value;
				const game = document.createElement("tp-sudoku");
				await game.create(requested, Number(target.value));
				if (!panel.isConnected) return;
				board.replaceChildren(game);
				const generated = game.clues;
				editor.value = generated
					.map((row) => row.map((digit) => digit || ".").join(""))
					.join("\n");
				const count = generated.flat().filter(Boolean).length;
				output.textContent = `Generated a unique puzzle with ${count} clues.${requested === "any" ? " Click Evaluate puzzle to measure its difficulty." : ` Estimated difficulty: ${requested}.`}`;
			} else {
				const game = showSudokuBoard(board, clues);
				const result = await game.evaluate();
				if (!panel.isConnected) return;
				if (result.solutionCount !== 1) {
					board.replaceChildren();
					output.textContent =
						result.solutionCount === 0
							? "No solution satisfies these clues."
							: "At least two solutions satisfy these clues. Add clues before rating the puzzle.";
					return;
				}
				showSudokuBoard(board, clues, result.solution);
				output.textContent = ratingReport(
					clues.flat().filter(Boolean).length,
					result,
				);
			}
		} catch (error) {
			board.replaceChildren();
			output.textContent = error.message;
		} finally {
			editor.readOnly = false;
			target.disabled = false;
			difficulty.disabled = false;
			panel.removeAttribute("aria-busy");
			for (const button of buttons) button.removeAttribute("disabled");
		}
	});
}
