import { scanMegaSharedFolder } from "../worker/mega-scan-service.js";

const folders = [
  { section: "Morning", shareUrl: "https://mega.nz/folder/J4NWybLS#nW5-_7b4jkEXXireUdWcKQ" },
  { section: "Jumuah", shareUrl: "https://mega.nz/folder/IgMihZDL#TwkEzJiz6yd-qxPyHn2jJg" },
  { section: "Shubguzari", shareUrl: "https://mega.nz/folder/Y4EHCD6B#NFTyCOtH0syyY1oISL7GGA" },
  { section: "Special", shareUrl: "https://mega.nz/folder/I0NHgajK#JHGoiVMW63egFSQ2i9uwzA" },
  { section: "Jalsa", shareUrl: "https://mega.nz/folder/dtlnGapY#Gd4EnWxoV3XTN32waoMp6w" },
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
