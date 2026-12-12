/**
 * What sits behind a block's icon: nothing, or a filled circle in the
 * block's Icon background color, with Circle padding for the room around
 * the icon. Used by the Button, List with Icons and
 * Advanced Text blocks; their style.scss draws the circle with the
 * icon-circle mixin, and PHP adds the class with Icons::backgroundClass().
 */
import { SelectControl } from "@wordpress/components";
import { __ } from "@wordpress/i18n";

import { LengthControl } from "../components/LengthControl.jsx";

/** What can sit behind an icon. Must match Icons::BACKGROUNDS in PHP. */
export const ICON_BACKGROUNDS = [
	{ label: __("None", "codexa-blocks"), value: "none" },
	{ label: __("Circle", "codexa-blocks"), value: "circle" },
];

/**
 * Whether the icon sits in a circle.
 *
 * @param {Object} attributes                Block attributes.
 * @param {string} attributes.iconBackground The saved background.
 * @return {boolean} Whether it does.
 */
export const hasIconCircle = ({ iconBackground }) =>
	iconBackground === "circle";

/**
 * The class for a block whose icon sits in a circle. Mirrors
 * Icons::backgroundClass() in PHP.
 *
 * @param {Object} attributes Block attributes.
 * @return {string} "has-icon-circle", or "".
 */
export const iconBackgroundClass = (attributes) =>
	hasIconCircle(attributes) ? "has-icon-circle" : "";

/**
 * @param {Object}                            props                 Component props.
 * @param {string}                            props.value           The saved background.
 * @param {(value: string) => void}           props.onChange        Called with "none" or "circle".
 * @param {Object}                            props.padding         Circle padding, { desktop, tablet, mobile }.
 * @param {(value: Object|undefined) => void} props.onPaddingChange Called with the new Circle padding.
 * @return {Element} The controls.
 */
export function IconBackgroundControl({
	value,
	onChange,
	padding,
	onPaddingChange,
}) {
	return (
		<>
			<SelectControl
				__next40pxDefaultSize
				__nextHasNoMarginBottom
				label={__("Icon background", "codexa-blocks")}
				help={__(
					"A circle behind the icon. Set its color under Styles → Colors.",
					"codexa-blocks"
				)}
				value={value || "none"}
				options={ICON_BACKGROUNDS}
				onChange={onChange}
			/>
			{value === "circle" && (
				<LengthControl
					label={__("Circle padding", "codexa-blocks")}
					help={__(
						"The room between the icon and the edge of the circle. Leave empty for a third of the icon's size.",
						"codexa-blocks"
					)}
					presets={false}
					units="thickness"
					value={padding}
					onChange={onPaddingChange}
				/>
			)}
		</>
	);
}
