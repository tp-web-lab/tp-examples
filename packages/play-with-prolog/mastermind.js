const palette = ["red", "blue", "green", "yellow", "orange", "purple"];

export function registerMastermind(loadProgram, componentUrl) {
	let ready;
	let pending = Promise.resolve();
	function query(goal) {
		const result = pending.then(async () => {
			ready ??= loadProgram().catch((error) => {
				ready = undefined;
				throw error;
			});
			const [answer] = await (await ready).forEach(goal);
			if (!answer) throw new Error("No code fits the feedback.");
			return answer;
		});
		pending = result.catch(() => {});
		return result;
	}

	customElements.define(
		"mastermind-turns",
		class extends HTMLElement {
			connectedCallback() {
				const panel = this.closest("[data-mastermind]");
				const editor = panel.querySelector("tp-textfield");
				const output = panel.querySelector("output");
				const buttons = [...panel.querySelectorAll("[data-turn]")];
				const controller = new AbortController();
				this.controller = controller;
				let board = panel.querySelector("tp-mastermind");
				const sizeSelect = panel.querySelector("[data-size]");
				const initialSecret = board.getAttribute("solution").split(" ");
				let size = initialSecret.length;
				const human = panel.dataset.mastermind === "human";
				const history = [];
				let busy = true;
				let valid = true;

				function sync() {
					const finished = history.at(-1)?.[1] === size || history.length >= 8;
					for (const button of buttons) {
						const action = button.dataset.turn;
						button.toggleAttribute(
							"disabled",
							busy ||
								!valid ||
								(action === "next" && finished) ||
								(action === "back" && !history.length),
						);
					}
					sizeSelect.disabled = busy;
					if (editor) editor.readOnly = busy;
				}
				function reset(secret) {
					const fresh = document.createElement("tp-mastermind");
					fresh.setAttribute("attempts", "8");
					fresh.setAttribute("solution", secret.join(" "));
					fresh.inert = !human;
					board.replaceWith(fresh);
					board = fresh;
					history.length = 0;
					output.textContent = "";
				}
				function readSecret() {
					const secret = editor.value
						.trim()
						.toLowerCase()
						.split(/[\s,]+/);
					valid =
						secret.length === size && secret.every((c) => palette.includes(c));
					if (valid) reset(secret);
					else {
						board.hidden = true;
						output.textContent = `Enter ${size} colors from the palette.`;
					}
					sync();
				}
				function describe() {
					const last = history.at(-1);
					if (!last) return "";
					const [guess, exact, misplaced] = last;
					const score = `Turn ${history.length}: ${guess.map((n) => palette[n - 1]).join(" ")}. ${exact} exact, ${misplaced} misplaced.`;
					if (exact === size) return `${score} Code found.`;
					return history.length === 8 ? `${score} No attempts left.` : score;
				}
				async function run(action) {
					if (busy || !valid) return;
					busy = true;
					sync();
					try {
						if (action === "random") {
							const { S } = await query(`once(new_code(${size},S))`);
							if (!controller.signal.aborted) {
								const secret = S.map((n) => palette[n - 1]);
								if (editor) editor.value = secret.join(" ");
								reset(secret);
							}
						} else if (action === "reset") {
							reset(board.getAttribute("solution").split(" "));
						} else if (action === "back") {
							board.undo();
							history.pop();
							output.textContent = describe();
						} else {
							const { Guess, Count } = await query(
								`next_guess(${size},${JSON.stringify(history)},Guess,Count)`,
							);
							if (controller.signal.aborted) return;
							const { exact, misplaced } = board.submitGuess(
								Guess.map((n) => palette[n - 1]),
							);
							history.push([Guess, exact, misplaced]);
							output.textContent = `${describe()} Compatible codes before this turn: ${Count}.`;
						}
					} catch (error) {
						if (!controller.signal.aborted) output.textContent = error.message;
					} finally {
						busy = false;
						if (!controller.signal.aborted) sync();
					}
				}
				sizeSelect.addEventListener(
					"change",
					() => {
						const chosen = Number(sizeSelect.value);
						if (![4, 5, 6].includes(chosen)) return;
						size = chosen;
						const secret = [
							...initialSecret,
							...palette.slice(initialSecret.length, size),
						];
						valid = true;
						reset(secret);
						if (editor) editor.value = secret.join(" ");
						sync();
					},
					{ signal: controller.signal },
				);
				panel.addEventListener(
					"click",
					(event) => {
						const button = event.target.closest("[data-turn]");
						if (buttons.includes(button) && !button.hasAttribute("disabled"))
							void run(button.dataset.turn);
					},
					{ signal: controller.signal },
				);
				sync();
				board.inert = !human;
				import(/* @vite-ignore */ componentUrl.href)
					.then(() => {
						if (controller.signal.aborted) return;
						busy = false;
						if (editor) {
							editor.value = board.getAttribute("solution");
							editor.addEventListener("input", readSecret, {
								signal: controller.signal,
							});
						}
						sync();
					})
					.catch((error) => {
						if (!controller.signal.aborted) output.textContent = error.message;
					});
			}
			disconnectedCallback() {
				this.controller?.abort();
			}
		},
	);
}
