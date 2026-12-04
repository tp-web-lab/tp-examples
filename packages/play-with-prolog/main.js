import { registerBinary } from "./binary.js";
import { registerMastermind } from "./mastermind.js";
import { registerPuzzleLabs } from "./puzzle-lab.js";
import { registerSudokuDesign } from "./sudoku-design.js";
import { registerSudokuLesson } from "./sudoku-steps.js";

const sourceEditors = "tp-prolog tp-code-editor";
const initializedSources = new WeakSet();

function collapseInitialSource(editor) {
	if (!editor.matches(sourceEditors) || initializedSources.has(editor)) return;
	const source = editor.querySelector(":scope > [data-tp-code-editor]");
	if (source) {
		if (!source.hidden) editor.toggleEditorPanel(false);
		initializedSources.add(editor);
	}
}

document.addEventListener("tp-code-editor-ready", (event) => {
	collapseInitialSource(event.target);
});
for (const editor of document.querySelectorAll(sourceEditors)) {
	collapseInitialSource(editor);
}

// Resolve the published runtime relative to the site, including GitHub Pages subpaths.
const runtimeUrl = new URL(
	"./@tp/tp-components/components/prolog/prolog-engine.js",
	document.baseURI,
);
const {
	encodeSudoku,
	readSudokuClues,
	showSudokuBoard,
	sudokuExamples,
	sudokuLevels,
} = await import(
	/* @vite-ignore */ new URL("../sudoku/sudoku.js", runtimeUrl).href
);

await import(
	/* @vite-ignore */ new URL("../textfield/textfield.js", runtimeUrl).href
);

function showSolverBoard(output, text, level) {
	const clues = readSudokuClues(text);
	const board = document.createElement("tp-sudoku");
	board.setAttribute("level", level ?? "unrated");
	board.setAttribute("player", "prolog");
	board.setAttribute("playback-disabled", "");
	board.setAttribute("player-disabled", "");
	board.setAttribute("puzzle", encodeSudoku(clues, clues));
	output.replaceChildren(board);
	board.querySelector(".tp-sudoku-grid").inert = true;
	board.querySelector(".tp-sudoku-mode").setAttribute("disabled", "");
	return board;
}

function preview(panel) {
	const output = panel.querySelector("[data-board]");
	const status = panel.querySelector("[data-status]");
	try {
		const selection = panel.querySelector("[data-puzzle]").value;
		showSolverBoard(
			output,
			panel.querySelector("#sudoku-rows").value,
			sudokuLevels[selection],
		);
		output.querySelector("tp-chronometer").stop();
		status.textContent = "";
	} catch (error) {
		output.replaceChildren();
		status.textContent = error.message;
	}
}

customElements.define(
	"sudoku-solver-preview",
	class extends HTMLElement {
		connectedCallback() {
			const panel = this.closest("[data-sudoku-mode]");
			const field = panel.querySelector("#sudoku-rows");
			if (field.hasAttribute("data-initial-rows")) {
				field.value = field.dataset.initialRows.split(" ").join("\n");
				field.removeAttribute("data-initial-rows");
			}
			preview(panel);
		}
	},
);

async function loadProgram(filename, game = "sudoku", additionalFiles = []) {
	const files = [filename, ...additionalFiles];
	const [{ createPrologEngine }, sources] = await Promise.all([
		import(/* @vite-ignore */ runtimeUrl.href),
		Promise.all(
			files.map(async (file) => {
				const response = await fetch(
					new URL(`../../prolog/${game}/${file}`, runtimeUrl),
				);
				if (!response.ok) throw new Error(`Could not load ${file}.`);
				return response.text();
			}),
		),
	]);
	const engine = await createPrologEngine(() => {});
	for (const [index, source] of sources.entries())
		await engine.prolog.load_string(source, `/${files[index]}`);
	return engine.prolog;
}

