/** Draws the 1200x630 picture that message apps show for a SeatScout link. */
import { ImageResponse } from "next/og";
import type { EventDetails } from "./eventDetails";

export const SHARE_SIZE = { width: 1200, height: 630 };

const wordmark = (size: number) => (
  <div style={{ display: "flex", fontSize: size, color: "#ffffff" }}>
    Seat<span style={{ color: "#9d8fff" }}>Scout</span>
  </div>
);

/** Logos are fetched here first, so a missing one can't break the whole picture. */
async function logoData(url?: string): Promise<string | undefined> {
  if (!url) return undefined;
  try {
    const res = await fetch(url, { next: { revalidate: 86_400 }, signal: AbortSignal.timeout(5_000) });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !/^image\/(png|jpe?g)/.test(type)) return undefined;
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return undefined;
  }
}

function respond(picture: React.ReactElement, cacheSeconds: number) {
  return new ImageResponse(picture, {
    ...SHARE_SIZE,
    // The default is a year, but games get moved
    headers: { "Cache-Control": `public, max-age=0, s-maxage=${cacheSeconds}` },
  });
}

/** "Lakers at Knicks" on both teams' colours, or a plain card for anything without logos. */
export async function eventShareImage({ title, when, location, teams }: EventDetails) {
  if (!title) return siteShareImage(60);

  const [away, home] = await Promise.all([logoData(teams?.away.logo), logoData(teams?.home.logo)]);
  const awayColor = `#${teams?.away.color || "2a2840"}`;
  const homeColor = `#${teams?.home.color || "2a2840"}`;
  const logo = (src: string) => (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 270, height: 270, borderRadius: 135, background: "rgba(255,255,255,0.92)" }}>
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
      <img src={src} width={190} height={190} style={{ objectFit: "contain" }} />
    </div>
  );

  return respond(
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: "#0e0d18" }}>
      {away && home ? (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 70, height: 390, backgroundImage: `linear-gradient(105deg, ${awayColor} 0%, ${awayColor} 49.8%, ${homeColor} 50.2%, ${homeColor} 100%)` }}>
          {logo(away)}
          <div style={{ display: "flex", fontSize: 64, color: "#ffffff" }}>@</div>
          {logo(home)}
        </div>
      ) : (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 390, backgroundImage: "linear-gradient(135deg, #2b2566 0%, #15132b 100%)" }}>
          {wordmark(110)}
        </div>
      )}
      <div style={{ display: "flex", flex: 1, flexDirection: "column", justifyContent: "center", padding: "0 56px" }}>
        <div style={{ display: "flex", fontSize: title.length > 44 ? 40 : 52, color: "#ffffff", lineHeight: 1.15 }}>
          {title.length > 90 ? `${title.slice(0, 88)}…` : title}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 16 }}>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 28, color: "#b9b7d3", lineHeight: 1.35, maxWidth: 860 }}>
            {when && <div style={{ display: "flex" }}>{when}</div>}
            {location && <div style={{ display: "flex" }}>{location.slice(0, 60)}</div>}
          </div>
          {away && home && wordmark(36)}
        </div>
      </div>
    </div>,
    3_600
  );
}

export function siteShareImage(cacheSeconds = 86_400) {
  return respond(
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: "100%", height: "100%", backgroundImage: "linear-gradient(135deg, #2b2566 0%, #0e0d18 70%)" }}>
      {wordmark(140)}
      <div style={{ display: "flex", marginTop: 20, fontSize: 40, color: "#b9b7d3" }}>
        One search for games, concerts and shows
      </div>
    </div>,
    cacheSeconds
  );
}
