import { strategyTable } from "./strategy-table.js";
import "./sudoku-steps.css";

const digits = Array.from({ length: 9 }, (_, i) => i + 1);
const units = [
	...digits.map((r) => digits.map((c) => (r - 1) * 9 + c)),
	...digits.map((c) => digits.map((r) => (r - 1) * 9 + c)),
	...digits.map((b) =>
		digits.map(
			(i) =>
				27 * Math.floor((b - 1) / 3) +
				3 * ((b - 1) % 3) +
				9 * Math.floor((i - 1) / 3) +
				((i - 1) % 3) +
				1,
		),
	),
];

const practiceExamples = [
	[
		"....5718.",
		"2....34..",
		"6..84....",
		"72.38.5.1",
		"4.8...2.9",
		"..9....36",
		"...425..3",
		"...7....4",
		".4319....",
	].join("\n"),
	[
		"..7.5.216",
		"5267.....",
		"9........",
		"6...85.21",
		"2...4...9",
		"15.23...4",
		"......8.5",
		".....8962",
		"768.9.1..",
	].join("\n"),
	[
		".429..7.1",
		".........",
		"8.....45.",
		"45.7...98",
		".3..28...",
		".2..9....",
		"61..7...2",
		"..9......",
		".8...5..9",
	].join("\n"),
];

const fishPuzzle = [
	".4295.7.1",
	"..5......",
	"89....45.",
	"45.7...98",
	".37.28...",
	".2.59....",
	"61..7...2",
	"5.9......",
	".83..56.9",
].join("\n");

const wingPuzzle = [
	".9.65718.",
	"2..9.34..",
	"6..84..9.",
	"72.38.541",
	"4.85..2.9",
	".59....36",
	"..74259.3",
	"...73..54",
	".4319....",
].join("\n");

const advancedPuzzle = [
	"....5718.",
	"2...134..",
	"6..8423..",
	"72638.5.1",
	"4.8...2.9",
	"..9..4.36",
	"...425..3",
	"...73..54",
	".4319....",
].join("\n");

const bugPuzzle = [
	"14.78...9",
	"28.45.1.7",
	"37.61...8",
	"953871..2",
	"724965813",
	"861324975",
	"618237594",
	"597148326",
	"432596781",
].join("\n");

const coordinate = (p) => `r${Math.ceil(p / 9)}c${((p - 1) % 9) + 1}`;
const formatTrace = (trace) =>
	trace.map(([p, d]) => `${coordinate(p)}=${d}`).join(" → ");
const unitName = (i) =>
	`${["row", "column", "box"][Math.floor((i - 1) / 9)]} ${((i - 1) % 9) + 1}`;

const eliminates = (technique) =>
	![
		"pencil_marks",
		"naked_single",
		"hidden_single",
		"bug_plus_one",
		"forcing_chains",
	].includes(technique);

