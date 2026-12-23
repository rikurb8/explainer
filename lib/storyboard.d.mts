export type Video = { title: string; tts: object; scenes: { title: string; beats: string[] }[] };
export function parseVideo(source: string): Video;
export function storyboardPage(video: Video, css: string): string;
export function paceReport(video: Video, tts?: Video["tts"]): string;
