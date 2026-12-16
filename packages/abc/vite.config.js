import { documentArchive } from "@tp/tp-components/document-archive";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { viteStaticCopy } from "vite-plugin-static-copy";

export default defineConfig(({ isPreview }) => {
	const runtime = fileURLToPath(
		new URL(
			"./node_modules/@tp/tp-components/dist/components/abc-music-viewer/abc-music-viewer.js",
			import.meta.url,
		),
	);
	if (!isPreview && !existsSync(runtime))
		throw new Error(
			"Build tp-components with tp-abc-music-viewer and run pnpm install first.",
		);
	const port = Number(process.env.PORT ?? 4392);
	const open = process.env.OPEN_BROWSER !== "0";
	return {
		base: "./",
		appType: "mpa",
		server: { host: "localhost", port, open },
		preview: { host: "localhost", port, open },
		plugins: !isPreview
			? [
					documentArchive(),
					viteStaticCopy({
						targets: [
							{
								src: "node_modules/@tp/tp-components/dist/**/*",
								dest: "@tp/tp-components",
								rename: { stripBase: 4 },
							},
						],
					}),
				]
			: [],
	};
});
