// Shared game catalog: the player website and the admin Games section both read this.
// Admin changes (name, photo, maintenance, hide) are saved under GAMES_CONFIG_KEY and
// applied on top of these defaults.

export interface GameItem {
  id: string;
  title: string;
  provider: string;
  rtp: string;
  hot?: boolean;
  img: string;
  isMaintenance?: boolean;
}

// 1. Recommended Games (pakvip21 exact)
export const RECOMMENDED_GAMES: GameItem[] = [
  {
    id: "aviator-spribe",
    title: "Aviator",
    provider: "SPRIBE",
    rtp: "96.66%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/SPRIBE/aviator_20260812174827906.png",
  },
  {
    id: "aviator-tb",
    title: "Aviator",
    provider: "TB_Chess",
    rtp: "97.01%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/TB_Chess/800_20260812175121657.png",
  },
  {
    id: "chicken-road-tb",
    title: "Chicken Road 2",
    provider: "TB_Chess",
    rtp: "97.68%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/TB_Chess/121.png",
  },
  {
    id: "chicken-road-inout",
    title: "Chicken Road 2",
    provider: "INOUT",
    rtp: "97.55%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/INOUT/chicken-road-two.png",
  },
  {
    id: "jackpot-fishing",
    title: "JackPot Fishing",
    provider: "JILI",
    rtp: "97.96%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/32.png",
  },
  {
    id: "royal-fishing",
    title: "Royal Fishing",
    provider: "JILI",
    rtp: "96.49%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/1.png",
  },
];

// 2. Top Games
export const TOP_GAMES: GameItem[] = [
  {
    id: "super-ace",
    title: "Super Ace",
    provider: "JILI",
    rtp: "98.40%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/51.png",
  },
  {
    id: "fortune-gems-2",
    title: "Fortune Gems",
    provider: "JILI",
    rtp: "98.12%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/109.png",
  },
  {
    id: "crazy-777",
    title: "Crazy 777",
    provider: "JILI",
    rtp: "97.45%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/43.png",
  },
  {
    id: "golden-empire",
    title: "Golden Empire",
    provider: "JILI",
    rtp: "97.60%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/48.png",
  },
  {
    id: "mega-ace",
    title: "Mega Ace",
    provider: "JILI",
    rtp: "98.50%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/115.png",
  },
];

// 3. Lottery Games
export const LOTTERY_GAMES: GameItem[] = [
  {
    id: "wingo-30s",
    title: "Win Go 30s",
    provider: "Star Club",
    rtp: "98.90%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/lotterycategory/lotterycategory_202608101818434tdn.png",
  },
  {
    id: "k3-lottery",
    title: "K3 Lotre",
    provider: "Star Club",
    rtp: "98.30%",
    img: "https://ossimg.pakvipacting.com/Pakvip/lotterycategory/lotterycategory_20260810181852r5xt.png",
  },
  {
    id: "5d-lottery",
    title: "5D Lotre",
    provider: "Star Club",
    rtp: "98.15%",
    img: "https://ossimg.pakvipacting.com/Pakvip/lotterycategory/lotterycategory_202608101819028h63.png",
  },
  {
    id: "trx-wingo",
    title: "Trx Win Go",
    provider: "Star Club",
    rtp: "98.70%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/lotterycategory/lotterycategory_20260810181917mlmi.png",
  },
  {
    id: "motorace",
    title: "MotoRace",
    provider: "Star Club",
    rtp: "97.50%",
    img: "https://ossimg.pakvipacting.com/Pakvip/lotterycategory/lotterycategory_20260811123643rnhj.png",
  },
];

// 4. Original / Mini Games
export const ORIGINAL_GAMES: GameItem[] = [
  {
    id: "mines-jili",
    title: "Mines",
    provider: "JILI",
    rtp: "97.50%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/229.png",
  },
  {
    id: "plinko-spribe",
    title: "Plinko",
    provider: "SPRIBE",
    rtp: "98.40%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/SPRIBE/plinko.png",
  },
  {
    id: "go-rush",
    title: "Go Rush",
    provider: "JILI",
    rtp: "97.80%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/224.png",
  },
  {
    id: "limbo-tb",
    title: "Limbo",
    provider: "TB_Chess",
    rtp: "98.20%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/TB_Chess/110.png",
  },
  {
    id: "cricket-tb",
    title: "Cricket",
    provider: "TB_Chess",
    rtp: "97.30%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/TB_Chess/810.png",
  },
  {
    id: "chicken-road-original",
    title: "Chicken Road",
    provider: "INOUT",
    rtp: "98.00%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/INOUT/chicken-road.png",
  },
];

