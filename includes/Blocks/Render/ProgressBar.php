<?php
/**
 * Renders the Progress Bar block.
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
 * Renders the Progress Bar block, filled to its value.
 *
 * The bar is printed full, so visitors without JavaScript, visitors who ask
 * for reduced motion and search engines see the real value, and screen
 * readers read it from the bar's ARIA attributes. view.js empties an
 * animated bar and fills it when it scrolls into view.
 *
 * The bar is a line, a circle or a half circle (barShape). A circle is two
 * rings in one box, the track and the fill, drawn by style.scss.
 */
final class ProgressBar {

	/**
	 * Longest animation in seconds. WCAG 2.2.2 says motion that starts by
	 * itself must stop within five seconds. Must match MAX_DURATION in
	 * src/common/js/counter.js.
	 *
	 * @var float
	 */
	private const MAX_DURATION = 5.0;

	/**
	 * The block's class, and its parts' prefix.
	 *
	 * @var string
	 */
	private const BLOCK = 'wp-block-codexa-blocks-progress-bar';

	/**
	 * Bar shapes. Must match SHAPES in edit.jsx and the enum in block.json.
	 *
	 * @var string[]
	 */
	private const SHAPES = ['line', 'circle', 'half-circle'];

	/**
	 * Inline tags allowed in the label (the editor offers bold and italic).
	 *
	 * @var array<string, array>
	 */
	private const LABEL_INLINE_TAGS = [
		'strong' => [],
		'em'     => [],
	];

