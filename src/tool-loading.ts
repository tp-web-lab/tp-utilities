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

/** Emits stable JavaScript that is unaffected by bundler minification. */
export function toolLoadedScript(
	id: string,
	name: string,
	versionExpression = "undefined",
	detailExpression = "undefined",
): string {
	return `((id, name, version, detail) => {
  let owner = globalThis;
  try {
    while (owner.window && owner.window.parent !== owner.window) {
      const parent = owner.window.parent;
      void parent.document;
      owner = parent;
    }
  } catch {
    // Cross-origin previews keep their own registry.
  }
  const key = Symbol.for("@tp/loaded-tools");
  let loaded = Reflect.get(owner, key);
  if (!loaded) {
    loaded = new Set();
    Reflect.set(owner, key, loaded);
  }
  if (loaded.has(id)) return;
  loaded.add(id);
  owner.console.info("[tp-" + id + "] " + name + (version ? " " + version : "") + " loaded" + (detail ? " (" + detail + ")" : "") + ".");
})(${JSON.stringify(id)}, ${JSON.stringify(name)}, ${versionExpression}, ${detailExpression});`;
}
