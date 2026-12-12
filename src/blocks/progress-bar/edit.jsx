/**
 * Progress Bar editor, the preview and its settings. The preview builds
 * the same classes and variables as Render\ProgressBar and shows the bar
 * filled. The toolbar replays the fill. A bar hidden on the previewed
 * device is faded, so it can still be selected. The bar is a line, a circle
 * or a half circle.
 */
import {
	BlockControls,
	RichText,
	useBlockProps,
} from "@wordpress/block-editor";
import {
	PanelBody,
	RangeControl,
	SelectControl,
	TextControl,
	ToggleControl,
	ToolbarButton,
	ToolbarGroup,
} from "@wordpress/components";
import { applyFilters } from "@wordpress/hooks";
import { useEffect, useRef } from "@wordpress/element";
import { __ } from "@wordpress/i18n";

import {
	ColorRow,
	ColorRows,
	DesignControls,
	InspectorTabs,
	LengthControl,
	ProNote,
	ProgressBarSettingsSlot,
	ProgressBarStylesSlot,
	SpacingControl,
	TypographyControl,
	VisibilityControls,
	attributeColor,
	cssColor,
	cssFlag,
	cssLength,
	designStyles,
	responsiveStyles,
	typographyStyles,
	useDevice,
} from "@codexa-blocks/editor";

import { prefersReducedMotion } from "../../common/js/motion.js";
import {
	BLOCK,
	MAX_DURATION,
	durationOf,
	percentOf,
	playProgress,
	shareOf,
} from "./progress.js";

/** Bar shapes. Must match ProgressBar::SHAPES in PHP. */
const SHAPES = ["line", "circle", "half-circle"];

const SHAPE_OPTIONS = [
	{ label: __("Line", "codexa-blocks"), value: "line" },
	{ label: __("Circle", "codexa-blocks"), value: "circle" },
	{ label: __("Half circle", "codexa-blocks"), value: "half-circle" },
];

const LABEL_POSITION_OPTIONS = [
	{ label: __("Above the bar", "codexa-blocks"), value: "above" },
	{ label: __("Below the bar", "codexa-blocks"), value: "below" },
];

const VALUE_POSITION_OPTIONS = [
	{ label: __("Beside the label", "codexa-blocks"), value: "label" },
	{ label: __("Inside the bar", "codexa-blocks"), value: "inside" },
];

/**
 * The text before and after the number, from the translated percent
 * format. Mirrors ProgressBar::percentParts() in PHP.
 *
 * @return {[string, string]} The text before and after.
 */
const percentParts = () => {
	/* translators: %s: A whole number from 0 to 100. Keep %% for the percent sign. */
	const [before = "", after = ""] = __("%s%%", "codexa-blocks").split("%s");

	return [before.replaceAll("%%", "%"), after.replaceAll("%%", "%")];
};

/**
 * The saved shape, "line" when it isn't one of SHAPES. Mirrors
 * ProgressBar::shape() in PHP.
 *
 * @param {string} barShape The saved shape.
 * @return {string} The shape.
 */
const shapeOf = (barShape) => (SHAPES.includes(barShape) ? barShape : "line");

/**
 * Reads a number field, keeping the old value while the field is empty or
 * half-typed (e.g. "-").
 *
 * @param {string} raw      Field text.
 * @param {number} previous Current value.
 * @return {number} The number to save.
 */
const toNumber = (raw, previous) => {
	const value = Number.parseFloat(raw);

	return Number.isFinite(value) ? value : previous;
};

/**
 * @param {Object}                       props               Block edit props.
 * @param {Object}                       props.attributes    Block attributes.
 * @param {(attributes: Object) => void} props.setAttributes Updates attributes.
 * @return {Element} The editor view.
 */
