import { getImage } from "astro:assets";
import type { ImageMetadata } from "astro";
import type { Shot } from "./site.ts";

const files = import.meta.glob<{ default: ImageMetadata }>("./shots/*.png", { eager: true });

/** An example's picture, in the sizes the pages show it in. */
export async function shotOf(id: string): Promise<Shot> {
	const file = files[`./shots/${id}.png`];
	if (file === undefined) throw new Error(`no picture of ${id}; run npm run shots`);
	const { width, height } = file.default;
	const widths = [480, 800, 1200, 1600].filter((size) => size < width);
	const image = await getImage({ src: file.default, format: "webp", quality: 82, widths: [...widths, width] });
	return { src: image.src, srcSet: image.srcSet.attribute, width, height };
}
