import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { __unstable__loadDesignSystem as loadDesignSystem } from "tailwindcss";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));

function svelteFiles(dir: string): string[] {
	return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
		e.isDirectory() ? svelteFiles(join(dir, e.name)) : e.name.endsWith(".svelte") ? [join(dir, e.name)] : [],
	);
}

/** Every class a `<style>` block selects on, by file. */
export function styledClasses(source: string): string[] {
	const style = [...source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
	return [...new Set([...style.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]))];
}

/** Tailwind's own utility names, bare or with a value, from the installed version and its default theme. */
async function utilityNames(): Promise<Set<string>> {
	const theme = readFileSync(createRequire(import.meta.url).resolve("tailwindcss/theme.css"), "utf8");
	const ds = await loadDesignSystem(`${theme}\n@tailwind utilities;`);
	return new Set(ds.getClassList().map(([name]) => name));
}

describe("a child's scoped class never shares a name with a Tailwind utility", () => {
	it("catches a planted clash", async () => {
		const names = await utilityNames();
		expect(styledClasses("<style>.outline { color: red }</style>").filter((c) => names.has(c))).toEqual(["outline"]);
	});

	it("finds none in the child's components", async () => {
		const names = await utilityNames();
		const clashes = svelteFiles(here).flatMap((file) =>
			styledClasses(readFileSync(file, "utf8"))
				.filter((c) => names.has(c))
				.map((c) => `${file.slice(here.length + 1)}: .${c}`),
		);
		expect(clashes).toEqual([]);
	});
});
