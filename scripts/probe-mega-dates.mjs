import { scanMegaSharedFolder } from "../worker/mega-scan-service.js";

const folders = [
  { section: "Morning", shareUrl: "https://mega.nz/folder/wwlimDBS#Ep4AuLoTpLyNel65CXYiYQ" },
  { section: "Jumuah", shareUrl: "https://mega.nz/folder/Np9HGAyB#tnlvytvggIZ3tlhwkrC_0A" },
  { section: "Shubguzari", shareUrl: "https://mega.nz/folder/h48nVRpA#VkvQPOm3-EDfTULPI5sSQQ" },
  { section: "Special", shareUrl: "https://mega.nz/folder/ZgFhyYTZ#bLC6bt-OhTCEKOKtjHMO2Q" },
  { section: "Jalsa", shareUrl: "https://mega.nz/folder/o4N3WRSB#vmDqzUfRaEBSGoPnpQpd0g" },
];

for (const folder of folders) {
  try {
    const result = await scanMegaSharedFolder({ shareUrl: folder.shareUrl, limit: 500 });
    const dates = result.items
      .map((item) => item.recordedAt?.slice(0, 10))
      .filter(Boolean)
      .sort((a, b) => b.localeCompare(a));
    const latest = dates[0] ?? "none";
    const earliest = dates.at(-1) ?? "none";
    console.log(`\n=== ${folder.section} ===`);
    console.log("Status:", result.status, "| items:", result.items.length);
    console.log("Latest date:", latest, "| Earliest in sample:", earliest);
    console.log("Top 5:", result.items.slice(0, 5).map((i) => `${i.recordedAt?.slice(0, 10) ?? "?"} | ${i.title.slice(0, 70)}`));
  } catch (error) {
    console.log(`\n=== ${folder.section} === FAILED`);
    console.log(error instanceof Error ? error.message : String(error));
  }
}
