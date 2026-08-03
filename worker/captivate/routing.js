import { normalizeValue } from "./shared.js";

const includesMatch = (candidates = [], value) => candidates.map(normalizeValue).includes(normalizeValue(value));

const routeMatches = (route, metadata) => {
  const album = metadata.album ?? metadata.category;
  const category = metadata.category ?? metadata.album;

  return (
    includesMatch(route.match?.album, album) ||
    includesMatch(route.match?.category, category)
  );
};

export const resolvePublishingRoute = ({ config, metadata }) => {
  const album = metadata.album ?? metadata.category;
  const category = metadata.category ?? metadata.album;
  const year = String(metadata.year ?? "");

  const specialRoute = config.specialRoutes?.find((route) => routeMatches(route, { album, category }));
  if (specialRoute) {
    return {
      routeId: specialRoute.id,
      feedUrl: specialRoute.feedUrl,
      artwork: specialRoute.artwork ?? config.artwork?.fallback,
      matchedBy: "specialRoute",
    };
  }

  const yearBasedRoute = config.yearBasedFeeds?.find((route) =>
    normalizeValue(route.album) === normalizeValue(album) ||
    normalizeValue(route.category) === normalizeValue(category),
  );

  if (yearBasedRoute) {
    const yearFeedUrl = yearBasedRoute.feeds?.[year];
    if (!yearFeedUrl) {
      throw new Error(`No year-based Captivate feed configured for ${album || category} ${year}.`);
    }

    return {
      routeId: `${yearBasedRoute.group}-${year}`,
      feedUrl: yearFeedUrl,
      artwork: yearBasedRoute.artwork ?? config.artwork?.fallback,
      matchedBy: "yearBasedFeed",
    };
  }

  const feedRoute = config.feeds?.find((route) => routeMatches(route, { album, category }));
  if (feedRoute) {
    return {
      routeId: feedRoute.id,
      feedUrl: feedRoute.feedUrl,
      artwork: feedRoute.artwork ?? config.artwork?.fallback,
      matchedBy: "feed",
    };
  }

  // Graceful fallback for any Shubguzari / Shubguzri variants to Saturday Morning feed
  if (/shub\s*guz/i.test(String(album || category || ""))) {
    const saturdayRoute = config.specialRoutes?.find((route) => route.id === "shubguzari-saturday");
    if (saturdayRoute) {
      return {
        routeId: saturdayRoute.id,
        feedUrl: saturdayRoute.feedUrl,
        artwork: saturdayRoute.artwork ?? config.artwork?.fallback,
        matchedBy: "shubguzariFallback",
      };
    }
  }

  throw new Error(
    `No Captivate feed mapping found for album "${album}" and category "${category}".`,
  );
};
