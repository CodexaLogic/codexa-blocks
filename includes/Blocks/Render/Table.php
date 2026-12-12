<?php
/**
 * Renders the Table block.
 *
 * @package CodexaBlocks
 */

namespace CodexaBlocks\Blocks\Render;

use CodexaBlocks\Utilities\Anchor;
use CodexaBlocks\Utilities\DesignStyles;
use CodexaBlocks\Utilities\ResponsiveStyles;
use CodexaBlocks\Utilities\Style;
use CodexaBlocks\Utilities\TypographyStyles;

if (!defined('ABSPATH')) {
	exit;
}

/**
 * Renders the Table block: a caption, a header row, body rows and a footer
 * row (table.js has the shape), in a region that scrolls sideways when the
 * table is wider than the page. With "Stack rows" on small screens, each
 * body cell carries its column's heading, which style.scss shows beside it,
 * and every part gets its table role, which browsers drop from a table
 * whose parts no longer display as one.
 *
 * Cells keep only inline formatting (CELL_TAGS), so a cell can't break the
 * table's markup.
 */
final class Table {

	/**
	 * The block's class, and its parts' prefix.
	 *
	 * @var string
	 */
	private const BLOCK = 'wp-block-codexa-blocks-table';

	/**
	 * Each section and its element, in the order they print.
	 *
	 * @var array<string, string>
	 */
	private const SECTIONS = [
		'head' => 'thead',
		'body' => 'tbody',
		'foot' => 'tfoot',
	];

	/**
	 * Column alignments. Must match ALIGNMENTS in table.js.
	 *
	 * @var string[]
	 */
	private const ALIGNMENTS = ['left', 'center', 'right'];

	/**
	 * Lines between cells. Must match the enum in block.json.
	 *
	 * @var string[]
	 */
	private const LINES = ['all', 'rows', 'outer', 'none'];

	/**
	 * Inline tags a cell keeps: the formats the editor offers.
	 *
	 * @var array<string, array>
	 */
	private const CELL_TAGS = [
		'a'      => [
			'href'   => true,
			'target' => true,
			'rel'    => true,
		],
		'strong' => [],
		'em'     => [],
		'code'   => [],
		's'      => [],
		'sub'    => [],
		'sup'    => [],
		'br'     => [],
		'mark'   => [
			'class' => true,
			'style' => true,
		],
	];

	/**
	 * Renders the block.
	 *
	 * @param  array     $attributes Block attributes.
	 * @param  string    $content    Unused, since the block has no inner blocks.
	 * @param  \WP_Block $block      Block instance.
	 * @return string    Block HTML, or '' for a table without rows.
	 */
	public function render(array $attributes, string $content, \WP_Block $block): string {
		$sections = [];

		foreach (array_keys(self::SECTIONS) as $section) {
			$sections[$section] = $this->rows($attributes[$section] ?? null);
		}

		if (!array_filter($sections)) {
			return '';
		}

		$align   = $this->alignments($attributes['columnAlign'] ?? null);
		$lines   = Style::oneOf($attributes['lines'] ?? '', self::LINES) ?: 'rows';
		$stack    = ($attributes['mobileLayout'] ?? 'scroll') === 'stack' && $sections['head'];
		$headings = $sections['head'] ? array_map(static fn(string $cell): string => trim(wp_strip_all_tags($cell)), $sections['head'][0]) : [];
		$labels   = $stack ? $headings : [];
		$caption = !empty($attributes['showCaption']) ? trim(wp_kses((string) ($attributes['caption'] ?? ''), self::CELL_TAGS)) : '';
		$single  = static fn(string $name): array => ['desktop' => $attributes[$name] ?? ''];
		$color   = [Style::class, 'color'];

		$styles = (new ResponsiveStyles())
			->box('padding', $attributes['padding'] ?? [], [Style::class, 'length'])
			->box('margin', $attributes['margin'] ?? [], [Style::class, 'length'], ['top', 'bottom'])
			->add('table-cell-padding', $attributes['cellPadding'] ?? [], [Style::class, 'length'])
			->add('table-line-width', $attributes['lineWidth'] ?? [], [Style::class, 'length'])
			->add('table-line-color', $single('lineColor'), $color)
			->add('table-header-background', $single('headerBackground'), $color)
			->add('table-header-color', $single('headerColor'), $color)
			->add('table-body-background', $single('bodyBackground'), $color)
			->add('table-body-color', $single('bodyColor'), $color)
			->add('table-stripe-color', $single('stripeColor'), $color)
			->add('table-caption-color', $single('captionColor'), $color);

		TypographyStyles::apply($styles, 'table-header', $attributes['headerTypography'] ?? null);
		TypographyStyles::apply($styles, 'table-body', $attributes['bodyTypography'] ?? null);

		/**
		 * Fires after the Table's own styles are added, for an add-on's.
		 *
		 * Add settings with $styles->add(), which sanitizes each value and
		 * adds its has-codexa-* class and variable to the block.
		 *
		 * @since 1.0.3
		 *
		 * @param ResponsiveStyles $styles     The block's styles.
		 * @param array            $attributes Block attributes.
		 * @param \WP_Block        $block      Block instance.
		 */
		do_action('codexa_blocks/table/styles', $styles, $attributes, $block);

		$hidden    = DesignStyles::apply($styles, $attributes);
		$captionId = $caption !== '' ? wp_unique_id('codexa-table-caption-') : '';

		$wrapper = get_block_wrapper_attributes([
			'class' => trim(implode(' ', array_filter([
				$styles->classNames(),
				...$hidden,
				'has-lines-' . $lines,
				!empty($attributes['striped']) ? 'is-striped' : '',
				!empty($attributes['fixedLayout']) ? 'has-fixed-layout' : '',
				$stack ? 'is-stacked-on-mobile' : '',
			]))),
			'style' => $styles->style(),
		] + Anchor::wrapperAttributes($attributes));

		$html = $caption !== '' ? sprintf('<caption class="%1$s__caption" id="%2$s">%3$s</caption>', self::BLOCK, esc_attr($captionId), $caption) : '';

		foreach (self::SECTIONS as $section => $element) {
			$html .= $this->section($sections[$section], $section, $element, $align, $labels, !empty($attributes['rowHeaders']), $stack);
		}

		/**
		 * Filters what goes above the Table, e.g. an add-on's search box.
		 * Return escaped HTML.
		 *
		 * @since 1.0.3
		 *
		 * @param string    $html       The HTML above the table, '' by default.
		 * @param array     $attributes Block attributes.
		 * @param \WP_Block $block      Block instance.
		 */
		$before = (string) apply_filters('codexa_blocks/table/before', '', $attributes, $block);

		// A region the keyboard can scroll when the table is wider than the page.
		return sprintf(
			'<div %1$s>%2$s<div class="%3$s__scroll" role="region" tabindex="0" %4$s><table class="%3$s__table"%5$s>%6$s</table></div></div>',
			$wrapper,
			$before,
			self::BLOCK,
			$captionId !== '' ? 'aria-labelledby="' . esc_attr($captionId) . '"' : 'aria-label="' . esc_attr($this->regionLabel($headings)) . '"',
			$stack ? ' role="table"' : '',
			$html
		);
	}

