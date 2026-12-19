export type AcademyVideoSource =
  | { kind: "embed"; src: string }
  | { kind: "file"; src: string };

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const VIMEO_ID = /^\d+$/;

export function getAcademyVideoSource(value: string | undefined): AcademyVideoSource | null {
  if (!value?.trim()) return null;

  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:") return null;

    const host = url.hostname.toLowerCase();
    if (["youtube.com", "www.youtube.com", "m.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com", "youtu.be"].includes(host)) {
      const videoId = host === "youtu.be"
        ? url.pathname.split("/").filter(Boolean)[0]
        : url.searchParams.get("v") ?? url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1];
      return videoId && YOUTUBE_ID.test(videoId)
        ? { kind: "embed", src: `https://www.youtube-nocookie.com/embed/${videoId}` }
        : null;
    }

    if (["vimeo.com", "www.vimeo.com", "player.vimeo.com"].includes(host)) {
      const videoId = url.pathname.match(/(?:^|\/)(?:video\/)?(\d+)(?:\/|$)/)?.[1];
      return videoId && VIMEO_ID.test(videoId)
        ? { kind: "embed", src: `https://player.vimeo.com/video/${videoId}` }
        : null;
    }

    return /\.(?:mp4|webm|ogg)$/i.test(url.pathname)
      ? { kind: "file", src: url.toString() }
      : null;
  } catch {
    return null;
  }
}

export function isValidAcademyVideoUrl(value: string): boolean {
  return getAcademyVideoSource(value) !== null;
}
