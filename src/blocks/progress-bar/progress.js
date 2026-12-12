/**
 * The Progress Bar's numbers and its fill animation, shared by the editor
 * preview (edit.jsx) and the page (view.js), so both fill the same way.
 *
 * The server prints the bar already filled (Render\ProgressBar). Playing
 * empties it and fills it again, through the classes below, while the
 * number counts up beside it.
 */
import { MAX_DURATION, animateCount } from "../../common/js/counter.js";

export { MAX_DURATION };

/** The block's class, and its parts'. */
export const BLOCK = "wp-block-codexa-blocks-progress-bar";
const NUMBER = `.${BLOCK}__number`;

/** Empty until it plays, set before it scrolls into view. */
const WAITING = "is-progress-waiting";

/** Fills with a transition, only while playing. */
const PLAYING = "is-progress-playing";

/**
 * The filled share, from 0 to 100, not rounded, from the value and the
 * maximum. Mirrors ProgressBar::share() in PHP.
 *
 * @param {number} value The value.
 * @param {number} max   The full value, 100 when it isn't above 0.
 * @return {number} The share.
 */
export function shareOf(value, max) {
	const full = Number.isFinite(max) && max > 0 ? max : 100;
	const part = Number.isFinite(value) ? value : 0;

	return Math.min(100, Math.max(0, (part / full) * 100));
}

/**
 * The filled share as a whole percent, for the number.
 *
 * @param {number} value The value.
 * @param {number} max   The full value.
 * @return {number} The percent.
 */
export const percentOf = (value, max) => Math.round(shareOf(value, max));

/**
 * The seconds an animation lasts, from 0 to MAX_DURATION. Mirrors
 * ProgressBar::duration() in PHP.
 *
 * @param {number} seconds Saved duration.
 * @return {number} The duration.
 */
export const durationOf = (seconds) =>
	Math.min(MAX_DURATION, Math.max(0, Number(seconds) || 0));

/**
 * Empties a bar, to fill it later with playProgress().
 *
 * @param {HTMLElement} block The block's element.
 */
export function holdProgress(block) {
	block.classList.add(WAITING);

	const number = block.querySelector(NUMBER);

	if (number) {
		number.textContent = "0";
	}
}

/**
 * Fills a bar from empty to its value while its number counts up.
 *
 * @param {HTMLElement} block    The block's element.
 * @param {number}      percent  The percent it fills to.
 * @param {number}      duration Seconds.
 * @return {() => void} Stops the animation and shows the full bar.
 */
export function playProgress(block, percent, duration) {
	const number = block.querySelector(NUMBER);
	let stopCount = () => {};

	const finish = () => {
		block.classList.remove(WAITING, PLAYING);
		stopCount();
	};

	block.style.setProperty("--codexa-progress-duration", `${duration}s`);
	holdProgress(block);
	// Lay the empty bar out first, so the fill grows from it.
	block.getBoundingClientRect();
	block.classList.add(PLAYING);
	block.classList.remove(WAITING);

	if (number) {
		stopCount = animateCount(number, {
			start: 0,
			end: percent,
			decimals: 0,
			decimalSeparator: ".",
			thousandsSeparator: "",
			duration,
			finalText: String(percent),
		});
	}

	const timer = block.ownerDocument.defaultView.setTimeout(
		() => block.classList.remove(PLAYING),
		duration * 1000
	);

	return () => {
		block.ownerDocument.defaultView.clearTimeout(timer);
		finish();
	};
}
