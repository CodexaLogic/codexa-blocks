/**
 * The device being edited, shared with WordPress's own preview.
 *
 * Reads and sets the editor's device preview (the Desktop / Tablet / Mobile
 * preview in the editor's top toolbar), so choosing Tablet in any Codexa
 * control resizes the canvas to a tablet, and choosing Tablet in WordPress's
 * preview switches every Codexa control. One switch for everything.
 *
 * Editors without that preview (such as the widgets screen) fall back to a
 * switch of our own. It changes which values the controls show and, since
 * the blocks there can't be resized, which device's styles they show
 * (device-emulation.js). It is kept here, outside any component, so every
 * control and toolbar on the screen shares it, the same as the preview.
 */
import { useDispatch, useSelect } from "@wordpress/data";
import { useSyncExternalStore } from "@wordpress/element";

import { emulateDevice } from "../utilities/device-emulation.js";

/** WordPress's device names => ours. */
const FROM_WORDPRESS = Object.freeze({
	Desktop: "desktop",
	Tablet: "tablet",
	Mobile: "mobile",
});

/** Our device names => WordPress's. */
const TO_WORDPRESS = Object.freeze({
	desktop: "Desktop",
	tablet: "Tablet",
	mobile: "Mobile",
});

/** The fallback switch's device, and who to tell when it changes. */
let localDevice = "desktop";
const listeners = new Set();

/**
 * @param {() => void} listener Called when the fallback device changes.
 * @return {() => void} Stops calling it.
 */
const subscribe = (listener) => {
	listeners.add(listener);

	return () => listeners.delete(listener);
};

/** @return {string} The fallback device. */
const getLocalDevice = () => localDevice;

/**
 * @param {string} device "desktop", "tablet" or "mobile"; anything else is ignored.
 */
const setLocalDevice = (device) => {
	if (!TO_WORDPRESS[device] || device === localDevice) {
		return;
	}

	localDevice = device;
	emulateDevice(device);
	listeners.forEach((listener) => listener());
};

/**
 * @return {[string, (device: string) => void]} The current device and a setter.
 */
export function useDevice() {
	const local = useSyncExternalStore(subscribe, getLocalDevice);

	const editorDevice = useSelect(
		(select) => select("core/editor")?.getDeviceType?.(),
		[]
	);
	const editor = useDispatch("core/editor");

	if (!editorDevice || !editor?.setDeviceType) {
		return [local, setLocalDevice];
	}

	return [
		FROM_WORDPRESS[editorDevice] ?? "desktop",
		(device) => editor.setDeviceType(TO_WORDPRESS[device] ?? "Desktop"),
	];
}
