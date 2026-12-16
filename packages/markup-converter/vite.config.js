import { documentArchive } from "@tp/tp-components/document-archive";
import { existsSync, readdirSync } from "node:fs";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { numberChapter } from "./number-chapter.js";
import { defineConfig } from "vite";
import { viteStaticCopy } from "vite-plugin-static-copy";

const runtime = fileURLToPath(
	new URL("./node_modules/@tp/tp-components/dist/", import.meta.url),
);

const book = fileURLToPath(new URL("../../../tp-books/packages/optique-geometrique/public/docs/", import.meta.url));
const destination = fileURLToPath(new URL("./public/docs/optique/", import.meta.url));
function chapterFiles() {
	const select = (dir, pattern) => readdirSync(book + "/" + dir, { withFileTypes: true })
		.filter(entry => entry.isFile() && pattern.test(entry.name))
		.map(entry => dir + "/" + entry.name);
	return [
		"book.css",
		"lois.html",
		...select("data/lois", /^[^.].*\./),
		...select("data/lois/tikz", /\.svg$/),
		...select("figures", /^lois-de-descartes-/),
		"figures/principe-de-fermat-fermat_stationnaire.svg",
	];
}

// Keep the book as the only editable source for the chapter.
async function prepareChapter() {
	await Promise.all(chapterFiles().map(async path => {
		const output = join(destination, path);
		await mkdir(dirname(output), { recursive: true });
		await copyFile(join(book, path), output);
	}));
	const html = await readFile(join(book, "lois.html"), "utf8");
	const numbered = await numberChapter(html, join(book, "../../index.html"), runtime);
	await writeFile(join(destination, "lois-numbered.html"), numbered);
}

export default defineConfig(async ({ isPreview, command }) => {
	if (!isPreview && !existsSync(`${runtime}/tp-loader.js`)) {
		throw new Error(
			"Build tp-components and run pnpm install before starting this example.",
		);
	}
	if (!isPreview) await prepareChapter();
	const port = Number(process.env.PORT ?? 4326);
	const open = process.env.OPEN_BROWSER !== "0";
	return {
		// Missing documents must return 404 instead of the application shell.
		appType: "mpa",
		base: "./",
		server: { host: "127.0.0.1", port, open },
		preview: { host: "127.0.0.1", port, open },
		plugins: isPreview
			? []
			: [
					documentArchive({ extraFiles: command === "serve" ? ["preview.js"] : [] }),
					viteStaticCopy({
						targets: [
							{
								src: "node_modules/@tp/tp-components/dist/**/*",
								dest: "@tp/tp-components",
								rename: { stripBase: 4 },
							},
						],
					}),
				],
	};
});
