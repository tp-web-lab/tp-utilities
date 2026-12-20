/** Resolves the base URL inherited from the nearest source-bearing ancestor. */
export function getComponentSourceBaseUrl(element: Element): string {
	// Components can be adopted into a preview document with its own <base>.
	// Resolve there, not against the realm where this module was first loaded.
	const documentBase = element.ownerDocument.baseURI;
	const owner = element.closest("[data-tp-markdown-source], [data-tp-source]");
	if (!owner) return documentBase;
	const parentBase = owner.parentElement
		? getComponentSourceBaseUrl(owner.parentElement)
		: documentBase;
	const markdownSource = owner.getAttribute("data-tp-markdown-source")?.trim();
	const markdownBase = markdownSource
		? new URL(markdownSource, parentBase).href
		: parentBase;
	const explicitSource = owner.getAttribute("data-tp-source")?.trim();
	return explicitSource
		? new URL(explicitSource, markdownBase).href
		: markdownBase;
}

/** Checks whether the element inherits a Markdown source URL. */
export function hasComponentMarkdownSourceBase(element: Element): boolean {
	const markdownSource = element
		.closest("[data-tp-markdown-source]")
		?.getAttribute("data-tp-markdown-source")
		?.trim();

	return markdownSource !== undefined && markdownSource !== "";
}

/** Resolves a component resource path against the source document's base URL. */
export function resolveComponentSourceUrl(element: Element, src: string): URL {
	return new URL(src, getComponentSourceBaseUrl(element));
}

/** Rebase parser-resolved resources when a fragment retains its original document context. */
export function rebaseSourceContent(
	root: Element,
	from: string,
	to: string,
): void {
	const directory = new URL(".", from).href;
	for (const element of root.querySelectorAll("[src], [href], [poster]")) {
		for (const name of ["src", "href", "poster"]) {
			const value = element.getAttribute(name);
			if (value?.startsWith(directory)) {
				element.setAttribute(
					name,
					new URL(value.slice(directory.length), to).href,
				);
			}
		}
	}
}

/** Load a declarative resource relative to its owning document. Keep the response
 * available to readers of text, JSON and binary formats. */
export function fetchSourceFile(
	source: string | URL,
	init?: RequestInit,
	host?: Element,
): Promise<Response> {
	const url = host
		? resolveComponentSourceUrl(host, source.toString()).href
		: source;
	return globalThis.fetch(url, { cache: "no-store", ...init });
}

/** Load text and retain the response for resolving includes after redirects. */
export async function fetchSourceText(
	url: string | URL,
	init?: RequestInit,
): Promise<{
	/** Decoded document text. */
	source: string;
	/** HTTP metadata, including the final URL after redirects. */
	response: Response;
}> {
	const response = init ? await fetch(url, init) : await fetch(url);
	if (!response.ok)
		throw new Error(`Could not load ${url} (HTTP ${response.status})`);
	return { source: await response.text(), response };
}

/** Probe a candidate URL without caching. Missing files and rejected fallback pages yield null. */
export async function tryFetchSourceText(
	url: string | URL,
	rejectFallback?: (response: Response, source: string) => boolean,
): Promise<string | null> {
	try {
		const { source, response } = await fetchSourceText(url, {
			cache: "no-store",
		});
		return rejectFallback?.(response, source) ? null : source;
	} catch {
		return null;
	}
}

/** Normalize a virtual document path, never traversing above its root. */
export function normalizeSourcePath(path: string): string {
	return resolveSourcePath("/", path);
}

/** Resolve a virtual file reference relative to a document. Use URL for HTTP addresses. */
export function resolveSourcePath(
	fromPath: string,
	targetPath: string,
): string {
	const parts = targetPath.startsWith("/")
		? []
		: fromPath.split("/").filter(Boolean);
	parts.pop();
	for (const part of targetPath.split("/")) {
		if (!part || part === ".") continue;
		if (part === "..") parts.pop();
		else parts.push(part);
	}
	return "/" + parts.join("/");
}
