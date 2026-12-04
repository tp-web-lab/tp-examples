export function strategyTable(strategies) {
	const counts = new Map();
	for (const technique of strategies) {
		counts.set(technique, (counts.get(technique) ?? 0) + 1);
	}
	const table = document.createElement("table");
	table.createCaption().textContent = "Strategies used";
	const header = table.createTHead().insertRow();
	for (const label of ["Strategy", "Times used"]) {
		const th = document.createElement("th");
		th.scope = "col";
		th.textContent = label;
		header.append(th);
	}
	const body = table.createTBody();
	for (const [technique, count] of counts) {
		const row = body.insertRow();
		row.insertCell().textContent = technique;
		row.insertCell().textContent = String(count);
	}
	const total = table.createTFoot().insertRow();
	total.insertCell().textContent = "Total";
	total.insertCell().textContent = String(strategies.length);
	return table;
}
