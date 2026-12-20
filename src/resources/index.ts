/**
 * Load browser resources in the document that owns the rendered content.
 *
 * @example
 * ```typescript
 * import { loadStylesheet } from "@tp/tp-utilities/resources";
 * await loadStylesheet(document, "./theme.css");
 * ```
 * @module resources
 */

/** Settings for a document-local request. */
export interface ResourceOptions {
	/** Optional stable element identifier shared with the host page. */
	id?: string;
	/** Maximum wait in milliseconds. Defaults to 15 seconds. */
	timeoutMs?: number;
	/** Human-readable name for diagnostics. */
	name?: string;
	/** Test whether the host has initialized the library. */
	ready?: () => boolean;
}

type Resource = HTMLScriptElement | HTMLLinkElement;
const requests = new WeakMap<Resource, Promise<void>>();

function request(
	doc: Document,
	url: string,
	kind: "script" | "link",
	options: ResourceOptions,
): Promise<void> {
	if (options.ready?.()) return Promise.resolve();
	const href = new URL(url, doc.baseURI).href;
	const byId = options.id ? doc.getElementById(options.id) : null;
	if (byId && byId.localName !== kind)
		return Promise.reject(
			new Error(`Resource ID already in use: ${options.id}`),
		);
	const existing =
		(byId as Resource | null) ??
		(kind === "script"
			? Array.from(doc.scripts).find((script) => script.src === href)
			: Array.from(
					doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'),
				).find((link) => link.href === href));
	const element = existing ?? doc.createElement(kind);
	if (existing && "sheet" in existing && existing.sheet)
		return Promise.resolve();
	const pending = requests.get(element);
	if (pending) return pending;
	const name = options.name ?? kind;
	const promise = new Promise<void>((resolve, reject) => {
		function finish(error?: Error) {
			clearTimeout(timer);
			element.removeEventListener("load", loaded);
			element.removeEventListener("error", failed);
			if (error) {
				if (!existing) element.remove();
				reject(error);
			} else resolve();
		}
		function loaded() {
			if (options.ready && !options.ready()) failed();
			else finish();
		}
		function failed() {
			finish(new Error(`Unable to load ${name} from ${href}.`));
		}
		const timer = setTimeout(
			() => finish(new Error(`Timed out loading ${name} from ${href}.`)),
			options.timeoutMs ?? 15000,
		);
		element.addEventListener("load", loaded);
		element.addEventListener("error", failed);
		if (!existing) {
			if (options.id) element.id = options.id;
			if (kind === "script") (element as HTMLScriptElement).src = href;
			else {
				const link = element as HTMLLinkElement;
				link.rel = "stylesheet";
				link.href = href;
			}
			doc.head.append(element);
		}
	});
	requests.set(element, promise);
	void promise.catch(() => requests.delete(element));
	return promise;
}

/** Load a classic script once. Failed requests can be retried. */
export function loadScript(
	doc: Document,
	url: string,
	options: ResourceOptions = {},
): Promise<void> {
	return request(doc, url, "script", options);
}

/** Load a stylesheet once in the specified document. */
export function loadStylesheet(
	doc: Document,
	url: string,
	options: ResourceOptions = {},
): Promise<void> {
	return request(doc, url, "link", options);
}

export * from "./source.js";
