import { useState, useRef, useCallback } from "react";
import { api } from "./supabaseClient";

function useTilt() {
  const ref = useRef(null);
  const [style, setStyle] = useState({});
  const move = useCallback((clientX, clientY) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (clientX - rect.left) / rect.width;
    const py = (clientY - rect.top) / rect.height;
    const rotY = (px - 0.5) * 10;
    const rotX = (0.5 - py) * 10;
    setStyle({
      transform: `perspective(700px) rotateX(${rotX}deg) rotateY(${rotY}deg) scale(1.015)`,
      transition: "transform 60ms linear",
      "--glow-x": `${px * 100}%`,
      "--glow-y": `${py * 100}%`,
      "--glow-opacity": 1,
    });
  }, []);
  const end = useCallback(() => {
    setStyle({
      transform: "perspective(700px) rotateX(0deg) rotateY(0deg) scale(1)",
      transition: "transform 350ms cubic-bezier(.2,.8,.2,1)",
      "--glow-opacity": 0,
    });
  }, []);
  return { ref, style, move, end };
}

function GlassCard({ children, className = "", onTap }) {
  const tilt = useTilt();
  const [pressed, setPressed] = useState(false);
  return (
    <div
      ref={tilt.ref}
      onMouseDown={(e) => { setPressed(true); tilt.move(e.clientX, e.clientY); }}
      onMouseMove={(e) => { if (e.buttons === 1) tilt.move(e.clientX, e.clientY); }}
      onMouseUp={() => { setPressed(false); tilt.end(); }}
      onMouseLeave={() => { setPressed(false); tilt.end(); }}
      onTouchStart={(e) => { setPressed(true); const t = e.touches[0]; tilt.move(t.clientX, t.clientY); }}
      onTouchMove={(e) => { const t = e.touches[0]; tilt.move(t.clientX, t.clientY); }}
      onTouchEnd={() => { setPressed(false); tilt.end(); }}
      onClick={onTap}
      style={{ ...tilt.style, transform: pressed ? `${tilt.style.transform || ""} scale(0.97)`.trim() : tilt.style.transform }}
      className={`relative overflow-hidden rounded-3xl border border-white/25 bg-white/10 backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.25)] cursor-pointer ${className}`}
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/15 to-transparent" />
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{ opacity: tilt.style["--glow-opacity"] || 0, background: `radial-gradient(140px circle at var(--glow-x,50%) var(--glow-y,50%), rgba(255,255,255,0.35), transparent 70%)` }}
      />
      <div className="relative">{children}</div>
    </div>
  );
}

function Bg() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-[#1a1440] via-[#0f1b3d] to-[#0a2440]" />
      <div className="absolute -top-20 -left-20 h-72 w-72 rounded-full bg-[#7b6bff]/40 blur-3xl" />
      <div className="absolute top-1/3 -right-10 h-64 w-64 rounded-full bg-[#3ad0d0]/30 blur-3xl" />
      <div className="absolute bottom-0 left-10 h-56 w-56 rounded-full bg-[#ff6bb0]/20 blur-3xl" />
    </div>
  );
}

function Placeholder({ label }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-white/60">
      <div className="text-xl">+</div>
      <div className="text-[10px] tracking-wide text-white/50">{label}</div>
    </div>
  );
}

function TopBar({ title, onBack, right }) {
  return (
    <div className="flex items-center justify-between px-5 pt-6 pb-3">
      <div className="flex items-center gap-2">
        {onBack && (
          <button onClick={onBack} className="text-white/70 text-lg">&larr;</button>
        )}
        <h2 className="text-base font-semibold text-white">{title}</h2>
      </div>
      {right}
    </div>
  );
}