// 5. Slots (JILI, BGAMING, INOUT)
export const SLOT_GAMES: GameItem[] = [
  {
    id: "fortune-gems",
    title: "Fortune Gems",
    provider: "JILI",
    rtp: "98.00%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/49.png",
  },
  {
    id: "charge-buffalo",
    title: "Charge Buffalo",
    provider: "JILI",
    rtp: "96.90%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/77.png",
  },
  {
    id: "boxing-king",
    title: "Boxing King",
    provider: "JILI",
    rtp: "97.10%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/102.png",
  },
  {
    id: "all-lucky-clover",
    title: "All Lucky Clover",
    provider: "BGAMING",
    rtp: "97.40%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/BGAMING/AllLuckyClover.png",
  },
  {
    id: "space-xy",
    title: "Space XY",
    provider: "BGAMING",
    rtp: "97.60%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/BGAMING/SpaceXY.png",
  },
  {
    id: "aviamasters",
    title: "Aviamasters",
    provider: "BGAMING",
    rtp: "97.20%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/BGAMING/Aviamasters.png",
  },
];

// 6. Fishing Games
export const FISHING_GAMES: GameItem[] = [
  {
    id: "mega-fishing",
    title: "Mega Fishing",
    provider: "JILI",
    rtp: "97.40%",
    hot: true,
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/74.png",
  },
  {
    id: "happy-fishing",
    title: "Happy Fishing",
    provider: "JILI",
    rtp: "96.90%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/82.png",
  },
  {
    id: "dragon-master",
    title: "Dragon Master",
    provider: "JDB",
    rtp: "96.50%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JDB/7006.png",
  },
  {
    id: "oneshot-fishing",
    title: "OneShot Fishing",
    provider: "CQ9",
    rtp: "96.80%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/CQ9/AT01.png",
  },
  {
    id: "bombing-fishing",
    title: "Bombing Fishing",
    provider: "JILI",
    rtp: "97.10%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JILI/20.png",
  },
  {
    id: "cai-shen-fishing",
    title: "Cai Shen Fishing",
    provider: "JDB",
    rtp: "96.70%",
    img: "https://ossimg.pakvipacting.com/Pakvip/gamelogo/JDB/7003.png",
  },
];

// 7. Live Casino Games
export const CASINO_GAMES: GameItem[] = [
  {
    id: "crazy-time",
    title: "Crazy Time Live",
    provider: "EVOLUTION",
    rtp: "96.50%",
    hot: true,
    img: "https://images.unsplash.com/photo-1518173946687-a4c8a383392e?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "lightning-roulette",
    title: "Lightning Roulette",
    provider: "EVOLUTION",
    rtp: "97.30%",
    img: "https://images.unsplash.com/photo-1606167668584-78701c57f13d?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "dragon-tiger",
    title: "Dragon Tiger",
    provider: "EVOLUTION",
    rtp: "96.80%",
    img: "https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=400&q=80",
  },
];

// 8. PVC / Cards
export const PVC_GAMES: GameItem[] = [
  {
    id: "teen-patti",
    title: "Teen Patti 20-20",
    provider: "TB_Chess",
    rtp: "97.50%",
    hot: true,
    img: "https://images.unsplash.com/photo-1511193311914-0346f16efe90?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "andar-bahar",
    title: "Andar Bahar",
    provider: "TB_Chess",
    rtp: "98.00%",
    img: "https://images.unsplash.com/photo-1528722828814-77b9b83aafb2?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "card-365",
    title: "Card 365",
    provider: "Card365",
    rtp: "97.20%",
    img: "https://ossimg.pakvipacting.com/Pakvip/vendorlogo/vendorlogo_20260810181404ot98.png",
  },
];

// Website sections, in the same order as the home page
export const GAME_SECTIONS: { id: string; label: string; img: string; games: GameItem[] }[] = [
  { id: "popular", label: "Recommended", img: "https://ossimg.pakvipacting.com/Pakvip/gamecategory/gamecategory_202608131718483ic9.png", games: RECOMMENDED_GAMES },
  { id: "top", label: "Top Games", img: "https://ossimg.pakvipacting.com/Pakvip/gamecategory/gamecategory_202608131718483ic9.png", games: TOP_GAMES },
  { id: "lottery", label: "Lottery", img: "https://ossimg.pakvipacting.com/Pakvip/gamecategory/gamecategory_20260810182325juft.png", games: LOTTERY_GAMES },
  { id: "original", label: "Original", img: "https://ossimg.pakvipacting.com/Pakvip/gamecategory/gamecategory_20260813171856trpj.png", games: ORIGINAL_GAMES },
  { id: "slots", label: "Slots", img: "https://ossimg.pakvipacting.com/Pakvip/gamecategory/gamecategory_20260810182333aqc4.png", games: SLOT_GAMES },
  { id: "fishing", label: "Fishing", img: "https://ossimg.pakvipacting.com/Pakvip/gamecategory/gamecategory_2026081018222762uc.png", games: FISHING_GAMES },
  { id: "casino", label: "Casino", img: "https://ossimg.pakvipacting.com/Pakvip/gamecategory/gamecategory_20260810182256xty3.png", games: CASINO_GAMES },
  { id: "pvc", label: "PVC", img: "https://ossimg.pakvipacting.com/Pakvip/gamecategory/gamecategory_202608101822434ox5.png", games: PVC_GAMES },
  { id: "sports", label: "Sports", img: "https://ossimg.pakvipacting.com/Pakvip/gamecategory/gamecategory_20260810182310dacc.png", games: [] },
];

