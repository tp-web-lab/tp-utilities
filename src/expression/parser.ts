import type { MathProfile, VariableMap } from "./index.js";

type Value = number | boolean;
type Node = (variables: VariableMap) => Value;
type Binary = (left: Value, right: Value) => Value;

const arithmetic: Record<string, number> = { "+": 8, "-": 8, "*": 9, "/": 9 };
const math = { ...arithmetic, "**": 10, "^": 10 };
const grin = { ...arithmetic, "^": 10 };
const parametric = {
	...arithmetic,
	"||": 1,
	"&&": 2,
	"|": 3,
	"&": 4,
	"==": 5,
	"!=": 5,
	"===": 5,
	"!==": 5,
	"<": 6,
	">": 6,
	"<=": 6,
	">=": 6,
	"<<": 7,
	">>": 7,
	">>>": 7,
	"%": 9,
	"**": 10,
};
const operations: Record<string, Binary> = {
	"+": (a, b) => +a + +b,
	"-": (a, b) => +a - +b,
	"*": (a, b) => +a * +b,
	"/": (a, b) => +a / +b,
	"%": (a, b) => +a % +b,
	"^": (a, b) => (+a) ** +b,
	"**": (a, b) => (+a) ** +b,
	"==": (a, b) => +a === +b,
	"!=": (a, b) => +a !== +b,
	"===": (a, b) => a === b,
	"!==": (a, b) => a !== b,
	"<": (a, b) => +a < +b,
	">": (a, b) => +a > +b,
	"<=": (a, b) => +a <= +b,
	">=": (a, b) => +a >= +b,
	"&": (a, b) => +a & +b,
	"|": (a, b) => +a | +b,
	"<<": (a, b) => +a << +b,
	">>": (a, b) => +a >> +b,
	">>>": (a, b) => +a >>> +b,
};

const unary = {
	abs: Math.abs,
	cos: Math.cos,
	exp: Math.exp,
	log: Math.log,
	sin: Math.sin,
	sqrt: Math.sqrt,
	tan: Math.tan,
};
const functions = {
	...unary,
	acos: Math.acos,
	acosh: Math.acosh,
	asin: Math.asin,
	asinh: Math.asinh,
	atan: Math.atan,
	atanh: Math.atanh,
	ceil: Math.ceil,
	cosh: Math.cosh,
	floor: Math.floor,
	max: Math.max,
	min: Math.min,
	pow: Math.pow,
	random: () => Math.random(),
	round: Math.round,
	sinh: Math.sinh,
	tanh: Math.tanh,
};

// Parse the complete input, including both branches of a short-circuit expression.
export function parse(
	source: string,
	profile: MathProfile | "parametric",
	env?: VariableMap,
): Node {
	const precedence: Record<string, number> = {
		arithmetic,
		math,
		grin,
		parametric,
	}[profile];
	const calls: Record<string, (...args: number[]) => number> =
		profile === "math" ? functions : profile === "grin" ? unary : {};
	const tokens =
		source.match(
			/(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_]\w*|>>>|[!=]==|[<>!=]=|&&|\|\||\*\*|<<|>>|\S/g,
		) ?? [];
	let index = 0;
	const peek = () => tokens[index] ?? "";
	function close() {
		if (peek() !== ")")
			throw new TypeError("Missing closing parenthesis in expression.");
		index++;
	}
	function primary(): Node {
		const token = peek();
		index++;
		if (token === "(") {
			const node = expression();
			close();
			return node;
		}
		if (
			token === "+" ||
			token === "-" ||
			(profile === "parametric" && token === "!")
		) {
			// GRIN has historically bound unary signs more tightly than powers.
			const operand = profile === "grin" ? primary() : expression(10);
			if (token === "!") return (vars) => !operand(vars);
			return token === "-"
				? (vars) => -Number(operand(vars))
				: (vars) => +operand(vars);
		}
		if (/^[\d.]/.test(token) && Number.isFinite(Number(token))) {
			const value = Number(token);
			return () => value;
		}
		if (Object.hasOwn(calls, token)) {
			if (peek() !== "(") throw new Error(`Invalid result for: ${source}`);
			index++;
			const args: Node[] = [];
			if (peek() !== ")") {
				args.push(expression());
				while (peek() === ",") {
					index++;
					args.push(expression());
				}
			}
			close();
			const fn = calls[token];
			if (profile === "grin" && args.length !== 1)
				throw new TypeError("Expected one GRIN argument.");
			if (args.length === 1) return (vars) => fn(+args[0](vars));
			return (vars) => fn(...args.map((arg) => +arg(vars)));
		}
		if (profile === "math" || profile === "grin") {
			if (token === (profile === "math" ? "PI" : "pi")) return () => Math.PI;
			if (token === (profile === "math" ? "E" : "e")) return () => Math.E;
		}
		if (profile === "parametric") {
			if (token === "true" || token === "false") return () => token === "true";
			if (/^[A-Za-z_]/.test(token) && (!env || !Object.hasOwn(env, token)))
				throw new Error(`Unknown identifier in expression: ${token}`);
		}
		if (
			!/^[A-Za-z_]/.test(token) ||
			(profile === "grin" && !["x", "y", "n0"].includes(token))
		)
			throw new TypeError(`Unsupported token "${token}" in expression.`);
		return (vars) => {
			if (!Object.hasOwn(vars, token) || typeof vars[token] !== "number")
				throw new ReferenceError(`Unknown identifier in expression: ${token}`);
			return vars[token];
		};
	}
	function expression(min = 1): Node {
		let left = primary();
		while (Object.hasOwn(precedence, peek()) && precedence[peek()] >= min) {
			const op = peek();
			index++;
			const right = expression(
				precedence[op] + (op === "^" || op === "**" ? 0 : 1),
			);
			const previous = left;
			const apply = operations[op];
			if (op === "&&") left = (vars) => previous(vars) && right(vars);
			else if (op === "||") left = (vars) => previous(vars) || right(vars);
			else left = (vars) => apply(previous(vars), right(vars));
		}
		return left;
	}
	const result = expression();
	if (index !== tokens.length)
		throw new TypeError(`Unexpected token "${peek()}" in expression.`);
	return result;
}
