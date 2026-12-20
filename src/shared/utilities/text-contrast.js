/**
 * Measures the contrast of text over a block's background image, video,
 * gradient or overlay in the editor, which WordPress's own check can't see.
 *
 * The background is painted on a canvas from the block's computed styles,
 * so it matches what the editor shows on the device being previewed: the
 * color, the image layers with their size, position and repeat, the hover
 * zoom layer (::after), the video's current frame, and the overlay
 * (::before). Each line of text is then compared with the pixels behind it.
 */

/** Text larger than this, in px, needs 3:1 instead of 4.5:1 (WCAG 1.4.3). */
const LARGE_TEXT = 24;

/** Bold text this large, in px, counts as large text. */
const LARGE_BOLD_TEXT = 18.66;

/** The canvas's longest side, in px. A larger block is measured scaled down. */
const MAX_CANVAS = 1200;

/**
 * Within a line of text, the share of sampled pixels allowed to be lower
 * than the reported contrast, so a few stray pixels between letters don't
 * decide it.
 */
const PERCENTILE = 0.05;

/** A color fainter than this is treated as no color (_design.scss marker). */
const MIN_ALPHA = 0.01;

/** Elements in the canvas that aren't content. */
const NOT_CONTENT =
	".block-list-appender, .block-editor-inserter, .block-editor-default-block-appender, .components-placeholder";

const images = new Map();

let probe;

/**
 * A CSS color as red, green, blue (0 to 255) and alpha (0 to 1), read
 * through a 1px canvas so every color format the browser knows works.
 *
 * @param {string} color A CSS color.
 * @return {number[]} [r, g, b, a].
 */
function rgba(color) {
	probe ??= document
		.createElement("canvas")
		.getContext("2d", { willReadFrequently: true });
	probe.clearRect(0, 0, 1, 1);
	probe.fillStyle = "#0000";
	probe.fillStyle = color;
	probe.fillRect(0, 0, 1, 1);
	const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;

	return [r, g, b, a / 255];
}

/**
 * Relative luminance of a color (WCAG).
 *
 * @param {number[]} color [r, g, b] from 0 to 255.
 * @return {number} From 0 to 1.
 */
