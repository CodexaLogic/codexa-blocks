/**
 * Table editor: the preview, where every cell is edited in place, the
 * toolbar's row and column tools, and the settings. A new block asks for
 * its columns and rows first. The preview builds the same classes and
 * variables as Render\Table.
 */
import {
	AlignmentControl,
	BlockControls,
	RichText,
	useBlockProps,
} from "@wordpress/block-editor";
import {
	Button,
	PanelBody,
	Placeholder,
	SelectControl,
	TextControl,
	ToggleControl,
	ToolbarDropdownMenu,
} from "@wordpress/components";
import { useState } from "@wordpress/element";
import { applyFilters } from "@wordpress/hooks";
import { __ } from "@wordpress/i18n";
import {
	blockTable,
	tableColumnAfter,
	tableColumnBefore,
	tableColumnDelete,
	tableRowAfter,
	tableRowBefore,
	tableRowDelete,
} from "@wordpress/icons";
import { create } from "@wordpress/rich-text";

import {
	ColorRow,
	ColorRows,
	DesignControls,
	InspectorTabs,
	LengthControl,
	ProNote,
	SpacingControl,
	TableSettingsSlot,
	TableStylesSlot,
	TypographyControl,
	VisibilityControls,
	attributeColor,
	cssColor,
	cssLength,
	designStyles,
	responsiveStyles,
	typographyStyles,
	useDevice,
} from "@codexa-blocks/editor";

import {
	LIMITS,
	SECTIONS,
	columnCount,
	createTable,
	deleteColumn,
	deleteRow,
	insertColumn,
	insertRow,
	rowsOf,
	setCell,
	setColumnAlign,
	toggleSection,
} from "./table.js";

const BLOCK = "wp-block-codexa-blocks-table";

/** Each section's element. Must match Table::SECTIONS in PHP. */
const ELEMENTS = { head: "thead", body: "tbody", foot: "tfoot" };

/** The formats a cell offers. Must match Table::CELL_TAGS in PHP. */
const CELL_FORMATS = [
	"core/bold",
	"core/italic",
	"core/link",
	"core/code",
	"core/strikethrough",
	"core/subscript",
	"core/superscript",
	"core/text-color",
];

const LINE_OPTIONS = [
	{ label: __("Between rows", "codexa-blocks"), value: "rows" },
	{ label: __("Around every cell", "codexa-blocks"), value: "all" },
	{ label: __("Around the table only", "codexa-blocks"), value: "outer" },
	{ label: __("None", "codexa-blocks"), value: "none" },
];

const MOBILE_OPTIONS = [
	{ label: __("Scroll sideways", "codexa-blocks"), value: "scroll" },
	{ label: __("Stack rows", "codexa-blocks"), value: "stack" },
];

/** Each section's cell name, for screen readers in the editor. */
const CELL_LABELS = {
	head: __("Header cell", "codexa-blocks"),
	body: __("Body cell", "codexa-blocks"),
	foot: __("Footer cell", "codexa-blocks"),
};

/**
 * A heading cell's scope: a column's in the header row, else its row's.
 *
 * @param {string} section "head", "body" or "foot".
 * @return {string} "col" or "row".
 */
const scopeOf = (section) => (section === "head" ? "col" : "row");

/**
 * A cell's text without its formatting, for a stacked row's label.
 *
 * @param {string} html The cell's content.
 * @return {string} The text.
 */
const plainText = (html) => create({ html: html ?? "" }).text.trim();

/** A new table's columns and rows until they're changed. */
const NEW_SIZE = 3;

/**
 * A whole number within limits, from a field's text, or NEW_SIZE while the
 * field is empty or not a number.
 *
 * @param {string} raw Field text.
 * @param {number} max Highest allowed.
 * @return {number} The number to use.
 */
const toCount = (raw, max) => {
	const value = Number.parseInt(raw, 10);

	return Number.isFinite(value)
		? Math.min(max, Math.max(LIMITS.min, value))
		: NEW_SIZE;
};

/**
 * Asks for a new table's size. The fields keep what's typed, so a number
 * can be deleted and typed again, and settle within limits when they lose
 * focus or the form is sent.
 *
 * @param {Object}                       props               Component props.
 * @param {(attributes: Object) => void} props.setAttributes Updates attributes.
 * @return {Element} The placeholder.
 */
