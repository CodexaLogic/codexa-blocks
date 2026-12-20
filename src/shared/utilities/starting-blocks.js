/**
 * Where a block's starting inner blocks are declared.
 *
 * WordPress 7.2 reads them from the block type (registerBlockType's
 * `template`) and warns about useInnerBlocksProps's `template` option.
 * Earlier versions read only the option. Each block declares its starting
 * blocks in both places and passes the option through here, so it's only
 * sent where it's still needed. window.codexaBlocksTypeTemplates comes
 * from EditorAssets.php.
 */

/**
 * @param {Array} template The block's starting inner blocks.
 * @return {{template?: Array}} Options to spread into useInnerBlocksProps().
 */
export function startingBlocks(template) {
	return window.codexaBlocksTypeTemplates === true ? {} : { template };
}
