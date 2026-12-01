import { strategyName } from "./sudoku-steps.js";

const levels = ["basic", "intermediate", "advanced", "expert"];

function ratedLevel(steps, remaining) {
	if (remaining || !steps.length) return null;
	return levels[Math.max(...steps.map(([band]) => levels.indexOf(band)))];
}

function ratingReport(count, steps, remaining) {
	if (!steps.length && !remaining)
		return "81 clues. The grid is complete and valid.";
	const uses = new Map();
	for (const [, technique] of steps) {
		uses.set(technique, (uses.get(technique) ?? 0) + 1);
	}
	const estimate = remaining
		? `Unrated: the implemented techniques leave ${remaining} cells open.`
		: `Estimated difficulty: ${ratedLevel(steps, remaining)}.`;
	const summary = [...uses]
		.map(([key, n]) => `${strategyName(key)} × ${n}`)
		.join(", ");
	return `${count} clues. Unique solution. ${estimate} ${steps.length} logical steps.${summary ? ` ${summary}.` : ""}`;
}

export function registerSudokuDesign(
	{ readSudokuClues, showSudokuBoard },
	loadProgram,
) {
	const programs = new Map();
	const program = (file) => {
		if (!programs.has(file))
			programs.set(
				file,
				loadProgram(file).catch((error) => {
					programs.delete(file);
					throw error;
				}),
			);
		return programs.get(file);
	};

	async function rate(clues) {
		const rules = await program("sudoku-steps.pl");
		const [rating] = await rules.forEach(
			`once(rate_puzzle(${JSON.stringify(clues)}, Steps, Remaining))`,
		);
		return rating;
	}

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
		editor.readOnly = target.disabled = difficulty.disabled = true;
		panel.setAttribute("aria-busy", "true");
		for (const button of buttons) button.setAttribute("disabled", "");
		try {
			output.textContent =
				action === "generate"
					? "Removing clues and checking uniqueness…"
					: "Checking solutions…";
			const clues = action === "rate" ? readSudokuClues(editor.value) : null;
			const engine = await program("sudoku.pl");
			if (!panel.isConnected) return;
			if (action === "generate") {
				const requested = difficulty.value;
				const attempts = requested === "any" ? 1 : 6;
				let result;
				for (let attempt = 1; attempt <= attempts; attempt++) {
					if (!panel.isConnected) return;
					output.textContent =
						requested === "any"
							? "Checking uniqueness…"
							: `Looking for a ${requested} puzzle (attempt ${attempt} of ${attempts})…`;
					await new Promise((resolve) => setTimeout(resolve, 0));
					const [candidate] = await engine.forEach(
						`once(generate_puzzle(${Number(target.value)}, Clues, Solution))`,
					);
					if (requested !== "any") {
						const { Steps, Remaining } = await rate(candidate.Clues);
						if (ratedLevel(Steps, Remaining) !== requested) continue;
					}
					result = candidate;
					break;
				}
				if (!panel.isConnected) return;
				if (!result) {
					output.textContent = `None of the ${attempts} unique puzzles was rated ${requested}. Click Generate puzzle to try again.`;
					return;
				}
				editor.value = result.Clues.map((row) =>
					row.map((d) => d || ".").join(""),
				).join("\n");
				showSudokuBoard(board, result.Clues, result.Solution);
				const count = result.Clues.flat().filter(Boolean).length;
				const reason =
					count > Number(target.value)
						? " Removing any remaining clue would allow another solution."
						: "";
				output.textContent = `Generated a unique puzzle with ${count} clues (target ${target.value}).${reason}${requested === "any" ? " Click Evaluate puzzle to measure its difficulty." : ` Estimated difficulty: ${requested}.`}`;
			} else {
				const rows = JSON.stringify(clues);
				const [check] = await engine.forEach(
					`once(solution_check(${rows}, Count, First))`,
				);
				if (!panel.isConnected) return;
				if (check.Count !== 1) {
					board.replaceChildren();
					output.textContent =
						check.Count === 0
							? "No solution satisfies these clues."
							: "At least two solutions satisfy these clues. Add clues before rating the puzzle.";
					return;
				}
				showSudokuBoard(board, clues, check.First);
				output.textContent = "Unique solution. Trying logical deductions…";
				const result = await rate(clues);
				if (!panel.isConnected) return;
				output.textContent = ratingReport(
					clues.flat().filter(Boolean).length,
					result.Steps,
					result.Remaining,
				);
			}
		} catch (error) {
			board.replaceChildren();
			output.textContent = error.message;
		} finally {
			editor.readOnly = target.disabled = difficulty.disabled = false;
			panel.removeAttribute("aria-busy");
			for (const button of buttons) button.removeAttribute("disabled");
		}
	});
}
