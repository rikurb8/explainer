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