function explain(technique, step, candidates) {
	const [[p, d]] = step.Effects;
	if (technique === "pencil_marks")
		return `Record ${step.Effects.map(([, digit]) => digit).join(", ")} in ${coordinate(p)}. Each is still possible here.`;
	if (technique === "unique_rectangle") {
		const pair = step.Effects.map(([, digit]) => digit).join(" and ");
		return `Three corners contain only ${pair}. Using either in ${coordinate(p)} would allow the pair to swap around the rectangle, giving two solutions. Remove both from this corner.`;
	}
	if (technique === "bug_plus_one")
		return `Only ${coordinate(p)} has three candidates. The digit ${d} occurs three times in its row, column and box. Removing it would leave every remaining digit paired in every unit, incompatible with a unique solution. Place ${d} here.`;
	if (technique === "forcing_chains") {
		const [left, right] = step.Witnesses;
		return `First branch: ${formatTrace(left)}. Second branch: ${formatTrace(right)}. Both force ${coordinate(p)}=${d}.`;
	}
	if (technique === "nishio") {
		const [trace, dead] = step.Witnesses;
		return `Assume ${formatTrace(trace)}. This leaves ${coordinate(dead)} with no candidate. Remove the assumption ${d} from ${coordinate(p)}.`;
	}
	if (eliminates(technique)) {
		if (step.Index === "coloring") {
			const targets = step.Effects.map(([cell]) => coordinate(cell)).join(", ");
			if (technique === "color_wrap") {
				const group = step.Witnesses.find((cells) => cells.includes(p));
				for (const cell of group) {
					const peer = group.find(
						(other) =>
							other !== cell &&
							units.some((unit) => unit.includes(cell) && unit.includes(other)),
					);
					if (peer)
						return `${coordinate(cell)} and ${coordinate(peer)} see each other and have the same color. That whole group must be false. Remove ${d} from ${targets}.`;
				}
			}
			return `Each target sees a candidate of each color. One color must be true, so remove ${d} from ${targets}.`;
		}
		if (step.Index === "board") {
			const [pivot, left, right] = step.Witnesses;
			const x = candidates[left].find((value) => value !== d);
			const y = candidates[right].find((value) => value !== d);
			const targets = step.Effects.map(([cell]) => coordinate(cell)).join(", ");
			const xyz = technique === "xyz_wing";
			const cases = `If ${coordinate(pivot)} is ${x}, then ${coordinate(left)} is ${d}; if it is ${y}, then ${coordinate(right)} is ${d}.`;
			const third = xyz ? ` Otherwise the pivot itself is ${d}.` : "";
			return `${cases}${third} Remove ${d} from ${targets}, which can see ${xyz ? "all three cells" : "both wings"}.`;
		}
		const cells = step.Witnesses.map(coordinate).join(", ");
		if (step.Target !== step.Index) {
			const targets = step.Effects.map(([target]) => coordinate(target)).join(
				", ",
			);
			if (Array.isArray(step.Index)) {
				const bases = step.Index.map(unitName).join(", ");
				const covers = step.Target.map(unitName).join(", ");
				return `The digit ${d} must appear once in each selected line (${bases}). Its candidates span only ${covers}, so remove ${d} from ${targets}.`;
			}
			return `In ${unitName(step.Index)}, ${d} can only go in ${cells}. These cells all lie in ${unitName(step.Target)}, so remove ${d} from ${targets}.`;
		}
		const remaining = step.Witnesses.flatMap((target) =>
			candidates[target].filter(
				(digit) =>
					!step.Effects.some(
						([cell, removed]) => cell === target && removed === digit,
					),
			),
		);
		const reserved = [...new Set(remaining)].sort();
		const removals = step.Effects.map(
			([target, digit]) => `${digit} from ${coordinate(target)}`,
		);
		return `In ${unitName(step.Index)}, ${cells} reserve the digits ${reserved.join(", ")}. Remove ${removals.join(", ")}.`;
	}
	return technique === "naked_single"
		? `${coordinate(p)} has only one candidate. Place ${d} there.`
		: `In ${unitName(step.Index)}, only ${coordinate(p)} can contain ${d}. Place it there.`;
}

const strategyLabels = {
	box_line: "Box-Line Reduction",
	x_wing: "X-Wing",
	xy_wing: "XY-Wing",
	xyz_wing: "XYZ-Wing",
	color_wrap: "Simple Coloring — Color Wrap",
	color_trap: "Simple Coloring — Color Trap",
	unique_rectangle: "Unique Rectangle (Type 1)",
	bug_plus_one: "BUG+1",
};

export function strategyName(technique) {
	if (strategyLabels[technique]) return strategyLabels[technique];
	return technique
		.split("_")
		.map((word) => `${word[0].toUpperCase()}${word.slice(1)}`)
		.join(" ");
}

