/** Separate the optional alphanumeric label from the clue. */
export function splitClueLabel(clue: string): {
	/** Label including its trailing period, or an empty string. */
	label: string;
	/** Clue without the label. */
	text: string;
} {
	const normalized = clue.trim();
	const match = normalized.match(/^([A-Za-z0-9]+)\.\s*(.*)$/);
	if (!match) {
		return { label: "", text: normalized };
	}

	return { label: `${match[1]}.`, text: match[2] ?? "" };
}

/** Return the uppercase clue key without its trailing period. */
export function normalizeClueKey(label: string): string {
	return label.replace(/\.$/, "").toUpperCase();
}

/** Split after periods preceding an uppercase letter or digit. */
export function splitClueParts(text: string): string[] {
	const trimmed = text.trim();
	if (trimmed === "") {
		return [""];
	}

	return trimmed
		.split(/(?<=\.)\s+(?=[A-ZÀ-ÖØ-Þ0-9])/u)
		.map((part) => part.trim())
		.filter((part) => part.length > 0);
}
