import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { Loader2, ShieldAlert, Trash2, Gavel, Users, UserCog, ChevronLeft, ChevronRight } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { useLocale } from "@/context/locale-context";

const PAGE_SIZE = 10;

function Pagination({
  total,
  page,
  onPage,
}: {
  total: number;
  page: number;
  onPage: (p: number) => void;
}) {
  const totalPages = Math.ceil(total / PAGE_SIZE);
  if (totalPages <= 1) return null;

  const from = (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);

  return (
    <div className="flex items-center justify-between px-6 py-3 border-t border-border/40 bg-background/30">
      <span className="font-mono text-xs text-muted-foreground">
        {from}–{to} / {total}
      </span>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPage(page - 1)}
          disabled={page === 1}
          className="w-7 h-7 flex items-center justify-center rounded border border-border/50 text-muted-foreground hover:text-foreground hover:border-primary/40 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        {Array.from({ length: totalPages }, (_, i) => i + 1)
          .filter(p => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
          .reduce<(number | "...")[]>((acc, p, idx, arr) => {
            if (idx > 0 && p - (arr[idx - 1] as number) > 1) acc.push("...");
            acc.push(p);
            return acc;
          }, [])
          .map((p, idx) =>
            p === "..." ? (
              <span key={`ellipsis-${idx}`} className="w-7 h-7 flex items-center justify-center font-mono text-xs text-muted-foreground">
                …
              </span>
            ) : (
              <button
                key={p}
                onClick={() => onPage(p as number)}
                className={`w-7 h-7 flex items-center justify-center rounded font-mono text-xs transition-all border ${
                  p === page
                    ? "bg-primary/20 text-primary border-primary/40 font-bold"
                    : "border-border/50 text-muted-foreground hover:text-foreground hover:border-primary/30"
                }`}
              >
                {p}
              </button>
            )
          )}

        <button
          onClick={() => onPage(page + 1)}
          disabled={page === totalPages}
          className="w-7 h-7 flex items-center justify-center rounded border border-border/50 text-muted-foreground hover:text-foreground hover:border-primary/40 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export default function Admin() {
  const { user, isLoading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const { t } = useLocale();

  if (authLoading) {
    return (
      <div className="flex items-center justify-center py-32 pt-16">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (!user?.isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center py-32 pt-16 text-center p-4">
        <ShieldAlert className="w-16 h-16 text-destructive mb-4" />
        <h1 className="text-3xl font-display text-foreground mb-2">{t.admin.accessDenied}</h1>
        <p className="text-muted-foreground font-mono">{t.admin.noAuthority}</p>
        <Button onClick={() => setLocation("/")} className="mt-6 font-mono" variant="outline">
          {t.admin.returnToAuctions}
        </Button>
      </div>
    );
  }

  return (
    <div className="pb-20 relative pt-16">
      <div 
        className="fixed inset-0 z-[-1] opacity-10 pointer-events-none bg-cover bg-center"
        style={{ backgroundImage: `url(${import.meta.env.BASE_URL}images/bg-texture.webp)` }}
      />
      
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-display font-bold text-foreground">{t.admin.title}</h1>
          <p className="text-primary font-mono mt-2 uppercase tracking-widest text-sm">
            {t.admin.subtitle}
          </p>
        </div>

        <Tabs defaultValue="create" className="w-full">
          <TabsList className="grid grid-cols-3 w-full max-w-xl mb-8 bg-background/50 border border-border/50">
            <TabsTrigger value="create" className="font-mono tracking-wider uppercase">{t.admin.tabCreate}</TabsTrigger>
            <TabsTrigger value="auctions" className="font-mono tracking-wider uppercase">{t.admin.tabAuctions}</TabsTrigger>
            <TabsTrigger value="users" className="font-mono tracking-wider uppercase">{t.admin.tabUsers}</TabsTrigger>
          </TabsList>
          
          <TabsContent value="create">
            <CreatePetTab />
          </TabsContent>
          
          <TabsContent value="auctions">
            <AuctionsTab />
          </TabsContent>
          
          <TabsContent value="users">
            <UsersTab />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

const EMPTY_FORM = {
  name: "",
  species: "",
  imageUrl: "",
  description: "",
  // Auction
  startingPrice: "100",
  durationMinutes: "3",
  buyNowPrice: "",
  // Lifecycle
  baseValue: "100",
  lifespan: "10",
  maintenanceCost: "10",
  supplyLimit: "3",
  // Sliders
  health: [100],
  energy: [100],
  rarity: [50],
  desirability: [5],
};

function CreatePetTab() {
  const { toast } = useToast();
  const { t } = useLocale();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSlider = (name: string, value: number[]) => {
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // Live Intrinsic Value preview
  const baseValue = Number(formData.baseValue) || 0;
  const lifespan  = Number(formData.lifespan)  || 1;
  const iv = baseValue
    * (formData.health[0] / 100)
    * (formData.desirability[0] / 10)
    * (1 - 0 / lifespan); // age=0 at creation

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        name:            formData.name,
        species:         formData.species,
        description:     formData.description,
        imageUrl:        formData.imageUrl || undefined,
        startingPrice:   Number(formData.startingPrice),
        durationMinutes: Number(formData.durationMinutes),
        health:          formData.health[0],
        energy:          formData.energy[0],
        rarity:          formData.rarity[0],
        desirability:    formData.desirability[0],
        baseValue:       Number(formData.baseValue),
        lifespan:        Number(formData.lifespan),
        maintenanceCost: Number(formData.maintenanceCost),
        supplyLimit:     Number(formData.supplyLimit),
      };
      if (formData.buyNowPrice) payload.buyNowPrice = Number(formData.buyNowPrice);

      const res = await fetch("/api/admin/pets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to create pet");
      }

      toast({ title: t.admin.entityManifested, description: `${formData.name} has been added to the auction block.` });
      setFormData(EMPTY_FORM);
    } catch (err: any) {
      toast({ title: t.admin.creationFailed, description: err.message, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-card/80 border border-border p-6 sm:p-8 rounded-2xl gothic-border backdrop-blur-sm">
      <h2 className="text-2xl font-display mb-6">{t.admin.manifestTitle}</h2>

      <form onSubmit={handleSubmit} className="space-y-8 max-w-3xl">

        {/* ── Identity ── */}
        <section className="space-y-4">
          <h3 className="text-xs font-mono uppercase tracking-widest text-primary border-b border-border/40 pb-2">Identity</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">{t.admin.labelName}</label>
              <Input name="name" value={formData.name} onChange={handleChange} required className="bg-background/50 font-mono" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">{t.admin.labelSpecies}</label>
              <Input name="species" value={formData.species} onChange={handleChange} required className="bg-background/50 font-mono" />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              Image URL <span className="text-muted-foreground/50">(optional)</span>
            </label>
            <Input name="imageUrl" value={formData.imageUrl} onChange={handleChange} placeholder="/images/pets/my-pet.webp" className="bg-background/50 font-mono text-sm" />
            {formData.imageUrl && (
              <img src={formData.imageUrl} alt="preview" className="mt-1 h-20 w-20 object-cover rounded-lg border border-border/40" onError={e => (e.currentTarget.style.display = "none")} />
            )}
          </div>
          <div className="space-y-2">
            <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">{t.admin.labelLore}</label>
            <Textarea name="description" value={formData.description} onChange={handleChange} required className="bg-background/50 font-mono min-h-[90px]" />
          </div>
        </section>

        {/* ── Auction Settings ── */}
        <section className="space-y-4">
          <h3 className="text-xs font-mono uppercase tracking-widest text-primary border-b border-border/40 pb-2">Auction Settings</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">{t.admin.labelStartingValue}</label>
              <Input type="number" name="startingPrice" value={formData.startingPrice} onChange={handleChange} required min="1" className="bg-background/50 font-mono" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">{t.admin.labelDuration} (min)</label>
              <Input type="number" name="durationMinutes" value={formData.durationMinutes} onChange={handleChange} required min="1" className="bg-background/50 font-mono" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-mono uppercase tracking-wider text-amber-400">
                Buy Now <span className="text-muted-foreground/60">(opt.)</span>
              </label>
              <Input type="number" name="buyNowPrice" value={formData.buyNowPrice} onChange={handleChange} min="1" placeholder="e.g. 500" className="bg-background/50 font-mono border-amber-500/30 focus:border-amber-400" />
            </div>
          </div>
        </section>

        {/* ── Lifecycle Parameters ── */}
        <section className="space-y-4">
          <h3 className="text-xs font-mono uppercase tracking-widest text-primary border-b border-border/40 pb-2">Lifecycle Parameters</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Base Value</label>
              <Input type="number" name="baseValue" value={formData.baseValue} onChange={handleChange} min="1" className="bg-background/50 font-mono" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Lifespan (yrs)</label>
              <Input type="number" name="lifespan" value={formData.lifespan} onChange={handleChange} min="1" className="bg-background/50 font-mono" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Maintenance/tick</label>
              <Input type="number" name="maintenanceCost" value={formData.maintenanceCost} onChange={handleChange} min="0" className="bg-background/50 font-mono" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Supply Limit</label>
              <Input type="number" name="supplyLimit" value={formData.supplyLimit} onChange={handleChange} min="1" className="bg-background/50 font-mono" />
            </div>
          </div>

          {/* Desirability slider */}
          <div>
            <div className="flex justify-between mb-2">
              <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Desirability</label>
              <span className="text-xs font-mono text-primary">{formData.desirability[0]} / 10</span>
            </div>
            <Slider value={formData.desirability} onValueChange={v => handleSlider("desirability", v)} min={0} max={10} step={1} />
            <p className="text-[10px] font-mono text-muted-foreground/60 mt-1">Affects Intrinsic Value: IV = BaseValue × (Health/100) × (Desirability/10) × (1 − Age/Lifespan)</p>
          </div>

          {/* Live IV preview */}
          <div className="flex items-center gap-3 bg-primary/5 border border-primary/20 rounded-lg px-4 py-3">
            <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Intrinsic Value at birth</span>
            <span className="font-mono font-bold text-primary ml-auto text-sm">
              ${iv.toFixed(2)}
            </span>
          </div>
        </section>

        {/* ── Initial Vitality ── */}
        <section className="space-y-4">
          <h3 className="text-xs font-mono uppercase tracking-widest text-primary border-b border-border/40 pb-2">{t.admin.labelInitialVitality}</h3>
          <div className="space-y-4">
            {([
              { key: "health",  label: t.common.health,       max: 100 },
              { key: "energy",  label: t.common.energy,       max: 100 },
              { key: "rarity",  label: t.admin.labelRarity,   max: 100 },
            ] as const).map(({ key, label, max }) => (
              <div key={key}>
                <div className="flex justify-between mb-2">
                  <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">{label}</label>
                  <span className="text-xs font-mono">{(formData as any)[key][0]}</span>
                </div>
                <Slider
                  value={(formData as any)[key]}
                  onValueChange={v => handleSlider(key, v)}
                  max={max}
                  step={1}
                />
              </div>
            ))}
          </div>
        </section>

        <Button type="submit" disabled={isSubmitting} className="w-full md:w-auto font-display tracking-widest">
          {isSubmitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          {t.admin.manifestBtn}
        </Button>
      </form>
    </div>
  );
}

function AuctionsTab() {
  const [pets, setPets] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const { toast } = useToast();
  const { t } = useLocale();

  const fetchPets = async () => {
    try {
      const res = await fetch("/api/pets");
      if (res.ok) {
        const data = await res.json();
        setPets(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPets();
  }, []);

  const handleEndAuction = async (auctionId: number) => {
    if (!confirm(t.admin.confirmEndAuction)) return;
    
    try {
      const res = await fetch(`/api/admin/auctions/${auctionId}/end`, {
        method: "POST",
        credentials: "include"
      });
      
      if (res.ok) {
        toast({ title: t.admin.auctionEnded, description: t.admin.auctionEndedDesc });
        fetchPets();
      } else {
        const error = await res.json();
        throw new Error(error.error || "Failed to end auction");
      }
    } catch (err: any) {
      toast({ title: t.admin.actionFailed, description: err.message, variant: "destructive" });
    }
  };

  const handleDeletePet = async (petId: number) => {
    if (!confirm(t.admin.confirmDeletePet)) return;
    
    try {
      const res = await fetch(`/api/admin/pets/${petId}`, {
        method: "DELETE",
        credentials: "include"
      });
      
      if (res.ok) {
        toast({ title: t.admin.entityObliterated, description: t.admin.entityObliteratedDesc });
        fetchPets();
        // Reset to page 1 if current page becomes empty after deletion
        setPage(1);
      } else {
        const error = await res.json();
        throw new Error(error.error || "Failed to delete pet");
      }
    } catch (err: any) {
      toast({ title: t.admin.actionFailed, description: err.message, variant: "destructive" });
    }
  };

  if (isLoading) return <div className="py-12 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  const pageItems = pets.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="bg-card/80 border border-border rounded-2xl gothic-border backdrop-blur-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="text-xs font-mono uppercase bg-background/50 border-b border-border/50 text-muted-foreground">
            <tr>
              <th className="px-6 py-4">{t.admin.colId}</th>
              <th className="px-6 py-4">{t.admin.colEntity}</th>
              <th className="px-6 py-4">{t.admin.colStatus}</th>
              <th className="px-6 py-4">{t.admin.colCurrentValue}</th>
              <th className="px-6 py-4 text-right">{t.admin.colActions}</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.map((item) => (
              <tr key={item.pet.id} className="border-b border-border/20 hover:bg-muted/10 font-mono transition-colors">
                <td className="px-6 py-4">{item.pet.id}</td>
                <td className="px-6 py-4">
                  <div className="font-bold text-foreground">{item.pet.name}</div>
                  <div className="text-xs text-muted-foreground">{item.pet.species}</div>
                </td>
                <td className="px-6 py-4">
                  <span className={`px-2 py-1 rounded text-xs ${item.auction.status === 'active' ? 'bg-primary/20 text-primary border border-primary/30' : 'bg-muted text-muted-foreground border border-border'}`}>
                    {item.auction.status}
                  </span>
                </td>
                <td className="px-6 py-4">
                  {formatCurrency(item.auction.currentBid ?? item.auction.startingPrice)}
                </td>
                <td className="px-6 py-4 text-right space-x-2">
                  {item.auction.status === 'active' && (
                    <Button 
                      size="sm" 
                      variant="outline" 
                      className="border-warning/50 text-warning hover:bg-warning/10"
                      onClick={() => handleEndAuction(item.auction.id)}
                    >
                      <Gavel className="w-4 h-4 mr-1" /> {t.admin.endAuction}
                    </Button>
                  )}
                  <Button 
                    size="sm" 
                    variant="outline" 
                    className="border-destructive/50 text-destructive hover:bg-destructive/10"
                    onClick={() => handleDeletePet(item.pet.id)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </td>
              </tr>
            ))}
            {pageItems.length === 0 && (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-muted-foreground font-mono">
                  {t.admin.noEntities}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination total={pets.length} page={page} onPage={setPage} />
    </div>
  );
}

function UsersTab() {
  const [users, setUsers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const { toast } = useToast();
  const { t } = useLocale();

  const fetchUsers = async () => {
    try {
      const res = await fetch("/api/admin/users", {
        credentials: "include"
      });
      if (res.ok) {
        const data = await res.json();
        setUsers(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleToggleAdmin = async (userId: number) => {
    try {
      const res = await fetch(`/api/admin/users/${userId}/toggle-admin`, {
        method: "PATCH",
        credentials: "include"
      });
      
      if (res.ok) {
        toast({ title: t.admin.privilegesUpdated, description: t.admin.privilegesUpdatedDesc });
        fetchUsers();
      } else {
        const error = await res.json();
        throw new Error(error.error || "Failed to toggle admin status");
      }
    } catch (err: any) {
      toast({ title: t.admin.actionFailed, description: err.message, variant: "destructive" });
    }
  };

  if (isLoading) return <div className="py-12 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  const pageUsers = users.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="bg-card/80 border border-border rounded-2xl gothic-border backdrop-blur-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="text-xs font-mono uppercase bg-background/50 border-b border-border/50 text-muted-foreground">
            <tr>
              <th className="px-6 py-4">{t.admin.colId}</th>
              <th className="px-6 py-4">{t.admin.colUsername}</th>
              <th className="px-6 py-4">{t.admin.colTrueName}</th>
              <th className="px-6 py-4">{t.admin.colAuthority}</th>
              <th className="px-6 py-4 text-right">{t.admin.colActions}</th>
            </tr>
          </thead>
          <tbody>
            {pageUsers.map((u) => (
              <tr key={u.id} className="border-b border-border/20 hover:bg-muted/10 font-mono transition-colors">
                <td className="px-6 py-4">{u.id}</td>
                <td className="px-6 py-4 font-bold text-foreground">{u.username}</td>
                <td className="px-6 py-4 text-muted-foreground">{u.name}</td>
                <td className="px-6 py-4">
                  <span className={`px-2 py-1 rounded text-xs ${u.isAdmin ? 'bg-primary/20 text-primary border border-primary/30' : 'bg-muted text-muted-foreground border border-border'}`}>
                    {u.isAdmin ? t.admin.overseer : t.admin.participant}
                  </span>
                </td>
                <td className="px-6 py-4 text-right">
                  <Button 
                    size="sm" 
                    variant="outline" 
                    className={u.isAdmin ? "border-destructive/50 text-destructive hover:bg-destructive/10" : "border-primary/50 text-primary hover:bg-primary/10"}
                    onClick={() => handleToggleAdmin(u.id)}
                  >
                    <UserCog className="w-4 h-4 mr-2" />
                    {u.isAdmin ? t.admin.revokeAuthority : t.admin.grantAuthority}
                  </Button>
                </td>
              </tr>
            ))}
            {pageUsers.length === 0 && (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-muted-foreground font-mono">
                  <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  {t.admin.noParticipants}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination total={users.length} page={page} onPage={setPage} />
    </div>
  );
}
