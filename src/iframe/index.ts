/** @module iframe */

/** Measure visible preview content, respecting clipped descendants and floating notes. */
export function measureIframeContentHeight(iframe: HTMLIFrameElement): number {
	const documentNode = iframe.contentDocument;
	if (
		documentNode === null ||
		documentNode.body === null ||
		documentNode.documentElement === null
	)
		return 0;

	// Walk once, carrying ancestor clipping bounds into each subtree. Reading
	// every ancestor again for every descendant makes deeply nested previews
	// expensive, especially while their custom elements are upgrading.
	let renderedContentHeight = 0;
	const pending = Array.from(documentNode.body.children, (element) => ({
		element,
		clipTop: Number.NEGATIVE_INFINITY,
		clipBottom: Number.POSITIVE_INFINITY,
	}));
	while (pending.length > 0) {
		const item = pending.pop();
		if (!item) break;
		const { element, clipTop, clipBottom } = item;
		const style = documentNode.defaultView?.getComputedStyle(element);
		if (
			style?.display === "none" ||
			style?.position === "absolute" ||
			style?.position === "fixed"
		)
			continue;
		const rect = element.getBoundingClientRect();
		const marginBottom = Number.parseFloat(style?.marginBottom ?? "") || 0;
		const visibleTop = Math.max(rect.top, clipTop);
		const visibleBottom = Math.min(rect.bottom + marginBottom, clipBottom);
		if (visibleBottom > visibleTop)
			renderedContentHeight = Math.max(renderedContentHeight, visibleBottom);

		const overflow = style?.overflowY || style?.overflow;
		const clips =
			overflow && ["hidden", "clip", "auto", "scroll"].includes(overflow);
		const childTop = clips ? Math.max(clipTop, rect.top) : clipTop;
		const childBottom = clips ? Math.min(clipBottom, rect.bottom) : clipBottom;
		if (childBottom <= childTop) continue;
		// Closed details expose only their first summary. Out-of-flow overlays
		// and clipped map geometry must never expand the preview viewport.
		const children =
			element.localName === "details" && !element.hasAttribute("open")
				? [
						Array.from(element.children).find(
							(child) => child.localName === "summary",
						),
					]
				: element.children;
		for (const child of children) {
			if (child)
				pending.push({
					element: child,
					clipTop: childTop,
					clipBottom: childBottom,
				});
		}
	}
	// Authored floating notes are demo content, unlike transient menus and tooltips.
	for (const note of documentNode.querySelectorAll(
		"tp-post-it[data-post-it-floating]",
	)) {
		if (note.getClientRects().length === 0) continue;
		const rect = note.getBoundingClientRect();
		const paper = note
			.querySelector("[data-post-it-paper]")
			?.getBoundingClientRect();
		renderedContentHeight = Math.max(
			renderedContentHeight,
			rect.bottom + 8,
			(paper?.bottom ?? 0) + 8,
		);
	}
	const bodyStyle = documentNode.defaultView?.getComputedStyle(
		documentNode.body,
	);
	const bodyPadding =
		(bodyStyle === undefined
			? 0
			: Number.parseFloat(bodyStyle.paddingTop) || 0) +
		(bodyStyle === undefined
			? 0
			: Number.parseFloat(bodyStyle.paddingBottom) || 0);
	const height =
		renderedContentHeight > 0
			? renderedContentHeight + bodyPadding
			: documentNode.body.getBoundingClientRect().height + bodyPadding;

	return Math.ceil(height);
}

/** Update a preview height only when it has changed. */
export function syncIframeHeight(iframe: HTMLIFrameElement): void {
	if (iframe.hasAttribute("popover")) return;
	const height = measureIframeContentHeight(iframe);
	const nextHeight = height > 0 ? `${String(height)}px` : "";
	if (iframe.style.height === nextHeight) return;
	if (nextHeight !== "") iframe.style.height = nextHeight;
	else iframe.style.removeProperty("height");
}

/** Controls a single loaded preview document. */
export interface IframeHeightObserver {
	/** Queue one height update on the parent animation frame. */
	schedule(): void;
	/** Release observers and cancel any pending update. */
	disconnect(): void;
}

/** Track changes in a same-origin preview until it is replaced or disconnected. */
export function observeIframeHeight(
	iframe: HTMLIFrameElement,
	onElement?: (element: Element) => void,
): IframeHeightObserver {
	const doc = iframe.contentDocument;
	const parent = iframe.ownerDocument.defaultView;
	const view = doc?.defaultView;
	if (!doc?.body || !view || !parent) return { schedule() {}, disconnect() {} };
	let active = true;
	let frame: number | null = null;
	const schedule = () => {
		if (!active || frame !== null) return;
		frame = parent.requestAnimationFrame(() => {
			frame = null;
			if (active && iframe.isConnected && iframe.contentDocument === doc)
				syncIframeHeight(iframe);
		});
	};
	const resize = view.ResizeObserver
		? new view.ResizeObserver(schedule)
		: undefined;
	resize?.observe(doc.body);
	for (const note of doc.querySelectorAll("tp-post-it")) resize?.observe(note);
	const changes = new view.MutationObserver((records) => {
		for (const record of records) {
			for (const node of record.addedNodes) {
				if (!(node instanceof view.Element)) continue;
				onElement?.(node);
				if (node.matches("tp-post-it")) resize?.observe(node);
				for (const note of node.querySelectorAll("tp-post-it"))
					resize?.observe(note);
			}
		}
		schedule();
	});
	changes.observe(doc.body, {
		subtree: true,
		attributes: true,
		characterData: true,
		childList: true,
	});
	schedule();
	return {
		schedule,
		disconnect() {
			active = false;
			changes.disconnect();
			resize?.disconnect();
			if (frame !== null) parent.cancelAnimationFrame(frame);
		},
	};
}

/** Check the sending window. Callers must still validate the message payload and any origin restrictions. */
export function isIframeMessage(
	event: MessageEvent,
	iframe?: Pick<HTMLIFrameElement, "contentWindow"> | null,
): boolean {
	return !!iframe?.contentWindow && event.source === iframe.contentWindow;
}
