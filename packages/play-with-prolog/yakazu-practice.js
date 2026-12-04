export function setupYakazuPractice(
	host,
	panel,
	ask,
	render,
	format,
	getTools,
	signal,
) {
	const puzzle = panel.querySelector("#yakazu-practice-puzzle");
	const technique = panel.querySelector("#yakazu-rule");
	const description = panel.querySelector("#yakazu-technique-description");
	const output = panel.querySelector("output");
	const buttons = panel.querySelectorAll("[data-lab-action]");
	const program = () => document.getElementById("yakazu-practice-program");
	let clues, values, solution, candidates, move, effects, next, stage;
	let revision = 0;
	const setStage = (value, message) => {
		stage = value;
		output.textContent = message;
		for (const button of buttons)
			button.toggleAttribute(
				"disabled",
				button.dataset.labAction !== "reset" &&
					button.dataset.labAction !== stage,
			);
	};
	const draw = () => {
		host.setAttribute("data-yakazu-frame", "");
		render(
			host,
			"yakazu",
			values,
			solution,
			false,
			undefined,
			false,
			technique.selectedOptions[0].dataset.level,
		);
		getTools().paintYakazuFrame(
			host,
			clues,
			{ Initial: candidates, Frames: [] },
			0,
		);
		if (!move) return;
		const [, witnesses, action] = move;
		const cells = host.querySelectorAll(".tp-yakazu-cell:not(.black)");
		for (const i of witnesses) cells[i].classList.add("step-witness");
		if (stage === "apply")
			for (const [target, digit] of effects) {
				cells[target].classList.add("step-target");
				if (action === "remove")
					cells[target]
						.querySelector(`.tp-yakazu-notes > :nth-child(${digit})`)
						?.classList.add("step-remove");
			}
	};
	const prepare = (message) => {
		move = undefined;
		description.textContent = technique.selectedOptions[0].dataset.description;
		if (!values) return;
		const solved = !values.includes(0);
		setStage(solved ? "done" : "hint", solved ? "Puzzle solved." : message);
		draw();
	};
	const reset = async () => {
		const current = ++revision;
		values = undefined;
		host.replaceChildren();
		setStage("loading", "Loading the practice puzzle…");
		const result = await ask(
			"atom_string(Kind,Choice),practice_start(Kind,P,Initial),reference_solution(S)",
			{ Choice: puzzle.value },
		);
		if (signal.aborted || revision !== current) return;
		clues = result.P;
		values = [...clues];
		solution = result.S;
		candidates = result.Initial;
		prepare("Look for the selected technique in the grid.");
	};
	const hint = async () => {
		const current = ++revision;
		setStage("loading", "Looking for a step…");
		const t = technique.value;
		const goal = `practice_deduction(${t},${JSON.stringify(values)},${JSON.stringify(candidates)},Context,Witnesses,Effects,Action,Next),term_to_atom(Context,Text)`;
		const result = await ask(`(${goal} -> true ; Effects=[])`);
		if (signal.aborted || revision !== current) return;
		if (!result.Effects.length) {
			setStage(
				"done",
				"No further step with this technique. Choose another technique or reset.",
			);
			return;
		}
		program()?.setAttribute(
			"query",
			`once(unit_step(${t},${result.Text},Witnesses,Effects)).`,
		);
		effects = result.Effects;
		const support =
			t === "hidden_single"
				? JSON.parse(result.Text).map(([p]) => p)
				: result.Witnesses;
		move = [
			t === "naked_single" ? "single" : t,
			support,
			result.Action,
			...effects[0],
		];
		next = result.Next;
		const labels = format.labels(values);
		setStage(
			"deduction",
			`Inspect the candidates in ${move[1].map((i) => labels[i]).join(", ")}.`,
		);
		draw();
	};
	const run = async (action) => {
		try {
			if (action === "reset") await reset();
			else if (action !== stage) return;
			else if (action === "hint") await hint();
			else if (action === "deduction") {
				setStage(
					"apply",
					getTools().describeYakazuMove(move, format.labels(values)) +
						(effects.length > 1
							? ` Also remove ${effects
									.slice(1)
									.map(([p, d]) => `${d} from ${format.labels(values)[p]}`)
									.join(", ")}.`
							: ""),
				);
				draw();
			} else if (action === "apply") {
				if (move[2] === "place") for (const [p, d] of effects) values[p] = d;
				candidates = next;
				prepare("Step applied. Look for another step or change technique.");
			}
		} catch (error) {
			if (!signal.aborted) setStage(values ? "hint" : "done", error.message);
		}
	};
	puzzle.addEventListener("change", () => void run("reset"), { signal });
	technique.addEventListener(
		"change",
		() => {
			if (values) revision++;
			prepare("Look for the selected technique in the grid.");
		},
		{ signal },
	);
	panel.addEventListener(
		"click",
		(event) => {
			const button = event.target.closest("[data-lab-action]");
			if (button && !button.hasAttribute("disabled"))
				void run(button.dataset.labAction);
		},
		{ signal },
	);
	void run("reset");
}
