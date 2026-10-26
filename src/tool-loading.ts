/** Reports a successfully loaded tool once per page, including same-origin previews. */
export function reportToolLoaded(
	id: string,
	name: string,
	version?: string,
	detail?: string,
): void {
	let owner = globalThis;
	try {
		while (owner.window && owner.window.parent !== owner.window) {
			const parent = owner.window.parent;
			void parent.document;
			owner = parent as unknown as typeof globalThis;
		}
	} catch {
		// Sandboxed or cross-origin previews keep their own registry.
	}
	const key = Symbol.for("@tp/loaded-tools");
	let loaded = Reflect.get(owner, key) as Set<string> | undefined;
	if (!loaded) {
		loaded = new Set<string>();
		Reflect.set(owner, key, loaded);
	}
	if (loaded.has(id)) return;
	loaded.add(id);
	owner.console.info(
		`[tp-${id}] ${name}${version ? ` ${version}` : ""} loaded${detail ? ` (${detail})` : ""}.`,
	);
}

/** Embeds the same self-contained reporter in generated execution documents. */
export function toolLoadedScript(
	id: string,
	name: string,
	versionExpression = "undefined",
): string {
	return `(${reportToolLoaded.toString()})(${JSON.stringify(id)}, ${JSON.stringify(name)}, ${versionExpression});`;
}
