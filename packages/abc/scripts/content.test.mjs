import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import abcjs from "abcjs";
import { readBook } from "../book.js";

const source = readFileSync(
	new URL("../public/miniatures.abc", import.meta.url),
	"utf8",
);
const tunes = readBook(source);
test("30 distinct pieces in five groups", () => {
	assert.equal(new abcjs.TuneBook(source).tunes.length, 30);
	assert.equal(new Set(tunes.map((t) => t.title)).size, 30);
	assert.deepEqual(
		tunes.map((t) => +t.id),
		Array.from({ length: 30 }, (_, i) => i + 1),
	);
	assert.deepEqual(
		Object.values(Object.groupBy(tunes, (t) => t.style)).map((g) => g.length),
		[6, 6, 6, 6, 6],
	);
});
for (const t of tunes)
	test(t.title, () => {
		const [score] = abcjs.parseOnly(t.source);
		assert.ok(!score.warnings?.length, JSON.stringify(score.warnings));
		let duration = 0,
			bars = 0;
		const [n, d] = t.meter.split("/").map(Number);
		for (const line of score.lines)
			for (const item of line.staff?.[0].voices[0] ?? []) {
				if (item.el_type === "note") duration += item.duration;
				if (item.el_type === "bar" && duration) {
					assert.equal(duration, n / d);
					duration = 0;
					bars++;
				}
			}
		assert.equal(duration, 0);
		assert.equal(bars, t.style === "Blues" ? 12 : 8);
	});

for (const [collection, count] of [
	["classiques", 6],
	["valses", 30],
	["irlande", 30],
	["berceuses", 30],
]) {
	test(`${collection} contains ${count} playable tunes`, () => {
		const source = readFileSync(
			new URL(`../public/${collection}.abc`, import.meta.url),
			"utf8",
		);
		const entries = readBook(source);
		assert.equal(entries.length, count);
		assert.equal(new Set(entries.map((t) => t.id)).size, count);
		for (const entry of entries) {
			const [score] = abcjs.parseOnly(entry.source);
			assert.ok(
				entry.title && score.lines.some((line) => line.staff),
				entry.title,
			);
			assert.equal(score.warnings?.length ?? 0, 0, entry.title);
		}
	});
}
