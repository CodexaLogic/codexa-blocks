/**
 * Shared editor bundle, registered as the "codexa-blocks-editor" script.
 *
 * Defines window.codexaBlocks, the shared editor package that blocks
 * import as "@codexa-blocks/editor" (see webpack.config.js). Frozen so
 * no block can overwrite a shared export at runtime. Also loads the styles
 * of the shared controls (editor.scss), and adds the text contrast check to
 * other blocks' Color panels (text-contrast.js).
 */
import * as editorPackage from "../shared/index.js";
import "./editor.scss";
import "./text-contrast.js";

window.codexaBlocks = Object.freeze({ ...editorPackage });
