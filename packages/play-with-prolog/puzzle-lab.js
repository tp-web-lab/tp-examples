import { formats } from "./puzzle-formats.js";
import { strategyTable } from "./strategy-table.js";
import { setupYakazuPractice } from "./yakazu-practice.js";

function renderBoard(
	host,
	game,
	puzzle,
	solution,
	reveal,
	given,
	nativePlayback = false,
	level,
) {
	const board = document.createElement(`tp-${game}`);
	if (level) board.setAttribute("level", level);
	if (game === "yakazu" && host.closest('[data-mode="solve"]'))
		board.setAttribute("player-disabled", "");
	if (nativePlayback) board.setAttribute("player", "prolog");
	else if (game === "yakazu" && host.hasAttribute("data-yakazu-frame")) {
		board.setAttribute("player", "prolog");
		board.setAttribute("playback-disabled", "");
	}
	formats[game].board(board, puzzle, solution, given);
	host.replaceChildren(board);
	if (reveal) board.revealSolution();
	if (nativePlayback) {
		for (const control of board.querySelectorAll(".tp-yakazu-menus tp-button"))
			control.setAttribute("disabled", "");
		return;
	}
	if (
		host.closest('[data-mode="walk"]') ||
		host.hasAttribute("data-yakazu-frame")
	) {
		for (const control of board.querySelectorAll(
			"tp-icon-button, tp-button, tp-theme, tp-fullscreen, tp-color",
		)) {
			control.setAttribute("disabled", "");
		}
		board.inert = true;
	}
}

function optionTable(format, puzzle, options) {
	const table = document.createElement("table");
	const head = table.createTHead().insertRow();
	for (const title of ["Positions", "Possible values"]) {
		const th = document.createElement("th");
		th.textContent = title;
		head.append(th);
	}
	const labels = format.labels(puzzle);
	const groups = new Map();
	for (const [i, values] of options.entries()) {
		const key = values.map(format.display ?? String).join(", ");
		if (!groups.has(key)) groups.set(key, []);
		groups.get(key).push(labels[i]);
	}
	const body = table.createTBody();
	for (const [key, names] of groups) {
		const row = body.insertRow();
		row.insertCell().textContent = names.join(", ");
		row.insertCell().textContent = key;
	}
	return table;
}

