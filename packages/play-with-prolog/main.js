import { registerSudokuDesign } from "./sudoku-design.js";
import { registerSudokuLesson } from "./sudoku-steps.js";

const sudokuSourceEditors =
	"tp-code-editor#step-program-source-editor, tp-code-editor#sudoku-program-source-editor";
const initializedSources = new WeakSet();

function collapseInitialSource(editor) {
	if (!editor.matches(sudokuSourceEditors) || initializedSources.has(editor))
		return;
	const source = editor.querySelector(":scope > [data-tp-code-editor]");
	if (source) {
		source.hidden = true;
		initializedSources.add(editor);
	}
}

document.addEventListener("tp-code-editor-ready", (event) => {
	collapseInitialSource(event.target);
});
for (const editor of document.querySelectorAll(sudokuSourceEditors)) {
	collapseInitialSource(editor);
}

// Resolve the published runtime relative to the site, including GitHub Pages subpaths.
const runtimeUrl = new URL(
	"./@tp/tp-components/components/prolog/prolog-engine.js",
	document.baseURI,
);
const { readSudokuClues, showSudokuBoard, sudokuExamples } = await import(
	/* @vite-ignore */ new URL("../sudoku/sudoku.js", runtimeUrl).href
);

function preview(panel) {
	const output = panel.querySelector("[data-board]");
	const status = panel.querySelector("[data-status]");
	try {
		const clues = readSudokuClues(panel.querySelector("textarea").value);
		showSudokuBoard(output, clues);
		// Clues are edited in the text field. Keep the game header accessible.
		output.querySelector(".tp-game-entry-board").inert = true;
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
			preview(this.closest("[data-sudoku-mode]"));
		}
	},
);

let program;
async function loadProgram(filename = "sudoku.pl") {
	const [{ createPrologEngine }, response] = await Promise.all([
		import(/* @vite-ignore */ runtimeUrl.href),
		fetch(new URL(`./docs/${filename}`, document.baseURI)),
	]);
	if (!response.ok) throw new Error("Could not load the Sudoku program.");
	const engine = await createPrologEngine(() => {});
	await engine.prolog.load_string(await response.text(), `/${filename}`);
	return engine.prolog;
}

document.addEventListener("change", (event) => {
	const select = event.target.closest?.(
		'[data-sudoku-mode="solve"] select[data-puzzle]',
	);
	if (!select) return;
	const panel = select.closest("[data-sudoku-mode]");
	panel.querySelector("textarea").value =
		select.value === ""
			? Array(9).fill(".........").join("\n")
			: sudokuExamples[Number(select.value)];
	preview(panel);
});
document.addEventListener("input", (event) => {
	const panel = event.target.closest?.('[data-sudoku-mode="solve"]');
	if (panel && event.target.matches("textarea")) {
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
	const editor = panel.querySelector("textarea");
	const output = panel.querySelector("[data-board]");
	const clock = editor && output.querySelector("tp-chronometer");
	clock?.stop();
	clock?.play();
	busy = true;
	const buttons = document.querySelectorAll(
		"[data-sudoku-mode] [data-run], [data-sudoku-mode] select",
	);
	for (const control of buttons) control.setAttribute("disabled", "");
	if (editor) editor.readOnly = true;
	try {
		const selection = panel.querySelector("[data-puzzle]").value;
		const source = editor ? editor.value : sudokuExamples[selection];
		const clues = source === undefined ? null : readSudokuClues(source);
		status.textContent = "Running Prolog…";
		program ??= loadProgram().catch((error) => {
			program = undefined;
			throw error;
		});
		const prolog = await program;
		const goal = clues
			? `once(solve(${JSON.stringify(clues)}, Solution))`
			: "once(random_challenge(Clues, Solution))";
		const [answer] = await prolog.forEach(goal);
		if (!answer) throw new Error("No solution satisfies these clues.");
		if (!panel.isConnected) return;
		showSudokuBoard(
			output,
			clues ?? answer.Clues,
			answer.Solution,
			Boolean(editor),
		);
		status.textContent = editor
			? "Prolog found a solution."
			: "Your puzzle is ready.";
	} catch (error) {
		clock?.pause();
		if (!editor) output.replaceChildren();
		status.textContent = error.message;
	} finally {
		busy = false;
		for (const control of buttons) control.removeAttribute("disabled");
		if (editor) editor.readOnly = false;
	}
});

registerSudokuLesson(
	{ readSudokuClues, showSudokuBoard, sudokuExamples },
	loadProgram,
);

registerSudokuDesign({ readSudokuClues, showSudokuBoard }, loadProgram);
