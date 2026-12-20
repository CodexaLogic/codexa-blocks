/**
 * Shows the blocks' tablet or mobile styles on screens without WordPress's
 * device preview, such as the widgets screen, whose blocks always sit in a
 * desktop-wide window.
 *
 * Codexa's stylesheets switch devices with width media queries, e.g.
 * "(width < 62rem)" for tablet and mobile. For the chosen device, each such
 * query in a Codexa stylesheet is set to "all" when that device's width
 * matches it, or "not all" when it doesn't, and put back for desktop. Only
 * this page's copy changes; nothing is saved, and other media queries
 * (reduced motion, print) are left alone.
 */

/** A width the device's queries match, in rem. Must sit inside _mixins.scss's ranges. */
const DEVICE_WIDTHS = Object.freeze({ tablet: 55, mobile: 24 });

/** A width test with up to two bounds, e.g. "(48rem <= width < 62rem)". */
const WIDTH_QUERY =
	/^\((?:([\d.]+)(rem|px)\s*(<=|<)\s*)?width(?:\s*(<=|<|>=|>)\s*([\d.]+)(rem|px))?\)$/;

/** Each changed rule's own media text, to put back. */
const originals = new Map();

/**
 * @param {number} value A length.
 * @param {string} unit  "rem" or "px".
 * @return {number} The length in rem.
 */
function toRem(value, unit) {
	const root =
		parseFloat(
			window.getComputedStyle(document.documentElement).fontSize
		) || 16;

	return unit === "px" ? value / root : value;
}

/**
 * @param {number} a  Left side.
 * @param {string} op "<", "<=", ">" or ">=".
 * @param {number} b  Right side.
 * @return {boolean} Whether a op b.
 */
function compare(a, op, b) {
	return {
		"<": a < b,
		"<=": a <= b,
		">": a > b,
		">=": a >= b,
	}[op];
}

/**
 * Whether a media query only tests the width, and if so, whether it matches
 * a width.
 *
 * @param {string} query Media text, e.g. "(width < 48rem)".
 * @param {number} width Width in rem.
 * @return {boolean|undefined} The answer, or undefined when the query tests something else.
 */
function matchesWidth(query, width) {
	const test = query.trim().match(WIDTH_QUERY);

	if (!test || (!test[3] && !test[4])) {
		return undefined;
	}

	const [, min, minUnit, minOp, op, max, maxUnit] = test;

	return (
		(!minOp || compare(toRem(Number(min), minUnit), minOp, width)) &&
		(!op || compare(width, op, toRem(Number(max), maxUnit)))
	);
}

/**
 * @param {CSSRuleList}                  rules A stylesheet's rules.
 * @param {(rule: CSSMediaRule) => void} visit Called for each media rule, nested ones too.
 */
function eachMediaRule(rules, visit) {
	for (const rule of rules) {
		if (rule instanceof window.CSSMediaRule) {
			visit(rule);
		}

		if (rule.cssRules) {
			eachMediaRule(rule.cssRules, visit);
		}
	}
}

/**
 * @return {CSSStyleSheet[]} This page's Codexa Blocks and Pro stylesheets.
 */
function codexaSheets() {
	return [...document.styleSheets].filter((sheet) =>
		/\/plugins\/codexa-blocks(?:-pro)?\//.test(sheet.href ?? "")
	);
}

/**
 * @param {string} device "desktop", "tablet" or "mobile".
 */
export function emulateDevice(device) {
	if (typeof document === "undefined") {
		return;
	}

	originals.forEach((media, rule) => {
		rule.media.mediaText = media;
	});
	originals.clear();

	const width = DEVICE_WIDTHS[device];

	if (!width) {
		return;
	}

	for (const sheet of codexaSheets()) {
		let rules;

		try {
			rules = sheet.cssRules;
		} catch {
			// Unreadable (another origin); leave it.
			continue;
		}

		eachMediaRule(rules, (rule) => {
			const media = rule.media.mediaText;
			const matches = matchesWidth(media, width);

			if (matches !== undefined) {
				originals.set(rule, media);
				rule.media.mediaText = matches ? "all" : "not all";
			}
		});
	}
}
