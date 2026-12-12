/**
 * Places in the Table's settings for an add-on, such as Pro's sorting,
 * search and sticky header.
 *   TableSettings  the Settings tab's Table panel. Empty, it shows a Pro note.
 *   TableStyles    the Styles tab's Table panel, below its own settings.
 *
 * A fill renders controls, not a panel. Its function child receives the
 * block's attributes and setAttributes. An add-on renders the fill from a
 * plugin (registerPlugin()) and adds its attributes in PHP
 * (register_block_type_args):
 *
 *     registerPlugin("my-table-settings", {
 *         render: () => (
 *             <TableSettings>
 *                 {({ attributes, setAttributes }) => (
 *                     <ToggleControl … />
 *                 )}
 *             </TableSettings>
 *         ),
 *     });
 *
 * The preview and the page take an add-on's settings through these hooks,
 * the JavaScript filter first and its PHP hook after it:
 *   "codexaBlocks.tableStyles", codexa_blocks/table/styles
 *     add settings to the block's classes and variables.
 *   "codexaBlocks.tableBefore", codexa_blocks/table/before
 *     add something above the table, e.g. a search box.
 */
import { createSlotFill } from "@wordpress/components";

export const { Fill: TableSettings, Slot: TableSettingsSlot } = createSlotFill(
	"CodexaBlocksTableSettings"
);

export const { Fill: TableStyles, Slot: TableStylesSlot } = createSlotFill(
	"CodexaBlocksTableStyles"
);