function NewTable({ setAttributes }) {
	const [columns, setColumns] = useState(String(NEW_SIZE));
	const [rows, setRows] = useState(String(NEW_SIZE));

	const field = (label, value, setValue, max) => (
		<TextControl
			__next40pxDefaultSize
			__nextHasNoMarginBottom
			type="number"
			min={LIMITS.min}
			max={max}
			label={label}
			value={value}
			onChange={setValue}
			onBlur={() => setValue(String(toCount(value, max)))}
		/>
	);

	return (
		<Placeholder
			icon={blockTable}
			label={__("Table", "codexa-blocks")}
			instructions={__(
				"How many columns and rows? You can add and remove them later from the toolbar.",
				"codexa-blocks"
			)}
		>
			<form
				className="codexa-table-new"
				onSubmit={(event) => {
					event.preventDefault();
					setAttributes(
						createTable(
							toCount(columns, LIMITS.maxColumns),
							toCount(rows, LIMITS.maxRows)
						)
					);
				}}
			>
				{field(
					__("Columns", "codexa-blocks"),
					columns,
					setColumns,
					LIMITS.maxColumns
				)}
				{field(
					__("Rows", "codexa-blocks"),
					rows,
					setRows,
					LIMITS.maxRows
				)}
				<Button __next40pxDefaultSize variant="primary" type="submit">
					{__("Create table", "codexa-blocks")}
				</Button>
			</form>
		</Placeholder>
	);
}

/**
 * @param {Object}                       props               Block edit props.
 * @param {Object}                       props.attributes    Block attributes.
 * @param {(attributes: Object) => void} props.setAttributes Updates attributes.
 * @param {boolean}                      props.isSelected    Whether the block is selected.
 * @return {Element} The editor view.
 */