export function registerPuzzleLabs(loadProgram, runtimeUrl) {
	const sessions = new Map();
	let support;
	let yakazu;
	function session(game) {
		if (!sessions.has(game)) {
			support ??= fetch(new URL("./docs/prolog/puzzle-lab.pl", document.baseURI))
				.then((response) => {
					if (!response.ok)
						throw new Error("Could not load the puzzle evaluation rules.");
					return response.text();
				})
				.catch((error) => {
					support = undefined;
					throw error;
				});
			const ready = Promise.all([
				loadProgram(
					`${game}.pl`,
					game,
					game === "yakazu" ? ["yakazu-steps.pl"] : [],
				),
				support,
				import(
					/* @vite-ignore */ new URL(`../${game}/${game}.js`, runtimeUrl).href
				),
			])
				.then(async ([prolog, source, component]) => {
					if (game === "yakazu") yakazu = component;
					await prolog.load_string(source, "/puzzle-lab.pl");
					return prolog;
				})
				.catch((error) => {
					sessions.delete(game);
					throw error;
				});
			sessions.set(game, { ready, pending: Promise.resolve() });
		}
		return sessions.get(game);
	}
	function query(game, goal, bindings = {}) {
		const state = session(game);
		const task = state.pending.then(async () => {
			const prolog = await state.ready;
			const [answer] = await prolog.forEach(
				`call_with_inference_limit(once((${goal})), 10000000, Budget)`,
				bindings,
			);
			if (answer?.Budget === "inference_limit_exceeded")
				throw new Error(
					"This puzzle exceeds the search budget. Try a smaller example.",
				);
			if (!answer) throw new Error("No matching example was found.");
			return answer;
		});
		state.pending = task.then(
			() => {},
			() => {},
		);
		return task;
	}

	customElements.define(
		"prolog-puzzle-lab",
		class extends HTMLElement {
			connectedCallback() {
				const panel = this.closest("[data-puzzle-game]");
				const game = panel.dataset.puzzleGame,
					mode = panel.dataset.mode,
					format = formats[game];
				const output = panel.querySelector("output"),
					editor = panel.querySelector("tp-textfield"),
					select = panel.querySelector("select:not([data-addition])");
				const addition = panel.querySelector("[data-addition]");
				const buttons = [...panel.querySelectorAll("[data-lab-action]")];
				const speed = panel.querySelector("input[type=range]");
				const rates = [0.8, 1, 2, 4, 8, 16];
				const controller = new AbortController();
				this.controller = controller;
				const events = { signal: controller.signal };
				if (game === "yakazu" && mode === "walk") {
					this.addEventListener(
						"tp-yakazu-playback-frame",
						({ detail }) => {
							this.querySelector(":scope > table")?.remove();
							if (detail.solved)
								this.append(
									strategyTable(
										detail.techniques.map(
											(key) => yakazu.yakazuTechniques[key],
										),
									),
								);
						},
						events,
					);
				}
				let busy = false,
					frame = 0,
					timer,
					playing = false,
					puzzle,
					solution,
					rejectedChoice;
				const frames = new Map();
				if (game === "yakazu" && mode === "practice") {
					setupYakazuPractice(
						this,
						panel,
						(goal, bindings) => query(game, goal, bindings),
						renderBoard,
						format,
						() => yakazu,
						controller.signal,
					);
					return;
				}
				const lastFrame = () => format.stages.length;
				const alive = () => !controller.signal.aborted;
				const sync = () => {
					for (const b of buttons) {
						const a = b.dataset.labAction;
						const atEnd = frame === lastFrame();
						b.toggleAttribute(
							"disabled",
							busy ||
								(a === "previous" && frame === 0) ||
								(["play", "next"].includes(a) && (atEnd || playing)) ||
								(a === "pause" && !playing),
						);
					}
					if (editor) editor.readOnly = busy;
					if (select) select.disabled = busy;
					if (addition) addition.disabled = busy;
				};
				const stop = () => {
					clearTimeout(timer);
					playing = false;
				};
				controller.signal.addEventListener("abort", stop);
				const ask = (goal, bindings) => query(game, goal, bindings);
				const askExample = (goal) =>
					addition
						? ask(`atom_string(Kind,Choice),preset(Kind,P)${goal}`, {
								Choice: addition.value,
							})
						: ask(`example(P)${goal}`);

				async function lesson() {
					if (!puzzle) {
						const a =
							game === "yakazu"
								? await ask("generate(standard,P,S)")
								: await askExample(", solve(P,S)");
						puzzle = a.P;
						solution = a.S;
					}
				}
				const drawFrame = async () => {
					await lesson();
					if (!alive()) return;
					if (!frame) {
						renderBoard(this, game, puzzle, solution, false);
						output.textContent =
							"Starting puzzle. Choose Next or Play to apply the first constraint.";
					} else {
						if (!frames.has(frame))
							frames.set(
								frame,
								addition
									? await askExample(`, preset_stage(P,${frame},Count,Options)`)
									: await ask(`stage_result(${frame},Count,Options)`),
							);
						if (!alive()) return;
						const { Count, Options } = frames.get(frame);
						this.replaceChildren(optionTable(format, puzzle, Options));
						output.textContent = `Step ${frame} of ${format.stages.length}. ${format.stages[frame - 1]} ${Count} possible ${Count === 1 ? "solution" : "solutions"}.`;
						if (frame === format.stages.length) {
							stop();
							const result = document.createElement("div");
							this.append(result);
							renderBoard(result, game, puzzle, solution, true);
						}
					}
				};
				const assignment = (values) =>
					format
						.labels(puzzle)
						.map(
							(label, i) => `${label}=${(format.display ?? String)(values[i])}`,
						)
						.join(", ");
				const exercise = async () => {
					await lesson();
					const index = select.selectedIndex + 2;
					const { Trial } = addition
						? await askExample(`, rejected(P,${index},Trial)`)
						: await ask(`rejected(${index},Trial)`);
					if (!alive()) return;
					rejectedChoice = Math.random() < 0.5 ? "A" : "B";
					const ol = document.createElement("ol");
					ol.type = "A";
					for (const label of ["A", "B"]) {
						const li = document.createElement("li");
						li.textContent = assignment(
							label === rejectedChoice ? Trial : solution,
						);
						ol.append(li);
					}
					this.replaceChildren(ol);
					output.textContent = `${format.stages[index - 1]} Which assignment does this rule exclude?`;
				};
				const schedule = () => {
					clearTimeout(timer);
					timer = setTimeout(
						() => void run("advance"),
						1700 / rates[speed.valueAsNumber],
					);
				};
				const yakazuSolve = game === "yakazu" && mode === "solve";
				const previewYakazu = () => {
					format.parse(editor.value);
					const board = document.createElement("tp-yakazu");
					board.dataset.yakazuPuzzle = editor.value
						.trim()
						.replace(/[1-9]/g, "$&!");
					board.setAttribute(
						"level",
						(yakazuSolve && select.value) || "unrated",
					);
					board.setAttribute("player", "prolog");
					board.setAttribute("player-disabled", "");
					board.setAttribute("playback-disabled", "");
					this.replaceChildren(board);
					board
						.querySelector(".tp-yakazu-menus tp-button")
						?.setAttribute("disabled", "");
					return board;
				};
				const run = async (action) => {
					if (busy) return;
					busy = true;
					sync();
					try {
						if (game === "yakazu" && mode === "play" && action === "generate") {
							await session(game).ready;
							if (!alive()) return;
							const board = document.createElement("tp-yakazu");
							board.setAttribute("player-disabled", "");
							output.textContent = "Generating a puzzle…";
							await board.create(select.value || "any");
							if (!alive()) return;
							this.replaceChildren(board);
							output.textContent = "Your puzzle is ready.";
						} else if (yakazuSolve && action === "example") {
							const { P } = select.value
								? await ask("atom_string(Level,Choice),example(Level,P)", {
										Choice: select.value,
									})
								: await askExample("");
							if (!alive()) return;
							editor.value = format.format(
								select.value || !editor.value ? P : P.map(() => 0),
							);
							previewYakazu();
							output.textContent = "";
						} else if (game === "yakazu" && mode === "walk") {
							const { P, S } = await ask("generate(extra,P,S)");
							if (alive())
								renderBoard(this, game, P, S, false, undefined, true);
						} else if (
							game === "yakazu" &&
							(action === "solve" || action === "evaluate")
						) {
							const board = previewYakazu();
							output.textContent = "Checking solutions…";
							const result = await board.evaluate();
							if (!alive()) return;
							if (!result.solutionCount) {
								output.textContent = "No solution fits these clues.";
							} else if (action === "solve") {
								board.removeAttribute("playback-disabled");
								await board.solve(true);
								if (!alive()) return;
								board
									.querySelector(".tp-yakazu-menus tp-button")
									?.setAttribute("disabled", "");
								output.textContent =
									result.solutionCount === 2
										? "Several solutions fit. Playback shows one completion."
										: "Unique solution. Use the playback controls to follow the steps.";
							} else if (result.solutionCount === 1) {
								renderBoard(
									this,
									game,
									format.parse(editor.value),
									result.solution.flat().filter((d) => d !== null),
									false,
									undefined,
									false,
									result.level,
								);
								const rating = result.level
									? `Estimated difficulty: ${result.level}.`
									: `Deduction leaves ${result.remaining} cells open.`;
								output.textContent = `These clues determine one solution. ${rating} ${result.steps.length} logical steps.`;
							} else {
								output.textContent = "At least two solutions fit these clues.";
							}
						} else if (mode === "walk") {
							if (action === "play") playing = true;
							else if (action !== "advance") stop();
							if (["next", "play", "advance"].includes(action))
								frame = Math.min(frame + 1, lastFrame());
							if (action === "previous") frame = Math.max(frame - 1, 0);
							if (action === "restart") frame = 0;
							await drawFrame();
							if (playing && alive()) schedule();
						} else if (mode === "practice") {
							if (action === "exercise" || !rejectedChoice) await exercise();
							else
								output.textContent =
									action === rejectedChoice
										? `Correct. ${format.stages[select.selectedIndex + 1]}`
										: "This assignment still satisfies the rule. Try the other one.";
						} else if (
							action === "example" ||
							(addition && mode === "design" && action === "generate")
						) {
							const { P } = await askExample("");
							if (alive()) {
								editor.value = format.format(P);
								this.replaceChildren();
								output.textContent = "";
							}
						} else if (action === "generate") {
							const { P, S, Given } = addition
								? await ask(
										"atom_string(Kind,Choice),play_preset(Kind,P,S,Given)",
										{ Choice: addition.value },
									)
								: await ask("atom_string(Kind,Choice),generate(Kind,P,S)", {
										Choice: select.value,
									});
							if (!alive()) return;
							if (editor) editor.value = format.format(P);
							renderBoard(this, game, P, S, false, Given?.map(String));
							output.textContent =
								game === "yakazu" && select.value === "standard"
									? "The component example is ready. Four completions fit its nine clues. Help uses the published solution."
									: "A new puzzle with a unique solution is ready.";
						} else {
							const P = format.parse(editor.value);
							// Only validated arrays of numbers or uppercase letter words are serialized.
							const { Count, First } = await ask(
								`evaluate(${JSON.stringify(P)},Count,First)`,
							);
							if (!alive()) return;
							const showAlternative =
								action === "solve" && (addition || game === "yakazu");
							if (Count === 1 || (showAlternative && Count > 0))
								renderBoard(this, game, P, First, action === "solve");
							else this.replaceChildren();
							output.textContent = [
								"No solution fits these clues.",
								"These clues determine one solution.",
								showAlternative
									? "Several solutions fit. One is shown."
									: "At least two solutions fit these clues.",
							][Count];
						}
					} catch (error) {
						stop();

						if (alive()) {
							this.replaceChildren();
							output.textContent = error.message;
						}
					} finally {
						busy = false;
						if (alive()) sync();
					}
				};
				panel.addEventListener(
					"click",
					(event) => {
						const b = event.target.closest("[data-lab-action]");
						if (buttons.includes(b) && !b.hasAttribute("disabled"))
							void run(b.dataset.labAction);
					},
					events,
				);
				if (yakazuSolve)
					select.addEventListener("change", () => void run("example"), events);
				editor?.addEventListener(
					"input",
					() => {
						if (yakazuSolve) {
							select.value = "";
							try {
								previewYakazu();
								output.textContent = "";
							} catch (error) {
								this.replaceChildren();
								output.textContent = error.message;
							}
							return;
						}
						this.replaceChildren();
						output.textContent = "";
					},
					events,
				);
				speed?.addEventListener(
					"input",
					() => {
						const text = `${rates[speed.valueAsNumber]}×`;
						panel.querySelector("[data-rate]").textContent = text;
						speed.setAttribute("aria-valuetext", text);
						if (playing && !busy) schedule();
					},
					events,
				);
				addition?.addEventListener(
					"change",
					() => {
						stop();
						frames.clear();
						puzzle = undefined;
						rejectedChoice = undefined;
						const action = {
							walk: "restart",
							practice: "exercise",
							play: "generate",
							solve: "example",
							design: "example",
						}[mode];
						void run(action);
					},
					events,
				);
				if (mode === "practice") {
					select.addEventListener("change", () => void run("exercise"), events);
					void run("exercise");
				} else if (mode === "walk") void run("restart");
				else if (editor && !editor.value) void run("example");
				else sync();
			}
			disconnectedCallback() {
				this.controller?.abort();
			}
		},
	);
}
