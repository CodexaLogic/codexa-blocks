/**
 * Measures a block's text against the image, video, gradient or overlay
 * behind it (text-contrast.js), and measures again when the block or its
 * background changes, or the preview changes size.
 */
import { useEffect, useState } from "@wordpress/element";

import { measureTextContrast } from "../utilities/text-contrast.js";

/** Waits this long, in ms, after the last change before measuring. */
const DELAY = 300;

/**
 * The block's element, in the editor canvas iframe or, without one, in the
 * page itself.
 *
 * @param {string} clientId The block's client ID.
 * @return {Element|null} The element.
 */
function blockElement(clientId) {
	const id = `block-${clientId}`;
	const frames = document.querySelectorAll('iframe[name="editor-canvas"]');

	for (const frame of frames) {
		const element = frame.contentDocument?.getElementById(id);

		if (element) {
			return element;
		}
	}

	return document.getElementById(id);
}

/**
 * @param {string}  clientId  The block's client ID.
 * @param {boolean} [enabled] Whether to measure (true by default).
 * @return {Object|null} The result of measureTextContrast(), or null.
 */
export function useTextContrast(clientId, enabled = true) {
	const [result, setResult] = useState(null);

	useEffect(() => {
		if (!enabled || !clientId) {
			setResult(null);
			return undefined;
		}

		let timer;
		let run = 0;
		let observed = null;
		const mutations = new window.MutationObserver(() => schedule());
		const sizes = new window.ResizeObserver(() => schedule());

		// A later run replaces an earlier one still waiting for an image.
		const measure = async () => {
			const current = ++run;
			const element = blockElement(clientId);

			if (!element) {
				setResult(null);
				return;
			}

			// Watched from the outermost block, since the background can be an
			// outer block's.
			const root = element.closest(".is-root-container") ?? element;

			if (observed !== root) {
				mutations.disconnect();
				sizes.disconnect();
				mutations.observe(root, {
					attributes: true,
					attributeFilter: ["class", "style"],
					characterData: true,
					childList: true,
					subtree: true,
				});
				sizes.observe(element);
				observed = root;
			}

			const next = await measureTextContrast(element);

			if (current === run) {
				setResult(next);
			}
		};

		function schedule() {
			window.clearTimeout(timer);
			timer = window.setTimeout(measure, DELAY);
		}

		schedule();

		return () => {
			run++;
			window.clearTimeout(timer);
			mutations.disconnect();
			sizes.disconnect();
		};
	}, [clientId, enabled]);

	return result;
}