export function Edit({ attributes, setAttributes }) {
	const color = (name, label) =>
		attributeColor(attributes, setAttributes, name, label);
	const {
		label,
		value,
		max,
		showLabel,
		showValue,
		labelPosition,
		valuePosition,
		animate,
		duration,
		barHeight,
		barRadius,
		barShape,
		ringSize,
		ringThickness,
		labelGap,
		fillColor,
		trackColor,
		labelColor,
		valueColor,
		labelTypography,
		valueTypography,
		padding,
		margin,
	} = attributes;

	const [previewDevice] = useDevice();
	const blockRef = useRef(null);
	const stopRef = useRef(null);
	const percent = percentOf(value, max);
	const inside = showValue && valuePosition === "inside";
	const shape = shapeOf(barShape);
	const ring = shape !== "line";
	// Which settings show. An add-on can hide them, e.g. Value when it
	// sets the value itself.
	const controls = applyFilters(
		"codexaBlocks.progressBarControls",
		{ value: true, max: true, shape: true, animation: true },
		{ attributes }
	);
	const animated = animate && controls.animation;

	const styles = responsiveStyles()
		.box("padding", padding, cssLength)
		.box("margin", margin, cssLength, ["top", "bottom"])
		.add("progress-label-gap", labelGap, cssLength)
		.add("progress-fill-color", { desktop: fillColor }, cssColor)
		.add("progress-track-color", { desktop: trackColor }, cssColor)
		.add("progress-label-color", { desktop: labelColor }, cssColor)
		.add("progress-value-color", { desktop: valueColor }, cssColor);
	typographyStyles(styles, "progress-label", labelTypography);
	typographyStyles(styles, "progress-value", valueTypography);
	if (ring) {
		styles
			.add("progress-ring", { desktop: true }, cssFlag)
			.add("progress-ring-size", ringSize, cssLength)
			.add("progress-ring-thickness", ringThickness, cssLength);
	} else {
		styles
			.add("progress-height", barHeight, cssLength)
			.add("progress-radius", barRadius, cssLength);
	}
	applyFilters("codexaBlocks.progressBarStyles", styles, { attributes });
	const editorClasses = designStyles(styles, attributes, previewDevice);

	const blockProps = useBlockProps({
		ref: blockRef,
		className: [
			styles.classNames(),
			...editorClasses,
			inside ? "is-value-inside" : "",
		]
			.filter(Boolean)
			.join(" "),
		style: {
			...styles.style(),
			// The exact share, so the fill lines up with segments and parts.
			"--codexa-progress": shareOf(value, max),
		},
	});

	// Stop a running replay when the block unmounts or the value changes.
	useEffect(() => () => stopRef.current?.(), [percent]);

	const replay = () => {
		const block = blockRef.current;

		if (!block || prefersReducedMotion(block.ownerDocument.defaultView)) {
			return;
		}

		stopRef.current?.();
		stopRef.current = playProgress(block, percent, durationOf(duration));
	};

	const [before, after] = percentParts();
	const valueElement = showValue && (
		<span className={`${BLOCK}__value`}>
			{before}
			<span className={`${BLOCK}__number`}>{percent}</span>
			{after}
		</span>
	);

	const header = (showLabel || (showValue && !inside)) && (
		<div className={`${BLOCK}__header`}>
			{showLabel && (
				<RichText
					tagName="div"
					className={`${BLOCK}__label`}
					value={label}
					onChange={(next) => setAttributes({ label: next })}
					placeholder={__("Add a label", "codexa-blocks")}
					allowedFormats={["core/bold", "core/italic"]}
				/>
			)}
			{!inside && valueElement}
		</div>
	);

	// What shows inside the bar. An add-on can show something else, e.g.
	// an icon in a circle.
	const insideContent = applyFilters(
		"codexaBlocks.progressBarInside",
		inside ? valueElement : null,
		{ attributes }
	);

	// The bar. An add-on can add to it, e.g. a legend after it.
	const track = applyFilters(
		"codexaBlocks.progressBarTrack",
		ring ? (
			<div className={`${BLOCK}__ring is-${shape}`}>
				<span className={`${BLOCK}__ring-track`} />
				<span className={`${BLOCK}__ring-fill`} />
				{insideContent && (
					<span className={`${BLOCK}__ring-value`}>
						{insideContent}
					</span>
				)}
			</div>
		) : (
			<div className={`${BLOCK}__track`}>
				<div className={`${BLOCK}__fill`}>{insideContent}</div>
			</div>
		),
		{ attributes, share: shareOf(value, max), shape }
	);

	return (
		<>
			{animated && (
				<BlockControls>
					<ToolbarGroup>
						<ToolbarButton onClick={replay}>
							{__("Replay", "codexa-blocks")}
						</ToolbarButton>
					</ToolbarGroup>
				</BlockControls>
			)}

			<InspectorTabs
				layout={
					<>
						<PanelBody title={__("Progress", "codexa-blocks")}>
							{controls.value && (
								<TextControl
									__next40pxDefaultSize
									__nextHasNoMarginBottom
									type="number"
									label={__("Value", "codexa-blocks")}
									value={String(value)}
									onChange={(raw) =>
										setAttributes({
											value: toNumber(raw, value),
										})
									}
								/>
							)}
							{controls.max && (
								<TextControl
									__next40pxDefaultSize
									__nextHasNoMarginBottom
									type="number"
									min={1}
									label={__("Out of", "codexa-blocks")}
									help={__(
										"The value of a full bar, 100 for a percentage. For a goal, e.g. 50 out of 80 fills 63%.",
										"codexa-blocks"
									)}
									value={String(max)}
									onChange={(raw) =>
										setAttributes({
											max: toNumber(raw, max),
										})
									}
								/>
							)}
							<ToggleControl
								__nextHasNoMarginBottom
								label={__("Show label", "codexa-blocks")}
								checked={showLabel}
								onChange={(next) =>
									setAttributes({ showLabel: next })
								}
							/>
							{showLabel && (
								<SelectControl
									__next40pxDefaultSize
									__nextHasNoMarginBottom
									label={__(
										"Label position",
										"codexa-blocks"
									)}
									value={labelPosition}
									options={LABEL_POSITION_OPTIONS}
									onChange={(next) =>
										setAttributes({ labelPosition: next })
									}
								/>
							)}
							<ToggleControl
								__nextHasNoMarginBottom
								label={__("Show percentage", "codexa-blocks")}
								checked={showValue}
								onChange={(next) =>
									setAttributes({ showValue: next })
								}
							/>
							{showValue && (
								<SelectControl
									__next40pxDefaultSize
									__nextHasNoMarginBottom
									label={__(
										"Percentage position",
										"codexa-blocks"
									)}
									help={
										inside
											? __(
													"The bar grows to fit it. On a short bar it moves just past the fill.",
													"codexa-blocks"
												)
											: undefined
									}
									value={valuePosition}
									options={VALUE_POSITION_OPTIONS}
									onChange={(next) =>
										setAttributes({ valuePosition: next })
									}
								/>
							)}
						</PanelBody>

						{controls.animation && (
							<PanelBody
								title={__("Animation", "codexa-blocks")}
								initialOpen={false}
							>
								<ToggleControl
									__nextHasNoMarginBottom
									label={__(
										"Fill when it scrolls into view",
										"codexa-blocks"
									)}
									checked={animate}
									onChange={(next) =>
										setAttributes({ animate: next })
									}
								/>
								{animate && (
									<RangeControl
										__next40pxDefaultSize
										__nextHasNoMarginBottom
										label={__(
											"Duration (seconds)",
											"codexa-blocks"
										)}
										help={__(
											"Five seconds at most, so the motion stops on its own. Visitors who ask for reduced motion see the full bar straight away.",
											"codexa-blocks"
										)}
										min={0.5}
										max={MAX_DURATION}
										step={0.1}
										value={duration}
										onChange={(next) =>
											setAttributes({
												duration: next ?? 1.5,
											})
										}
									/>
								)}
							</PanelBody>
						)}

						<PanelBody
							title={__("Bar", "codexa-blocks")}
							initialOpen={false}
						>
							{controls.shape && (
								<SelectControl
									__next40pxDefaultSize
									__nextHasNoMarginBottom
									label={__("Shape", "codexa-blocks")}
									value={shape}
									options={SHAPE_OPTIONS}
									onChange={(next) =>
										setAttributes({ barShape: next })
									}
								/>
							)}
							{ring ? (
								<>
									<LengthControl
										label={__("Size", "codexa-blocks")}
										presets={false}
										units="height"
										value={ringSize}
										onChange={(next) =>
											setAttributes({ ringSize: next })
										}
									/>
									<LengthControl
										label={__("Thickness", "codexa-blocks")}
										presets={false}
										units="thickness"
										value={ringThickness}
										onChange={(next) =>
											setAttributes({
												ringThickness: next,
											})
										}
									/>
								</>
							) : (
								<>
									<LengthControl
										label={__("Height", "codexa-blocks")}
										presets={false}
										units="thickness"
										value={barHeight}
										onChange={(next) =>
											setAttributes({ barHeight: next })
										}
									/>
									<LengthControl
										label={__(
											"Corner radius",
											"codexa-blocks"
										)}
										presets="radius"
										value={barRadius}
										onChange={(next) =>
											setAttributes({ barRadius: next })
										}
									/>
								</>
							)}
							<ProgressBarSettingsSlot
								fillProps={{ attributes, setAttributes }}
							>
								{(fills) =>
									fills.length ? (
										fills
									) : (
										<ProNote
											description={__(
												"A reading progress bar, segments, several values in one bar, an icon in a circle, stripes and gradient fills.",
												"codexa-blocks"
											)}
										/>
									)
								}
							</ProgressBarSettingsSlot>
						</PanelBody>

						<PanelBody
							title={__("Spacing", "codexa-blocks")}
							initialOpen={false}
						>
							{header && (
								<LengthControl
									label={__(
										"Space between label and bar",
										"codexa-blocks"
									)}
									value={labelGap}
									onChange={(next) =>
										setAttributes({ labelGap: next })
									}
								/>
							)}
							<SpacingControl
								label={__("Padding", "codexa-blocks")}
								value={padding}
								onChange={(next) =>
									setAttributes({ padding: next })
								}
							/>
							<SpacingControl
								label={__("Margin", "codexa-blocks")}
								units="margin"
								value={margin}
								sides={["top", "bottom"]}
								onChange={(next) =>
									setAttributes({ margin: next })
								}
							/>
						</PanelBody>
					</>
				}
				style={
					<>
						<PanelBody title={__("Bar", "codexa-blocks")}>
							<ColorRows>
								<ColorRow
									label={__("Fill", "codexa-blocks")}
									colors={[
										color(
											"fillColor",
											__("Fill color", "codexa-blocks")
										),
									]}
								/>
								<ColorRow
									label={__("Track", "codexa-blocks")}
									colors={[
										color(
											"trackColor",
											__("Track color", "codexa-blocks")
										),
									]}
								/>
							</ColorRows>
							<ProgressBarStylesSlot
								fillProps={{ attributes, setAttributes }}
							/>
						</PanelBody>
						{showLabel && (
							<PanelBody
								title={__("Label", "codexa-blocks")}
								initialOpen={false}
							>
								<ColorRows>
									<ColorRow
										label={__("Text", "codexa-blocks")}
										colors={[
											color(
												"labelColor",
												__(
													"Label color",
													"codexa-blocks"
												)
											),
										]}
									/>
								</ColorRows>
								<TypographyControl
									value={labelTypography}
									onChange={(next) =>
										setAttributes({ labelTypography: next })
									}
								/>
							</PanelBody>
						)}
						{showValue && (
							<PanelBody
								title={__("Percentage", "codexa-blocks")}
								initialOpen={false}
							>
								<ColorRows>
									<ColorRow
										label={__("Text", "codexa-blocks")}
										colors={[
											color(
												"valueColor",
												__(
													"Percentage color",
													"codexa-blocks"
												)
											),
										]}
									/>
								</ColorRows>
								<TypographyControl
									value={valueTypography}
									onChange={(next) =>
										setAttributes({ valueTypography: next })
									}
								/>
							</PanelBody>
						)}
						<DesignControls
							attributes={attributes}
							setAttributes={setAttributes}
							withColors={false}
							withMedia={false}
						/>
					</>
				}
				advanced={
					<VisibilityControls
						attributes={attributes}
						setAttributes={setAttributes}
					/>
				}
			/>

			<div {...blockProps}>
				{labelPosition !== "below" && header}
				{track}
				{labelPosition === "below" && header}
			</div>
		</>
	);
}
