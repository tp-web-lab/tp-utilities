/** Resolve a published `@tp` distribution. The runtime branch contains compiled files in dist/. */
export function tpPackageCdn(packageName: string, revision = "runtime"): string {
	const repository = packageName.replace(/^@tp\//, "");
	if (!/^tp-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(repository))
		throw new TypeError("Invalid @tp package name.");
	if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(revision))
		throw new TypeError("Invalid CDN revision.");
	return `https://cdn.jsdelivr.net/gh/tp-web-lab/${repository}@${revision}/dist/`;
}
