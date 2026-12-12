// Fonction serverless Vercel : bulletins tsunami officiels NOAA.
// Lit les flux Atom publics des centres NTWC (PAAQ) et PTWC (PHEB)
// sur tsunami.gov et renvoie un JSON léger.
const FEEDS = [
  { center: "NTWC (Alaska)", url: "https://www.tsunami.gov/events/xml/PAAQAtom.xml" },
  { center: "PTWC (Pacifique)", url: "https://www.tsunami.gov/events/xml/PHEBAtom.xml" },
];

function pick(xml, tag) {
  const m = xml.match(new RegExp("<" + tag + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + tag + ">", "i"));
  return m ? m[1].replace(/<!\[CDATA\[|\]\]>/g, "").trim() : "";
}
function pickAttr(xml, tag, attr) {
  const m = xml.match(new RegExp("<" + tag + "\\s[^>]*" + attr + "=\"([^\"]+)\"", "i"));
  return m ? m[1] : "";
}
function levelOf(title) {
  const t = title.toLowerCase();
  if (t.includes("warning")) return "warning";
  if (t.includes("advisory")) return "advisory";
  if (t.includes("watch")) return "watch";
  if (t.includes("threat")) return "threat";
  return "information";
}

export default async function handler(req, res) {
  const out = [];
  for (const feed of FEEDS) {
    try {
      const r = await fetch(feed.url, {
        headers: { "User-Agent": "Sentinelle-Seismes/1.0" },
      });
      if (!r.ok) continue;
      const xml = await r.text();
      const entries = xml.split(/<entry[\s>]/i).slice(1);
      for (const e of entries.slice(0, 6)) {
        const title = pick(e, "title").replace(/<[^>]+>/g, "").trim();
        if (!title) continue;
        const point = pick(e, "georss:point").split(/\s+/);
        const lat = parseFloat(point[0]);
        const lon = parseFloat(point[1]);
        out.push({
          center: feed.center,
          level: levelOf(title),
          title,
          updated: pick(e, "updated") || pick(e, "published"),
          summary: pick(e, "summary").replace(/<[^>]+>/g, "").trim().slice(0, 600),
          link: pickAttr(e, "link", "href"),
          lat: Number.isFinite(lat) ? lat : null,
          lon: Number.isFinite(lon) ? lon : null,
        });
      }
    } catch (err) {
      // Un centre muet ne doit pas masquer l'autre.
    }
  }
  out.sort((a, b) => String(b.updated).localeCompare(String(a.updated)));
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  return res.status(200).json({ generated: new Date().toISOString(), bulletins: out });
}
