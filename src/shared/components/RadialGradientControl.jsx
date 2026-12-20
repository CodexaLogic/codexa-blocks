/**
 * A radial gradient's center, on a 3 × 3 grid, and its shape, so it can be
 * moved without opening the gradient picker. Edits only the start of the
 * saved gradient (gradient.js); a linear gradient has neither, so nothing
 * shows (GradientAngleControl covers it).
 */
import {
	AlignmentMatrixControl,
	BaseControl,
	SelectControl,
} from "@wordpress/components";
import { __, isRTL } from "@wordpress/i18n";

import { radialShape, withRadialShape } from "../utilities/gradient.js";

/** Each grid row and column's word, and its percentage. */
const ROWS = { top: 0, center: 50, bottom: 100 };
const COLUMNS = { left: 0, center: 50, right: 100 };

/**
 * The grid's left column shows on the right in a right-to-left language,
 * while a gradient's 0% stays on the left.
 *
 * @param {number} x Left in percent.
 * @return {number} x, mirrored when the editor reads right to left.
 */
const mirrored = (x) => (isRTL() ? 100 - x : x);

/**
 * The grid cell nearest a center, e.g. "top left".
 *
 * @param {number} x Left in percent.
 * @param {number} y Top in percent.
 * @return {string} The cell's value.
 */
function cellFor(x, y) {
	const nearest = (words, n) =>
		Object.keys(words).reduce((best, word) =>
			Math.abs(words[word] - n) < Math.abs(words[best] - n) ? word : best
		);

	return `${nearest(ROWS, y)} ${nearest(COLUMNS, mirrored(x))}`;
}

/**
 * @param {Object}                  props          Component props.
 * @param {string|undefined}        props.value    Saved gradient.
 * @param {(value: string) => void} props.onChange Receives the gradient to save.
 * @return {Element|null} The controls, or nothing when the gradient isn't radial.
 */
export function RadialGradientControl({ value, onChange }) {
	const shape = radialShape(value);

	if (!shape) {
		return null;
	}

	const save = (change) => {
		const saved = withRadialShape(value, change);

		if (saved) {
			onChange(saved);
		}
	};

	return (
		<div className="codexa-radial-gradient">
			<fieldset className="codexa-radial-gradient__position">
				<BaseControl.VisualLabel as="legend">
					{__("Position", "codexa-blocks")}
				</BaseControl.VisualLabel>
				<AlignmentMatrixControl
					label={__("Gradient center", "codexa-blocks")}
					value={cellFor(shape.x, shape.y)}
					onChange={(cell) => {
						const [row, column] = cell.split(" ");

						save({
							x: mirrored(COLUMNS[column]),
							y: ROWS[row],
						});
					}}
				/>
			</fieldset>
			<SelectControl
				__nextHasNoMarginBottom
				__next40pxDefaultSize
				className="codexa-radial-gradient__shape"
				label={__("Shape", "codexa-blocks")}
				value={shape.circle ? "circle" : "oval"}
				options={[
					{ label: __("Oval", "codexa-blocks"), value: "oval" },
					{ label: __("Circle", "codexa-blocks"), value: "circle" },
				]}
				onChange={(next) => save({ circle: next === "circle" })}
			/>
		</div>
	);
}
