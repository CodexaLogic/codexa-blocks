/**
 * A linear gradient's direction, as a number and a dial, so it can be
 * turned without opening the gradient picker. Edits only the angle of the
 * saved gradient (gradient.js); a radial gradient has none, so nothing shows.
 */
import { AnglePickerControl } from "@wordpress/components";
import { __ } from "@wordpress/i18n";

import { gradientAngle, withGradientAngle } from "../utilities/gradient.js";

/**
 * @param {Object}                  props          Component props.
 * @param {string|undefined}        props.value    Saved gradient.
 * @param {(value: string) => void} props.onChange Receives the gradient to save.
 * @return {Element|null} The control, or nothing when the gradient isn't linear.
 */
export function GradientAngleControl({ value, onChange }) {
	const angle = gradientAngle(value);

	if (angle === undefined) {
		return null;
	}

	return (
		<AnglePickerControl
			className="codexa-gradient-angle"
			label={__("Direction", "codexa-blocks")}
			value={angle}
			onChange={(next) => {
				const saved = withGradientAngle(value, next);

				if (saved) {
					onChange(saved);
				}
			}}
		/>
	);
}
