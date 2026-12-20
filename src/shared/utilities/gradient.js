/**
 * Background and overlay gradients, converting WordPress's gradient picker
 * output to the saved form and checking it. cssGradient() mirrors
 * Style::gradient() in PHP.
 *
 * The picker gives rgb() and rgba() colors, e.g.
 *     "linear-gradient(135deg,rgba(0,0,0,0.5) 0%,rgb(255,0,0) 100%)"
 * Saved, every color is hex, the only format the validators accept, e.g.
 *     "linear-gradient(135deg,#00000080 0%,#ff0000 100%)"
 */

/** One color stop, a hex color and a percentage position. */
const STOP = "#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8}) \\d{1,3}(?:\\.\\d+)?%";

/**
 * A saved radial gradient's start: a circle and a center other than the
 * middle are written, an oval and the middle (CSS's defaults) aren't.
 */
const RADIAL_START =
	/^radial-gradient\((?:(circle),|(circle )?at (\d{1,3})% (\d{1,3})%,)?/;

/**
 * A saved gradient, linear with an optional angle or radial with an
 * optional shape and center, with 2 to 20 stops. Must match
 * Style::GRADIENT in PHP.
 */
const SAVED_GRADIENT = new RegExp(
	`^(?:linear-gradient\\((?:\\d{1,3}deg,)?|radial-gradient\\((?:circle,|(?:circle )?at \\d{1,3}% \\d{1,3}%,)?)${STOP}(?:,${STOP}){1,19}\\)$`
);

/** Every color stop of a saved gradient, its color and its position. */
const STOPS = /(#[0-9a-f]{3,8}) (\d{1,3}(?:\.\d+)?%)/g;

const RGB = /rgba?\((\d{1,3}),(\d{1,3}),(\d{1,3})(?:,([\d.]+))?\)/g;

/** A linear gradient's start and its angle, when it has one. */
const LINEAR_START = /^linear-gradient\((?:(\d{1,3})deg,)?/;

/** The angle of a linear gradient saved without one, top to bottom (CSS's default). */
const DEFAULT_ANGLE = 180;

/**
 * Two hex digits for a channel from 0 to 255.
 *
 * @param {number} channel Channel value.
 * @return {string} e.g. "0a".
 */
const hex = (channel) =>
	Math.min(255, Math.max(0, Math.round(channel)))
		.toString(16)
		.padStart(2, "0");

/**
 * Converts the gradient picker's output to the saved form.
 *
 * @param {string|undefined} css Gradient from the picker.
 * @return {string|undefined} The gradient to save, or undefined when it can't be saved safely.
 */
export function toSavedGradient(css) {
	if (typeof css !== "string") {
		return undefined;
	}

	const saved = css
		.trim()
		.toLowerCase()
		.replace(/\s+/g, " ")
		.replace(/\s*,\s*/g, ",")
		.replace(/\(\s*/g, "(")
		.replace(/\s*\)/g, ")")
		.replace(RGB, (match, red, green, blue, alpha) => {
			const opacity = alpha === undefined ? 1 : Number(alpha);

			return `#${hex(red)}${hex(green)}${hex(blue)}${
				opacity < 1 ? hex(opacity * 255) : ""
			}`;
		});

	return cssGradient(saved) || undefined;
}

/**
 * Validates a saved gradient. Mirrors Style::gradient() in PHP.
 *
 * @param {string|undefined} value Saved value.
 * @return {string} The value, or "" when it is not a gradient in the saved form.
 */
export function cssGradient(value) {
	return typeof value === "string" && SAVED_GRADIENT.test(value) ? value : "";
}

/**
 * Validates one device's overlay gradient, either in the saved form or
 * "none". Mirrors Style::overlayGradient() in PHP.
 *
 * @param {string|undefined} value Saved value.
 * @return {string} The value, or "".
 */
export function cssOverlayGradient(value) {
	return value === "none" ? "none" : cssGradient(value);
}

/**
 * A saved gradient's color stops, in order.
 *
 * @param {string|undefined} value Saved gradient.
 * @return {Array<{color: string, position: string}>} The stops, none when the value isn't a saved gradient.
 */
export function gradientStops(value) {
	return [...cssGradient(value).matchAll(STOPS)].map(
		([, color, position]) => ({ color, position })
	);
}

/**
 * A saved gradient's direction.
 *
 * @param {string|undefined} value Saved gradient.
 * @return {number|undefined} The angle in degrees, or undefined for a radial gradient or a value that isn't a saved gradient.
 */
export function gradientAngle(value) {
	const start = cssGradient(value).match(LINEAR_START);

	if (!start) {
		return undefined;
	}

	return start[1] === undefined ? DEFAULT_ANGLE : Number(start[1]);
}

/**
 * A saved linear gradient with its direction changed.
 *
 * @param {string} value Saved gradient.
 * @param {number} angle Degrees, any number; 360 and above wrap to 0.
 * @return {string|undefined} The gradient to save, or undefined when it isn't linear or the angle isn't a number.
 */
export function withGradientAngle(value, angle) {
	if (gradientAngle(value) === undefined || !Number.isFinite(angle)) {
		return undefined;
	}

	const degrees = ((Math.round(angle) % 360) + 360) % 360;

	return (
		cssGradient(
			value.replace(LINEAR_START, `linear-gradient(${degrees}deg,`)
		) || undefined
	);
}

/**
 * A saved radial gradient's shape and center.
 *
 * @param {string|undefined} value Saved gradient.
 * @return {{circle: boolean, x: number, y: number}|undefined} The shape and the center in percent, or undefined for a linear gradient or a value that isn't a saved gradient.
 */
export function radialShape(value) {
	const start = cssGradient(value).match(RADIAL_START);

	if (!start) {
		return undefined;
	}

	const [, circle, circleAt, x = "50", y = "50"] = start;

	return { circle: Boolean(circle || circleAt), x: Number(x), y: Number(y) };
}

/**
 * A saved radial gradient with its shape or center changed.
 *
 * @param {string}                                     value Saved gradient.
 * @param {{circle?: boolean, x?: number, y?: number}} shape What to change; the rest is kept.
 * @return {string|undefined} The gradient to save, or undefined when it isn't radial or the center isn't 0–100.
 */
export function withRadialShape(value, shape) {
	const current = radialShape(value);

	if (!current) {
		return undefined;
	}

	const { circle, x, y } = { ...current, ...shape };

	if (![x, y].every((n) => Number.isInteger(n) && n >= 0 && n <= 100)) {
		return undefined;
	}

	const at = x === 50 && y === 50 ? "" : `at ${x}% ${y}%`;
	const start = [circle ? "circle" : "", at].filter(Boolean).join(" ");

	return (
		cssGradient(
			value.replace(
				RADIAL_START,
				`radial-gradient(${start ? `${start},` : ""}`
			)
		) || undefined
	);
}

/**
 * Keeps a radial gradient's shape and center when the gradient picker
 * changes it, since the picker writes radial gradients without them.
 *
 * @param {string}           next     Saved gradient from the picker.
 * @param {string|undefined} previous Saved gradient before the change.
 * @return {string} next, with previous's shape and center when both are radial.
 */
export function keepRadialShape(next, previous) {
	const shape = radialShape(previous);

	return (shape && radialShape(next) && withRadialShape(next, shape)) || next;
}

/**
 * A saved gradient with one stop's color changed.
 *
 * @param {string} value Saved gradient.
 * @param {number} index The stop, counted from 0.
 * @param {string} color Hex color, e.g. "#00606b".
 * @return {string|undefined} The gradient to save, or undefined when the result isn't a saved gradient.
 */
export function withStopColor(value, index, color) {
	let stop = -1;
	const next = cssGradient(value).replace(
		STOPS,
		(match, current, position) =>
			++stop === index ? `${color} ${position}` : match
	);

	return cssGradient(next) || undefined;
}