document.addEventListener("change", (event) => {
	const select = event.target.closest?.(
		'[data-sudoku-mode="solve"] select[data-puzzle]',
	);
	if (!select) return;
	const panel = select.closest("[data-sudoku-mode]");
	panel.querySelector("#sudoku-rows").value =
		select.value === ""
			? Array(9).fill(".........").join("\n")
			: sudokuExamples[Number(select.value)];
	preview(panel);
});
document.addEventListener("input", (event) => {
	const panel = event.target.closest?.('[data-sudoku-mode="solve"]');
	if (panel && event.target.matches("#sudoku-rows")) {
		panel.querySelector("[data-puzzle]").value = "";
		preview(panel);
	}
});

let busy = false;
document.addEventListener("click", async (event) => {
	const button = event.target.closest?.("[data-run]");
	const panel = button?.closest("[data-sudoku-mode]");
	if (!panel || busy) return;
	const status = panel.querySelector("[data-status]");
	const editor = panel.querySelector("#sudoku-rows");
	const output = panel.querySelector("[data-board]");

	busy = true;
	const buttons = document.querySelectorAll(
		"[data-sudoku-mode] [data-run], [data-sudoku-mode] select",
	);
	for (const control of buttons) control.setAttribute("disabled", "");
	if (editor) editor.readOnly = true;
	try {
		const selection = panel.querySelector("[data-puzzle]").value;
		status.textContent = "Running Prolog…";
		if (editor) {
			let level = sudokuLevels[selection];
			if (!level) {
				status.textContent = "Checking uniqueness and estimating difficulty…";
				const previewBoard = showSolverBoard(output, editor.value);
				const result = await previewBoard.evaluate();
				if (!panel.isConnected) return;
				if (result.solutionCount === 0)
					throw new Error(
						"No solution satisfies these clues. Check your entries.",
					);
				if (result.solutionCount === 2)
					throw new Error(
						"The puzzle has multiple solutions. Add clues and try again.",
					);
				if (!result.level)
					throw new Error(
						"The puzzle has a unique solution, but the available strategies cannot rate it. Add clues and try again.",
					);
				level = result.level;
			}
			const board = showSolverBoard(output, editor.value, level);
			board.querySelector("tp-chronometer")?.play();
			board.removeAttribute("playback-disabled");
			await board.solve(true);
		} else {
			if (selection === "") {
				const board = document.createElement("tp-sudoku");
				board.setAttribute("player-disabled", "");
				const level =
					sudokuLevels[Math.floor(Math.random() * sudokuLevels.length)];
				await board.create(level);
				if (!panel.isConnected) return;
				output.replaceChildren(board);
			} else {
				const index = Number(selection);
				const clues = readSudokuClues(sudokuExamples[index]);
				const board = showSudokuBoard(output, clues);
				board.setAttribute("level", sudokuLevels[index]);
				board.setAttribute("player-disabled", "");
				const solution = await board.solve();
				if (!panel.isConnected) return;
				showSudokuBoard(output, clues, solution);
			}
		}
		if (!panel.isConnected) return;
		status.textContent = editor
			? "Prolog found a solution."
			: "Your puzzle is ready.";
	} catch (error) {
		output.querySelector("tp-chronometer")?.pause();
		if (!editor) output.replaceChildren();
		status.textContent = error.message;
	} finally {
		busy = false;
		for (const control of buttons) control.removeAttribute("disabled");
		if (editor) editor.readOnly = false;
	}
});

registerSudokuLesson(
	{ readSudokuClues, showSudokuBoard, sudokuExamples, sudokuLevels },
	loadProgram,
);

registerSudokuDesign({ readSudokuClues, showSudokuBoard });

registerBinary(
	() => loadProgram("binary.pl", "binary"),
	new URL("../binary/binary.js", runtimeUrl),
);

registerMastermind(
	() => loadProgram("mastermind.pl", "mastermind"),
	new URL("../mastermind/mastermind.js", runtimeUrl),
);
registerPuzzleLabs(loadProgram, runtimeUrl);
