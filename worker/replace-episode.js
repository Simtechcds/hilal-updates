import { lectureDateFromText, titleKey } from "./published-catalogue.js";

export const episodeIdOf = (episode) =>
  String(episode?.id || episode?.episode_id || episode?.episodeId || "").trim();

export const episodeTitleOf = (episode) =>
  String(episode?.title || episode?.itunes_title || episode?.name || "").trim();

export const episodeDateOf = (episode) =>
  lectureDateFromText(episode?.date || episode?.published_date || episode?.publishedDate || "") ||
  lectureDateFromText(episodeTitleOf(episode));

/**
 * The episode already in this category. A title match wins.
 * Otherwise the only episode on that day in the show is the one to replace.
 * More than one match is refused so a second lecture is not removed.
 */
export const pickEpisodeToReplace = (episodes, { title = "", recordedAt = "" } = {}) => {
  const list = (Array.isArray(episodes) ? episodes : []).filter((episode) => episodeIdOf(episode));
  const wanted = titleKey(title);
  const byTitle = wanted
    ? list.filter((episode) => titleKey(episodeTitleOf(episode)) === wanted)
    : [];
  if (byTitle.length === 1) return { episode: byTitle[0] };
  if (byTitle.length > 1) return { episode: null, ambiguous: true };

  const day = lectureDateFromText(recordedAt) || lectureDateFromText(title);
  if (!day) return { episode: null, ambiguous: false };
  const byDate = list.filter((episode) => episodeDateOf(episode) === day);
  if (byDate.length === 1) return { episode: byDate[0] };
  if (byDate.length > 1) return { episode: null, ambiguous: true };
  return { episode: null, ambiguous: false };
};
