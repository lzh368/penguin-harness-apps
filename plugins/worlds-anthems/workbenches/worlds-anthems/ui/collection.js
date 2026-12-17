// Recordings and SoundCloud IDs remain stable when the library order or locale changes.
const id = (track) => track.recording || track.soundcloudId;
const storeKey = "worlds-anthems.favorites";
const $ = (key) => document.getElementById(key);

export function matches(track, query) {
  const haystack = [
    track.name,
    track.artist,
    track.year,
    track.season,
    track.edition,
  ]
    .join(" ")
    .toLowerCase();
  return query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((term) => haystack.includes(term));
}

// A search narrows the list, never the playback queue. If a favorite is removed
// while playing, its place in the catalogue still gives a stable next track.
export function adjacent(indices, current, direction, wrap) {
  const next =
    direction > 0
      ? indices.find((i) => i > current)
      : indices.findLast((i) => i < current);
  return next ?? (wrap ? indices.at(direction > 0 ? 0 : -1) : undefined);
}

export function collection(library, zh, pick, onChange) {
  const favorites = new Set();
  let current = 0,
    savedOnly = false;
  try {
    const stored = JSON.parse(localStorage.getItem(storeKey));
    if (Array.isArray(stored))
      for (const track of library)
        if (stored.includes(id(track))) favorites.add(id(track));
  } catch {}
  const rows = [];
  const search = $("search");
  const save = $("save");
  search.placeholder = zh ? "搜索歌名、歌手或赛季" : "Song, artist or season";
  search.setAttribute("aria-label", search.placeholder);
  $("all").textContent = zh ? "所有曲目" : "All tracks";
  $("browse").textContent = zh ? "曲库" : "Songs";
  $("browse").onclick = () => search.focus();
  $("play-saved").textContent = zh ? "播放收藏" : "Play favorites";
  $("play-saved").onclick = () => {
    const first = entries(true)[0];
    if (first !== undefined) pick(first, true, true);
  };
  function entries(saved, local) {
    return library.flatMap((track, i) => {
      const eligible = saved
        ? favorites.has(id(track)) &&
          (navigator.onLine !== false || track.recording)
        : !!track.recording === local;
      return eligible ? [i] : [];
    });
  }
  function heart(button, index) {
    const active = favorites.has(id(library[index]));
    button.setAttribute("aria-pressed", String(active));
    button.setAttribute(
      "aria-label",
      (zh ? "收藏 · " : "Favorite · ") + library[index].name,
    );
  }
  function toggle(index) {
    const key = id(library[index]);
    if (favorites.has(key)) favorites.delete(key);
    else favorites.add(key);
    try {
      localStorage.setItem(storeKey, JSON.stringify([...favorites]));
    } catch {}
    const restore =
      savedOnly && document.activeElement === rows[index].favorite;
    render();
    if (restore)
      (
        rows.slice(index + 1).find((row) => !row.li.hidden)?.favorite ??
        $("favorites")
      ).focus({ preventScroll: true });
    onChange();
  }
  function render() {
    $("all").setAttribute("aria-pressed", String(!savedOnly));
    $("favorites").setAttribute("aria-pressed", String(savedOnly));
    $("favorites").textContent =
      (zh ? "收藏" : "Favorites") + " · " + favorites.size;
    const visible = new Set();
    for (const [i, row] of rows.entries()) {
      const track = library[i];
      const included =
        (!savedOnly || favorites.has(id(track))) &&
        matches(track, search.value);
      row.li.hidden = !included;
      if (included) visible.add(track.recording ? "offline" : "season");
      heart(row.favorite, i);
    }
    heart(save, current);
    $("playlist-title").hidden = $("tracks").hidden = !visible.has("season");
    $("offline-title").hidden = $("offline-tracks").hidden =
      !visible.has("offline");
    $("play-saved").hidden =
      !savedOnly || !favorites.size || !!search.value.trim();
    $("play-saved").disabled = !entries(true).length;
    $("empty").hidden = visible.size > 0;
    $("empty").textContent =
      savedOnly && !favorites.size
        ? zh
          ? "点曲目旁的爱心，把歌加入收藏。"
          : "Use the heart beside a song to save it here."
        : zh
          ? "没有匹配的曲目。"
          : "No tracks match your search.";
  }
  function show(index) {
    current = index;
    heart(save, index);
    rows.forEach((row, i) =>
      row.button.setAttribute("aria-current", String(i === index)),
    );
  }
  for (const [index, track] of library.entries()) {
    const li = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "track";
    for (const [cls, value] of [
      ["season", track.season],
      ["name", track.name],
      ["year", track.year],
    ]) {
      const span = document.createElement("span");
      span.className = cls;
      span.textContent = value;
      if (cls === "name") {
        const artist = document.createElement("small");
        artist.textContent = track.artist;
        const meta = document.createElement("span");
        meta.append(span, artist);
        button.append(meta);
      } else button.append(span);
    }
    button.onclick = () => pick(index, savedOnly, false);
    const favorite = document.createElement("button");
    favorite.type = "button";
    favorite.className = "favorite";
    favorite.append($("heart").content.cloneNode(true));
    favorite.onclick = () => toggle(index);
    li.append(button, favorite);
    $(track.recording ? "offline-tracks" : "tracks").append(li);
    rows.push({ li, button, favorite });
  }
  save.append($("heart").content.cloneNode(true));
  save.onclick = () => toggle(current);
  for (const change of ["online", "offline"]) {
    window.addEventListener(change, () => {
      render();
      onChange();
    });
  }
  search.oninput = render;
  $("all").onclick = () => {
    savedOnly = false;
    render();
  };
  $("favorites").onclick = () => {
    savedOnly = true;
    render();
  };
  render();
  return { show, entries };
}
