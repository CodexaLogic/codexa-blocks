<?php
/**
 * Utility class for printing HTML attributes.
 *
 * @package CodexaBlocks
 */

namespace CodexaBlocks\Utilities;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Prints a list of HTML attributes, escaped, for markup built in PHP.
 */
final class Html {

	/**
	 * The attributes, each after a space. A value of true prints the name
	 * alone, such as hidden. A name that isn't a valid attribute name is
	 * skipped.
	 *
	 * @param  array<string, string|true> $attributes Name => value.
	 * @return string e.g. ' class="a" hidden', or ''.
	 */
	public static function attributes(array $attributes): string {
		$html = '';

		foreach ($attributes as $name => $value) {
			if (!is_string($name) || !preg_match('/^[a-z][a-z0-9_.:-]*$/i', $name)) {
				continue;
			}

			if ($value === true) {
				$html .= ' ' . $name;
			} elseif (is_scalar($value)) {
				$html .= sprintf(' %s="%s"', $name, esc_attr((string) $value));
			}
		}

		return $html;
	}
}