// Games whose real game code is finished. Until a game's id is added here,
// tapping it does nothing (players who haven't recharged see a recharge message).
export const BUILT_GAME_IDS = new Set<string>(["wingo-30s", "trx-wingo", "k3-lottery", "5d-lottery", "motorace", "chicken-road-inout", "chicken-road-tb", "aviator-spribe", "aviator-tb", "fortune-gems", "fortune-gems-2", "super-ace"]);

// ---------- admin overrides ----------
export const GAMES_CONFIG_KEY = "winzo_admin_games_config";

export type GameOverride = { title?: string; img?: string; isMaintenance?: boolean; isHidden?: boolean };

export function readGameOverrides(): Record<string, GameOverride> {
  try {
    const raw = JSON.parse(localStorage.getItem(GAMES_CONFIG_KEY) || "{}");
    // older admin versions stored an array of demo games here: ignore it
    return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, GameOverride>) : {};
  } catch {
    return {};
  }
}

export function writeGameOverrides(next: Record<string, GameOverride>) {
  localStorage.setItem(GAMES_CONFIG_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event("winzo-games-config"));
}

// ---------- live sync with the server ----------
// The admin Games section saves straight to public.site_settings, so maintenance,
// hide, name and photo changes reach every player without pressing Publish.
const PUBLISHED_SNAPSHOT_KEY = "winzo_admin_published_snapshot";
const ADMIN_PIN = "19102010";

/** Reads the live game settings from the server and updates this device. Returns them, or null when offline. */
export async function fetchGameOverrides(): Promise<Record<string, GameOverride> | null> {
  try {
    const { supabase } = await import("@/integrations/supabase/client");
    const { data, error } = await (supabase as any).from("site_settings").select("value").eq("key", GAMES_CONFIG_KEY).maybeSingle();
    if (error) return null;
    const raw = data?.value;
    const next = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, GameOverride>) : {};
    if (JSON.stringify(next) !== JSON.stringify(readGameOverrides())) writeGameOverrides(next);
    return next;
  } catch {
    return null;
  }
}

/** Admin: saves game settings for every player at once. Returns an error message or null. */
export async function saveGameOverridesLive(next: Record<string, GameOverride>): Promise<string | null> {
  writeGameOverrides(next);
  try {
    const { supabase } = await import("@/integrations/supabase/client");
    const { error } = await (supabase as any).rpc("update_site_setting", { p_key: GAMES_CONFIG_KEY, p_value: next, p_pin: ADMIN_PIN });
    if (error) return error.message || "Could not save to the server";
    // mark as published so the admin Publish button doesn't ask for it again
    try {
      const snap = JSON.parse(localStorage.getItem(PUBLISHED_SNAPSHOT_KEY) || "{}") || {};
      snap[GAMES_CONFIG_KEY] = JSON.stringify(next);
      localStorage.setItem(PUBLISHED_SNAPSHOT_KEY, JSON.stringify(snap));
      window.dispatchEvent(new Event("winzo-admin-dirty"));
    } catch {}
    return null;
  } catch {
    return "Network error. Check the internet and try again.";
  }
}

/** Player site: keeps game settings fresh (on start, every `ms`, and when the tab is shown again). */
export function watchGameOverrides(ms = 15000): () => void {
  fetchGameOverrides();
  const t = setInterval(fetchGameOverrides, ms);
  const onShow = () => { if (document.visibilityState === "visible") fetchGameOverrides(); };
  document.addEventListener("visibilitychange", onShow);
  return () => { clearInterval(t); document.removeEventListener("visibilitychange", onShow); };
}

export function applyGameOverride(g: GameItem, ov?: GameOverride): GameItem {
  if (!ov) return g;
  return { ...g, title: ov.title?.trim() || g.title, img: ov.img?.trim() || g.img, isMaintenance: !!ov.isMaintenance };
}

/** Games of a list as the website should show them (hidden ones removed, admin edits applied). */
export function visibleGames(list: GameItem[], overrides: Record<string, GameOverride>): GameItem[] {
  return list.filter((g) => !overrides[g.id]?.isHidden).map((g) => applyGameOverride(g, overrides[g.id]));
}
