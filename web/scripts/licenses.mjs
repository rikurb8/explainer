// Puts the licenses of what library/app bundles beside it, as it is committed and copied around.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const FILES = [
	["react and react-dom", "react/LICENSE"],
	["@base-ui/react", "@base-ui/react/LICENSE"],
	["@earendil-works/elanor-react", "@earendil-works/elanor-react/LICENSE"],
	["@earendil-works/elanor-react, third parties", "@earendil-works/elanor-react/THIRD-PARTY-NOTICES"],
	["@earendil-works/design-tokens", "@earendil-works/design-tokens/LICENSE"],
	// Its package names the license, Apache-2.0, without the text.
	["@earendil-works/elanor-icons-react (Material Symbols)", "../scripts/apache-2.0.txt"],
	...["niphra-serif", "niphra-serif-extended", "niphra-arabic", "niphra-mono"].map((font) => [`the ${font} fonts`, `@earendil-works/elanor-fonts/licenses/${font}.txt`]),
];
const missing = FILES.filter(([, file]) => !existsSync(at(`../node_modules/${file}`)));
if (missing.length > 0) throw new Error(`no license file: ${missing.map(([, file]) => file).join(", ")}`);
writeFileSync(at("../../library/app/licenses.txt"), FILES.map(([name, file]) => `== ${name} ==\n\n${readFileSync(at(`../node_modules/${file}`), "utf8").trim()}\n`).join("\n\n"));