	/**
	 * Prints one section's rows.
	 *
	 * @param  array<int, string[]> $rows       The rows' cells, sanitized.
	 * @param  string               $section    "head", "body" or "foot".
	 * @param  string               $element    The section's element.
	 * @param  string[]             $align      Each column's alignment, or ''.
	 * @param  string[]             $labels     Each column's heading, for stacked rows.
	 * @param  bool                 $rowHeaders Whether the first column holds row headings.
	 * @param  bool                 $roles      Whether to add table roles, for stacked rows.
	 * @return string The section's HTML, or '' when it has no rows.
	 */
	private function section(array $rows, string $section, string $element, array $align, array $labels, bool $rowHeaders, bool $roles): string {
		if (!$rows) {
			return '';
		}

		$role = static fn(string $name): string => $roles ? sprintf(' role="%s"', $name) : '';
		$html = '';

		foreach ($rows as $cells) {
			$html .= '<tr' . $role('row') . '>';

			foreach ($cells as $column => $cell) {
				$heading = $section === 'head' || ($rowHeaders && $column === 0);
				$scope   = $section === 'head' ? 'col' : 'row';
				$label   = $section !== 'head' && ($labels[$column] ?? '') !== '' ? sprintf(' data-label="%s"', esc_attr($labels[$column])) : '';
				$class   = ($align[$column] ?? '') !== '' ? sprintf(' class="has-text-align-%s"', esc_attr($align[$column])) : '';

				$html .= $heading
					? sprintf('<th scope="%1$s"%2$s%3$s%4$s>%5$s</th>', $scope, $role($scope === 'col' ? 'columnheader' : 'rowheader'), $class, $label, $cell)
					: sprintf('<td%1$s%2$s%3$s>%4$s</td>', $role('cell'), $class, $label, $cell);
			}

			$html .= '</tr>';
		}

		return sprintf('<%1$s%2$s>%3$s</%1$s>', $element, $role('rowgroup'), $html);
	}

	/**
	 * Names the scrolling region of a table without a caption, from its first
	 * header cells, e.g. "Table: Name, Price, Notes", so several tables on a
	 * page have different names for screen reader users. "Table" without a
	 * header row.
	 *
	 * @param  string[] $headings The header row's cells as plain text.
	 * @return string The name, not escaped.
	 */
	private function regionLabel(array $headings): string {
		$named = array_slice(array_values(array_filter($headings, static fn(string $text): bool => $text !== '')), 0, 3);

		return $named
			/* translators: %s: The table's first column headings, separated by commas. */
			? sprintf(__('Table: %s', 'codexa-blocks'), implode(', ', $named))
			: __('Table', 'codexa-blocks');
	}

	/**
	 * A section's rows as lists of sanitized cell HTML. Mirrors rowsOf() in
	 * table.js.
	 *
	 * @param  mixed $rows The saved rows.
	 * @return array<int, string[]> The rows.
	 */
	private function rows(mixed $rows): array {
		if (!is_array($rows)) {
			return [];
		}

		$clean = [];

		foreach ($rows as $row) {
			if (!is_array($row['cells'] ?? null) || !$row['cells']) {
				continue;
			}

			$clean[] = array_map(
				fn(mixed $cell): string => wp_kses(is_array($cell) && is_scalar($cell['content'] ?? null) ? (string) $cell['content'] : '', self::CELL_TAGS),
				array_values($row['cells'])
			);
		}

		return $clean;
	}

	/**
	 * Each column's alignment, or '' for the default.
	 *
	 * @param  mixed    $saved The saved alignments.
	 * @return string[] The alignments.
	 */
	private function alignments(mixed $saved): array {
		return is_array($saved)
			? array_map(static fn(mixed $align): string => Style::oneOf($align, self::ALIGNMENTS), array_values($saved))
			: [];
	}
}
