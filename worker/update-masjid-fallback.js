/**
 * Helper script to fetch latest Masjid Site recordings
 * Run this with: node worker/update-masjid-fallback.js
 * 
 * This will fetch the latest recordings from the Masjid Site
 * and output them in a format you can copy into audio-sources.ts
 */

import { fetchWithTimeout } from "./http.js";

const MASJID_SITE_PAGES = [
  { slug: "fajr", label: "Fajr", url: "https://alhilal.co.za/2026.html#fajr" },
  { slug: "jumuah", label: "Jumuah", url: "https://alhilal.co.za/2026.html#jumuah" },
  { slug: "special", label: "Special", url: "https://alhilal.co.za/2026.html#special" },
];

function extractIframeUrl(pageContent) {
  const iframeMatch = pageContent.match(/<iframe[^>]+src=["']([^"']+)["']/i);
  return iframeMatch ? iframeMatch[1] : null;
}

function extractMp3Urls(content) {
  const mp3Pattern = /https?:\/\/[^\s"'<>]+\.mp3/gi;
  const matches = content.matchAll(mp3Pattern);
  const urls = new Set();
  
  for (const match of matches) {
    urls.add(match[0]);
  }
  
  return Array.from(urls);
}

async function fetchMasjidSiteRecordings() {
  console.log('Fetching latest Masjid Site recordings...\n');
  
  const allRecordings = [];
  
  for (const page of MASJID_SITE_PAGES) {
    console.log(`Scanning ${page.label}...`);
    
    try {
      // Fetch the main page
      const pageResponse = await fetchWithTimeout(page.url);
      if (!pageResponse.ok) {
        console.log(`  ❌ Failed to fetch ${page.label} page`);
        continue;
      }
      
      const pageContent = await pageResponse.text();
      
      // Extract iframe URL
      const iframeUrl = extractIframeUrl(pageContent);
      if (!iframeUrl) {
        console.log(`  ❌ No iframe found in ${page.label} page`);
        continue;
      }
      
      console.log(`  Found iframe: ${iframeUrl}`);
      
      // Fetch iframe content
      const iframeResponse = await fetchWithTimeout(iframeUrl);
      if (!iframeResponse.ok) {
        console.log(`  ❌ Failed to fetch iframe content`);
        continue;
      }
      
      const iframeContent = await iframeResponse.text();
      
      // Extract MP3 URLs
      const mp3Urls = extractMp3Urls(iframeContent);
      
      console.log(`  ✓ Found ${mp3Urls.length} recordings`);
      
      for (const url of mp3Urls) {
        const filename = url.split('/').pop();
        const dateMatch = filename.match(/(\d{2})-(\w+)-(\d{4})/);
        
        allRecordings.push({
          page: page.label,
          slug: page.slug,
          url,
          filename,
          date: dateMatch ? `${dateMatch[3]}-${dateMatch[2]}-${dateMatch[1]}` : 'unknown',
        });
      }
      
    } catch (error) {
      console.log(`  ❌ Error: ${error.message}`);
    }
  }
  
  // Sort by date (newest first)
  allRecordings.sort((a, b) => b.date.localeCompare(a.date));
  
  console.log('\n' + '='.repeat(80));
  console.log('LATEST RECORDINGS (Copy this into audio-sources.ts):');
  console.log('='.repeat(80) + '\n');
  
  console.log('const MASJID_SITE_FALLBACK_ITEMS: SourceScanItem[] = [');
  
  for (const recording of allRecordings.slice(0, 10)) {
    const id = `masjid-site-${recording.slug}-${recording.date}`;
    console.log(`  {`);
    console.log(`    id: "${id}",`);
    console.log(`    title: "${recording.page} • ${recording.filename}",`);
    console.log(`    audioUrl: "${recording.url}",`);
    console.log(`  },`);
  }
  
  console.log('];');
  
  console.log('\n' + '='.repeat(80));
  console.log(`Total recordings found: ${allRecordings.length}`);
  console.log('='.repeat(80));
}

// Run the script
fetchMasjidSiteRecordings().catch(error => {
  console.error('Script failed:', error);
  process.exit(1);
});
