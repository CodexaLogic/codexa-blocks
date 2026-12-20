/**
 * Registers the Icon List block in the editor.
 *
 * Metadata comes from block.json; this adds the editor parts. The block is
 * rendered in PHP (CodexaBlocks\Blocks\Render\IconList), so it saves only
 * its items.
 */
import { InnerBlocks } from "@wordpress/block-editor";
import { registerBlockType } from "@wordpress/blocks";

import { blockIcon } from "@codexa-blocks/editor";

import metadata from "./block.json";
import { Edit, TEMPLATE } from "./edit.jsx";
import { iconListIcon } from "./icon.jsx";
import "./style.scss";

registerBlockType(metadata.name, {
	icon: blockIcon(iconListIcon),
	edit: Edit,
	save: () => <InnerBlocks.Content />,
	// Starting inner blocks, read here from WordPress 7.2 (starting-blocks.js).
	template: TEMPLATE,
});
