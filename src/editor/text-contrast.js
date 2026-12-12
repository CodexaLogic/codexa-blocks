/**
 * Adds Codexa's text contrast check (TextContrastNotice) to the Color panel
 * of other blocks with color settings, such as Paragraph and Heading, so
 * text over a Codexa background image, video, gradient or overlay is
 * measured where its color is picked. Codexa blocks show it in their own
 * panels (DesignControls).
 */
import { InspectorControls } from "@wordpress/block-editor";
import { hasBlockSupport } from "@wordpress/blocks";
import { createHigherOrderComponent } from "@wordpress/compose";
import { addFilter } from "@wordpress/hooks";

import { TextContrastNotice } from "../shared/components/TextContrastNotice.jsx";

const withTextContrast = createHigherOrderComponent(
	(BlockEdit) => (props) => {
		const { name, clientId, isSelected } = props;
		const measured =
			isSelected &&
			!name.startsWith("codexa-blocks/") &&
			hasBlockSupport(name, "color");

		return (
			<>
				<BlockEdit {...props} />
				{measured && (
					<InspectorControls group="color">
						<TextContrastNotice clientId={clientId} />
					</InspectorControls>
				)}
			</>
		);
	},
	"withTextContrast"
);

addFilter("editor.BlockEdit", "codexa-blocks/text-contrast", withTextContrast);
