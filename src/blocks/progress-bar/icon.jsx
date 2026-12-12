/**
 * Two bars, the upper one filled most of the way and the lower one less,
 * each a filled part beside an outlined track.
 */
import { Path, SVG } from "@wordpress/primitives";

export const progressBarIcon = (
	<SVG viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
		<Path d="M2 6.5A2.5 2.5 0 0 1 4.5 4H16v5H4.5A2.5 2.5 0 0 1 2 6.5ZM16 4h3.5a2.5 2.5 0 0 1 0 5H16V7.5h3.5a1 1 0 0 0 0-2H16ZM2 17.5A2.5 2.5 0 0 1 4.5 15H10v5H4.5A2.5 2.5 0 0 1 2 17.5ZM10 15h9.5a2.5 2.5 0 0 1 0 5H10v-1.5h9.5a1 1 0 0 0 0-2H10Z" />
	</SVG>
);
