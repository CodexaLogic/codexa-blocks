<?php
/**
 * Utility class for short text with bold and italic.
 *
 * @package CodexaBlocks
 */

namespace CodexaBlocks\Utilities;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Cleans the short text a block edits with only bold and italic: a
 * button's text, a tab's label, a title.
 */
final class InlineText {

	/**
	 * The tags kept (the editor offers bold and italic).
	 *
	 * @var array<string, array>
	 */
	private const TAGS = [
		'strong' => [],
		'em'     => [],
	];

	/**
	 * The text with only bold and italic, trimmed.
	 *
	 * @param  mixed  $value Saved text.
	 * @return string The text, or ''.
	 */
	public static function clean(mixed $value): string {
		return is_scalar($value) ? trim(wp_kses((string) $value, self::TAGS)) : '';
	}
}