	/**
	 * Renders the block.
	 *
	 * @param  array     $attributes Block attributes.
	 * @param  string    $content    Unused, since the block has no inner blocks.
	 * @param  \WP_Block $block      Block instance.
	 * @return string    Block HTML.
	 */
	public function render(array $attributes, string $content, \WP_Block $block): string {
		$max       = $this->number($attributes['max'] ?? 100);
		$max       = $max > 0 ? $max : 100.0;
		$value     = min($max, max(0.0, $this->number($attributes['value'] ?? 0)));
		$share     = $this->share($value, $max);
		$percent   = (int) round($share);
		$label     = trim(wp_kses((string) ($attributes['label'] ?? ''), self::LABEL_INLINE_TAGS));
		$showLabel = !empty($attributes['showLabel']) && $label !== '';
		$showValue = !empty($attributes['showValue']);
		$inside    = $showValue && ($attributes['valuePosition'] ?? 'label') === 'inside';
		$shape     = $this->shape($attributes);

		/**
		 * Filters whether the Progress Bar fills when it scrolls into view.
		 *
		 * An add-on that sets the bar's value itself, e.g. as the visitor
		 * scrolls, turns it off.
		 *
		 * @since 1.0.3
		 *
		 * @param bool      $animate    Whether it animates.
		 * @param array     $attributes Block attributes.
		 * @param \WP_Block $block      Block instance.
		 */
		$animate = (bool) apply_filters('codexa_blocks/progress_bar/animate', !empty($attributes['animate']), $attributes, $block);

		$styles = (new ResponsiveStyles())
			->box('padding', $attributes['padding'] ?? [], [Style::class, 'length'])
			->box('margin', $attributes['margin'] ?? [], [Style::class, 'length'], ['top', 'bottom'])
			->add('progress-label-gap', $attributes['labelGap'] ?? [], [Style::class, 'length'])
			->add('progress-fill-color', ['desktop' => $attributes['fillColor'] ?? ''], [Style::class, 'color'])
			->add('progress-track-color', ['desktop' => $attributes['trackColor'] ?? ''], [Style::class, 'color'])
			->add('progress-label-color', ['desktop' => $attributes['labelColor'] ?? ''], [Style::class, 'color'])
			->add('progress-value-color', ['desktop' => $attributes['valueColor'] ?? ''], [Style::class, 'color']);

		TypographyStyles::apply($styles, 'progress-label', $attributes['labelTypography'] ?? null);
		TypographyStyles::apply($styles, 'progress-value', $attributes['valueTypography'] ?? null);

		if ($shape === 'line') {
			$styles
				->add('progress-height', $attributes['barHeight'] ?? [], [Style::class, 'length'])
				->add('progress-radius', $attributes['barRadius'] ?? [], [Style::class, 'length']);
		} else {
			$styles
				->add('progress-ring', ['desktop' => true], [Style::class, 'flag'])
				->add('progress-ring-size', $attributes['ringSize'] ?? [], [Style::class, 'length'])
				->add('progress-ring-thickness', $attributes['ringThickness'] ?? [], [Style::class, 'length']);
		}

		/**
		 * Fires after the Progress Bar's own styles are added, for an add-on's.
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
		do_action('codexa_blocks/progress_bar/styles', $styles, $attributes, $block);

		$hidden = DesignStyles::apply($styles, $attributes);
		$id     = wp_unique_id('codexa-progress-bar-');
		$number = $this->valueHtml($percent);

		$wrapper = get_block_wrapper_attributes([
			'class' => trim(implode(' ', array_filter([
				$styles->classNames(),
				...$hidden,
				$inside ? 'is-value-inside' : '',
				$animate ? 'is-animated' : '',
			]))),
			// The exact share, so the fill lines up with segments and parts.
			'style'        => $styles->style() . Style::inline(['--codexa-progress' => $this->format($share)]),
			'data-percent' => (string) $percent,
		] + ($animate ? ['data-duration' => (string) $this->duration($attributes['duration'] ?? 1.5)] : []) + Anchor::wrapperAttributes($attributes));

		$labelHtml = $showLabel ? sprintf('<div class="%1$s__label" id="%2$s">%3$s</div>', self::BLOCK, esc_attr($id), $label) : '';
		$header    = $showLabel || ($showValue && !$inside)
			? sprintf('<div class="%1$s__header">%2$s%3$s</div>', self::BLOCK, $labelHtml, $showValue && !$inside ? $number : '')
			: '';

		// The bar's role and values, for screen readers.
		$aria = sprintf(
			'role="progressbar" %1$s aria-valuemin="0" aria-valuemax="%2$s" aria-valuenow="%3$s" aria-valuetext="%4$s"',
			$showLabel ? 'aria-labelledby="' . esc_attr($id) . '"' : 'aria-label="' . esc_attr($this->accessibleName($attributes)) . '"',
			esc_attr($this->format($max)),
			esc_attr($this->format($value)),
			esc_attr($this->percentText($percent))
		);

		/**
		 * Filters what shows inside the bar: the percentage when it goes
		 * inside, or ''. An add-on can show something else, e.g. an icon in
		 * a circle. Return escaped HTML.
		 *
		 * @since 1.0.3
		 *
		 * @param string    $html       The HTML inside the bar.
		 * @param array     $attributes Block attributes.
		 * @param \WP_Block $block      Block instance.
		 */
		$insideHtml = (string) apply_filters('codexa_blocks/progress_bar/inside', $inside ? $number : '', $attributes, $block);

		$track = $shape === 'line'
			? sprintf('<div class="%1$s__track" %2$s><div class="%1$s__fill">%3$s</div></div>', self::BLOCK, $aria, $insideHtml)
			: sprintf(
				'<div class="%1$s__ring is-%2$s" %3$s><span class="%1$s__ring-track"></span><span class="%1$s__ring-fill"></span>%4$s</div>',
				self::BLOCK,
				esc_attr($shape),
				$aria,
				$insideHtml !== '' ? sprintf('<span class="%1$s__ring-value">%2$s</span>', self::BLOCK, $insideHtml) : ''
			);

		/**
		 * Filters the Progress Bar's bar: the line or the circle. An add-on
		 * can add to it, e.g. a legend after it. Return escaped HTML.
		 *
		 * @since 1.0.3
		 *
		 * @param string    $track   The bar's HTML.
		 * @param array     $context {
		 *     The bar's values.
		 *
		 *     @type float  $share The filled share, 0 to 100, not rounded.
		 *     @type float  $value The value, from 0 to $max.
		 *     @type float  $max   The value of a full bar.
		 *     @type string $shape "line", "circle" or "half-circle".
		 * }
		 * @param array     $attributes Block attributes.
		 * @param \WP_Block $block      Block instance.
		 */
		$track = (string) apply_filters(
			'codexa_blocks/progress_bar/track',
			$track,
			[
				'share' => $share,
				'value' => $value,
				'max'   => $max,
				'shape' => $shape,
			],
			$attributes,
			$block
		);

		$below = ($attributes['labelPosition'] ?? 'above') === 'below';

		return sprintf('<div %1$s>%2$s</div>', $wrapper, $below ? $track . $header : $header . $track);
	}

