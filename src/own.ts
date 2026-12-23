// What the plugin's facets share and no other plugin uses.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { PageId } from "./contract.ts";
import { explainerPlugin } from "./plugin.ts";

/** Below it: the place, the page, and `v<version>` or `l<lesson>`. */
export const FRAME_PATH = explainerPlugin.route("frame");
/** Below it: the place, the page and the file's name. */
export const FILE_PATH = explainerPlugin.route("file");

export const pathOf = (route: string, workspace: WorkspaceId, page: PageId, name: string) =>
	`${route}/${encodeURIComponent(workspace)}/${encodeURIComponent(page)}/${encodeURIComponent(name)}`;

/** A page's HTML file by its version: made when asked, never stored. */
export const HTML_FILE = /^v([1-9][0-9]{0,8})\.html$/;
