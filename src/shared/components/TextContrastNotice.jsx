/**
 * The contrast of a block's text over the image, video, gradient or overlay
 * behind it (use-text-contrast.js). A warning when text is hard to read,
 * a line when it passes, and a note when it can't be measured. Nothing when
 * a plain color is behind the text, which WordPress's own check handles.
 */
import { speak } from "@wordpress/a11y";
import { Notice } from "@wordpress/components";
import { useEffect, useRef } from "@wordpress/element";
import { __, _n, sprintf } from "@wordpress/i18n";

import { useTextContrast } from "../hooks/use-text-contrast.js";

/** The longest quote of the text, in characters. */
const QUOTE = 40;

/**
 * Why the contrast couldn't be measured.
 *
 * @return {Object<string, string>} Reason => sentence.
 */
const reasons = () => ({
	"cross-origin": __(
		"Text contrast over this background can't be measured, because the image is on another site.",
		"codexa-blocks"
	),
	image: __(
		"Text contrast over this background can't be measured, because the image didn't load.",
		"codexa-blocks"
	),
	gradient: __(
		"Text contrast over this background can't be measured, because of how its gradient is written.",
		"codexa-blocks"
	),
	video: __(
		"Text contrast over this background can't be measured until the video loads.",
		"codexa-blocks"
	),
});

/**
 * A ratio for people, e.g. "4.5:1".
 *
 * @param {number} ratio The ratio.
 * @return {string} The ratio with ":1".
 */
const formatRatio = (ratio) =>
	/* translators: %s: A contrast ratio, e.g. "4.5". */
	sprintf(__("%s:1", "codexa-blocks"), ratio.toLocaleString());

/**
 * @param {Object} props          Component props.
 * @param {string} props.clientId The block's client ID.
 * @return {Element|null} The notice.
 */
export function TextContrastNotice({ clientId }) {
	const result = useTextContrast(clientId);
	let message = "";

	if (result?.status === "fail") {
		const quote =
			result.text.length > QUOTE
				? `${result.text.slice(0, QUOTE).trimEnd()}…`
				: result.text;

		const found = sprintf(
			/* translators: 1: The start of the text, e.g. "A home, and a future…". 2: Its contrast, e.g. "2.8:1". 3: The contrast it needs, e.g. "4.5:1". */
			__(
				"Text is hard to read over this background. “%1$s” has %2$s contrast and needs at least %3$s.",
				"codexa-blocks"
			),
			quote,
			formatRatio(result.ratio),
			formatRatio(result.required)
		);
		const others =
			result.failing > 1
				? sprintf(
						/* translators: %d: How many other pieces of text are also hard to read. */
						_n(
							"%d other piece of text is too.",
							"%d other pieces of text are too.",
							result.failing - 1,
							"codexa-blocks"
						),
						result.failing - 1
					)
				: "";
		const advice = __(
			"Try a stronger overlay, a different text color or another image.",
			"codexa-blocks"
		);

		message = [found, others, advice].filter(Boolean).join(" ");
	}

	// Screen readers hear the warning when text becomes hard to read, not
	// again while it's edited, so typing isn't interrupted.
	const latest = useRef(message);
	const isFailing = result?.status === "fail";

	latest.current = message;

	useEffect(() => {
		if (isFailing) {
			speak(latest.current);
		}
	}, [isFailing]);

	if (!result) {
		return null;
	}

	if (result.status === "unknown") {
		return (
			<p className="codexa-text-contrast is-unknown">
				{reasons()[result.reason]}
			</p>
		);
	}

	if (result.status === "pass") {
		return (
			<p className="codexa-text-contrast is-pass">
				{sprintf(
					/* translators: %s: The lowest contrast of the text, e.g. "7.2:1". */
					__(
						"Text contrast over this background: at least %s.",
						"codexa-blocks"
					),
					formatRatio(result.ratio)
				)}
			</p>
		);
	}

	return (
		<Notice
			className="codexa-text-contrast"
			status="warning"
			isDismissible={false}
			spokenMessage={null}
		>
			{message}
		</Notice>
	);
}
