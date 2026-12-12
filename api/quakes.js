// Fonction serverless Vercel : proxy du flux USGS (séismes M2.5+ de la semaine).
export default async function handler(req, res) {
  try {
    const r = await fetch(
      "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson",
      { headers: { "User-Agent": "Sentinelle-Seismes/1.0" } }
    );
    if (!r.ok) return res.status(502).send("USGS HTTP " + r.status);
    res.setHeader("Content-Type", "application/geo+json; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
    return res.status(200).send(await r.text());
  } catch (e) {
    return res.status(502).send("USGS fetch failed");
  }
}
