import { accessSync, constants } from "node:fs";
import path from "node:path";

const MAC = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const LINUX = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"];

/** Chrome's executable: CHROME_PATH, else where the platform keeps it. One that is not there is for the caller to miss. */
export function findChrome(env = process.env, platform = process.platform) {
	if (env.CHROME_PATH) return env.CHROME_PATH;
	if (platform === "win32") {
		const roots = [env.PROGRAMFILES, env["PROGRAMFILES(X86)"], env.LOCALAPPDATA].filter(Boolean);
		const files = roots.map((root) => path.join(root, "Google/Chrome/Application/chrome.exe"));
		return files.find(runs) ?? files[0] ?? "chrome.exe";
	}
	if (platform !== "linux") return MAC;
	const files = (env.PATH ?? "").split(path.delimiter).filter(Boolean).flatMap((folder) => LINUX.map((name) => path.join(folder, name)));
	return files.find(runs) ?? "/usr/bin/google-chrome";
}

function runs(file) {
	try {
		accessSync(file, constants.X_OK);
		return true;
	} catch {
		return false;
	}
}

// Chrome on macOS runs from a temporary clone of its app. Another Chrome that starts or quits meanwhile may delete the
// clone, and the new one aborts at its launch (SIGABRT, "Library not loaded"). A headless run only writes its own
// output, so it is started again.
const LAUNCHES = 3;

/** Runs `launch`, a headless Chrome's run, again when Chrome aborted; any other failure is thrown at once. */
export function relaunched(launch) {
	for (let left = LAUNCHES - 1; ; left--) {
		try {
			return launch();
		} catch (error) {
			if (error.signal !== "SIGABRT" || left === 0) throw error;
		}
	}
}