export function registerSudokuLesson(
	{ readSudokuClues, showSudokuBoard, sudokuExamples, sudokuLevels },
	loadProgram,
) {
	function showLessonBoard(host, clues, level, player) {
		const board = showSudokuBoard(
			host,
			clues,
			clues,
			false,
			level,
			player,
			true,
		);
		board.querySelector("tp-chronometer")?.stop();
		for (const control of board.querySelectorAll(
			"tp-button, tp-icon-button, tp-color, tp-theme, tp-fullscreen",
		)) {
			control.setAttribute("disabled", "");
		}
		return board;
	}

	let runtime;
	function rules() {
		runtime ??= loadProgram("sudoku-steps.pl").catch((error) => {
			runtime = undefined;
			throw error;
		});
		return runtime;
	}
	customElements.define(
		"sudoku-walkthrough",
		class extends HTMLElement {
			connectedCallback() {
				const panel = this.closest("[data-sudoku-walkthrough]");
				const output = panel.querySelector("output");
				const selector = panel.querySelector("#walk-puzzle");
				const controller = new AbortController();
				let revision = 0;
				let summary;
				const reset = async () => {
					const current = ++revision;
					summary?.remove();
					const index = Number(selector.value);
					const clues = readSudokuClues(sudokuExamples[index]);
					const board = showLessonBoard(
						this,
						clues,
						sudokuLevels[index],
						"prolog",
					);
					output.textContent = "Prolog is finding the deductions…";
					try {
						const prolog = await rules();
						if (current !== revision) return;
						const [answer] = await prolog.forEach(
							`once(walkthrough(${JSON.stringify(clues)}, Moves))`,
						);
						if (current !== revision) return;
						if (!answer?.Moves?.length)
							throw new Error("The rules could not complete this puzzle.");
						const moves = answer.Moves;
						const values = [null, ...clues.flat()];
						const candidates = values.map((value, p) =>
							value !== 0
								? []
								: digits.filter(
										(d) =>
											!units.some(
												(unit) =>
													unit.includes(p) && unit.some((q) => values[q] === d),
											),
									),
						);
						const steps = moves.map(
							([technique, Index, Target, Witnesses, Effects]) => {
								const name = strategyName(technique);
								const hint = `${name}. ${explain(technique, { Index, Target, Witnesses, Effects }, candidates)}`;
								const remove = eliminates(technique);
								for (const [p, d] of Effects) {
									if (remove)
										candidates[p] = candidates[p].filter((n) => n !== d);
									else {
										candidates[p] = [];
										for (const unit of units.filter((unit) => unit.includes(p)))
											for (const peer of unit)
												candidates[peer] = candidates[peer].filter(
													(n) => n !== d,
												);
									}
								}
								return {
									move: [technique, remove ? "remove" : "place", Effects],
									hint,
									result: `${name}. ${remove ? "Removed" : "Placed"} ${Effects.map(([p, d]) => `${d} ${remove ? "from" : "at"} ${coordinate(p)}`).join(", ")}.`,
								};
							},
						);
						const table = strategyTable(
							moves.map(([technique]) => strategyName(technique)),
						);
						summary = table;
						this.after(table);
						board.showWalkthrough(steps, (frame) => {
							table.hidden = frame !== steps.length * 2;
						});
						for (const control of board.querySelectorAll(
							".tp-sudoku-menus tp-button,.tp-game-header tp-icon-button,.tp-game-header tp-button,.tp-game-header tp-theme,.tp-game-header tp-color",
						))
							control.setAttribute("disabled", "");
						const fullscreen = document.createElement("tp-fullscreen");
						fullscreen.setAttribute("section", "end");
						fullscreen.setAttribute("anchor", "#walk-workspace");
						board.querySelector(".tp-sudoku-playback").append(fullscreen);
						output.textContent = "";
					} catch (error) {
						if (current === revision) output.textContent = error.message;
					}
				};
				selector.addEventListener("change", reset, {
					signal: controller.signal,
				});
				this.cleanup = () => {
					revision++;
					controller.abort();
					summary?.remove();
				};
				void reset();
			}
			disconnectedCallback() {
				this.cleanup?.();
			}
		},
	);
	customElements.define(
		"sudoku-step-board",
		class extends HTMLElement {
			connectedCallback() {
				const panel = this.closest("[data-sudoku-lesson]");
				const select = panel.querySelector("#step-technique");
				const puzzle = panel.querySelector("#step-puzzle");
				const status = panel.querySelector("output");
				const buttons = [...panel.querySelectorAll("[data-step-action]")];
				let clues;
				let values;
				let candidates;
				let step;
				let stage;
				let revision = 0;

				const marked = new Set();
				const isElimination = () => eliminates(select.value);
				const witnessPositions = () => {
					if (!step) return [];
					if (select.value === "forcing_chains")
						return step.Witnesses.flat().map(([p]) => p);
					if (select.value === "nishio")
						return [...step.Witnesses[0].map(([p]) => p), step.Witnesses[1]];
					return step.Witnesses;
				};
				const controls = () => {
					for (const button of buttons) {
						const action = button.dataset.stepAction;
						button.toggleAttribute(
							"disabled",
							action !== "reset" && action !== stage,
						);
					}
				};
				const draw = () => {
					const board = showLessonBoard(
						this,
						clues,
						select.selectedOptions[0].dataset.level,
						"prolog",
					);
					for (const input of board.querySelectorAll(
						"input[data-row][data-col]",
					)) {
						const p =
							Number(input.dataset.row) * 9 + Number(input.dataset.col) + 1;
						const cell = input.parentElement;
						input.value = values[p] || "";
						input.readOnly = true;
						if (
							!values[p] &&
							(select.value !== "pencil_marks" ||
								marked.has(p) ||
								(stage === "apply" && step.Witnesses.includes(p)))
						) {
							const notes = document.createElement("span");
							notes.className = "tp-sudoku-notes";
							for (const d of digits) {
								const note = document.createElement("span");
								if (candidates[p].includes(d)) note.textContent = d;
								if (
									stage === "apply" &&
									isElimination() &&
									step.Effects.some(([t, digit]) => t === p && digit === d)
								)
									note.className = "step-remove";
								if (
									["color_wrap", "color_trap"].includes(select.value) &&
									step &&
									d === step.Effects[0][1]
								) {
									const [a, b] = step.Witnesses;
									if (a.includes(p)) note.classList.add("color-a");
									if (b.includes(p)) note.classList.add("color-b");
								}
								notes.append(note);
							}
							cell.append(notes);
						}
						if (witnessPositions().includes(p))
							cell.classList.add("step-witness");
						if (stage === "apply" && step.Effects.some(([t]) => t === p))
							cell.classList.add("step-target");
						input.setAttribute(
							"aria-label",
							`${coordinate(p)}: ${values[p] || `candidates ${candidates[p].join(", ")}`}`,
						);
					}
				};
				const prepare = () => {
					revision++;
					step = null;
					stage = "hint";
					status.textContent = values.includes(0)
						? "Look for the selected technique in the grid."
						: "Puzzle solved.";
					if (!values.includes(0)) stage = "done";
					draw();
					controls();
				};
				const reset = () => {
					marked.clear();
					const practicePuzzles = {
						...practiceExamples,
						fish: fishPuzzle,
						wings: wingPuzzle,
						advanced: advancedPuzzle,
						bug: bugPuzzle,
					};
					clues = readSudokuClues(practicePuzzles[puzzle.value]);
					values = [null, ...clues.flat()];
					candidates = values.map((value, p) =>
						value !== 0
							? []
							: digits.filter(
									(d) =>
										!units.some(
											(unit) =>
												unit.includes(p) && unit.some((q) => values[q] === d),
										),
								),
					);
					prepare();
				};
				const hint = async () => {
					revision++;
					const current = revision;
					stage = "loading";
					controls();
					status.textContent = "Looking for a step…";
					try {
						const prolog = await rules();
						if (current !== revision || !this.isConnected) return;
						const state = units.map((unit) =>
							unit
								.filter(
									(p) =>
										!values[p] &&
										(select.value !== "pencil_marks" || !marked.has(p)),
								)
								.map((p) => [p, candidates[p]]),
						);
						const [answer] = await prolog.forEach(
							`once(next_step(${select.value},${JSON.stringify(state)},Index,Target,Witnesses,Effects))`,
						);
						if (current !== revision || !this.isConnected) return;
						step = answer;
						if (!step) {
							stage = "done";
							status.textContent =
								select.value === "pencil_marks"
									? "Every empty cell has pencil marks. Choose a deduction to continue."
									: "No further step with this technique. Choose another technique or reset.";
						} else {
							stage = "deduction";
							const multiLine = Array.isArray(step.Index);
							const isWing = ["xy_wing", "xyz_wing"].includes(select.value);
							if (select.value === "bug_plus_one") {
								status.textContent = `Inspect the only cell with three candidates: ${coordinate(step.Witnesses[0])}.`;
							} else if (select.value === "unique_rectangle") {
								status.textContent = `Compare the candidates in the four corners: ${step.Witnesses.map(coordinate).join(", ")}.`;
							} else if (
								select.value === "forcing_chains" ||
								select.value === "nishio"
							) {
								status.textContent = `Investigate the candidates at ${coordinate(step.Witnesses[0][0][0])} and follow the resulting singles.`;
							} else if (select.value === "pencil_marks") {
								status.textContent = `Inspect the remaining candidates at ${coordinate(step.Witnesses[0])}.`;
							} else if (step.Index === "coloring") {
								const [a, b] = step.Witnesses.map((group) =>
									group.map(coordinate).join(", "),
								);
								status.textContent = `Follow the strong links for ${step.Effects[0][1]}. Group A (solid): ${a}. Group B (dashed): ${b}.`;
							} else if (isWing) {
								const [pivot, left, right] = step.Witnesses.map(coordinate);
								status.textContent = `Inspect the pivot at ${pivot} and its wings at ${left} and ${right}.`;
							} else {
								const baseNames = multiLine
									? step.Index.map(unitName).join(", ")
									: unitName(step.Index);
								status.textContent = `Inspect ${step.Witnesses.map(coordinate).join(" and ")} in ${baseNames}.`;
							}
							let context;
							if (step.Index === "coloring" || step.Index === "bug") {
								context = `${step.Index}(${JSON.stringify(state)})`;
							} else if (step.Index === "notes") {
								context = `notes(${JSON.stringify(state.slice(0, 9).flat())})`;
							} else if (step.Index === "board") {
								context = `board(${JSON.stringify(state.slice(0, 9).flat())})`;
							} else if (multiLine) {
								const axis = step.Index[0] <= 9 ? 0 : 1;
								const lines = state.slice(axis * 9, axis * 9 + 9);
								context = `fish(${axis},${JSON.stringify(lines)},${JSON.stringify(step.Index)},${JSON.stringify(step.Target)})`;
							} else {
								const source = JSON.stringify(state[step.Index - 1]);
								context =
									step.Index === step.Target
										? source
										: `linked(${source},${JSON.stringify(state[step.Target - 1])})`;
							}
							const query = `once(unit_step(${select.value},${context},Witnesses,Effects)).`;
							panel.querySelector("tp-prolog").setAttribute("query", query);
							draw();
						}
					} catch (error) {
						if (current !== revision || !this.isConnected) return;
						stage = "hint";
						status.textContent = error.message;
					}
					controls();
				};
				const apply = () => {
					for (const [p, d] of step.Effects) {
						if (select.value === "pencil_marks") marked.add(p);
						else if (isElimination())
							candidates[p] = candidates[p].filter((n) => n !== d);
						else {
							values[p] = d;
							candidates[p] = [];
							for (const unit of units.filter((unit) => unit.includes(p))) {
								for (const peer of unit)
									candidates[peer] = candidates[peer].filter((n) => n !== d);
							}
						}
					}
					prepare();
					if (stage !== "done")
						status.textContent =
							"Step applied. Look for another step or change technique.";
				};
				this.listeners?.abort();
				this.listeners = new AbortController();
				const options = { signal: this.listeners.signal };
				const describeTechnique = () => {
					panel.querySelector("#step-description").textContent =
						select.selectedOptions[0].dataset.description;
				};
				describeTechnique();
				puzzle.addEventListener("change", reset, options);
				select.addEventListener(
					"change",
					() => {
						describeTechnique();
						prepare();
					},
					options,
				);
				panel.addEventListener(
					"click",
					(event) => {
						const action =
							event.target.closest("[data-step-action]")?.dataset.stepAction;
						if (action === "reset") reset();
						else if (action && action === stage) {
							if (action === "hint") void hint();
							if (action === "deduction") {
								stage = "apply";
								status.textContent = explain(select.value, step, candidates);
								draw();
								controls();
							}
							if (action === "apply") apply();
						}
					},
					options,
				);
				reset();
			}
			disconnectedCallback() {
				this.listeners?.abort();
			}
		},
	);
}
