/**
 * The Table block's data and the edits made to it. A table is three
 * sections, head, body and foot, each a list of rows; a row is
 * { cells: [{ content }] }, content being the cell's rich text. Every
 * function returns new arrays and leaves the ones it was given alone.
 *
 * The same shape is read on the page by Render\Table.
 */

/** The table's sections, in the order they print. */
export const SECTIONS = ["head", "body", "foot"];

/** Column alignments. Must match Table::ALIGNMENTS in PHP. */
export const ALIGNMENTS = ["left", "center", "right"];

/** Fewest and most rows and columns a new table can have. */
export const LIMITS = { min: 1, maxColumns: 12, maxRows: 100 };

/**
 * An empty row.
 *
 * @param {number} columns How many cells.
 * @return {{cells: Array<{content: string}>}} The row.
 */
export const emptyRow = (columns) => ({
	cells: Array.from({ length: columns }, () => ({ content: "" })),
});

/**
 * A section's rows, or none when it isn't a list.
 *
 * @param {Array|undefined} rows The saved rows.
 * @return {Array} The rows.
 */
export const rowsOf = (rows) =>
	Array.isArray(rows) ? rows.filter((row) => Array.isArray(row?.cells)) : [];

/**
 * How many columns the table has: its longest row.
 *
 * @param {Object} attributes Block attributes.
 * @return {number} The column count.
 */
export const columnCount = (attributes) =>
	Math.max(
		0,
		...SECTIONS.flatMap((section) =>
			rowsOf(attributes[section]).map((row) => row.cells.length)
		)
	);

/**
 * A new table, with a header row.
 *
 * @param {number} columns How many columns.
 * @param {number} rows    How many body rows.
 * @return {Object} The attributes to save.
 */
export const createTable = (columns, rows) => ({
	head: [emptyRow(columns)],
	body: Array.from({ length: rows }, () => emptyRow(columns)),
	foot: [],
});

/**
 * A copy of the table with one cell's content changed.
 *
 * @param {Object} attributes   Block attributes.
 * @param {Object} cell         The cell.
 * @param {string} cell.section "head", "body" or "foot".
 * @param {number} cell.row     Its row in the section.
 * @param {number} cell.column  Its column.
 * @param {string} content      The new content.
 * @return {Object} The changed section, to save.
 */
export const setCell = (attributes, { section, row, column }, content) => ({
	[section]: rowsOf(attributes[section]).map((current, rowIndex) =>
		rowIndex === row
			? {
					...current,
					cells: current.cells.map((cell, columnIndex) =>
						columnIndex === column ? { ...cell, content } : cell
					),
				}
			: current
	),
});

/**
 * A copy of a section with a new row at the given place.
 *
 * @param {Object} attributes Block attributes.
 * @param {string} section    "head", "body" or "foot".
 * @param {number} index      Where the row goes.
 * @return {Object} The changed section, to save.
 */
export const insertRow = (attributes, section, index) => {
	const rows = rowsOf(attributes[section]);

	return {
		[section]: [
			...rows.slice(0, index),
			emptyRow(columnCount(attributes) || 1),
			...rows.slice(index),
		],
	};
};

/**
 * A copy of a section without one row.
 *
 * @param {Object} attributes Block attributes.
 * @param {string} section    "head", "body" or "foot".
 * @param {number} index      The row to remove.
 * @return {Object} The changed section, to save.
 */
export const deleteRow = (attributes, section, index) => ({
	[section]: rowsOf(attributes[section]).filter((_, row) => row !== index),
});

/**
 * A copy of the table with a new, empty column at the given place.
 *
 * @param {Object} attributes Block attributes.
 * @param {number} index      Where the column goes.
 * @return {Object} The changed sections and alignments, to save.
 */
export function insertColumn(attributes, index) {
	const changed = Object.fromEntries(
		SECTIONS.map((section) => [
			section,
			rowsOf(attributes[section]).map((row) => ({
				...row,
				cells: [
					...row.cells.slice(0, index),
					{ content: "" },
					...row.cells.slice(index),
				],
			})),
		])
	);
	const align = [...(attributes.columnAlign ?? [])];

	if (align.length > index) {
		align.splice(index, 0, "");
	}

	return { ...changed, columnAlign: align };
}

/**
 * A copy of the table without one column.
 *
 * @param {Object} attributes Block attributes.
 * @param {number} index      The column to remove.
 * @return {Object} The changed sections and alignments, to save.
 */
export function deleteColumn(attributes, index) {
	const changed = Object.fromEntries(
		SECTIONS.map((section) => [
			section,
			rowsOf(attributes[section])
				.map((row) => ({
					...row,
					cells: row.cells.filter((_, column) => column !== index),
				}))
				.filter((row) => row.cells.length),
		])
	);

	return {
		...changed,
		columnAlign: (attributes.columnAlign ?? []).filter(
			(_, column) => column !== index
		),
	};
}

/**
 * A copy of the alignments with one column's changed.
 *
 * @param {Object} attributes Block attributes.
 * @param {number} index      The column.
 * @param {string} align      "left", "center", "right" or "" for the default.
 * @return {Object} The alignments, to save.
 */
export function setColumnAlign(attributes, index, align) {
	const columns = Math.max(columnCount(attributes), index + 1);
	const next = Array.from(
		{ length: columns },
		(_, column) => attributes.columnAlign?.[column] ?? ""
	);

	next[index] = ALIGNMENTS.includes(align) ? align : "";

	return { columnAlign: next };
}

/**
 * Adds or removes a header or footer row.
 *
 * @param {Object}  attributes Block attributes.
 * @param {string}  section    "head" or "foot".
 * @param {boolean} on         Whether it should have one.
 * @return {Object} The changed section, to save.
 */
export const toggleSection = (attributes, section, on) => ({
	[section]: on ? [emptyRow(columnCount(attributes) || 1)] : [],
});
