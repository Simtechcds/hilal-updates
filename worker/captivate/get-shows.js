import { fetchWithTimeout } from "../http.js";
import { readCaptivateRuntime } from "./runtime.js";
import { resolveFromRoot } from "./shared.js";

const CAPTIVATE_API_BASE_URL = "https://api.captivate.fm";

const getShows = async () => {
  const configPath = resolveFromRoot("config", "captivate-publishing.json");
  const runtime = await readCaptivateRuntime(configPath);

  if (!runtime.credentials.configured) {
    console.error("Credentials not configured");
    process.exit(1);
  }

  // Authenticate
  const authBody = new URLSearchParams({
    username: runtime.credentials.userId,
    token: runtime.credentials.apiKey,
  });

  const authResponse = await fetchWithTimeout(`${CAPTIVATE_API_BASE_URL}/authenticate/token`, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
    },
    body: authBody,
  });

  if (!authResponse.ok) {
    console.error(`Authentication failed: ${authResponse.status}`);
    process.exit(1);
  }

  const authData = await authResponse.json();
  const token = authData?.user?.token;

  // Get shows
  const showsResponse = await fetchWithTimeout(`${CAPTIVATE_API_BASE_URL}/users/${runtime.credentials.userId}/shows`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!showsResponse.ok) {
    console.error(`Shows fetch failed: ${showsResponse.status}`);
    process.exit(1);
  }

  const showsData = await showsResponse.json();
  const shows = showsData?.shows || [];

  console.log("\n=== YOUR CAPTIVATE SHOWS ===\n");
  
  const showIdMap = {};
  
  shows.forEach(show => {
    console.log(`Title: ${show.title}`);
    console.log(`Show ID: ${show.id}`);
    console.log(`Feed URL: ${show.feed_url || 'N/A'}`);
    console.log('---');
    
    if (show.feed_url) {
      showIdMap[show.feed_url] = show.id;
    }
  });

  console.log("\n=== SHOW ID MAP FOR .env.local ===\n");
  console.log(`CAPTIVATE_SHOW_ID_MAP=${JSON.stringify(showIdMap)}`);
  console.log("\nCopy the line above and paste it into your .env.local file");
};

getShows().catch(error => {
  console.error("Error:", error.message);
  process.exit(1);
});