export function Edit({ attributes, setAttributes, isSelected }) {
	const color = (name, label) =>
		attributeColor(attributes, setAttributes, name, label);
	const {
		head,
		foot,
		columnAlign,
		rowHeaders,
		caption,
		showCaption,
		fixedLayout,
		mobileLayout,
		striped,
		lines,
		lineWidth,
		cellPadding,
		headerTypography,
		bodyTypography,
		padding,
		margin,
	} = attributes;

	const [previewDevice] = useDevice();
	// The cell being edited, for the toolbar's row and column tools.
	const [selected, setSelected] = useState(null);
	const columns = columnCount(attributes);
	const hasHead = rowsOf(head).length > 0;
	const stack = mobileLayout === "stack" && hasHead;

	const styles = responsiveStyles()
		.box("padding", padding, cssLength)
		.box("margin", margin, cssLength, ["top", "bottom"])
		.add("table-cell-padding", cellPadding, cssLength)
		.add("table-line-width", lineWidth, cssLength)
		.add("table-line-color", { desktop: attributes.lineColor }, cssColor)
		.add(
			"table-header-background",
			{ desktop: attributes.headerBackground },
			cssColor
		)
		.add(
			"table-header-color",
			{ desktop: attributes.headerColor },
			cssColor
		)
		.add(
			"table-body-background",
			{ desktop: attributes.bodyBackground },
			cssColor
		)
		.add("table-body-color", { desktop: attributes.bodyColor }, cssColor)
		.add(
			"table-stripe-color",
			{ desktop: attributes.stripeColor },
			cssColor
		)
		.add(
			"table-caption-color",
			{ desktop: attributes.captionColor },
			cssColor
		);
	typographyStyles(styles, "table-header", headerTypography);
	typographyStyles(styles, "table-body", bodyTypography);
	applyFilters("codexaBlocks.tableStyles", styles, { attributes });
	const editorClasses = designStyles(styles, attributes, previewDevice);

	const blockProps = useBlockProps({
		className: [
			styles.classNames(),
			...editorClasses,
			`has-lines-${lines || "rows"}`,
			striped ? "is-striped" : "",
			fixedLayout ? "has-fixed-layout" : "",
			stack ? "is-stacked-on-mobile" : "",
		]
			.filter(Boolean)
			.join(" "),
		style: styles.style(),
	});

	if (!columns) {
		return (
			<div {...blockProps}>
				<NewTable setAttributes={setAttributes} />
			</div>
		);
	}

	const labels = stack
		? rowsOf(head)[0].cells.map((cell) => plainText(cell.content))
		: [];
	const edit = (change) => setAttributes(change);
	const at = isSelected ? selected : null;

	const tableTools = [
		{
			icon: tableRowBefore,
			title: __("Insert row before", "codexa-blocks"),
			isDisabled: !at,
			onClick: () => edit(insertRow(attributes, at.section, at.row)),
		},
		{
			icon: tableRowAfter,
			title: __("Insert row after", "codexa-blocks"),
			isDisabled: !at,
			onClick: () => edit(insertRow(attributes, at.section, at.row + 1)),
		},
		{
			icon: tableRowDelete,
			title: __("Delete row", "codexa-blocks"),
			isDisabled: !at,
			onClick: () => {
				edit(deleteRow(attributes, at.section, at.row));
				setSelected(null);
			},
		},
		{
			icon: tableColumnBefore,
			title: __("Insert column before", "codexa-blocks"),
			isDisabled: !at || columns >= LIMITS.maxColumns,
			onClick: () => edit(insertColumn(attributes, at.column)),
		},
		{
			icon: tableColumnAfter,
			title: __("Insert column after", "codexa-blocks"),
			isDisabled: !at || columns >= LIMITS.maxColumns,
			onClick: () => edit(insertColumn(attributes, at.column + 1)),
		},
		{
			icon: tableColumnDelete,
			title: __("Delete column", "codexa-blocks"),
			isDisabled: !at || columns <= LIMITS.min,
			onClick: () => {
				edit(deleteColumn(attributes, at.column));
				setSelected(null);
			},
		},
	];

	const sections = SECTIONS.map((section) => {
		const rows = rowsOf(attributes[section]);
		const Section = ELEMENTS[section];

		return (
			rows.length > 0 && (
				<Section key={section}>
					{rows.map((row, rowIndex) => (
						<tr key={rowIndex}>
							{row.cells.map((cell, column) => {
								const heading =
									section === "head" ||
									(rowHeaders && column === 0);
								const align = columnAlign?.[column];
								const isActive =
									at?.section === section &&
									at?.row === rowIndex &&
									at?.column === column;

								return (
									<RichText
										key={column}
										tagName={heading ? "th" : "td"}
										scope={
											heading
												? scopeOf(section)
												: undefined
										}
										className={
											[
												align
													? `has-text-align-${align}`
													: "",
												isActive ? "is-selected" : "",
											]
												.filter(Boolean)
												.join(" ") || undefined
										}
										data-label={
											section !== "head" && labels[column]
												? labels[column]
												: undefined
										}
										value={cell.content}
										allowedFormats={CELL_FORMATS}
										placeholder={
											section === "head"
												? __("Heading", "codexa-blocks")
												: undefined
										}
										aria-label={CELL_LABELS[section]}
										onFocus={() =>
											setSelected({
												section,
												row: rowIndex,
												column,
											})
										}
										onChange={(content) =>
											edit(
												setCell(
													attributes,
													{
														section,
														row: rowIndex,
														column,
													},
													content
												)
											)
										}
									/>
								);
							})}
						</tr>
					))}
				</Section>
			)
		);
	});

	return (
		<>
			<BlockControls group="block">
				<AlignmentControl
					label={__("Align column", "codexa-blocks")}
					value={
						at ? columnAlign?.[at.column] || undefined : undefined
					}
					onChange={(next) =>
						at &&
						edit(setColumnAlign(attributes, at.column, next ?? ""))
					}
				/>
			</BlockControls>
			<BlockControls group="other">
				<ToolbarDropdownMenu
					icon={blockTable}
					label={__("Edit table", "codexa-blocks")}
					controls={tableTools}
				/>
			</BlockControls>

			<InspectorTabs
				layout={
					<>
						<PanelBody title={__("Table", "codexa-blocks")}>
							<ToggleControl
								__nextHasNoMarginBottom
								label={__("Header row", "codexa-blocks")}
								checked={hasHead}
								onChange={(next) =>
									edit(
										toggleSection(attributes, "head", next)
									)
								}
							/>
							<ToggleControl
								__nextHasNoMarginBottom
								label={__("Footer row", "codexa-blocks")}
								checked={rowsOf(foot).length > 0}
								onChange={(next) =>
									edit(
										toggleSection(attributes, "foot", next)
									)
								}
							/>
							<ToggleControl
								__nextHasNoMarginBottom
								label={__(
									"First column as row headings",
									"codexa-blocks"
								)}
								checked={Boolean(rowHeaders)}
								onChange={(next) =>
									setAttributes({ rowHeaders: next })
								}
							/>
							<ToggleControl
								__nextHasNoMarginBottom
								label={__("Caption", "codexa-blocks")}
								help={__(
									"A title for the table, also read by screen readers.",
									"codexa-blocks"
								)}
								checked={Boolean(showCaption)}
								onChange={(next) =>
									setAttributes({ showCaption: next })
								}
							/>
							<ToggleControl
								__nextHasNoMarginBottom
								label={__(
									"Equal column widths",
									"codexa-blocks"
								)}
								checked={Boolean(fixedLayout)}
								onChange={(next) =>
									setAttributes({ fixedLayout: next })
								}
							/>
							<SelectControl
								__next40pxDefaultSize
								__nextHasNoMarginBottom
								label={__("On small screens", "codexa-blocks")}
								help={
									mobileLayout === "stack" && !hasHead
										? __(
												"Stacking needs a header row for each cell's label. Without one, the table scrolls.",
												"codexa-blocks"
											)
										: __(
												"Stack rows shows each row as a card, with its column headings beside the values.",
												"codexa-blocks"
											)
								}
								value={mobileLayout || "scroll"}
								options={MOBILE_OPTIONS}
								onChange={(next) =>
									setAttributes({ mobileLayout: next })
								}
							/>
							<TableSettingsSlot
								fillProps={{ attributes, setAttributes }}
							>
								{(fills) =>
									fills.length ? (
										fills
									) : (
										<ProNote
											description={__(
												"Sorting by any column, a search box and a header row that stays in view.",
												"codexa-blocks"
											)}
										/>
									)
								}
							</TableSettingsSlot>
						</PanelBody>
					</>
				}
				style={
					<>
						<PanelBody title={__("Table", "codexa-blocks")}>
							<SelectControl
								__next40pxDefaultSize
								__nextHasNoMarginBottom
								label={__("Lines", "codexa-blocks")}
								value={lines || "rows"}
								options={LINE_OPTIONS}
								onChange={(next) =>
									setAttributes({ lines: next })
								}
							/>
							{lines !== "none" && (
								<LengthControl
									label={__("Line width", "codexa-blocks")}
									presets={false}
									units="border"
									value={lineWidth}
									onChange={(next) =>
										setAttributes({ lineWidth: next })
									}
								/>
							)}
							<ToggleControl
								__nextHasNoMarginBottom
								label={__("Striped rows", "codexa-blocks")}
								checked={Boolean(striped)}
								onChange={(next) =>
									setAttributes({ striped: next })
								}
							/>
							<LengthControl
								label={__("Cell padding", "codexa-blocks")}
								value={cellPadding}
								onChange={(next) =>
									setAttributes({ cellPadding: next })
								}
							/>
							<TableStylesSlot
								fillProps={{ attributes, setAttributes }}
							/>
						</PanelBody>

						<PanelBody title={__("Colors", "codexa-blocks")}>
							<ColorRows>
								<ColorRow
									label={__("Header", "codexa-blocks")}
									colors={[
										color(
											"headerBackground",
											__(
												"Header background",
												"codexa-blocks"
											)
										),
										color(
											"headerColor",
											__("Header text", "codexa-blocks")
										),
									]}
								/>
								<ColorRow
									label={__("Rows", "codexa-blocks")}
									colors={[
										color(
											"bodyBackground",
											__(
												"Row background",
												"codexa-blocks"
											)
										),
										color(
											"bodyColor",
											__("Row text", "codexa-blocks")
										),
									]}
								/>
								{striped && (
									<ColorRow
										label={__("Stripes", "codexa-blocks")}
										colors={[
											color(
												"stripeColor",
												__(
													"Stripe background",
													"codexa-blocks"
												)
											),
										]}
									/>
								)}
								{lines !== "none" && (
									<ColorRow
										label={__("Lines", "codexa-blocks")}
										colors={[
											color(
												"lineColor",
												__("Lines", "codexa-blocks")
											),
										]}
									/>
								)}
								{showCaption && (
									<ColorRow
										label={__("Caption", "codexa-blocks")}
										colors={[
											color(
												"captionColor",
												__("Caption", "codexa-blocks")
											),
										]}
									/>
								)}
							</ColorRows>
						</PanelBody>

						{hasHead && (
							<PanelBody
								title={__("Header text", "codexa-blocks")}
								initialOpen={false}
							>
								<TypographyControl
									value={headerTypography}
									onChange={(next) =>
										setAttributes({
											headerTypography: next,
										})
									}
								/>
							</PanelBody>
						)}
						<PanelBody
							title={__("Row text", "codexa-blocks")}
							initialOpen={false}
						>
							<TypographyControl
								value={bodyTypography}
								onChange={(next) =>
									setAttributes({ bodyTypography: next })
								}
							/>
						</PanelBody>

						<PanelBody
							title={__("Spacing", "codexa-blocks")}
							initialOpen={false}
						>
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
				{applyFilters("codexaBlocks.tableBefore", null, { attributes })}
				<div className={`${BLOCK}__scroll`}>
					<table className={`${BLOCK}__table`}>
						{showCaption && (
							<RichText
								tagName="caption"
								className={`${BLOCK}__caption`}
								value={caption}
								allowedFormats={CELL_FORMATS}
								placeholder={__(
									"Add a caption",
									"codexa-blocks"
								)}
								onChange={(next) =>
									setAttributes({ caption: next })
								}
							/>
						)}
						{sections}
					</table>
				</div>
			</div>
		</>
	);
}
