export function normalizeListItems(payload) {
  const buckets = [payload?.items, payload?.shows, payload?.data].filter(Array.isArray);
  return (buckets[0] || []).filter(x => (x.type || x.mediatype || x.media_type) === 'show' || x.show || x.ids?.tmdb || x.tmdb);
}

export function watchedEpisodeSet(payload) {
  const episodes = [];
  const visit = value => {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) return value.forEach(visit);
    const hasEpisodeCoordinates = value.season != null || value.season_num != null || value.season_number != null || value.show?.season != null;
    const hasEpisodeNumber = value.episode != null || value.number != null || value.episode_num != null || value.episode_number != null || value.show?.episode != null;
    if (hasEpisodeCoordinates && hasEpisodeNumber && (value.show || value.ids || value.tmdb || value.show_id || value.parent_tmdb)) episodes.push(value);
    Object.values(value).forEach(child => { if (child && typeof child === 'object') visit(child); });
  };
  visit(payload);
  return new Set(episodes.map(e => {
    const showId = e.show?.ids?.tmdb ?? e.show?.tmdb ?? e.ids?.show?.tmdb ?? e.ids?.tmdb ?? e.tmdb ?? e.show_id ?? e.parent_tmdb;
    const season = e.season ?? e.season_num ?? e.season_number ?? e.show?.season?.number ?? e.show?.season_number;
    const episode = e.episode ?? e.number ?? e.episode_num ?? e.episode_number ?? e.show?.episode?.number ?? e.show?.episode_number;
    return `${Number(showId)}:${Number(season)}:${Number(episode)}`;
  }).filter(key => !key.startsWith('NaN:')));
}

export function chooseNextSeason(show, watched, now = new Date()) {
  const seasons = (show.seasons || []).filter(s => Number(s.season_number ?? s.number) > 0).sort((a,b) => (a.season_number ?? a.number) - (b.season_number ?? b.number));
  for (const season of seasons) {
    const n = Number(season.season_number ?? season.number);
    const episodes = (season.episodes || []).filter(e => Number(e.episode_number ?? e.episode ?? e.number) > 0);
    if (!episodes.length) continue;
    const aired = episodes.every(e => e.air_date && new Date(e.air_date) <= now);
    if (!aired) return null;
    const watchedCount=episodes.filter(e => watched.has(`${show.id}:${n}:${Number(e.episode_number ?? e.episode ?? e.number)}`)).length;
    if (watchedCount > 0 && watchedCount < episodes.length) return null;
    if (watchedCount === 0) { const next=episodes[0]; return { season: n, episode:Number(next.episode_number ?? next.episode ?? next.number), episodeTitle:next.name || next.title, episodeOverview:next.overview, episodeThumbnail:next.still_path, airDate:next.air_date, remaining: episodes.length }; }
  }
  return null;
}

export function eligibleShows(listItems, details, watchedByShow, now = new Date()) {
  const result = [];
  for (const item of listItems) {
    const id = Number(item.ids?.tmdb ?? item.tmdb ?? item.show?.ids?.tmdb);
    const show = details.get(id);
    if (!id || !show) continue;
    const next = chooseNextSeason({ ...show, id }, watchedByShow.get(id) || new Set(), now);
    if (next) result.push({ id, imdb: item.ids?.imdb || item.imdb || show.imdb_id, title: item.title || show.name, overview: show.overview, genres: (show.genres || []).map(g => g.name).filter(Boolean), seasonCount: show.number_of_seasons || (show.seasons || []).length, episodes: (show.seasons || []).flatMap(s => (s.episodes || []).map(e => ({ season: Number(s.season_number), episode: Number(e.episode_number), title: e.name || e.title, overview: e.overview, airDate: e.air_date, thumbnail: e.still_path }))), poster: item.poster || show.poster_path, backdrop: show.backdrop_path, year: item.year || show.first_air_date?.slice(0,4), ...next });
  }
  return result;
}

export function randomPick(items, random = Math.random) { return items.length ? items[Math.floor(random() * items.length)] : null; }
