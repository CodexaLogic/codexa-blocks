/**
 * When to start an animation, shared by the blocks that animate as they
 * scroll into view (Count Up, Progress Bar). Bundled into each block's
 * script, which imports it.
 */

/**
 * Whether the visitor asked the system for reduced motion.
 *
 * @param {Window} view The window to check (the editor canvas is an iframe).
 * @return {boolean} True to skip the animation.
 */
export const prefersReducedMotion = (view) =>
	view.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/**
 * Calls back once for each element, the first time a part of it scrolls
 * into view.
 *
 * @param {HTMLElement[]}                  elements    The elements to watch.
 * @param {(element: HTMLElement) => void} onVisible   Called with each element as it appears.
 * @param {number}                         [threshold] How much of it must show, 0 to 1 (a quarter by default).
 */
export function whenInView(elements, onVisible, threshold = 0.25) {
	if (!elements.length) {
		return;
	}

	const observer = new window.IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				if (entry.isIntersecting) {
					observer.unobserve(entry.target);
					onVisible(entry.target);
				}
			}
		},
		{ threshold }
	);

	for (const element of elements) {
		observer.observe(element);
	}
}
