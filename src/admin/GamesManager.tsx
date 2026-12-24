import { useEffect, useState } from "react";
import { ArrowLeft, Edit3, EyeOff, Search, Wrench, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  GAME_SECTIONS,
  GAMES_CONFIG_KEY,
  type GameItem,
  type GameOverride,
  readGameOverrides,
  fetchGameOverrides,
  saveGameOverridesLive,
} from "@/lib/game-catalog";

// Admin Games section: pick a category first, then manage every website game in it.
export default function GamesManager() {
  const [overrides, setOverrides] = useState<Record<string, GameOverride>>({});
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [editing, setEditing] = useState<GameItem | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const load = () => setOverrides(readGameOverrides());
    load();
    const onStorage = (e: StorageEvent) => { if (!e.key || e.key === GAMES_CONFIG_KEY) load(); };
    window.addEventListener("storage", onStorage);
    window.addEventListener("winzo-games-config", load);
    return () => { window.removeEventListener("storage", onStorage); window.removeEventListener("winzo-games-config", load); };
  }, []);

  const [status, setStatus] = useState<{ kind: "saving" | "ok" | "error"; text: string } | null>(null);
  const push = async (next: Record<string, GameOverride>) => {
    setOverrides(next);
    setStatus({ kind: "saving", text: "Saving to all players..." });
    const err = await saveGameOverridesLive(next);
    if (err) setStatus({ kind: "error", text: `Not saved for players: ${err}` });
    else {
      setStatus({ kind: "ok", text: "Live for all players ✓" });
      setTimeout(() => setStatus((s) => (s?.kind === "ok" ? null : s)), 2500);
    }
  };
  const save = (id: string, ov: GameOverride | null) => {
    const next = { ...overrides };
    if (ov) next[id] = ov; else delete next[id];
    push(next);
  };
  // load the live settings from the server when the Games section opens
  useEffect(() => { fetchGameOverrides().then((live) => { if (live) setOverrides(live); }); }, []);
  const statusBar = status && (
    <div className={`text-xs font-semibold px-3 py-2 rounded-lg ${status.kind === "error" ? "bg-red-500/15 text-red-300" : status.kind === "ok" ? "bg-emerald-500/15 text-emerald-300" : "bg-[#17223b] text-[#8290aa]"}`}>{status.text}</div>
  );
  
  const section = GAME_SECTIONS.find((s) => s.id === categoryId) ?? null;

  // ---------- step 1: categories ----------
  if (!section) {
    return (
      <div className="admin-panel p-5 space-y-4">
        <div>
          <h3 className="text-base font-bold text-white">Game Catalog</h3>
          <p className="text-xs text-[#8290aa]">Choose a category to manage its games. Maintenance, hide, name and photo changes go live for every player straight away (no Publish needed).</p>
        </div>
        {statusBar}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {GAME_SECTIONS.map((s) => {
            const maint = s.games.filter((g) => overrides[g.id]?.isMaintenance).length;
            const hidden = s.games.filter((g) => overrides[g.id]?.isHidden).length;
            return (
              <button
                key={s.id}
                onClick={() => { setCategoryId(s.id); setQuery(""); }}
                className="bg-[#17223b] border border-[#263047] rounded-xl p-4 flex flex-col items-center gap-2 hover:border-[#21d9cc]/60 transition-all hover:scale-[1.02] text-center"
              >
                <img src={s.img} alt={s.label} className="w-14 h-14 object-contain" />
                <div className="text-sm font-bold text-white">{s.label}</div>
                <div className="text-[11px] text-[#8290aa]">{s.games.length} games</div>
                {(maint > 0 || hidden > 0) && (
                  <div className="flex gap-1.5 text-[10px] font-semibold">
                    {maint > 0 && <span className="px-1.5 py-0.5 rounded bg-red-500/15 text-red-300">{maint} maintenance</span>}
                    {hidden > 0 && <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">{hidden} hidden</span>}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ---------- step 2: games of the category ----------
  const list = section.games.filter((g) => !query.trim() || g.title.toLowerCase().includes(query.toLowerCase()) || g.provider.toLowerCase().includes(query.toLowerCase()));
  const allMaint = section.games.length > 0 && section.games.every((g) => overrides[g.id]?.isMaintenance);
  const setAllMaint = (on: boolean) => {
    const next = { ...overrides };
    section.games.forEach((g) => { next[g.id] = { ...next[g.id], isMaintenance: on }; });
    push(next);
  };

  return (
    <div className="admin-panel p-5 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <button onClick={() => setCategoryId(null)} className="w-8 h-8 rounded-lg bg-[#17223b] border border-[#263047] flex items-center justify-center text-[#8290aa] hover:text-white">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h3 className="text-base font-bold text-white">{section.label}</h3>
            <p className="text-xs text-[#8290aa]">{section.games.length} games · tap a game to edit</p>
          </div>
        </div>
        {section.games.length > 0 && (
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8290aa]" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search game" className="bg-[#17223b] border border-[#263047] rounded-lg pl-8 pr-3 py-1.5 text-xs text-white w-40" />
            </div>
            <label className="flex items-center gap-2 text-xs text-[#c9d2e3]">
              <Wrench className="w-3.5 h-3.5 text-red-300" /> Whole category maintenance
              <Switch checked={allMaint} onCheckedChange={setAllMaint} />
            </label>
          </div>
        )}
      </div>
      {statusBar}

      {section.games.length === 0 ? (
        <div className="py-16 text-center text-sm text-[#8290aa]">No games in this category on the website yet.</div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {list.map((g) => {
            const ov = overrides[g.id];
            const name = ov?.title?.trim() || g.title;
            const img = ov?.img?.trim() || g.img;
            return (
              <div key={g.id} onClick={() => setEditing(g)} className="bg-[#17223b] border border-[#263047] rounded-xl p-3 flex flex-col justify-between hover:border-[#21d9cc]/60 cursor-pointer transition-all hover:scale-[1.02]">
                <div>
                  <div className="relative aspect-[3/4] rounded-lg overflow-hidden mb-2 bg-[#0d1424]">
                    <img src={img} alt={name} className="w-full h-full object-cover" />
                    {ov?.isMaintenance && (
                      <div className="absolute inset-0 bg-red-950/80 flex items-center justify-center p-1">
                        <span className="text-[10px] font-bold text-red-300">MAINTENANCE</span>
                      </div>
                    )}
                    {ov?.isHidden && (
                      <div className="absolute top-1 right-1 bg-black/70 p-1 rounded-md text-amber-400">
                        <EyeOff className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </div>
                  <h4 className="text-xs font-bold text-white truncate">{name}</h4>
                  <div className="text-[10px] text-[#8290aa]">{g.provider}</div>
                </div>
                <div className="mt-3 pt-2 border-t border-[#263047] flex items-center justify-between text-[10px]">
                  <span className="text-emerald-400 font-semibold">{g.rtp} RTP</span>
                  <span className="text-[#21d9cc]">Edit →</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && (
        <GameEditModal
          game={editing}
          override={overrides[editing.id]}
          onClose={() => setEditing(null)}
          onSave={(ov) => { save(editing.id, ov); setEditing(null); }}
        />
      )}
    </div>
  );
}

function GameEditModal({ game, override, onClose, onSave }: {
  game: GameItem;
  override: GameOverride | undefined;
  onClose: () => void;
  onSave: (ov: GameOverride | null) => void;
}) {
  const [title, setTitle] = useState(override?.title || game.title);
  const [img, setImg] = useState(override?.img || game.img);
  const [maint, setMaint] = useState(!!override?.isMaintenance);
  const [hidden, setHidden] = useState(!!override?.isHidden);

  const submit = () => {
    const ov: GameOverride = { isMaintenance: maint, isHidden: hidden };
    if (title.trim() && title.trim() !== game.title) ov.title = title.trim();
    if (img.trim() && img.trim() !== game.img) ov.img = img.trim();
    onSave(ov);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#11182a] border border-[#263047] rounded-2xl max-w-md w-full shadow-2xl overflow-hidden">
        <div className="p-5 border-b border-[#263047] flex items-center justify-between">
          <h3 className="font-bold text-white text-base flex items-center gap-2">
            <Edit3 className="w-4 h-4 text-[#21d9cc]" /> Edit Game: {game.title}
          </h3>
          <button onClick={onClose} className="text-[#8290aa] hover:text-white"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="text-xs text-[#8290aa] block mb-1">Game Name</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full bg-[#17223b] border border-[#263047] rounded-xl px-3 py-2 text-xs text-white" />
          </div>
          <div>
            <label className="text-xs text-[#8290aa] block mb-1">Game Photo / Thumbnail URL</label>
            <input value={img} onChange={(e) => setImg(e.target.value)} className="w-full bg-[#17223b] border border-[#263047] rounded-xl px-3 py-2 text-xs text-white" />
            {img && (
              <div className="mt-2 w-20 h-[106px] rounded-xl overflow-hidden border border-[#263047]">
                <img src={img} alt="Preview" className="w-full h-full object-cover" />
              </div>
            )}
          </div>
          <div className="p-3 bg-[#17223b] rounded-xl border border-[#263047] space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-white">Maintenance Mode</div>
                <div className="text-[10px] text-[#8290aa]">Shows a Maintenance badge and blocks opening the game</div>
              </div>
              <Switch checked={maint} onCheckedChange={setMaint} />
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-[#263047]">
              <div>
                <div className="text-xs font-semibold text-white">Hide from website</div>
                <div className="text-[10px] text-[#8290aa]">Removes this game tile from the website</div>
              </div>
              <Switch checked={hidden} onCheckedChange={setHidden} />
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-[#263047] bg-[#0d1424] flex justify-between gap-3">
          <Button onClick={() => onSave(null)} variant="ghost" className="text-xs text-[#8290aa]">Reset to default</Button>
          <div className="flex gap-2">
            <Button onClick={onClose} variant="ghost" className="text-xs text-[#8290aa]">Cancel</Button>
            <Button onClick={submit} className="bg-[#21d9cc] hover:bg-[#1bc4b8] text-[#0b1021] font-bold text-xs rounded-xl">Save Game Settings</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
