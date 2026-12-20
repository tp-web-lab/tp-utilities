/**
 * @module text
 * @summary Utilities for normalizing source code blocks.
 */

/** Convert CRLF and standalone carriage returns to LF. */
export function normalizeLineEndings(text: string): string {
	return text.replace(/\r\n?/g, "\n");
}

/**
 * Removes shared indentation from a multi-line text block.
 *
 * @param input Text to normalize.
 * @returns Dedented text.
 */
export function dedent(input: string): string {
	const lines = input.replace(/\r\n/g, "\n").split("\n");

	while (lines.length > 0 && lines[0]?.trim() === "") {
		lines.shift();
	}

	while (lines.length > 0 && lines[lines.length - 1]?.trim() === "") {
		lines.pop();
	}

	if (lines.length === 0) {
		return "";
	}

	let minIndent: number | null = null;

	for (const line of lines) {
		if (line.trim() === "") {
			continue;
		}

		const match = line.match(/^[\t ]*/);
		const indent = match ? match[0].length : 0;

		if (minIndent === null || indent < minIndent) {
			minIndent = indent;
		}
	}

	if (minIndent === null || minIndent === 0) {
		return lines.join("\n");
	}

	return lines
		.map((line) => {
			if (line.trim() === "") {
				return "";
			}

			return line.slice(minIndent);
		})
		.join("\n");
}
