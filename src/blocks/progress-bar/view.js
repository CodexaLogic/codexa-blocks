/**
 * Front-end behavior for the Progress Bar block.
 *
 * The server prints the bar filled and its number, so without this script
 * (or with reduced motion) visitors, search engines and screen readers get
 * the real value. With it, each animated bar is emptied and fills when a
 * quarter of it scrolls into view, once. Screen readers read the bar's
 * value from its ARIA attributes, so the moving number is hidden from them.
 *
 * Loaded by block.json "viewScript", only on pages that contain the block.
 */
import { prefersReducedMotion, whenInView } from "../../common/js/motion.js";
import { BLOCK, durationOf, holdProgress, playProgress } from "./progress.js";

/**
 * Sets up every animated bar on the page.
 */
function init() {
	if (prefersReducedMotion(window)) {
		return;
	}

	const bars = [...document.querySelectorAll(`.${BLOCK}.is-animated`)];

	bars.forEach(holdProgress);

	whenInView(bars, (bar) =>
		playProgress(
			bar,
			Number(bar.dataset.percent) || 0,
			durationOf(bar.dataset.duration)
		)
	);
}

if (document.readyState === "loading") {
	document.addEventListener("DOMContentLoaded", init, { once: true });
} else {
	init();
}
