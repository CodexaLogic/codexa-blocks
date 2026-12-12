/**
 * Registers the Table block in the editor.
 *
 * Metadata comes from block.json; this adds the editor parts. The block is
 * rendered in PHP (CodexaBlocks\Blocks\Render\Table), so it saves no
 * markup and its settings can change without block validation errors.
 */
import { registerBlockType } from "@wordpress/blocks";

import { blockIcon } from "@codexa-blocks/editor";

import metadata from "./block.json";
import { Edit } from "./edit.jsx";
import { tableIcon } from "./icon.jsx";
import "./style.scss";
import "./editor.scss";

registerBlockType(metadata.name, {
	icon: blockIcon(tableIcon),
	edit: Edit,
	save: () => null,
});
