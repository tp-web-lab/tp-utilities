/**
 * Navigate a presentation without loading pages or manipulating the DOM.
 *
 * @example
 * ~~~typescript
 * import { SlideNavigation } from "@tp/tp-utilities/slides";
 *
 * const deck = new SlideNavigation();
 * deck.load(0, 2, [3, 1, 3]);
 * deck.move(1); // reveal group 1
 * deck.move(1); // reveal group 3
 * const target = deck.move(1);
 * if (target.kind === "slide") deck.load(target.index, 2, [2], target.revealAll);
 * ~~~
 * @module slides
 */

/** A fragment change, a request to load a slide, or a boundary in either direction. */
export type SlideMove =
	| {
			/** A group on the current slide changes visibility. */
			kind: "step";
			/** Number shared by the affected fragments. */
			step: number;
			/** True to reveal the group, false to hide it. */
			visible: boolean;
	  }
	| {
			/** The host should load a neighboring slide. */
			kind: "slide";
			/** Zero-based index of the requested slide. */
			index: number;
			/** Pass to load to restore the previous slide with all fragments visible. */
			revealAll: boolean;
	  }
	| {
			/** No further movement is possible in the requested direction. */
			kind: "end";
	  };

/** A positive integer identifies a group of fragments revealed together. */
export function isSlideStep(value: number): boolean {
	return Number.isInteger(value) && value > 0;
}

/**
 * Tracks the loaded slide and its progressive reveals. Each deck owns its cursor.
 * The host supplies only the current slide's steps, so remote slides can load lazily.
 */
export class SlideNavigation {
	private current = -1;
	private total = 0;
	private groups: number[] = [];
	private revealed = 0;

	/** Zero-based index of the loaded slide, or -1 before loading. */
	get index(): number {
		return this.current;
	}

	/** Number of slides in the presentation. */
	get count(): number {
		return this.total;
	}

	/** One-based slide[.stage]/total, omitting the stage for slides without reveals. */
	get counter(): string {
		if (!this.total) return "";
		const stage = this.stepCount ? `.${this.progress + 1}` : "";
		return `${this.index + 1}${stage}/${this.count}`;
	}

	/** Number of visible groups, independent of gaps in the step numbers. */
	get progress(): number {
		return this.revealed;
	}

	/** Number of distinct step groups on the loaded slide. */
	get stepCount(): number {
		return this.groups.length;
	}

	/**
	 * Commit a rendered slide, including direct jumps from a table of contents.
	 * @param index - Zero-based position in the deck.
	 * @param count - Total number of slides.
	 * @param steps - Fragment numbers. Invalid values are ignored and duplicates grouped.
	 * @param revealAll - Show all fragments when returning to the previous slide.
	 */
	load(
		index: number,
		count: number,
		steps: Iterable<number> = [],
		revealAll = false,
	): void {
		if (
			!Number.isInteger(count) ||
			!Number.isInteger(index) ||
			index < 0 ||
			index >= count
		)
			throw new RangeError("Slide index must be within the deck.");
		const groups = new Set<number>();
		for (const step of steps) if (isSlideStep(step)) groups.add(step);
		this.groups = [...groups].sort((a, b) => a - b);
		this.current = index;
		this.total = count;
		this.revealed = revealAll ? this.groups.length : 0;
	}

	/** Hide all progressive fragments without leaving the current slide. */
	restart(): void {
		this.revealed = 0;
	}

	/**
	 * Inspect the pending move without advancing the cursor.
	 * @param direction - Use 1 for forward and -1 for backward.
	 * @returns The next change, or an end marker for an empty deck or a boundary.
	 */
	preview(direction: -1 | 1): SlideMove {
		const forward = direction === 1;
		const step = this.groups[this.revealed - (forward ? 0 : 1)];
		if (step !== undefined) return { kind: "step", step, visible: forward };
		const index = this.current + direction;
		if (index < 0 || index >= this.total) return { kind: "end" };
		return { kind: "slide", index, revealAll: !forward };
	}

	/**
	 * Reveal or hide one group, or request a neighboring slide.
	 * @param direction - Use 1 for forward and -1 for backward.
	 * @returns The change to render. For a slide request, call load when its content is ready.
	 */
	move(direction: -1 | 1): SlideMove {
		const change = this.preview(direction);
		if (change.kind === "step") this.revealed += direction;
		return change;
	}
}