function luminance([r, g, b]) {
	const linear = (channel) => {
		const value = channel / 255;

		return value <= 0.04045
			? value / 12.92
			: ((value + 0.055) / 1.055) ** 2.4;
	};

	return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/**
 * The contrast ratio of two colors (WCAG), from 1 to 21.
 *
 * @param {number[]} first  [r, g, b].
 * @param {number[]} second [r, g, b].
 * @return {number} The ratio.
 */
export function contrastRatio(first, second) {
	const [light, dark] = [luminance(first), luminance(second)].sort(
		(a, b) => b - a
	);

	return (light + 0.05) / (dark + 0.05);
}

/**
 * Splits a CSS list at its top-level commas, leaving commas inside
 * parentheses, e.g. in rgb(), alone.
 *
 * @param {string} value A CSS value.
 * @return {string[]} The items, trimmed.
 */
function splitList(value) {
	const items = [];
	let depth = 0;
	let start = 0;

	for (let index = 0; index < value.length; index++) {
		const character = value[index];

		if (character === "(") {
			depth++;
		} else if (character === ")") {
			depth--;
		} else if (character === "," && depth === 0) {
			items.push(value.slice(start, index).trim());
			start = index + 1;
		}
	}

	items.push(value.slice(start).trim());

	return items;
}

/**
 * Loads an image, once per URL. Asked for with CORS first, since an image
 * from another site that allows it can still be read; one that doesn't
 * loads without and makes the canvas unreadable, which measure() reports.
 *
 * @param {string} url Image URL.
 * @return {Promise<HTMLImageElement>} The loaded image.
 */
function loadImage(url) {
	if (!images.has(url)) {
		const load = (cors) =>
			new Promise((resolve, reject) => {
				const image = new window.Image();

				if (cors) {
					image.crossOrigin = "anonymous";
				}

				image.onload = () => resolve(image);
				image.onerror = reject;
				image.src = url;
			});

		const same =
			new URL(url, document.baseURI).origin === window.location.origin;

		images.set(
			url,
			same ? load(false) : load(true).catch(() => load(false))
		);
	}

	return images.get(url);
}

/**
 * A length in a background-size or position, in px.
 *
 * @param {string} value  e.g. "40%" or "12px".
 * @param {number} length The length a percentage is of.
 * @return {number|null} px, or null when it isn't a plain length.
 */
function toPx(value, length) {
	const match = /^(-?[\d.]+)(px|%)$/.exec(value);

	if (!match) {
		return null;
	}

	return match[2] === "%"
		? (Number(match[1]) / 100) * length
		: Number(match[1]);
}

/**
 * An image layer's drawn size (CSS background-size).
 *
 * @param {string} size   The layer's background-size.
 * @param {Object} area   The positioning area, {width, height}.
 * @param {Object} source The image, {width, height}.
 * @return {number[]|null} [width, height], or null when the size isn't understood.
 */
function layerSize(size, area, source) {
	const ratio = source.width / source.height;

	if (size === "cover" || size === "contain") {
		const scale = (size === "cover" ? Math.max : Math.min)(
			area.width / source.width,
			area.height / source.height
		);

		return [source.width * scale, source.height * scale];
	}

	const [w = "auto", h = "auto"] = size.split(/\s+/);
	let width = w === "auto" ? null : toPx(w, area.width);
	let height = h === "auto" ? null : toPx(h, area.height);

	if ((w !== "auto" && width === null) || (h !== "auto" && height === null)) {
		return null;
	}

	if (width === null && height === null) {
		return [source.width, source.height];
	}

	width ??= height * ratio;
	height ??= width / ratio;

	return [width, height];
}

/**
 * Draws an image layer the way CSS paints a background image.
 *
 * @param {CanvasRenderingContext2D}          context The canvas.
 * @param {HTMLImageElement|HTMLVideoElement} image   The image.
 * @param {Object}                            source  Its size, {width, height}.
 * @param {Object}                            area    Where it's positioned, {x, y, width, height}.
 * @param {Object}                            style   The layer's size, position and repeat.
 * @param {Object}                            box     The block's box, {width, height}, which clips it.
 * @return {boolean} Whether it was drawn.
 */
function drawImageLayer(context, image, source, area, style, box) {
	const size = layerSize(style.size, area, source);

	if (!size) {
		return false;
	}

	const [width, height] = size;
	const [px = "50%", py = "50%"] = style.position.split(/\s+/);
	const x = toPx(px, area.width - width);
	const y = toPx(py, area.height - height);

	if (x === null || y === null || !width || !height) {
		return false;
	}

	const [repeatX, repeatY] =
		{
			repeat: [true, true],
			"repeat-x": [true, false],
			"repeat-y": [false, true],
		}[style.repeat] ??
		style.repeat.split(/\s+/).map((r) => r !== "no-repeat");

	const startX = area.x + x;
	const startY = area.y + y;
	const fromX = repeatX ? startX - Math.ceil(startX / width) * width : startX;
	const fromY = repeatY
		? startY - Math.ceil(startY / height) * height
		: startY;
	const toX = repeatX ? box.width : fromX + 1;
	const toY = repeatY ? box.height : fromY + 1;

	for (let left = fromX; left < toX; left += width) {
		for (let top = fromY; top < toY; top += height) {
			context.drawImage(image, left, top, width, height);
		}
	}

	return true;
}

/**
 * A gradient's color stops, with positions filled in the way CSS does.
 *
 * @param {string[]} parts  The stops, e.g. "rgb(0, 0, 0) 40%".
 * @param {number}   length The gradient line's length, for px positions.
 * @return {Array<[number, string]>|null} [offset from 0 to 1, color], or null when not understood.
 */
function colorStops(parts, length) {
	const stops = [];

	for (const part of parts) {
		const match =
			/^(.*?\)|#[\da-f]+|[a-z]+)((?:\s+-?[\d.]+(?:%|px))*)$/i.exec(part);

		if (!match) {
			return null;
		}

		const positions = match[2]
			.trim()
			.split(/\s+/)
			.filter(Boolean)
			.map(
				(position) =>
					toPx(position, 1) / (position.endsWith("px") ? length : 1)
			);

		if (!positions.length) {
			stops.push([null, match[1]]);
		}

		positions.forEach((position) => stops.push([position, match[1]]));
	}

	if (stops.length < 2) {
		return null;
	}

	stops[0][0] ??= 0;
	stops[stops.length - 1][0] ??= 1;

	// Positions never go back, and missing ones are spread evenly.
	let last = 0;

	for (let index = 0; index < stops.length; index++) {
		if (stops[index][0] === null) {
			const next = stops.findIndex(
				(stop, i) => i > index && stop[0] !== null
			);
			const step = (stops[next][0] - last) / (next - index + 1);

			stops[index][0] = last + step;
		}

		stops[index][0] = Math.max(stops[index][0], last);
		last = stops[index][0];
	}

	return stops.map(([offset, color]) => [
		Math.min(1, Math.max(0, offset)),
		color,
	]);
}

/**
 * A linear gradient's angle in radians, clockwise from up, as CSS reads it.
 *
 * @param {string} first The gradient's first argument.
 * @param {Object} box   {width, height}.
 * @return {number[]} [angle, 1 if the first argument was the direction, else 0].
 */
function linearAngle(first, box) {
	const units = {
		deg: Math.PI / 180,
		grad: Math.PI / 200,
		rad: 1,
		turn: Math.PI * 2,
	};
	const angle = /^(-?[\d.]+)(deg|grad|rad|turn)$/.exec(first);

	if (angle) {
		return [Number(angle[1]) * units[angle[2]], 1];
	}

	if (!first.startsWith("to ")) {
		return [Math.PI, 0];
	}

	const sides = first.slice(3).split(/\s+/);
	const x =
		(sides.includes("right") ? 1 : 0) - (sides.includes("left") ? 1 : 0);
	const y =
		(sides.includes("bottom") ? 1 : 0) - (sides.includes("top") ? 1 : 0);
	// A corner points away from the other diagonal, so it depends on the box.
	const vx = y ? x * box.height : x;
	const vy = x ? y * box.width : y;

	return [Math.atan2(vx, -vy), 1];
}

/**
 * Draws a CSS linear or radial gradient over the box.
 *
 * @param {CanvasRenderingContext2D} context The canvas.
 * @param {string}                   value   e.g. "linear-gradient(90deg, rgb(0, 0, 0) 0%, …)".
 * @param {Object}                   box     {width, height}.
 * @return {boolean} Whether it was drawn.
 */
function drawGradient(context, value, box) {
	const match = /^(linear|radial)-gradient\((.*)\)$/.exec(value);

	if (!match) {
		return false;
	}

	const args = splitList(match[2]);
	const { width, height } = box;
	let gradient;

	if (match[1] === "linear") {
		const [angle, skip] = linearAngle(args[0], box);
		const dx = Math.sin(angle);
		const dy = -Math.cos(angle);
		const length = Math.abs(width * dx) + Math.abs(height * dy);
		const stops = colorStops(args.slice(skip), length);

		if (!stops) {
			return false;
		}

		gradient = context.createLinearGradient(
			width / 2 - (dx * length) / 2,
			height / 2 - (dy * length) / 2,
			width / 2 + (dx * length) / 2,
			height / 2 + (dy * length) / 2
		);
		stops.forEach(([offset, color]) =>
			gradient.addColorStop(offset, color)
		);
		context.fillStyle = gradient;
		context.fillRect(0, 0, width, height);

		return true;
	}

	// Radial: a circle or ellipse at a percentage position (the center by
	// default), to its closest side or farthest corner. Other sizes and
	// positions aren't measured.
	const shape =
		/^(circle|ellipse)?\s*(closest-side|farthest-corner)?\s*(?:at (\d+(?:\.\d+)?)% (\d+(?:\.\d+)?)%)?$/.exec(
			args[0]
		);
	const isColor = !shape || !args[0];
	const [, kind = "", size = "", left = "50", top = "50"] = isColor
		? []
		: shape;
	const cx = (width * Number(left)) / 100;
	const cy = (height * Number(top)) / 100;
	const nearX = Math.min(cx, width - cx);
	const nearY = Math.min(cy, height - cy);
	const farX = Math.max(cx, width - cx);
	const farY = Math.max(cy, height - cy);
	let rx;
	let ry;

	if (size === "closest-side" && kind === "circle") {
		rx = Math.min(nearX, nearY);
		ry = rx;
	} else if (size === "closest-side") {
		rx = nearX;
		ry = nearY;
	} else if (kind === "circle") {
		rx = Math.hypot(farX, farY);
		ry = rx;
	} else if (nearX && nearY) {
		// Through the farthest corner, shaped like the closest-side ellipse.
		const ratio = nearX / nearY;

		ry = Math.hypot(farX / ratio, farY);
		rx = ratio * ry;
	} else {
		rx = farX * Math.SQRT2;
		ry = farY * Math.SQRT2;
	}

	const stops = colorStops(isColor ? args : args.slice(1), rx);

	if (!stops || !rx || !ry) {
		return false;
	}

	context.save();
	context.translate(cx, cy);
	context.scale(1, ry / rx);
	gradient = context.createRadialGradient(0, 0, 0, 0, 0, rx);
	stops.forEach(([offset, color]) => gradient.addColorStop(offset, color));
	context.fillStyle = gradient;
	context.fillRect(-cx, -cy * (rx / ry), width, height * (rx / ry));
	context.restore();

	return true;
}

/**
 * Paints one element's or pseudo-element's background: its color, then its
 * image layers from the last (bottom) to the first.
 *
 * @param {CanvasRenderingContext2D} context The canvas.
 * @param {CSSStyleDeclaration}      style   Computed style.
 * @param {Object}                   box     The block's box, {width, height, left, top}.
 * @return {Promise<string|null>} Why it couldn't be painted, or null.
 */
async function paintBackground(context, style, box) {
	const color = rgba(style.backgroundColor);

	if (color[3] >= MIN_ALPHA) {
		context.fillStyle = style.backgroundColor;
		context.fillRect(0, 0, box.width, box.height);
	}

	if (style.backgroundImage === "none") {
		return null;
	}

	const layers = splitList(style.backgroundImage);
	let loaded;

	try {
		loaded = await Promise.all(
			layers.map((layer) => {
				const url = /^url\("?(.*?)"?\)$/.exec(layer);

				return url ? loadImage(url[1]) : null;
			})
		);
	} catch {
		return "image";
	}

	const view = context.canvas.ownerDocument.defaultView ?? window;

	for (let index = layers.length - 1; index >= 0; index--) {
		const layer = layers[index];
		const image = loaded[index];
		// The layer's value of a background property; shorter lists repeat.
		const at = (property) => {
			const values = splitList(style[property]);

			return values[index % values.length];
		};

		if (!image) {
			if (!drawGradient(context, layer, box)) {
				return "gradient";
			}

			continue;
		}

		// A fixed background is positioned in the window, not the block.
		const area =
			at("backgroundAttachment") === "fixed"
				? {
						x: -box.left,
						y: -box.top,
						width: view.innerWidth,
						height: view.innerHeight,
					}
				: { x: 0, y: 0, width: box.width, height: box.height };
		const drawn = drawImageLayer(
			context,
			image,
			{ width: image.naturalWidth, height: image.naturalHeight },
			area,
			{
				size: at("backgroundSize"),
				position: at("backgroundPosition"),
				repeat: at("backgroundRepeat"),
			},
			box
		);

		if (!drawn) {
			return "image";
		}
	}

	return null;
}

/**
 * Paints a pseudo-element's background when it has one, with its opacity.
 *
 * @param {CanvasRenderingContext2D} context The canvas.
 * @param {Element}                  element The block.
 * @param {string}                   pseudo  "::before" or "::after".
 * @param {Object}                   box     The block's box.
 * @return {Promise<string|null>} Why it couldn't be painted, or null.
 */
async function paintPseudo(context, element, pseudo, box) {
	const style = element.ownerDocument.defaultView.getComputedStyle(
		element,
		pseudo
	);

	if (style.content === "none" || style.display === "none") {
		return null;
	}

	context.save();
	context.globalAlpha = Number(style.opacity);
	const reason = await paintBackground(context, style, box);
	context.restore();

	return reason;
}

/**
 * Paints the frame the background video shows, covering the block as
 * object-fit: cover does. A hidden video (phones, reduced motion) is skipped.
 *
 * @param {CanvasRenderingContext2D} context The canvas.
 * @param {Element}                  element The block.
 * @param {Object}                   box     The block's box.
 * @return {Promise<string|null>} Why it couldn't be painted, or null.
 */
async function paintVideo(context, element, box) {
	const video = element.querySelector(
		":scope > .codexa-background-video video"
	);

	if (!video || !video.getClientRects().length) {
		return null;
	}

	if (video.readyState < 2) {
		await new Promise((resolve) => {
			video.addEventListener("loadeddata", resolve, { once: true });
			setTimeout(resolve, 3000);
		});
	}

	if (video.readyState < 2 || !video.videoWidth) {
		return "video";
	}

	drawImageLayer(
		context,
		video,
		{ width: video.videoWidth, height: video.videoHeight },
		{ x: 0, y: 0, width: box.width, height: box.height },
		{ size: "cover", position: "50% 50%", repeat: "no-repeat" },
		box
	);

	return null;
}

/**
 * Whether an element paints a background of its own: a color, an image or
 * gradient, a video, or an overlay.
 *
 * @param {Element} element The element.
 * @return {boolean} Whether it does.
 */
function hasBackground(element) {
	const view = element.ownerDocument.defaultView;
	const style = view.getComputedStyle(element);

	if (
		style.backgroundImage !== "none" ||
		rgba(style.backgroundColor)[3] >= MIN_ALPHA
	) {
		return true;
	}

	if (element.querySelector(":scope > .codexa-background-video")) {
		return true;
	}

	return ["::before", "::after"].some((pseudo) => {
		const layer = view.getComputedStyle(element, pseudo);

		return (
			layer.content !== "none" &&
			Number(layer.opacity) > 0 &&
			(layer.backgroundImage !== "none" ||
				rgba(layer.backgroundColor)[3] >= MIN_ALPHA)
		);
	});
}

/**
 * Whether only a flat color is behind the element, which WordPress's check
 * already handles.
 *
 * @param {Element} element An element with a background.
 * @return {boolean} Whether it's a plain color.
 */
function isPlainColor(element) {
	const view = element.ownerDocument.defaultView;
	const style = view.getComputedStyle(element);
	const pseudoPaints = ["::before", "::after"].some((pseudo) => {
		const layer = view.getComputedStyle(element, pseudo);

		return layer.content !== "none" && layer.backgroundImage !== "none";
	});

	return (
		style.backgroundImage === "none" &&
		!pseudoPaints &&
		!element.querySelector(":scope > .codexa-background-video") &&
		!/has-codexa-overlay-/.test(element.className)
	);
}

/**
 * The nearest element, from this one up, that paints a background.
 *
 * @param {Element} element The element.
 * @return {Element|null} The element, or null when only the page is behind.
 */
function backgroundOf(element) {
	for (
		let node = element;
		node && node.nodeType === 1;
		node = node.parentElement
	) {
		if (node.matches("body, html")) {
			return null;
		}

		if (hasBackground(node)) {
			return node;
		}
	}

	return null;
}

/**
 * The value at a share of a sorted list.
 *
 * @param {number[]} values Sorted from low to high.
 * @param {number}   share  From 0 to 1.
 * @return {number} The value.
 */
const percentile = (values, share) =>
	values[Math.min(values.length - 1, Math.floor(values.length * share))];

/**
 * Measures the text inside a block against the image, video, gradient or
 * overlay behind it, which may be the block's own or an outer block's.
 *
 * @param {Element} element The block's element in the editor canvas.
 * @return {Promise<Object|null>} null when there's nothing to measure (no text, or a plain color behind it), otherwise:
 *     {status: "pass"|"fail", ratio, required, text, failing} with the hardest text to read, or
 *     {status: "unknown", reason} with reason "cross-origin", "image", "gradient" or "video".
 */
export async function measureTextContrast(element) {
	const doc = element.ownerDocument;
	const view = doc.defaultView;
	const owner = backgroundOf(element);

	if (!owner || isPlainColor(owner)) {
		return null;
	}

	// The text in front of this background, leaving out text in front of a
	// nearer background of its own, and the editor's own buttons.
	const texts = [];
	const walker = doc.createTreeWalker(element, view.NodeFilter.SHOW_TEXT);

	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		const parent = node.parentElement;

		if (
			node.data.trim() &&
			parent &&
			!parent.closest(NOT_CONTENT) &&
			backgroundOf(parent) === owner
		) {
			texts.push(node);
		}
	}

	if (!texts.length) {
		return null;
	}

	const rect = owner.getBoundingClientRect();
	const scale = Math.min(1, MAX_CANVAS / Math.max(rect.width, rect.height));
	const canvas = doc.createElement("canvas");

	canvas.width = Math.max(1, Math.round(rect.width * scale));
	canvas.height = Math.max(1, Math.round(rect.height * scale));

	const context = canvas.getContext("2d", { willReadFrequently: true });
	const box = {
		width: rect.width,
		height: rect.height,
		left: rect.left,
		top: rect.top,
	};

	context.scale(scale, scale);

	// What shows through a see-through background: the nearest solid color
	// further out, or white.
	let backdrop = "#fff";

	for (let node = owner.parentElement; node; node = node.parentElement) {
		const color = view.getComputedStyle(node).backgroundColor;

		if (rgba(color)[3] >= MIN_ALPHA) {
			backdrop = color;
			break;
		}
	}

	context.fillStyle = backdrop;
	context.fillRect(0, 0, box.width, box.height);

	// Painted in the stacking order of _design.scss: the block's background,
	// the zoom layer and video (z-index -2), then the overlay (-1).
	const reason =
		(await paintBackground(context, view.getComputedStyle(owner), box)) ??
		(await paintPseudo(context, owner, "::after", box)) ??
		(await paintVideo(context, owner, box)) ??
		(await paintPseudo(context, owner, "::before", box));

	if (reason) {
		return { status: "unknown", reason };
	}

	let pixels;

	try {
		pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
	} catch {
		return { status: "unknown", reason: "cross-origin" };
	}

	const pixelAt = (x, y) => {
		const px = Math.min(
			canvas.width - 1,
			Math.max(0, Math.round((x - rect.left) * scale))
		);
		const py = Math.min(
			canvas.height - 1,
			Math.max(0, Math.round((y - rect.top) * scale))
		);
		const index = (py * canvas.width + px) * 4;

		return [pixels[index], pixels[index + 1], pixels[index + 2]];
	};

	let worst = null;
	let failing = 0;

	for (const node of texts) {
		const style = view.getComputedStyle(node.parentElement);
		const [r, g, b, a] = rgba(style.color);
		const size = parseFloat(style.fontSize);
		const bold = Number(style.fontWeight) >= 700;
		const required =
			size >= LARGE_TEXT || (bold && size >= LARGE_BOLD_TEXT) ? 3 : 4.5;
		const range = doc.createRange();
		const ratios = [];

		range.selectNodeContents(node);

		for (const line of range.getClientRects()) {
			const left = Math.max(line.left, rect.left);
			const right = Math.min(line.right, rect.right);
			const step = Math.max(2, line.height / 4);

			for (let x = left + step / 2; x < right; x += step) {
				for (const share of [0.3, 0.5, 0.7]) {
					const y = line.top + line.height * share;

					if (y < rect.top || y > rect.bottom) {
						continue;
					}

					const behind = pixelAt(x, y);
					const text = [r, g, b].map(
						(channel, i) => channel * a + behind[i] * (1 - a)
					);

					ratios.push(contrastRatio(text, behind));
				}
			}
		}

		if (!ratios.length) {
			continue;
		}

		ratios.sort((x, y) => x - y);
		const ratio = percentile(ratios, PERCENTILE);

		if (ratio < required) {
			failing++;
		}

		if (!worst || ratio / required < worst.ratio / worst.required) {
			worst = { ratio, required, text: node.data.trim() };
		}
	}

	if (!worst) {
		return null;
	}

	return {
		status: worst.ratio < worst.required ? "fail" : "pass",
		ratio: Math.floor(worst.ratio * 10) / 10,
		required: worst.required,
		text: worst.text,
		failing,
	};
}
