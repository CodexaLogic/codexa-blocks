/**
 * A table: a solid header band over four cells in two rows and two columns.
 * The same width and height as the Tabs icon, 22 by 16 in a 24 by 24 box.
 */
import { Path, SVG } from "@wordpress/primitives";

export const tableIcon = (
	<SVG viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
		<Path
			fillRule="evenodd"
			d="M2.5 4h19A1.5 1.5 0 0 1 23 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-19A1.5 1.5 0 0 1 1 18.5v-13A1.5 1.5 0 0 1 2.5 4Zm0 6v3.5h8.75V10Zm10.25 0v3.5h8.75V10ZM2.5 15v3.5h8.75V15Zm10.25 0v3.5h8.75V15Z"
		/>
	</SVG>
);
