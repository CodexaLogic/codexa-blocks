/**
 * Places in the Progress Bar's settings for an add-on, such as Pro's
 * reading progress, segments, several values, icon, stripes and gradient.
 *   ProgressBarSettings  the Settings tab's Bar panel. Empty, it shows a Pro note.
 *   ProgressBarStyles    the Styles tab's Bar panel, below the colors.
 *
 * A fill renders controls, not a panel. Its function child receives the
 * block's attributes and setAttributes. An add-on renders the fill from a
 * plugin (registerPlugin()) and adds its attributes in PHP
 * (register_block_type_args):
 *
 *     registerPlugin("my-progress-bar-settings", {
 *         render: () => (
 *             <ProgressBarSettings>
 *                 {({ attributes, setAttributes }) => (
 *                     <ToggleControl … />
 *                 )}
 *             </ProgressBarSettings>
 *         ),
 *     });
 *
 * The preview and the page take an add-on's settings through these hooks,
 * the JavaScript filter first and its PHP hook after it:
 *   "codexaBlocks.progressBarStyles", codexa_blocks/progress_bar/styles
 *     add settings to the block's classes and variables.
 *   "codexaBlocks.progressBarInside", codexa_blocks/progress_bar/inside
 *     change what shows inside the bar, e.g. an icon in a circle.
 *   "codexaBlocks.progressBarTrack", codexa_blocks/progress_bar/track
 *     add to the bar, e.g. a legend after it.
 *   codexa_blocks/progress_bar/animate
 *     turn off the fill animation, when the add-on sets the value itself.
 *   "codexaBlocks.progressBarControls"
 *     hide Value, Out of, Shape or the Animation panel when they don't apply.
 */
import { createSlotFill } from "@wordpress/components";

export const { Fill: ProgressBarSettings, Slot: ProgressBarSettingsSlot } =
	createSlotFill("CodexaBlocksProgressBarSettings");

export const { Fill: ProgressBarStyles, Slot: ProgressBarStylesSlot } =
	createSlotFill("CodexaBlocksProgressBarStyles");