function LoginScreen({ onLogin, onGoInvite }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setError("");
    setLoading(true);
    try {
      // REAL BACKEND CALL — replaces the old mock "just switch screens"
      // button. See src/supabaseClient.js -> api.login().
      const result = await api.login(email, password);
      onLogin(result); // pass { supabaseSession, appSessionToken } up to App
    } catch (err) {
      setError(err.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-full flex-col items-center justify-center px-6">
      <div className="mb-8 text-center">
        <div className="mx-auto mb-3 h-14 w-14 rounded-2xl bg-white/15 backdrop-blur-xl border border-white/30 shadow-[0_0_30px_rgba(123,107,255,0.4)]" />
        <h1 className="text-lg font-bold tracking-tight text-white">Showcase Studio</h1>
        <p className="mt-1 text-xs text-white/60">Build account showcases that sell</p>
      </div>
      <div className="w-full space-y-3">
        <input
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-2xl border border-white/25 bg-white/10 backdrop-blur-md px-4 py-3 text-sm text-white placeholder-white/40 outline-none"
        />
        <input
          placeholder="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-2xl border border-white/25 bg-white/10 backdrop-blur-md px-4 py-3 text-sm text-white placeholder-white/40 outline-none"
        />
        {error && <p className="text-center text-xs text-red-300">{error}</p>}
        <button
          onClick={handleLogin}
          disabled={loading}
          className="w-full rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 py-3 text-sm font-semibold text-white shadow-lg active:scale-[0.98] transition-transform disabled:opacity-50"
        >
          {loading ? "Logging in..." : "Log in"}
        </button>
      </div>
      <button onClick={onGoInvite} className="mt-6 text-[11px] text-white/50 underline underline-offset-2">
        Have an invite link? Set up your account
      </button>
    </div>
  );
}

function InviteScreen({ onDone }) {
  const [used, setUsed] = useState(false);
  return (
    <div className="flex h-full flex-col items-center justify-center px-6">
      {!used ? (
        <>
          <h2 className="mb-1 text-base font-semibold text-white">Set up your account</h2>
          <p className="mb-6 text-center text-xs text-white/50">This invite link was generated for you and can only be used once.</p>
          <div className="w-full space-y-3">
            <input placeholder="Choose a username" className="w-full rounded-2xl border border-white/25 bg-white/10 backdrop-blur-md px-4 py-3 text-sm text-white placeholder-white/40 outline-none" />
            <input placeholder="Choose a password" type="password" className="w-full rounded-2xl border border-white/25 bg-white/10 backdrop-blur-md px-4 py-3 text-sm text-white placeholder-white/40 outline-none" />
            <button onClick={() => setUsed(true)} className="w-full rounded-2xl bg-white/20 border border-white/30 py-3 text-sm font-semibold text-white active:scale-[0.98] transition-transform">Create account</button>
          </div>
        </>
      ) : (
        <div className="text-center">
          <div className="mb-3 text-3xl">&#10003;</div>
          <p className="text-sm text-white/80">Account created.</p>
          <p className="mt-1 text-xs text-white/50">This invite link has now expired.</p>
          <button onClick={onDone} className="mt-6 rounded-2xl bg-white/20 border border-white/30 px-6 py-2.5 text-sm font-semibold text-white">Continue to dashboard</button>
        </div>
      )}
    </div>
  );
}

function DashboardScreen({ credits, onCreate, onPlans, onWorkers }) {
  const items = [
    { name: "INSECTION account", date: "2 days ago" },
    { name: "Mythic grid #2", date: "5 days ago" },
  ];
  return (
    <div className="h-full overflow-y-auto px-5 pb-8 pt-6">
      <p className="text-xs text-white/50">Welcome back</p>
      <h2 className="text-lg font-bold text-white">Rex's Shop</h2>

      <GlassCard className="mt-5 p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] text-white/50">Credit balance</p>
            <p className="text-xl font-bold text-white">{credits} credits</p>
          </div>
          <button onClick={onPlans} className="rounded-xl bg-white/20 border border-white/30 px-3 py-2 text-[11px] font-medium text-white">
            Plans &amp; Credits
          </button>
        </div>
      </GlassCard>

      <button onClick={onCreate} className="mt-4 w-full rounded-2xl bg-white/15 backdrop-blur-xl border border-white/25 py-4 text-sm font-semibold text-white shadow-lg active:scale-[0.98] transition-transform">
        + Create new showcase
      </button>

      <button onClick={onWorkers} className="mt-3 w-full rounded-2xl bg-white/5 backdrop-blur-xl border border-white/15 py-3 text-xs font-medium text-white/70 active:scale-[0.98] transition-transform">
        Manage workers
      </button>

      <p className="mb-2 mt-6 text-xs font-medium text-white/50">Your showcases</p>
      <div className="space-y-3">
        {items.map((it) => (
          <GlassCard key={it.name} className="flex items-center gap-3 p-3">
            <div className="h-14 w-11 rounded-lg bg-white/10 border border-white/20" />
            <div className="flex-1">
              <p className="text-sm text-white">{it.name}</p>
              <p className="text-[11px] text-white/45">{it.date}</p>
            </div>
            <button className="rounded-lg border border-white/20 px-3 py-1.5 text-[11px] text-white/70">Edit</button>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}

function PlansScreen({ onBack, onSelectPlan }) {
  const plans = [
    { id: 1, credits: 10, price: 299 },
    { id: 2, credits: 20, price: 499 },
    { id: 3, credits: 50, price: 999 },
  ];
  return (
    <div className="h-full overflow-y-auto pb-8">
      <TopBar title="Plans & Credits" onBack={onBack} />
      <div className="space-y-3 px-5">
        {plans.map((p) => (
          <GlassCard key={p.id} onTap={() => onSelectPlan(p)} className="flex items-center justify-between p-4">
            <div>
              <p className="text-base font-bold text-white">{p.credits} credits</p>
              <p className="text-[11px] text-white/50">&#8377;{(p.price / p.credits).toFixed(1)} / credit</p>
            </div>
            <div className="rounded-xl bg-white/20 border border-white/30 px-4 py-2 text-sm font-semibold text-white">
              &#8377;{p.price}
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}

function PaymentScreen({ plan, onBack, onSubmitted }) {
  const [utr, setUtr] = useState("");
  const [submitted, setSubmitted] = useState(false);
  return (
    <div className="h-full overflow-y-auto pb-8">
      <TopBar title="Payment" onBack={onBack} />
      <div className="px-5">
        {!submitted ? (
          <>
            <GlassCard className="p-5 text-center">
              <p className="text-xs text-white/50">Amount to pay</p>
              <p className="text-2xl font-bold text-white">&#8377;{plan.price}</p>
              <p className="mt-1 text-[11px] text-white/50">for {plan.credits} credits</p>
              <div className="mx-auto mt-4 h-40 w-40 rounded-2xl bg-white/90 flex items-center justify-center text-[10px] text-black/50">
                QR CODE
              </div>
              <button className="mt-4 w-full rounded-2xl bg-white/20 border border-white/30 py-3 text-sm font-semibold text-white">
                Pay via UPI app
              </button>
            </GlassCard>

            <GlassCard className="mt-4 p-4">
              <p className="mb-2 text-xs text-white/60">Enter UTR / Transaction ID after paying</p>
              <input
                value={utr}
                onChange={(e) => setUtr(e.target.value)}
                placeholder="e.g. 402615xxxxxx"
                className="w-full rounded-xl border border-white/25 bg-white/10 px-3 py-2.5 text-sm text-white placeholder-white/40 outline-none"
              />
              <button
                onClick={() => setSubmitted(true)}
                className="mt-3 w-full rounded-xl bg-white/20 border border-white/30 py-2.5 text-sm font-semibold text-white"
              >
                Submit for verification
              </button>
            </GlassCard>
          </>
        ) : (
          <GlassCard className="p-6 text-center">
            <div className="mb-2 text-2xl">&#9203;</div>
            <p className="text-sm text-white/90">Payment submitted</p>
            <p className="mt-1 text-xs text-white/50">
              Verification usually takes a few minutes. Your credits will be added automatically once confirmed.
            </p>
            <button onClick={onSubmitted} className="mt-5 rounded-xl bg-white/20 border border-white/30 px-5 py-2 text-sm font-semibold text-white">
              Back to dashboard
            </button>
          </GlassCard>
        )}
      </div>
    </div>
  );
}

function WorkersScreen({ onBack }) {
  const [workers, setWorkers] = useState([
    { name: "Amir", credits: 5, status: "Active" },
    { name: "Priya", credits: 2, status: "Active" },
  ]);
  const [genFor, setGenFor] = useState(null);

  const toggle = (i) =>
    setWorkers((w) => w.map((x, idx) => (idx === i ? { ...x, status: x.status === "Active" ? "Disabled" : "Active" } : x)));
  const addCredit = (i) =>
    setWorkers((w) => w.map((x, idx) => (idx === i ? { ...x, credits: x.credits + 5 } : x)));

  return (
    <div className="h-full overflow-y-auto pb-8">
      <TopBar title="Workers" onBack={onBack} />
      <div className="space-y-3 px-5">
        <button onClick={() => setGenFor("new")} className="w-full rounded-2xl bg-white/15 border border-white/25 py-3 text-xs font-semibold text-white">
          + Invite worker
        </button>
        {genFor === "new" && (
          <p className="truncate rounded-xl bg-black/20 border border-white/15 px-3 py-2 text-[10px] text-white/70">
            showcase.app/invite/{Math.random().toString(36).slice(2, 10)}
          </p>
        )}
        {workers.map((w, i) => (
          <GlassCard key={w.name} className="p-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-white">{w.name}</p>
                <p className="text-[10px] text-white/50">
                  {w.credits} credits allocated &#183;{" "}
                  <span className={w.status === "Active" ? "text-emerald-300" : "text-red-300"}>{w.status}</span>
                </p>
              </div>
              <div className="flex gap-1.5">
                <button onClick={() => addCredit(i)} className="rounded-lg border border-white/20 px-2 py-1 text-[10px] text-white/80">+5 credits</button>
                <button onClick={() => toggle(i)} className="rounded-lg border border-white/20 px-2 py-1 text-[10px] text-white/80">
                  {w.status === "Active" ? "Disable" : "Enable"}
                </button>
              </div>
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}

function SkinTierSection({ tiers, setTiers, onOpenTier }) {
  const [dragIdx, setDragIdx] = useState(null);
  const [history, setHistory] = useState([]);

  const pushHistory = () => setHistory((h) => [...h, tiers]);

  const removeTier = (id) => {
    pushHistory();
    setTiers((t) => t.filter((x) => x.id !== id));
  };

  const reorder = (from, to) => {
    if (from === to) return;
    pushHistory();
    setTiers((t) => {
      const copy = [...t];
      const [item] = copy.splice(from, 1);
      copy.splice(to, 0, item);
      return copy;
    });
  };

  const undo = () => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const prev = h[h.length - 1];
      setTiers(prev);
      return h.slice(0, -1);
    });
  };

  return (
    <div className="mt-5">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-xs font-medium text-white/50">Skin collection</p>
        <button onClick={undo} className="rounded-lg border border-white/20 px-2 py-1 text-[10px] text-white/70">
          &#8630; Undo
        </button>
      </div>
      <div className="space-y-2">
        {tiers.map((tier, i) => (
          <div
            key={tier.id}
            draggable
            onDragStart={() => setDragIdx(i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => { reorder(dragIdx, i); setDragIdx(null); }}
          >
            <GlassCard onTap={() => onOpenTier(tier)} className="relative p-3">
              <button
                onClick={(e) => { e.stopPropagation(); removeTier(tier.id); }}
                className="absolute right-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-black/40 text-[10px] text-white"
              >
                &#10005;
              </button>
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-white/20 border border-white/30 px-2.5 py-1 text-[12px] font-bold tracking-wide text-white">
                  {tier.name}
                </span>
                <span className="text-[10px] text-white/50">{tier.skins.length} skins</span>
              </div>
              <div className="mt-2 grid grid-cols-6 gap-1">
                {tier.skins.slice(0, 6).map((s, si) => (
                  <div key={si} className="aspect-[3/4] rounded-md bg-white/10 border border-white/15" />
                ))}
              </div>
            </GlassCard>
          </div>
        ))}
      </div>
      <p className="mt-2 text-center text-[10px] text-white/30">Drag a tier box to reorder</p>
    </div>
  );
}

function TierDetailScreen({ tier, onBack, onRemoveSkin }) {
  return (
    <div className="h-full overflow-y-auto pb-8">
      <TopBar title={`${tier.name} skins`} onBack={onBack} />
      <div className="grid grid-cols-3 gap-2 px-5">
        {tier.skins.map((s, i) => (
          <div key={i} className="relative aspect-[3/4] overflow-hidden rounded-xl bg-white/10 border border-white/20">
            <button
              onClick={() => onRemoveSkin(tier.id, i)}
              className="absolute right-1 top-1 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-black/40 text-[10px] text-white"
            >
              &#10005;
            </button>
            <div className="absolute bottom-1 left-1 text-[8px] text-white/70">{s.hero}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Slot({ label, filled, onToggle, className = "" }) {
  return (
    <GlassCard onTap={onToggle} className={className}>
      {filled ? (
        <div className="flex h-full w-full items-center justify-center text-[10px] text-white/80">{label} &#10003;</div>
      ) : (
        <Placeholder label={label} />
      )}
    </GlassCard>
  );
}

function makeTiers() {
  const names = ["Legendary", "Epic", "Collector", "Normal"];
  return names.map((n, i) => ({
    id: n,
    name: n,
    skins: Array.from({ length: 4 + i }).map((_, k) => ({ hero: `Hero ${k + 1}` })),
  }));
}

function EditorScreen({ credits, onExport }) {
  const [slots, setSlots] = useState({});
  const toggle = (key) => setSlots((s) => ({ ...s, [key]: !s[key] }));
  const [skinsUploaded, setSkinsUploaded] = useState(false);
  const [tiers, setTiers] = useState(makeTiers());
  const [openTier, setOpenTier] = useState(null);

  const effectTiles = Array.from({ length: 8 });
  const heroCards = ["Gusion", "Roger", "Brody"];

  if (openTier) {
    const live = tiers.find((t) => t.id === openTier.id) || openTier;
    return (
      <TierDetailScreen
        tier={live}
        onBack={() => setOpenTier(null)}
        onRemoveSkin={(tierId, idx) =>
          setTiers((t) => t.map((x) => (x.id === tierId ? { ...x, skins: x.skins.filter((_, i) => i !== idx) } : x)))
        }
      />
    );
  }

  return (
    <div className="h-full overflow-y-auto px-4 pb-10 pt-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-bold text-white">Template Editor</h2>
        <span className="rounded-full border border-white/25 bg-white/10 px-2 py-1 text-[10px] text-white/60">{credits} credits</span>
      </div>

      <Slot label="Profile banner + header" filled={slots.header} onToggle={() => toggle("header")} className="h-28 w-full" />

      <div className="mt-3 grid grid-cols-3 gap-3">
        <Slot label="Skin collection rank" filled={slots.collectionRank} onToggle={() => toggle("collectionRank")} className="col-span-1 h-40" />
        <div className="col-span-2 grid grid-cols-4 gap-2">
          {effectTiles.map((_, i) => (
            <Slot key={i} label={`FX ${i + 1}`} filled={slots[`fx${i}`]} onToggle={() => toggle(`fx${i}`)} className="h-[74px]" />
          ))}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-3">
        {heroCards.map((h) => (
          <Slot key={h} label={h} filled={slots[`hero_${h}`]} onToggle={() => toggle(`hero_${h}`)} className="h-24" />
        ))}
      </div>

      <Slot label="Bonus stat bar" filled={slots.statbar} onToggle={() => toggle("statbar")} className="mt-3 h-9 w-full" />

      {!skinsUploaded ? (
        <GlassCard onTap={() => setSkinsUploaded(true)} className="mt-5 flex h-28 flex-col items-center justify-center gap-1">
          <div className="text-xl">&#127909;</div>
          <p className="px-6 text-center text-[11px] text-white/50">Upload your skin collection screen recording here</p>
        </GlassCard>
      ) : (
        <SkinTierSection tiers={tiers} setTiers={setTiers} onOpenTier={setOpenTier} />
      )}

      <button
        onClick={onExport}
        disabled={credits <= 0}
        className="mt-6 w-full rounded-2xl bg-white/20 border border-white/30 py-3.5 text-sm font-semibold text-white active:scale-[0.98] transition-transform disabled:opacity-30"
      >
        {credits > 0 ? "Export showcase (-1 credit)" : "No credits - buy more to export"}
      </button>
    </div>
  );
}

function AdminScreen() {
  const [users, setUsers] = useState([
    { name: "Rex's Shop", status: "Active", date: "Jul 12" },
    { name: "Diamond Vault", status: "Active", date: "Jul 20" },
  ]);
  const [plans, setPlans] = useState([
    { id: 1, credits: 10, price: 299 },
    { id: 2, credits: 20, price: 499 },
  ]);
  const [unrecognized] = useState([{ label: "Unknown badge #1" }, { label: "Nana - no artwork match" }]);
  const [generated, setGenerated] = useState({});

  const toggleStatus = (i) =>
    setUsers((u) => u.map((x, idx) => (idx === i ? { ...x, status: x.status === "Active" ? "Disabled" : "Active" } : x)));
  const addPlan = () => setPlans((p) => [...p, { id: Date.now(), credits: 10, price: 199 }]);
  const removePlan = (id) => setPlans((p) => p.filter((x) => x.id !== id));

  return (
    <div className="h-full overflow-y-auto px-5 pb-10 pt-6">
      <h2 className="mb-4 text-base font-bold text-white">Admin</h2>

      <p className="mb-2 text-xs font-medium text-white/50">Users</p>
      <div className="space-y-2">
        {users.map((u, i) => (
          <GlassCard key={u.name} className="p-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-white">{u.name}</p>
                <p className="text-[10px] text-white/45">
                  joined {u.date} &#183;{" "}
                  <span className={u.status === "Active" ? "text-emerald-300" : "text-red-300"}>{u.status}</span>
                </p>
              </div>
              <div className="flex gap-1.5">
                <button onClick={() => setGenerated((g) => ({ ...g, [i]: !g[i] }))} className="rounded-lg border border-white/20 px-2 py-1 text-[10px] text-white/70">Invite</button>
                <button onClick={() => toggleStatus(i)} className="rounded-lg border border-white/20 px-2 py-1 text-[10px] text-white/70">
                  {u.status === "Active" ? "Disable" : "Enable"}
                </button>
              </div>
            </div>
            {generated[i] && (
              <p className="mt-2 truncate rounded-lg bg-black/20 px-2 py-1.5 text-[9px] text-white/70">
                showcase.app/invite/{Math.random().toString(36).slice(2, 10)}
              </p>
            )}
          </GlassCard>
        ))}
      </div>

      <div className="mb-2 mt-6 flex items-center justify-between">
        <p className="text-xs font-medium text-white/50">Plans</p>
        <button onClick={addPlan} className="rounded-lg border border-white/20 px-2 py-1 text-[10px] text-white/70">+ Add plan</button>
      </div>
      <div className="space-y-2">
        {plans.map((p) => (
          <GlassCard key={p.id} className="flex items-center justify-between p-3">
            <span className="text-xs text-white/80">{p.credits} credits - &#8377;{p.price}</span>
            <button onClick={() => removePlan(p.id)} className="rounded-lg border border-white/20 px-2 py-1 text-[10px] text-white/70">Remove</button>
          </GlassCard>
        ))}
      </div>

      <p className="mb-2 mt-6 text-xs font-medium text-white/50">Payment QR code</p>
      <GlassCard className="flex h-24 items-center justify-center text-[11px] text-white/40">Tap to upload QR</GlassCard>

      <p className="mb-2 mt-6 text-xs font-medium text-white/50">Payments to verify</p>
      <GlassCard className="p-3">
        <p className="text-xs text-white/80">Diamond Vault - 20 credits - &#8377;499</p>
        <p className="text-[10px] text-white/45">UTR: 402615998231</p>
        <div className="mt-2 flex gap-2">
          <button className="rounded-lg bg-emerald-400/20 border border-emerald-300/40 px-3 py-1 text-[10px] text-emerald-200">Approve</button>
          <button className="rounded-lg bg-red-400/20 border border-red-300/40 px-3 py-1 text-[10px] text-red-200">Reject</button>
        </div>
      </GlassCard>

      <p className="mb-2 mt-6 text-xs font-medium text-white/50">Unrecognized skins/tiers</p>
      <div className="space-y-2">
        {unrecognized.map((u, i) => (
          <GlassCard key={i} className="flex items-center justify-between p-3">
            <span className="text-xs text-white/70">{u.label}</span>
            <button className="rounded-lg border border-white/20 px-2 py-1 text-[10px] text-white/70">Name it</button>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}

function App() {
  const [screen, setScreen] = useState("login");
  const [credits, setCredits] = useState(7);
  const [selectedPlan, setSelectedPlan] = useState(null);

  // REAL SESSION STATE — replaces the mock version. appSessionToken is what
  // gets sent to checkSession() on every protected page load (see
  // supabaseClient.js). In a fuller build you'd also persist this to
  // sessionStorage/cookies and re-check it on app load, not just after login.
  const [session, setSession] = useState(null); // { supabaseSession, appSessionToken }

  const handleLogin = (result) => {
    setSession(result);
    setScreen("dashboard");
    // TODO: fetch real credits here, e.g.
    // supabase.from('profiles').select('credits').eq('id', result.supabaseSession.user.id).single()
  };

  const nav = [
    { id: "dashboard", label: "Home" },
    { id: "editor", label: "Editor" },
    { id: "admin", label: "Admin" },
  ];
  const showTabs = ["dashboard", "editor", "admin"].includes(screen);

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center p-6">
      <Bg />
      <div className="relative flex h-[820px] w-[400px] flex-col overflow-hidden rounded-[2.2rem] border border-white/20 bg-white/5 backdrop-blur-2xl shadow-2xl">
        <div className="flex-1 overflow-hidden">
          {screen === "login" && <LoginScreen onLogin={handleLogin} onGoInvite={() => setScreen("invite")} />}
          {screen === "invite" && <InviteScreen onDone={() => setScreen("dashboard")} />}
          {screen === "dashboard" && (
            <DashboardScreen
              credits={credits}
              onCreate={() => setScreen("editor")}
              onPlans={() => setScreen("plans")}
              onWorkers={() => setScreen("workers")}
            />
          )}
          {screen === "plans" && (
            <PlansScreen onBack={() => setScreen("dashboard")} onSelectPlan={(p) => { setSelectedPlan(p); setScreen("payment"); }} />
          )}
          {screen === "payment" && (
            <PaymentScreen plan={selectedPlan} onBack={() => setScreen("plans")} onSubmitted={() => setScreen("dashboard")} />
          )}
          {screen === "workers" && <WorkersScreen onBack={() => setScreen("dashboard")} />}
          {screen === "editor" && (
            <EditorScreen credits={credits} onExport={() => setCredits((c) => Math.max(0, c - 1))} />
          )}
          {screen === "admin" && <AdminScreen />}
        </div>

        {showTabs && (
          <div className="flex border-t border-white/15 bg-white/5 backdrop-blur-xl">
            {nav.map((n) => (
              <button
                key={n.id}
                onClick={() => setScreen(n.id)}
                className={`flex-1 py-3 text-[11px] font-medium transition-colors ${screen === n.id ? "text-white" : "text-white/40"}`}
              >
                {n.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}


export default App;