	/**
	 * The saved shape, "line" when it isn't one of SHAPES. Mirrors shapeOf()
	 * in edit.jsx.
	 *
	 * @param  array  $attributes Block attributes.
	 * @return string The shape.
	 */
	private function shape(array $attributes): string {
		$shape = $attributes['barShape'] ?? 'line';

		return in_array($shape, self::SHAPES, true) ? $shape : 'line';
	}

	/**
	 * The filled share, from 0 to 100, not rounded. Mirrors shareOf() in
	 * progress.js.
	 *
	 * @param  float $value The value, from 0 to $max.
	 * @param  float $max   The value of a full bar, above 0.
	 * @return float The share.
	 */
	private function share(float $value, float $max): float {
		return min(100.0, max(0.0, $value / $max * 100));
	}

	/**
	 * The percentage, its number in a span the animation counts up.
	 * Hidden from screen readers, which read the bar's value instead.
	 *
	 * @param  int    $percent The percent.
	 * @return string The percentage's HTML.
	 */
	private function valueHtml(int $percent): string {
		[$before, $after] = $this->percentParts();

		return sprintf(
			'<span class="%1$s__value" aria-hidden="true">%2$s<span class="%1$s__number">%3$d</span>%4$s</span>',
			self::BLOCK,
			esc_html($before),
			$percent,
			esc_html($after)
		);
	}

	/**
	 * The percentage as text, for aria-valuetext.
	 *
	 * @param  int    $percent The percent.
	 * @return string e.g. "70%".
	 */
	private function percentText(int $percent): string {
		[$before, $after] = $this->percentParts();

		return $before . $percent . $after;
	}

	/**
	 * The text before and after the number, from the translated percent
	 * format. Mirrors percentParts() in edit.jsx.
	 *
	 * @return array{0: string, 1: string} The text before and after.
	 */
	private function percentParts(): array {
		/* translators: %s: A whole number from 0 to 100. Keep %% for the percent sign. */
		$parts = explode('%s', __('%s%%', 'codexa-blocks'), 2) + ['', ''];

		return [str_replace('%%', '%', $parts[0]), str_replace('%%', '%', $parts[1])];
	}

	/**
	 * The bar's name for screen readers when no label shows, the label's
	 * text when it is hidden, or "Progress".
	 *
	 * @param  array  $attributes Block attributes.
	 * @return string The name.
	 */
	private function accessibleName(array $attributes): string {
		$text = trim(wp_strip_all_tags((string) ($attributes['label'] ?? '')));

		return $text !== '' ? $text : __('Progress', 'codexa-blocks');
	}

	/**
	 * The animation's length in seconds, from 0 to MAX_DURATION. Mirrors
	 * durationOf() in progress.js.
	 *
	 * @param  mixed $value Saved duration.
	 * @return float The duration.
	 */
	private function duration(mixed $value): float {
		return max(0.0, min(self::MAX_DURATION, $this->number($value)));
	}

	/**
	 * A number for an attribute, without a trailing ".0".
	 *
	 * @param  float  $value The number.
	 * @return string e.g. "50" or "62.5".
	 */
	private function format(float $value): string {
		return rtrim(rtrim(sprintf('%.4F', $value), '0'), '.');
	}

	/**
	 * Reads a finite number.
	 *
	 * @param  mixed $value Raw value.
	 * @return float The number, or 0.0 when it is not a finite number.
	 */
	private function number(mixed $value): float {
		$number = is_numeric($value) ? (float) $value : 0.0;

		return is_finite($number) ? $number : 0.0;
	}
}
