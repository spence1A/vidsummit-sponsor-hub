import { trpc } from "@/lib/trpc";
import SponsorDashboard from "@/pages/sponsor/Dashboard";
import ContractPdfModal from "@/components/ContractPdfModal";
import { useParams, useLocation } from "wouter";
import {
  Loader2, ArrowLeft, Save, Plus, Trash2, Check, X,
  Eye, EyeOff, ChevronDown, ChevronUp, UserCog,
  Ticket, Mic2, Monitor, Tag, Zap, CreditCard, Building2,
  Download, Lock, Unlock, Clock, CheckSquare, Sparkles, Edit2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useState, useEffect } from "react";
import { resolvePassTypeLabel, groupPassRowsByType, derivePassAllocations } from "../../../../shared/passTypes";

// ─── Types ────────────────────────────────────────────────────────────────────
type ContactData = { name?: string; title?: string; email?: string; phone?: string };
type SocialHandles = { website?: string; instagram?: string; facebook?: string; twitter?: string; linkedin?: string; tiktok?: string };
type PassRow = { id?: number; passType: string; firstName: string; lastName: string; email: string; tshirtSize: string; submittedAt?: Date | string | null };

// ─── Agreement item catalog ───────────────────────────────────────────────────
type CatalogItem = {
  label: string;
  itemCategory: string;
  hasQty?: boolean;
  hasBooth?: boolean;
  defaultQty?: number;
  adDurationSeconds?: number;
  customSeconds?: boolean;
  discountPercent?: number;
};
const CATALOG: {
  category: string;
  icon: React.ReactNode;
  items: CatalogItem[];
}[] = [
  {
    category: "Tickets",
    icon: <Ticket className="h-3.5 w-3.5" />,
    items: [
      { label: "General Admission Pass", itemCategory: "ga_tickets", hasQty: true, defaultQty: 5 },
      { label: "VIP Ticket", itemCategory: "vip_tickets", hasQty: true, defaultQty: 2 },
      { label: "Virtual Pass", itemCategory: "virtual_passes", hasQty: true, defaultQty: 5 },
      { label: "Staff Badge", itemCategory: "staff_badge", hasQty: true, defaultQty: 2 },
    ],
  },
  {
    category: "Booth",
    icon: <Building2 className="h-3.5 w-3.5" />,
    items: [], // dynamically rendered from DB booths
  },
  {
    category: "Speaking",
    icon: <Mic2 className="h-3.5 w-3.5" />,
    items: [
      { label: "Workshop", itemCategory: "workshop" },
      { label: "4th Floor Mainstage", itemCategory: "main_stage" },
      { label: "1st Floor Keynote Stage", itemCategory: "keynote_stage" },
      { label: "Fireside Chat", itemCategory: "fireside_chat" },
      { label: "Panel Session", itemCategory: "panel_session" },
    ],
  },
  {
    category: "Digital & Ads",
    icon: <Monitor className="h-3.5 w-3.5" />,
    items: [
      { label: "Digital Ad", itemCategory: "ad_slot", customSeconds: true, adDurationSeconds: 15, hasQty: true, defaultQty: 1 },
      { label: "Whova App Sponsor Page", itemCategory: "app_listing" },
      { label: "Website Sponsor Listing", itemCategory: "app_listing" },
    ],
  },
  {
    category: "Branding",
    icon: <Tag className="h-3.5 w-3.5" />,
    items: [
      { label: "Signage Package", itemCategory: "signage" },
      { label: "Swag Bag Item", itemCategory: "swag_bag" },
      { label: "Lanyard Sponsor", itemCategory: "signage" },
      { label: "Badge Sponsor", itemCategory: "signage" },
    ],
  },
  {
    category: "Events & Perks",
    icon: <Zap className="h-3.5 w-3.5" />,
    items: [
      { label: "VIP Party Co-Sponsor", itemCategory: "vip_party" },
      { label: "VIP Dinner Seat", itemCategory: "vip_party", hasQty: true, defaultQty: 1 },
      { label: "After Party Sponsor", itemCategory: "special_activation" },
      { label: "Ticket Discount 15%", itemCategory: "ticket_discount", discountPercent: 15 },
      { label: "Ticket Discount 25%", itemCategory: "ticket_discount", discountPercent: 25 },
      { label: "Ticket Discount 30%", itemCategory: "ticket_discount", discountPercent: 30 },
    ],
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
function SectionHeader({ label, action }: { label: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-6 py-3.5 border-b border-border">
      <span className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{label}</span>
      {action}
    </div>
  );
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <label className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

function ContactCard({ title, contact, onChange }: {
  title: string; contact: ContactData; onChange: (c: ContactData) => void;
}) {
  return (
    <div className="space-y-3">
      <p className="text-xs font-semibold text-foreground/80">{title}</p>
      <div className="grid grid-cols-2 gap-2">
        <Input value={contact.name ?? ""} onChange={e => onChange({ ...contact, name: e.target.value })} placeholder="Full name" className="h-8 text-sm" />
        <Input value={contact.title ?? ""} onChange={e => onChange({ ...contact, title: e.target.value })} placeholder="Job title" className="h-8 text-sm" />
        <Input type="email" value={contact.email ?? ""} onChange={e => onChange({ ...contact, email: e.target.value })} placeholder="email@company.com" className="h-8 text-sm" />
        <Input value={contact.phone ?? ""} onChange={e => onChange({ ...contact, phone: e.target.value })} placeholder="+1 555 000 0000" className="h-8 text-sm" />
      </div>
    </div>
  );
}

function PassRowEditor({ row, onChange, onDelete, onAdminUnlock }: {
  row: PassRow; onChange: (r: PassRow) => void; onDelete: () => void; onAdminUnlock?: () => void;
}) {
  const isLocked = !!row.submittedAt;
  const cell = (field: keyof PassRow, placeholder: string) => (
    <div className="flex-1 min-w-0">
      <Input value={String(row[field] ?? "")} onChange={e => onChange({ ...row, [field]: e.target.value })}
        placeholder={placeholder}
        disabled={isLocked}
        className="h-7 text-xs border-0 border-b border-border rounded-none bg-transparent px-2 focus-visible:ring-0 focus-visible:border-foreground/30 disabled:opacity-60" />
    </div>
  );
  return (
    <div className={`flex items-center border-b border-border last:border-0 hover:bg-muted/20 group ${isLocked ? "bg-green-50/30" : ""}`}>
      <div className="w-40 shrink-0 px-2 py-1">
        {isLocked ? (
          <span className="text-xs font-medium px-2 py-0.5 rounded bg-green-100 text-green-700 capitalize">
            {row.passType.replace(/_/g, " ")}
          </span>
        ) : (
          <Select value={row.passType || "general_admission"} onValueChange={v => onChange({ ...row, passType: v })}>
            <SelectTrigger className="h-7 text-xs border-0 bg-transparent focus:ring-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="general_admission">General Admission</SelectItem>
              <SelectItem value="vip_ticket">VIP Ticket</SelectItem>
              <SelectItem value="virtual">Virtual Pass</SelectItem>
              <SelectItem value="staff_badge">Staff Badge</SelectItem>
            </SelectContent>
          </Select>
        )}
      </div>
      {cell("firstName", "First name")}
      {cell("lastName", "Last name")}
      {cell("email", "Email")}
      <div className="w-28 shrink-0 px-2 py-1">
        {isLocked ? (
          <span className="text-xs text-muted-foreground">{row.tshirtSize && row.tshirtSize !== "unspecified" ? row.tshirtSize : "—"}</span>
        ) : (
          <Select value={row.tshirtSize || "unspecified"} onValueChange={v => onChange({ ...row, tshirtSize: v })}>
            <SelectTrigger className="h-7 text-xs border-0 bg-transparent focus:ring-0">
              <SelectValue placeholder="T-Shirt" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="unspecified">—</SelectItem>
              {["XS","S","M","L","XL","2XL","3XL"].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
      </div>
      {/* Lock status + admin actions */}
      <div className="w-24 shrink-0 px-2 py-1 flex items-center gap-1 justify-end">
        {isLocked ? (
          <>
            <span className="text-[10px] text-green-600 font-medium flex items-center gap-0.5">
              <Lock className="h-3 w-3" /> Locked
            </span>
            {onAdminUnlock && (
              <button onClick={onAdminUnlock}
                className="ml-1 p-1 rounded text-muted-foreground hover:text-amber-600 hover:bg-amber-50 transition-all"
                title="Admin unlock">
                <Unlock className="h-3 w-3" />
              </button>
            )}
          </>
        ) : (
          <button onClick={onDelete} className="opacity-0 group-hover:opacity-100 p-1.5 text-muted-foreground hover:text-destructive transition-all">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

function UnassignBoothButton({ boothId, onDone }: { boothId: number; onDone: () => void }) {
  const assignBooth = trpc.venue.assignBooth.useMutation({ onSuccess: onDone });
  return (
    <button onClick={() => assignBooth.mutate({ boothId, sponsorCompanyId: null })}
      className="text-xs text-destructive hover:underline" disabled={assignBooth.isPending}>
      {assignBooth.isPending ? "..." : "Unassign"}
    </button>
  );
}

function PaymentLockCard({ sponsorId, paymentLocked }: { sponsorId: number; paymentLocked: boolean }) {
  const utils = trpc.useUtils();
  const setLocked = trpc.sponsor.setPaymentLocked.useMutation({
    onSuccess: () => utils.sponsor.getById.invalidate({ id: sponsorId }),
  });
  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <SectionHeader label="Access Control" />
      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">Payment Lock</p>
            <p className="text-xs text-muted-foreground">When locked, sponsor cannot fill in any details until first 50% is paid.</p>
          </div>
          <button
            onClick={() => setLocked.mutate({ sponsorId, locked: !paymentLocked })}
            disabled={setLocked.isPending}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none ${
              paymentLocked ? "bg-destructive" : "bg-muted-foreground/30"
            }`}>
            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
              paymentLocked ? "translate-x-6" : "translate-x-1"
            }`} />
          </button>
        </div>
        {paymentLocked && (
          <div className="flex items-center gap-2 rounded-lg bg-destructive/10 border border-destructive/20 px-3 py-2">
            <span className="text-xs font-medium text-destructive">🔒 Sponsor is currently locked — they cannot edit their profile or submit deliverables.</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Agreement Picker ─────────────────────────────────────────────────────────
type CartItem = {
  label: string;
  qty: number;
  boothId?: number;
  itemCategory: string;
  adDurationSeconds?: number;
  discountPercent?: number;
  catalogSubTasks?: Array<{ id: string; title: string; description?: string }>;
  catalogDeliverables?: Array<{ id: string; name: string; inputType: string; specifications?: string }>;
  isTicketCategory?: boolean;
};
function AgreementPicker({ sponsorId, existingLabels, onBatchAdd, floors, allBooths, catalogItems: externalCatalogItems }: {
  sponsorId: number;
  existingLabels: string[];
  onBatchAdd: (items: CartItem[]) => void;
  floors: { id: number; name?: string | null; floorNumber?: number | null }[] | undefined;
  allBooths: { id: number; venueFloorId?: number | null; boothNumber?: string | null; sponsorCompanyId?: number | null }[] | undefined;
  catalogItems?: any[] | null;
}) {
  // Build the effective catalog: use event settings catalog if available, else fall back to hardcoded CATALOG
  const effectiveCatalog = externalCatalogItems && externalCatalogItems.length > 0
    ? [
        { category: "Booth", icon: <Building2 className="h-3.5 w-3.5" />, items: [] as CatalogItem[] }, // always include Booth tab
        ...Object.entries(
          externalCatalogItems.reduce((acc: Record<string, CatalogItem[]>, item: any) => {
            if (!acc[item.category]) acc[item.category] = [];
            acc[item.category].push(item);
            return acc;
          }, {})
        ).map(([category, items]) => ({
          category,
          icon: category === "Speaking" ? <Mic2 className="h-3.5 w-3.5" /> :
                category === "Tickets" ? <Ticket className="h-3.5 w-3.5" /> :
                category === "Digital & Ads" ? <Monitor className="h-3.5 w-3.5" /> :
                category === "Branding" ? <Tag className="h-3.5 w-3.5" /> :
                category === "Events & Perks" ? <Zap className="h-3.5 w-3.5" /> :
                <Zap className="h-3.5 w-3.5" />,
          items: items as CatalogItem[],
        }))
      ]
    : CATALOG;

  const [activeCat, setActiveCat] = useState(effectiveCatalog[0]?.category ?? "Booth");
  const [qtys, setQtys] = useState<Record<string, number>>({});
  const [customLabel, setCustomLabel] = useState("");
  const [customSecondsMap, setCustomSecondsMap] = useState<Record<string, number>>({});
  const [customDiscountMap, setCustomDiscountMap] = useState<Record<string, number>>({});
  const cat = effectiveCatalog.find(c => c.category === activeCat) ?? effectiveCatalog[0];
  const isBoothTab = activeCat === "Booth";
  // Derive assigned booths from actual contract items (existingLabels), not from sponsorCompanyId
  // This prevents stale DB state from blocking re-assignment after item removal
  const existingBoothIds = (allBooths ?? []).filter(b =>
    b.boothNumber && existingLabels.includes(`Booth ${b.boothNumber}`)
  ).map(b => b.id);

  return (
    <div className="border-b border-border bg-stone-50/80">
      {/* Category tab bar */}
      <div className="flex items-center gap-0 border-b border-border overflow-x-auto">
        {effectiveCatalog.map((c, ci) => (
          <button key={c.category || `cat-${ci}`}
            onClick={() => setActiveCat(c.category)}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium whitespace-nowrap border-b-2 transition-all ${
              activeCat === c.category
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}>
            {c.icon} {c.category}
          </button>
        ))}
      </div>

      {/* Items grid */}
      <div className="p-5">
        {isBoothTab ? (
          /* ── Dynamic Booth Picker ── */
          <div className="space-y-4">
            {(!floors || floors.length === 0) ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                No floors or booths configured yet. Go to Venue Map to add floors and booths.
              </div>
            ) : (
              floors.map(floor => {
                const floorBooths = (allBooths ?? []).filter(b => b.venueFloorId === floor.id)
                  .sort((a, b) => (a.boothNumber ?? "").localeCompare(b.boothNumber ?? "", undefined, { numeric: true }));
                if (floorBooths.length === 0) return null;
                return (
                  <div key={floor.id}>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-2">
                      {floor.name ?? `Floor ${floor.floorNumber}`}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {floorBooths.map(booth => {
                        // A booth is "taken" only if another sponsor has it in their active contract items
                        // We check this by seeing if sponsorCompanyId points elsewhere AND that booth
                        // is NOT in the current sponsor's existingLabels (so stale DB state doesn't block)
                        const boothLabel = `Booth ${booth.boothNumber}`;
                        const isAlreadyAssigned = existingBoothIds.includes(booth.id);
                        const isTaken = !!booth.sponsorCompanyId
                          && booth.sponsorCompanyId !== sponsorId
                          && !isAlreadyAssigned;
                        return (
                          <button
                            key={booth.id}
                            disabled={isTaken || isAlreadyAssigned}
                            onClick={() => {
                              if (isTaken || isAlreadyAssigned) return;
                              onBatchAdd([{ label: `Booth ${booth.boothNumber}`, qty: 1, boothId: booth.id, itemCategory: "booth_space" }]);
                            }}
                            className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-all ${
                              isTaken
                                ? "bg-stone-100 border-stone-200 text-stone-400 cursor-not-allowed"
                                : isAlreadyAssigned
                                ? "bg-green-50 border-green-300 text-green-700 cursor-default"
                                : "bg-white border-border text-foreground hover:bg-primary hover:text-primary-foreground hover:border-primary"
                            }`}
                            title={isTaken ? "Already assigned to another sponsor" : isAlreadyAssigned ? "Already assigned to this sponsor" : "Click to add"}
                          >
                            {booth.boothNumber}
                            {isTaken && " ✗"}
                            {isAlreadyAssigned && " ✓"}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          /* ── Standard items grid ── */
          <div className="grid grid-cols-2 gap-3">
            {cat.items.filter((item: any) => item.label).map((item: any, ii: number) => {
              const isSpeakingItem = ["workshop","fireside_chat","panel_session","main_stage","keynote_stage"].includes(item.itemCategory);
              // Ticket items: any item in the Tickets category with hasQty, OR known ticket itemCategories
              const isTicketItem = activeCat === "Tickets" && !!item.hasQty;
              // Speaking items: always allow adding (multiple sessions)
              // Ticket items: show Added + qty stepper to add more
              // Other items: show green Added badge, no re-add
              const added = !isSpeakingItem && !isTicketItem && existingLabels.includes(item.label);
              const ticketAdded = isTicketItem && existingLabels.includes(item.label);
              const existingCount = existingLabels.filter(l => l === item.label).length;
              const qty = qtys[item.label] ?? item.defaultQty ?? 1;
              const secs = customSecondsMap[item.label] ?? item.adDurationSeconds ?? 15;
              const isDiscountItem = item.itemCategory === "ticket_discount";
              const discountPct = customDiscountMap[item.label] ?? item.discountPercent ?? 15;

              return (
                <div key={item.label || `item-${ii}`} className={`flex items-center gap-3 p-3 rounded-lg border ${
                  added ? "bg-green-50 border-green-200" : "bg-white border-border"
                }`}>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium leading-tight">{item.label}</p>
                    {isSpeakingItem && existingCount > 0 && (
                      <span className="text-[10px] text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded font-medium">{existingCount}× added</span>
                    )}
                  </div>
                  {isDiscountItem && !added && (
                    <div className="flex items-center gap-1 shrink-0">
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={discountPct}
                        onChange={e => { const v = parseInt(e.target.value); if (!isNaN(v) && v >= 1 && v <= 100) setCustomDiscountMap(m => ({ ...m, [item.label]: v })); }}
                        className="w-12 text-center text-sm font-semibold border border-border rounded h-6 focus:outline-none focus:border-foreground/40 bg-white"
                      />
                      <span className="text-xs text-muted-foreground">%</span>
                    </div>
                  )}
                  {item.customSeconds && !added && (
                    <div className="flex items-center gap-1 shrink-0">
                      <input
                        type="number"
                        min={1}
                        max={600}
                        value={secs}
                        onChange={e => { const v = parseInt(e.target.value); if (!isNaN(v) && v >= 1) setCustomSecondsMap(m => ({ ...m, [item.label]: v })); }}
                        className="w-14 text-center text-sm font-semibold border border-border rounded h-6 focus:outline-none focus:border-foreground/40 bg-white"
                      />
                      <span className="text-xs text-muted-foreground">sec</span>
                    </div>
                  )}
                  {item.hasQty && (!added || isTicketItem) && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button onClick={() => setQtys(q => ({ ...q, [item.label]: Math.max(1, qty - 1) }))}
                        className="h-6 w-6 rounded border border-border flex items-center justify-center text-sm hover:bg-muted">−</button>
                      <input
                        type="number"
                        min={1}
                        value={qty}
                        onChange={e => { const v = parseInt(e.target.value); if (!isNaN(v) && v >= 1) setQtys(q => ({ ...q, [item.label]: v })); }}
                        className="w-12 text-center text-sm font-semibold border border-border rounded h-6 focus:outline-none focus:border-foreground/40 bg-white"
                      />
                      <button onClick={() => setQtys(q => ({ ...q, [item.label]: qty + 1 }))}
                        className="h-6 w-6 rounded border border-border flex items-center justify-center text-sm hover:bg-muted">+</button>
                    </div>
                  )}
                  {added ? (
                    <span className="flex items-center gap-1 text-xs text-green-700 font-medium shrink-0">
                      <Check className="h-3.5 w-3.5" /> Added
                    </span>
                  ) : ticketAdded ? (
                    // Ticket already in agreement — show current count + Add More button
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] text-green-700 bg-green-50 px-1.5 py-0.5 rounded font-medium">{existingCount}× added</span>
                      <Button size="sm" variant="outline" className="h-7 text-xs shrink-0 bg-white"
                        onClick={() => {
                          onBatchAdd([{
                            label: item.label,
                            qty: item.hasQty ? qty : 1,
                            itemCategory: item.itemCategory,
                            catalogSubTasks: (item as any).subTasks ?? [],
                            catalogDeliverables: (item as any).deliverables ?? [],
                            isTicketCategory: isTicketItem,
                          }]);
                        }}>
                        <Plus className="h-3 w-3 mr-1" /> Add More
                      </Button>
                    </div>
                  ) : (
                    <Button size="sm" variant="outline" className="h-7 text-xs shrink-0 bg-white"
                      onClick={() => {
                        onBatchAdd([{
                          label: item.label,
                          qty: item.hasQty ? qty : 1,
                          itemCategory: item.itemCategory,
                          adDurationSeconds: item.customSeconds ? secs : item.adDurationSeconds,
                          discountPercent: isDiscountItem ? discountPct : item.discountPercent,
                          catalogSubTasks: (item as any).subTasks ?? [],
                          catalogDeliverables: (item as any).deliverables ?? [],
                          isTicketCategory: isTicketItem,
                        }]);
                      }}>
                      <Plus className="h-3 w-3 mr-1" /> Add
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Custom item */}
        <div className="flex items-center gap-2 p-3 mt-3 rounded-lg border border-dashed border-border bg-white">
          <Input value={customLabel} onChange={e => setCustomLabel(e.target.value)}
            placeholder="Custom item (e.g. Exclusive Naming Rights, Custom Activation...)"
            className="h-8 text-sm flex-1"
            onKeyDown={e => { if (e.key === "Enter" && customLabel.trim()) { onBatchAdd([{ label: customLabel.trim(), qty: 1, itemCategory: "custom" }]); setCustomLabel(""); }}} />
          <Button size="sm" variant="outline" className="h-8 text-xs shrink-0 bg-white"
            disabled={!customLabel.trim()}
            onClick={() => { if (customLabel.trim()) { onBatchAdd([{ label: customLabel.trim(), qty: 1, itemCategory: "custom" }]); setCustomLabel(""); }}}>
            <Plus className="h-3 w-3 mr-1" /> Add
          </Button>
        </div>
      </div>

    </div>
  );
}

// ─── Sponsor Users Card ───────────────────────────────────────────────────────
function SponsorUsersCard({ sponsorId, sponsorUsers }: { sponsorId: number; sponsorUsers: { id: number; name: string | null; email: string | null }[] }) {
  const utils = trpc.useUtils();
  const [addOpen, setAddOpen] = useState(false);
  const [editUserId, setEditUserId] = useState<number | null>(null);
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPw, setShowPw] = useState(false);

  const setCredentials = trpc.sponsorAuth.setCredentials.useMutation({
    onSuccess: () => {
      utils.sponsor.listUsers.invalidate();
      toast.success("Credentials saved");
      setAddOpen(false);
      setEditUserId(null);
      setNewEmail("");
      setNewPassword("");
    },
    onError: (e) => toast.error(e.message),
  });
  const deleteUser = trpc.sponsor.deleteUser.useMutation({
    onSuccess: () => { utils.sponsor.listUsers.invalidate(); toast.success("User removed"); },
    onError: (e) => toast.error(e.message),
  });
  const editingUser = editUserId ? sponsorUsers.find(u => u.id === editUserId) : null;

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-muted/30">
        <span className="text-[11px] font-bold tracking-widest uppercase text-muted-foreground">Sponsor Users</span>
        <button
          onClick={() => { setAddOpen(true); setNewEmail(""); setNewPassword(""); }}
          className="flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
        >
          <Plus className="h-3 w-3" /> Add User
        </button>
      </div>
      <div className="p-3 space-y-2">
        {sponsorUsers.length === 0 && (
          <p className="text-[11px] text-muted-foreground text-center py-2">No users linked yet.</p>
        )}
        {sponsorUsers.map(u => (
          <div key={u.id} className="flex items-center gap-2 p-2 bg-muted/40 rounded-lg">
            <div className="h-7 w-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <UserCog className="h-3.5 w-3.5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium truncate">{u.name ?? u.email ?? "Unnamed"}</p>
              {u.email && <p className="text-[10px] text-muted-foreground truncate">{u.email}</p>}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => { setEditUserId(u.id); setNewEmail(u.email ?? ""); setNewPassword(""); }}
                className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                title="Edit credentials"
              >
                <UserCog className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => { if (confirm(`Remove user ${u.name ?? u.email}?`)) deleteUser.mutate({ userId: u.id }); }}
                className="p-1 rounded hover:bg-red-50 text-muted-foreground hover:text-red-600"
                title="Remove user"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
        <p className="text-[10px] text-muted-foreground pt-1">Sponsors log in at <span className="font-mono">/sponsor-login</span></p>
      </div>
      {/* Add / Edit credentials dialog */}
      {(addOpen || !!editUserId) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => { setAddOpen(false); setEditUserId(null); }}>
          <div className="bg-card border border-border rounded-xl p-5 w-80 shadow-xl space-y-4" onClick={e => e.stopPropagation()}>
            <p className="text-sm font-semibold">{editUserId ? "Update Credentials" : "Add Sponsor User"}</p>
            <div className="space-y-3">
              <Field label="Email">
                <Input type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)}
                  placeholder={editingUser?.email ?? "sponsor@company.com"} className="h-9" />
              </Field>
              <Field label="Password">
                <div className="relative">
                  <Input type={showPw ? "text" : "password"} value={newPassword} onChange={e => setNewPassword(e.target.value)}
                    placeholder={editUserId ? "Leave blank to keep current" : "Set password"} className="h-9 pr-9" />
                  <button type="button" onClick={() => setShowPw(v => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                    {showPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </Field>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => { setAddOpen(false); setEditUserId(null); }}>Cancel</Button>
              <Button size="sm"
                disabled={!newEmail || (!newPassword && !editUserId) || setCredentials.isPending}
                onClick={() => setCredentials.mutate({ sponsorCompanyId: sponsorId, email: newEmail, password: newPassword || "" })}
              >
                {setCredentials.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
                {editUserId ? "Update" : "Create Login"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Sponsor View Preview ─────────────────────────────────────────────────────
function SponsorViewPreview({ sponsor, contractItems, deliverables, passRows, currentStage }: {
  sponsor: { legalName: string; displayName?: string | null; companyDescription?: string | null; primaryContact?: unknown; socialHandles?: unknown };
  contractItems: { id: number; label?: string; quantity?: number }[];
  deliverables: { id: number; name: string; status: string; specifications?: string | null }[];
  passRows: PassRow[];
  currentStage?: { name: string; color?: string | null } | null;
}) {
  const contact = (sponsor.primaryContact ?? {}) as ContactData;
  const social = (sponsor.socialHandles ?? {}) as SocialHandles;

  return (
    <div className="px-8 py-8 space-y-6">
      {/* Header */}
      <div className="grid grid-cols-2 gap-5">
        <div className="bg-card border border-border rounded-xl p-6">
          <div className="flex items-start justify-between mb-3">
            <div>
              <h2 className="text-2xl font-bold">{sponsor.legalName}</h2>
              {sponsor.displayName && <p className="text-muted-foreground text-sm mt-0.5">{sponsor.displayName}</p>}
            </div>
            {currentStage && (
              <Badge style={{ backgroundColor: currentStage.color ?? "#6366f1", color: "#fff" }}>{currentStage.name}</Badge>
            )}
          </div>
          {sponsor.companyDescription && <p className="text-sm text-muted-foreground">{sponsor.companyDescription}</p>}
          <div className="mt-4 space-y-1 text-sm">
            {contact.name && <p><span className="text-muted-foreground">Contact:</span> {contact.name}</p>}
            {contact.email && <p><span className="text-muted-foreground">Email:</span> {contact.email}</p>}
            {contact.phone && <p><span className="text-muted-foreground">Phone:</span> {contact.phone}</p>}
          </div>
        </div>
        <div className="bg-card border border-border rounded-xl p-6">
          <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-3">Your Agreement Includes</p>
          <div className="space-y-2">
            {contractItems.map(item => (
              <div key={item.id} className="flex items-center gap-2 text-sm">
                <Check className="h-4 w-4 text-green-600 shrink-0" />
                <span className="flex-1">{item.label}</span>
                {item.quantity && item.quantity > 1 && (
                  <span className="text-xs font-semibold text-muted-foreground bg-muted px-2 py-0.5 rounded-full">× {item.quantity}</span>
                )}
              </div>
            ))}
            {contractItems.length === 0 && <p className="text-sm text-muted-foreground">No items added yet.</p>}
          </div>
        </div>
      </div>

      {/* Social handles */}
      {Object.values(social).some(Boolean) && (
        <div className="bg-card border border-border rounded-xl p-5">
          <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-3">Social Media</p>
          <div className="grid grid-cols-3 gap-3 text-sm">
            {(["website","instagram","facebook","twitter","linkedin","tiktok"] as const).filter(k => social[k]).map(k => (
              <div key={k}><span className="text-muted-foreground capitalize">{k}:</span> {social[k]}</div>
            ))}
          </div>
        </div>
      )}

      {/* Deliverables */}
      {deliverables.length > 0 && (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border">
            <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Deliverables</p>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="text-left px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Item</th>
                <th className="text-center px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground w-28">Completed</th>
                <th className="text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Specifications</th>
              </tr>
            </thead>
            <tbody>
              {deliverables.map(d => (
                <tr key={d.id} className="border-b border-border last:border-0">
                  <td className="px-5 py-3 font-medium">{d.name}</td>
                  <td className="px-4 py-3 text-center">
                    <div className="inline-flex items-center justify-center h-5 w-5 rounded border border-border">
                      {d.status === "approved" && <Check className="h-3.5 w-3.5 text-green-600" />}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">{d.specifications ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pass list */}
      {passRows.length > 0 && (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border">
            <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Attendee Passes</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  {["Pass Type","First Name","Last Name","Email","T-Shirt"].map(h => (
                    <th key={h} className="text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {passRows.map((row, i) => (
                  <tr key={row.id ?? `pass-${i}`} className="border-b border-border last:border-0">
                    <td className="px-4 py-2.5 capitalize">{resolvePassTypeLabel(row.passType)}</td>
                    <td className="px-4 py-2.5">{row.firstName}</td>
                    <td className="px-4 py-2.5">{row.lastName}</td>
                    <td className="px-4 py-2.5">{row.email}</td>
                    <td className="px-4 py-2.5">{row.tshirtSize}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function AdminSponsorDetail() {
  const { id } = useParams<{ id: string }>();
  const sponsorId = parseInt(id ?? "0");
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();

  const [showSponsorView, setShowSponsorView] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [showPdfModal, setShowPdfModal] = useState(false);

  // ─── Queries ──────────────────────────────────────────────────────────────
  const { data: sponsor, isLoading } = trpc.sponsor.getById.useQuery({ id: sponsorId }, { enabled: !!sponsorId });
  const { data: deliverables } = trpc.deliverable.listBySponsor.useQuery({ sponsorId }, { enabled: !!sponsorId });
  const { data: contractItems } = trpc.sponsor.getContractItems.useQuery({ sponsorId }, { enabled: !!sponsorId });
  const { data: passEntries } = trpc.passList.listBySponsor.useQuery({ sponsorId }, { enabled: !!sponsorId });
  const { data: stages } = trpc.sponsor.listStages.useQuery();
  const { data: allUsers } = trpc.sponsor.listUsers.useQuery();
  const { data: floors } = trpc.venue.listFloors.useQuery();
  const { data: allBooths } = trpc.venue.getAllBooths.useQuery();
  const { data: eventData } = trpc.event.getSettings.useQuery();
  const { data: allSponsorAssets } = trpc.sponsor.getAllSponsorAssets.useQuery({ sponsorId }, { enabled: !!sponsorId });

  const { data: boothTasks, refetch: refetchBoothTasks } = trpc.boothTasks.getByBooth.useQuery(
    { boothId: (allBooths?.find(b => b.sponsorCompanyId === sponsorId))?.id ?? 0 },
    { enabled: !!(allBooths?.some(b => b.sponsorCompanyId === sponsorId)) }
  );

  // ─── Local state ──────────────────────────────────────────────────────────
  const [legalName, setLegalName] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [website, setWebsite] = useState("");
  const [contractAmount, setContractAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [description, setDescription] = useState("");
  const [assignedFloor, setAssignedFloor] = useState<string>("none");
  const [assignedBoothNumber, setAssignedBoothNumber] = useState("");
  const [stageId, setStageId] = useState<string>("none");
  const [primaryContact, setPrimaryContact] = useState<ContactData>({});
  const [billingContact, setBillingContact] = useState<ContactData>({});
  const [marketingContact, setMarketingContact] = useState<ContactData>({});
  const [shippingContact, setShippingContact] = useState<ContactData>({});
  const [social, setSocial] = useState<SocialHandles>({});
  const [assignedUserId, setAssignedUserId] = useState<string>("none");
  const [passRows, setPassRows] = useState<PassRow[]>([]);
  const [newDelivName, setNewDelivName] = useState("");
  const [newDelivType, setNewDelivType] = useState("acknowledgment");
  const [newDelivSpec, setNewDelivSpec] = useState("");
  const [batchPassType, setBatchPassType] = useState("general_admission");
  const [batchPassCount, setBatchPassCount] = useState(1);
  // Booth tasks state
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDesc, setTaskDesc] = useState("");
  const [taskDueDate, setTaskDueDate] = useState("");
  const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());

  // Derive pass allocations from contract items (agreement order)
  const passAllocations = derivePassAllocations(
    (contractItems ?? []).map((ci: any) => ({
      id: ci.id,
      itemCategory: ci.itemCategory ?? "",
      label: ci.label ?? "",
      quantity: ci.quantity ?? 0,
      sortOrder: ci.sortOrder ?? 0,
    }))
  );

  // ─── Sync from server ─────────────────────────────────────────────────────
  useEffect(() => {
    if (!sponsor) return;
    setLegalName(sponsor.legalName ?? "");
    setDisplayName(sponsor.displayName ?? "");
    setWebsite(sponsor.website ?? "");
    setContractAmount(sponsor.contractAmount?.toString() ?? "");
    setNotes(sponsor.notes ?? "");
    setDescription(sponsor.companyDescription ?? "");
    setAssignedFloor(sponsor.assignedFloor?.toString() ?? "none");
    setAssignedBoothNumber(sponsor.assignedBoothNumber ?? "");
    setStageId(sponsor.currentStageId?.toString() ?? "none");
    setPrimaryContact((sponsor.primaryContact as ContactData) ?? {});
    setBillingContact((sponsor.billingContact as ContactData) ?? {});
    setMarketingContact((sponsor.marketingContact as ContactData) ?? {});
    setShippingContact((sponsor.shippingContact as ContactData) ?? {});
    setSocial((sponsor.socialHandles as SocialHandles) ?? {});
    const linked = allUsers?.find(u => u.sponsorCompanyId === sponsorId);
    setAssignedUserId(linked?.id?.toString() ?? "none");
  }, [sponsor, allUsers, sponsorId]);

  useEffect(() => {
    if (!passEntries) return;
    setPassRows(passEntries.map(e => ({
      id: e.id, passType: e.passType ?? "general_admission",
      firstName: e.firstName ?? "", lastName: e.lastName ?? "",
      email: e.email ?? "", tshirtSize: e.tshirtSize ?? "",
      submittedAt: e.submittedAt ?? null,
    })));
  }, [passEntries]);

  // ─── Mutations ────────────────────────────────────────────────────────────
  const updateMutation = trpc.sponsor.update.useMutation({
    onSuccess: () => { toast.success("Saved"); utils.sponsor.getById.invalidate({ id: sponsorId }); },
    onError: (e) => toast.error(e.message),
  });
  const setStage = trpc.sponsor.setStage.useMutation({
    onSuccess: () => utils.sponsor.getById.invalidate({ id: sponsorId }),
    onError: (e) => toast.error(e.message),
  });
  const addContractItem = trpc.sponsor.upsertContractItem.useMutation({
    onSuccess: () => { utils.sponsor.getContractItems.invalidate({ sponsorId }); setShowPicker(false); },
    onError: (e) => toast.error(e.message),
  });
  const batchAddContractItems = trpc.sponsor.batchUpsertContractItems.useMutation({
    onSuccess: () => {
      utils.sponsor.getContractItems.invalidate({ sponsorId });
      utils.deliverable.listBySponsor.invalidate({ sponsorId });
      utils.passList.listBySponsor.invalidate({ sponsorId });
      utils.venue.getAllBooths.invalidate();
      setShowPicker(false);
      toast.success("Items added to agreement");
    },
    onError: (e) => toast.error(e.message),
  });
  const { data: payments } = trpc.sponsor.listPayments.useQuery({ sponsorId }, { enabled: !!sponsorId });
  const upsertPayment = trpc.sponsor.upsertPayment.useMutation({
    onSuccess: () => utils.sponsor.listPayments.invalidate({ sponsorId }),
    onError: (e) => toast.error(e.message),
  });
  const deletePayment = trpc.sponsor.deletePayment.useMutation({
    onSuccess: () => utils.sponsor.listPayments.invalidate({ sponsorId }),
    onError: (e) => toast.error(e.message),
  });
  const removeContractItem = trpc.sponsor.deleteContractItem.useMutation({
    onSuccess: () => {
      utils.sponsor.getContractItems.invalidate({ sponsorId });
      utils.venue.getAllBooths.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });
  const createDeliverable = trpc.deliverable.create.useMutation({
    onSuccess: () => { toast.success("Deliverable added"); utils.deliverable.listBySponsor.invalidate({ sponsorId }); setNewDelivName(""); setNewDelivSpec(""); },
    onError: (e) => toast.error(e.message),
  });
  const markComplete = trpc.deliverable.markComplete.useMutation({
    onSuccess: () => utils.deliverable.listBySponsor.invalidate({ sponsorId }),
    onError: (e) => toast.error(e.message),
  });
  const deleteDeliverable = trpc.deliverable.delete.useMutation({
    onSuccess: () => utils.deliverable.listBySponsor.invalidate({ sponsorId }),
    onError: (e) => toast.error(e.message),
  });
  const bulkSavePass = trpc.passList.bulkSave.useMutation({
    onSuccess: () => { toast.success("Passes saved"); utils.passList.listBySponsor.invalidate({ sponsorId }); },
    onError: (e) => toast.error(e.message),
  });
  const addPassRows = trpc.passList.addPassRows.useMutation({
    onSuccess: () => { toast.success("Pass rows added"); utils.passList.listBySponsor.invalidate({ sponsorId }); },
    onError: (e) => toast.error(e.message),
  });
  const deletePassRow = trpc.passList.delete.useMutation({
    onSuccess: () => utils.passList.listBySponsor.invalidate({ sponsorId }),
    onError: (e) => toast.error(e.message),
  });
  const adminUnlockPass = trpc.passList.unlockPass.useMutation({
    onSuccess: () => { toast.success("Pass unlocked"); utils.passList.listBySponsor.invalidate({ sponsorId }); },
    onError: (e) => toast.error(e.message),
  });

  function handleExportPassCSV() {
    const header = ["Pass Type", "First Name", "Last Name", "Email", "T-Shirt", "Locked In"];
    const rows = passRows.map(r => [
      r.passType.replace(/_/g, " "),
      r.firstName, r.lastName, r.email,
      r.tshirtSize && r.tshirtSize !== "unspecified" ? r.tshirtSize : "",
      r.submittedAt ? "Yes" : "No",
    ]);
    const csv = [header, ...rows].map(row => row.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${sponsor?.legalName ?? "sponsor"}-passes.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
  const upsertTask = trpc.boothTasks.upsert.useMutation({
    onSuccess: () => {
      utils.boothTasks.getByBooth.invalidate();
      utils.boothTasks.getBySponsor.invalidate({ sponsorId });
      setTaskTitle(""); setTaskDesc(""); setTaskDueDate(""); setEditingTaskId(null);
      toast.success(editingTaskId ? "Task updated" : "Task added");
    },
    onError: (e) => toast.error(e.message),
  });
  const deleteTask = trpc.boothTasks.delete.useMutation({
    onSuccess: () => {
      utils.boothTasks.getByBooth.invalidate();
      utils.boothTasks.getBySponsor.invalidate({ sponsorId });
      toast.success("Task deleted");
    },
    onError: (e) => toast.error(e.message),
  });
  const seedTasks = trpc.boothTasks.seedStandard.useMutation({
    onSuccess: () => {
      utils.boothTasks.getByBooth.invalidate();
      utils.boothTasks.getBySponsor.invalidate({ sponsorId });
      toast.success("Standard tasks seeded!");
    },
    onError: (e) => toast.error(e.message),
  });

  const assignUserToSponsor = trpc.sponsor.assignUserToSponsor.useMutation({
    onSuccess: () => { toast.success("User assigned"); utils.sponsor.listUsers.invalidate(); },
    onError: (e) => toast.error(e.message),
  });

  // ─── Handlers ─────────────────────────────────────────────────────────────
  function handleSave() {
    updateMutation.mutate({
      id: sponsorId, legalName, displayName, website,
      contractAmount: contractAmount ? parseFloat(contractAmount) : undefined,
      notes, companyDescription: description,
      assignedFloor: assignedFloor && assignedFloor !== "none" ? parseInt(assignedFloor) : undefined,
      assignedBoothNumber: assignedBoothNumber || undefined,
      primaryContact, billingContact, marketingContact, shippingContact, socialHandles: social,
    });
  }

  function handleStageChange(val: string) {
    setStageId(val);
    if (val && val !== "none") setStage.mutate({ sponsorId, toStageId: parseInt(val) });
  }

  function handleAddItem(item: { label: string; qty: number; boothId?: number; itemCategory: string; adDurationSeconds?: number; discountPercent?: number }) {
    addContractItem.mutate({
      sponsorCompanyId: sponsorId,
      label: item.label,
      quantity: item.qty,
      boothId: item.boothId,
      itemCategory: item.itemCategory as any,
      adDurationSeconds: item.adDurationSeconds,
      discountPercent: item.discountPercent,
    });
  }
  function handleBatchAddItems(items: CartItem[]) {
    batchAddContractItems.mutate({
      sponsorCompanyId: sponsorId,
      items: items.map(i => ({
        label: i.label,
        quantity: i.qty,
        boothId: i.boothId,
        itemCategory: i.itemCategory,
        adDurationSeconds: i.adDurationSeconds,
        discountPercent: i.discountPercent,
        catalogSubTasks: i.catalogSubTasks,
        catalogDeliverables: i.catalogDeliverables,
        isTicketCategory: i.isTicketCategory,
      })),
    });
  }

  function handleAddDeliverable() {
    if (!newDelivName.trim()) return;
    createDeliverable.mutate({
      sponsorCompanyId: sponsorId,
      name: newDelivName.trim(),
      inputType: newDelivType as "file_upload" | "text" | "link" | "acknowledgment" | "pass_list",
      specifications: newDelivSpec || undefined,
    });
  }

  function handleAssignUser(val: string) {
    setAssignedUserId(val);
    const uid = val === "none" ? null : parseInt(val);
    const currentLinked = allUsers?.find(u => u.sponsorCompanyId === sponsorId);
    if (currentLinked && currentLinked.id !== uid) {
      assignUserToSponsor.mutate({ userId: currentLinked.id, sponsorCompanyId: null });
    }
    if (uid) assignUserToSponsor.mutate({ userId: uid, sponsorCompanyId: sponsorId });
  }

  // ─── Loading ──────────────────────────────────────────────────────────────
  if (isLoading) return (
    <div className="flex items-center justify-center h-64">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );
  if (!sponsor) return <div className="p-8 text-center text-muted-foreground">Sponsor not found.</div>;

  const currentStage = stages?.find(s => s.id === sponsor.currentStageId);
  const sponsorUsers = allUsers?.filter(u => u.sponsorCompanyId === sponsorId) ?? [];
  const existingLabels = contractItems?.map((ci: { label?: string }) => ci.label ?? "") ?? [];

  // ─── Sponsor View ─────────────────────────────────────────────────────────
  if (showSponsorView) {
    return (
      <div className="min-h-screen bg-[#faf9f7]">
        <div className="sticky top-0 z-10 flex items-center gap-4 px-6 py-3 border-b border-stone-200 bg-white/95 backdrop-blur">
          <button onClick={() => setShowSponsorView(false)}
            className="flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-800 transition-colors">
            <ArrowLeft className="h-4 w-4" /> Back to Admin
          </button>
          <div className="flex-1" />
          <span className="text-xs bg-amber-100 text-amber-800 px-3 py-1.5 rounded-full font-semibold">
            👁 Sponsor View — Exactly what {sponsor.displayName || sponsor.legalName} sees
          </span>
        </div>
        <SponsorDashboard overrideSponsorId={sponsorId} />
      </div>
    );
  }

  // ─── Admin Edit View ───────────────────────────────────────────────────────
  return (
    <>
    <div className="min-h-screen bg-background">
      {/* Sticky header */}
      <div className="sticky top-0 z-10 flex items-center gap-4 px-8 py-4 border-b border-border bg-card/95 backdrop-blur">
        <button onClick={() => navigate("/sponsors")}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-semibold truncate">{sponsor.legalName}</h1>
          {currentStage && (
            <div className="flex items-center gap-1.5 mt-0.5">
              <div className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: currentStage.color ?? "#6366f1" }} />
              <span className="text-xs text-muted-foreground">{currentStage.name}</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={() => setShowPdfModal(true)}>
            <Download className="h-4 w-4 mr-1.5" /> Contract PDF
          </Button>
          {allSponsorAssets && allSponsorAssets.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => {
              // Open all asset URLs in new tabs so the browser downloads them
              // (works for same-origin /manus-storage/ URLs)
              allSponsorAssets.forEach((asset, i) => {
                setTimeout(() => {
                  const a = document.createElement('a');
                  a.href = asset.url;
                  a.download = asset.name.replace(/[^a-z0-9._\-]/gi, '_');
                  a.target = '_blank';
                  a.rel = 'noopener noreferrer';
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                }, i * 300);
              });
              toast.success(`Downloading ${allSponsorAssets.length} asset${allSponsorAssets.length > 1 ? 's' : ''}…`);
            }}>
              <Download className="h-4 w-4 mr-1.5" /> Assets ({allSponsorAssets.length})
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => setShowSponsorView(true)}>
            <Eye className="h-4 w-4 mr-1.5" /> Sponsor View
          </Button>
          <Button size="sm" onClick={handleSave} disabled={updateMutation.isPending}>
            {updateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Save className="h-4 w-4 mr-1.5" />}
            Save Changes
          </Button>
        </div>
      </div>

      <div className="px-6 py-6 space-y-5">

        {/* ── Row 1: Company Info (wide) + Right sidebar ── */}
        <div className="grid grid-cols-[1fr_320px] gap-5">

          {/* Company Info */}
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <SectionHeader label="Company Information" />
            <div className="p-5 grid grid-cols-4 gap-4">
              <Field label="Legal Name" className="col-span-2">
                <Input value={legalName} onChange={e => setLegalName(e.target.value)} className="h-9" />
              </Field>
              <Field label="Display Name">
                <Input value={displayName} onChange={e => setDisplayName(e.target.value)} className="h-9" placeholder="Short name" />
              </Field>
              <Field label="Contract Amount ($)">
                <Input type="number" value={contractAmount} onChange={e => setContractAmount(e.target.value)} className="h-9" placeholder="0.00" />
              </Field>
              <Field label="Website" className="col-span-2">
                <Input value={website} onChange={e => setWebsite(e.target.value)} className="h-9" placeholder="https://" />
              </Field>
              <Field label="Pipeline Stage" className="col-span-2">
                <Select value={stageId} onValueChange={handleStageChange}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Select stage" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No stage</SelectItem>
                    {stages?.map(s => <SelectItem key={s.id} value={s.id.toString()}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Description" className="col-span-4">
                <Textarea value={description} onChange={e => setDescription(e.target.value)} rows={2} className="resize-none text-sm" placeholder="Brief company description..." />
              </Field>
              <Field label="Internal Notes (Admin Only)" className="col-span-4">
                <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} className="resize-none text-sm" placeholder="Notes only visible to admins..." />
              </Field>
            </div>
          </div>

          {/* Right sidebar */}
          <div className="space-y-4">
            {/* Booth — sourced from venue map */}
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <SectionHeader label="Booth Assignment" />
              <div className="p-4 space-y-2">
                {(() => {
                  const sponsorBooths = allBooths?.filter(b => b.sponsorCompanyId === sponsorId) ?? [];
                  if (sponsorBooths.length === 0) return (
                    <p className="text-xs text-muted-foreground">No booths assigned yet. Assign booths from the Venue Map or via the Agreement Items picker.</p>
                  );
                  return sponsorBooths.map(b => {
                    const floor = floors?.find(f => f.id === b.venueFloorId);
                    return (
                      <div key={b.id} className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2">
                        <div>
                          <p className="text-sm font-semibold">Booth {b.boothNumber}{b.label ? ` — ${b.label}` : ""}</p>
                          <p className="text-xs text-muted-foreground">{floor?.name ?? `Floor ${floor?.floorNumber ?? "?"}`}</p>
                        </div>
                        <UnassignBoothButton boothId={b.id} onDone={() => utils.venue.getAllBooths.invalidate()} />
                      </div>
                    );
                  });
                })()}
                <p className="text-[10px] text-muted-foreground pt-1">To assign a booth, use the Agreement Items picker (Booth Space) or the Venue Map page.</p>
              </div>
            </div>

            {/* Sponsor Login */}
            <SponsorUsersCard sponsorId={sponsorId} sponsorUsers={sponsorUsers} />

            {/* Payment Lock */}
            <PaymentLockCard sponsorId={sponsorId} paymentLocked={!!sponsor?.paymentLocked} />
          </div>
        </div>

        {/* ── Row 2: Social Handles ── */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <SectionHeader label="Social Media Handles" />
          <div className="p-5 grid grid-cols-6 gap-4">
            {(["website","instagram","facebook","twitter","linkedin","tiktok"] as const).map(key => (
              <Field key={key} label={key.charAt(0).toUpperCase() + key.slice(1)}>
                <Input value={social[key] ?? ""} onChange={e => setSocial(s => ({ ...s, [key]: e.target.value }))}
                  placeholder={key === "website" ? "https://" : "@handle"} className="h-9" />
              </Field>
            ))}
          </div>
        </div>

        {/* ── Row 3: Contacts ── */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <SectionHeader label="Contacts" />
          <div className="p-5 grid grid-cols-4 gap-6">
            <ContactCard title="Primary Contact" contact={primaryContact} onChange={setPrimaryContact} />
            <ContactCard title="Billing Contact" contact={billingContact} onChange={setBillingContact} />
            <ContactCard title="Marketing Contact" contact={marketingContact} onChange={setMarketingContact} />
            <ContactCard title="Shipping Contact" contact={shippingContact} onChange={setShippingContact} />
          </div>
        </div>

        {/* ── Row 4: Agreement Items ── */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <SectionHeader
            label="Agreement Items"
            action={
              <Button variant="ghost" size="sm" className="h-7 text-xs gap-1"
                onClick={() => setShowPicker(p => !p)}>
                <Plus className="h-3.5 w-3.5" />
                Add Items
                {showPicker ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </Button>
            }
          />
          {showPicker && (
            <AgreementPicker
              sponsorId={sponsorId}
              existingLabels={existingLabels}
              onBatchAdd={handleBatchAddItems}
              floors={floors}
              allBooths={allBooths}
              catalogItems={(eventData?.catalogItems as any[] | null) ?? null}
            />
          )}
          {contractItems && contractItems.length > 0 ? (
            <div className="divide-y divide-border">
              {contractItems.map((item: { id: number; label?: string; quantity?: number | null; itemCategory?: string; sponsorDetails?: unknown; adDurationSeconds?: number | null; discountPercent?: number | null; boothId?: number | null }) => {
                // Parse sponsor-filled details
                const rawDetails = item.sponsorDetails;
                const details: Record<string, string> = typeof rawDetails === "string"
                  ? (() => { try { return JSON.parse(rawDetails); } catch { return {}; } })()
                  : (rawDetails as Record<string, string>) ?? {};
                const hasDetails = Object.values(details).some(v => v?.trim());
                const cat = item.itemCategory ?? "custom";
                const isSpeaking = ["workshop","fireside_chat","panel_session","main_stage","keynote_stage"].includes(cat);
                const isBranding = ["signage","swag_bag","app_listing"].includes(cat);
                const isAd = cat === "ad_slot";
                const needsInput = isSpeaking || isBranding || isAd;

                return (
                  <div key={item.id} className="hover:bg-muted/10 group">
                    <div className="flex items-center gap-3 px-5 py-3">
                      <Check className="h-4 w-4 text-green-600 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{item.label}</span>
                          {/* Inline quantity editor */}
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => {
                                const newQty = Math.max(1, (item.quantity ?? 1) - 1);
                                addContractItem.mutate({ id: item.id, sponsorCompanyId: sponsorId, label: item.label ?? "", quantity: newQty, itemCategory: item.itemCategory as any });
                              }}
                              className="w-5 h-5 flex items-center justify-center rounded border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-all text-xs leading-none"
                            >−</button>
                            <span className="text-xs font-semibold text-muted-foreground min-w-[1.5rem] text-center">{item.quantity ?? 1}</span>
                            <button
                              onClick={() => {
                                const newQty = (item.quantity ?? 1) + 1;
                                addContractItem.mutate({ id: item.id, sponsorCompanyId: sponsorId, label: item.label ?? "", quantity: newQty, itemCategory: item.itemCategory as any });
                              }}
                              className="w-5 h-5 flex items-center justify-center rounded border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-all text-xs leading-none"
                            >+</button>
                          </div>
                          {isAd && (
                            <div className="flex items-center gap-1 shrink-0">
                              <input
                                type="number"
                                min={1}
                                max={600}
                                defaultValue={item.adDurationSeconds ?? 15}
                                onBlur={e => {
                                  const v = parseInt(e.target.value);
                                  if (!isNaN(v) && v >= 1 && v !== (item.adDurationSeconds ?? 15)) {
                                    addContractItem.mutate({ id: item.id, sponsorCompanyId: sponsorId, label: item.label ?? "", quantity: item.quantity ?? 1, itemCategory: item.itemCategory as any, adDurationSeconds: v });
                                  }
                                }}
                                onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
                                className="w-14 text-center text-xs font-semibold border border-blue-200 bg-blue-50 text-blue-700 rounded h-5 focus:outline-none focus:border-blue-400"
                                title="Ad duration in seconds — click to edit"
                              />
                              <span className="text-xs text-blue-600">sec</span>
                            </div>
                          )}
                          {item.discountPercent && (
                            <span className="text-xs bg-purple-50 text-purple-600 px-2 py-0.5 rounded-full">{item.discountPercent}% off</span>
                          )}
                        </div>
                        {/* Admin-set badge */}
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded uppercase tracking-wide font-medium">Admin set</span>
                          {needsInput && (
                            hasDetails
                              ? <span className="text-[10px] text-green-600 bg-green-50 px-1.5 py-0.5 rounded uppercase tracking-wide font-medium">Sponsor filled ✓</span>
                              : <span className="text-[10px] text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded uppercase tracking-wide font-medium">Awaiting sponsor input</span>
                          )}
                        </div>
                        {/* Sponsor-filled preview */}
                        {hasDetails && (
                          <div className="mt-2 space-y-2">
                            {isSpeaking && details.topic && <p className="text-xs text-muted-foreground"><span className="font-medium">Topic:</span> {details.topic}</p>}
                            {isSpeaking && details.speakerName && <p className="text-xs text-muted-foreground"><span className="font-medium">Speaker:</span> {details.speakerName}</p>}
                            {(isBranding || isAd) && details.logoUrl && (
                              <div className="flex items-center gap-2">
                                <a href={details.logoUrl} target="_blank" rel="noopener noreferrer" title="Open full size">
                                  <img
                                    src={details.logoUrl}
                                    alt="Logo"
                                    className="h-10 max-w-[120px] object-contain rounded border border-border bg-muted/30 p-1 hover:opacity-80 transition-opacity"
                                    onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
                                  />
                                </a>
                                <a href={details.logoUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:underline">View logo ↗</a>
                              </div>
                            )}
                            {isAd && details.adVideoUrl && (
                              <div className="flex items-center gap-2">
                                <video
                                  src={details.adVideoUrl}
                                  className="h-12 max-w-[140px] rounded border border-border bg-black object-cover"
                                  muted
                                  preload="metadata"
                                  onMouseEnter={e => (e.target as HTMLVideoElement).play()}
                                  onMouseLeave={e => { const v = e.target as HTMLVideoElement; v.pause(); v.currentTime = 0; }}
                                  title="Hover to preview"
                                />
                                <a href={details.adVideoUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:underline">View ad video ↗</a>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                      <button onClick={() => removeContractItem.mutate({ id: item.id, sponsorCompanyId: sponsorId })}
                        className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-destructive transition-all shrink-0">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="px-5 py-8 text-center text-sm text-muted-foreground">
              No agreement items yet. Click "Add Items" to build the agreement.
            </div>
          )}
        </div>

        {/* ── Row 5: Deliverables ── */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <SectionHeader label="Deliverables" />
          <div className="px-5 py-2.5 border-b border-border bg-muted/20 flex items-center justify-between">
            <p className="text-xs text-muted-foreground">Deliverables are auto-created when agreement items are added (booths, workshops, signage, ad slots, etc.).</p>
          </div>
          {deliverables && deliverables.length > 0 ? (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Item</th>
                  <th className="text-center px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground w-28">Completed</th>
                  <th className="text-center px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground w-28">Status</th>
                  <th className="text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Specifications</th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody>
                {deliverables.map((d: { id: number; name: string; status: string; specifications?: string | null }) => (
                  <tr key={d.id} className="border-b border-border last:border-0 hover:bg-muted/20 group">
                    <td className="px-5 py-3 font-medium">{d.name}</td>
                    <td className="px-4 py-3 text-center">
                      <button onClick={() => markComplete.mutate({ id: d.id, completed: d.status !== "approved" })}
                        className="inline-flex items-center justify-center h-5 w-5 rounded border border-border hover:border-foreground transition-colors">
                        {d.status === "approved" && <Check className="h-3.5 w-3.5 text-green-600" />}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${
                        d.status === "approved" ? "bg-green-50 text-green-700" :
                        d.status === "submitted" ? "bg-amber-50 text-amber-700" :
                        d.status === "needs_revision" ? "bg-red-50 text-red-700" :
                        "bg-gray-50 text-gray-500"
                      }`}>
                        {d.status === "approved" ? "Approved" : d.status === "submitted" ? "In Review" : d.status === "needs_revision" ? "Revision" : "Pending"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">{d.specifications ?? "—"}</td>
                    <td className="px-2 py-3">
                      <button onClick={() => deleteDeliverable.mutate({ id: d.id })}
                        className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-destructive transition-all">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="px-5 py-8 text-center text-sm text-muted-foreground">No deliverables yet. Add items above.</div>
          )}
        </div>

        {/* ── Row 5b: Payments ── */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <SectionHeader
            label="Payments"
            action={
              <Button variant="ghost" size="sm" className="h-7 text-xs gap-1"
                onClick={() => upsertPayment.mutate({ sponsorCompanyId: sponsorId, label: "Payment", sortOrder: (payments?.length ?? 0) + 1 })}>
                <Plus className="h-3.5 w-3.5" /> Add Payment
              </Button>
            }
          />
          {payments && payments.length > 0 ? (
            <div className="divide-y divide-border">
              {payments.map((p: { id: number; label: string; amount?: number | null; isPaid?: boolean | null; dueDate?: Date | null; paidDate?: Date | null; receivedAt?: Date | null }) => (
                <div key={p.id} className="flex items-start gap-3 px-5 py-3 hover:bg-muted/10 group">
                  <button
                    onClick={() => upsertPayment.mutate({ id: p.id, sponsorCompanyId: sponsorId, label: p.label, isPaid: !p.isPaid, receivedAt: !p.isPaid ? new Date() : null })}
                    className={`mt-0.5 h-5 w-5 rounded border flex items-center justify-center shrink-0 transition-colors ${p.isPaid ? "bg-green-500 border-green-500 text-white" : "border-border hover:border-foreground"}`}>
                    {p.isPaid && <Check className="h-3.5 w-3.5" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <input
                      className="w-full text-sm font-medium bg-transparent border-none outline-none focus:bg-muted/20 rounded px-1"
                      value={p.label}
                      onChange={e => upsertPayment.mutate({ id: p.id, sponsorCompanyId: sponsorId, label: e.target.value, isPaid: p.isPaid ?? false, receivedAt: p.receivedAt ?? null })}
                    />
                    {p.isPaid && p.receivedAt && (
                      <p className="text-[10px] text-green-600 px-1 mt-0.5">
                        Received {new Date(p.receivedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                      </p>
                    )}
                  </div>
                  <input
                    type="number"
                    placeholder="Amount"
                    className="w-28 text-sm text-right bg-transparent border border-transparent focus:border-border rounded px-2 py-0.5 outline-none mt-0.5"
                    value={p.amount ?? ""}
                    onChange={e => { const v = parseFloat(e.target.value); upsertPayment.mutate({ id: p.id, sponsorCompanyId: sponsorId, label: p.label, amount: isNaN(v) ? null : v, isPaid: p.isPaid ?? false, receivedAt: p.receivedAt ?? null }); }}
                  />
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${p.isPaid ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"}`}>
                      {p.isPaid ? "Paid" : "Pending"}
                    </span>
                    {p.isPaid && (
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] text-muted-foreground">Received:</span>
                        <input
                          type="date"
                          className="text-[10px] text-muted-foreground bg-transparent border-none outline-none cursor-pointer hover:text-foreground"
                          value={p.receivedAt ? new Date(p.receivedAt).toISOString().split('T')[0] : ""}
                          onChange={e => {
                            const d = e.target.value ? new Date(e.target.value) : null;
                            upsertPayment.mutate({ id: p.id, sponsorCompanyId: sponsorId, label: p.label, isPaid: p.isPaid ?? false, receivedAt: d });
                          }}
                        />
                      </div>
                    )}
                  </div>
                  <button onClick={() => deletePayment.mutate({ id: p.id, sponsorCompanyId: sponsorId })}
                    className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-destructive transition-all mt-0.5">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="px-5 py-8 text-center text-sm text-muted-foreground">No payments yet. Click "Add Payment" to track payment milestones.</div>
          )}
        </div>
        {/* ── Row 6b: Booth Tasks (merged into deliverables section) ── */}
        {(() => {
          const sponsorBooths = allBooths?.filter(b => b.sponsorCompanyId === sponsorId) ?? [];
          if (sponsorBooths.length === 0) return null;
          // Build booth+floor label map for display
          const boothFloorLabel = (booth: any) => {
            const floor = floors?.find((f: any) => f.id === booth.venueFloorId);
            return `${booth.boothNumber}${floor ? ` (${floor.name ?? `Floor ${(floor as any).floorNumber}`})` : ''}`;
          };
          // Default selected booth for new tasks
          const [selectedBoothId, setSelectedBoothId] = useState<number>(sponsorBooths[0]?.id ?? 0);
          const selectedBooth = sponsorBooths.find(b => b.id === selectedBoothId) ?? sponsorBooths[0];
          // Sync tasks query to selected booth
          const syncTasks = trpc.boothTasks.syncStandard.useMutation({
            onSuccess: () => { utils.boothTasks.getByBooth.invalidate(); utils.boothTasks.getBySponsor.invalidate({ sponsorId }); toast.success("Standard tasks synced"); },
          });
          return (
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <SectionHeader
                label="Booth Checklist"
                action={
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="sm" className="h-7 text-xs gap-1"
                      onClick={() => syncTasks.mutate({ boothId: selectedBooth?.id ?? sponsorBooths[0].id, sponsorCompanyId: sponsorId })}
                      disabled={syncTasks.isPending}
                      title="Sync standard booth tasks from Event Settings">
                      <Sparkles className="h-3.5 w-3.5" /> Sync Standard Tasks
                    </Button>
                    <Button variant="ghost" size="sm" className="h-7 text-xs gap-1"
                      onClick={() => {
                        if (!taskTitle.trim() || !selectedBooth) return;
                        upsertTask.mutate({
                          id: editingTaskId ?? undefined,
                          boothId: selectedBooth.id,
                          sponsorCompanyId: sponsorId,
                          title: taskTitle.trim(),
                          description: taskDesc.trim() || null,
                          dueDate: taskDueDate ? new Date(taskDueDate) : null,
                        });
                      }}
                      disabled={!taskTitle.trim() || upsertTask.isPending}>
                      <Plus className="h-3.5 w-3.5" /> Add Task
                    </Button>
                  </div>
                }
              />
              {/* Compact add/edit task form with booth selector */}
              <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 border-b border-border bg-muted/10">
                {sponsorBooths.length > 1 && (
                  <Select value={selectedBoothId.toString()} onValueChange={v => setSelectedBoothId(Number(v))}>
                    <SelectTrigger className="h-7 text-xs w-40"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {sponsorBooths.map(b => (
                        <SelectItem key={b.id} value={b.id.toString()}>{boothFloorLabel(b)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <Input value={taskTitle} onChange={e => setTaskTitle(e.target.value)} placeholder="Task title" className="h-7 text-xs flex-1 min-w-32" />
                <Input value={taskDesc} onChange={e => setTaskDesc(e.target.value)} placeholder="Description (optional)" className="h-7 text-xs w-40" />
                <Input type="date" value={taskDueDate} onChange={e => setTaskDueDate(e.target.value)} className="h-7 text-xs w-32" />
                <Button size="sm" className="h-7 text-xs gap-1 shrink-0"
                  disabled={!taskTitle.trim() || upsertTask.isPending}
                  onClick={() => {
                    if (!selectedBooth) return;
                    upsertTask.mutate({
                      id: editingTaskId ?? undefined,
                      boothId: selectedBooth.id,
                      sponsorCompanyId: sponsorId,
                      title: taskTitle.trim(),
                      description: taskDesc.trim() || null,
                      dueDate: taskDueDate ? new Date(taskDueDate) : null,
                    });
                  }}>
                  {upsertTask.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Plus className="h-3 w-3" />}
                  {editingTaskId ? "Update" : "Add"}
                </Button>
                {editingTaskId && (
                  <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => { setEditingTaskId(null); setTaskTitle(""); setTaskDesc(""); setTaskDueDate(""); }}>Cancel</Button>
                )}
              </div>
              {/* Task list — grouped by booth with booth/floor label */}
              {boothTasks && (boothTasks as any[]).length > 0 ? (
                <div className="divide-y divide-border">
                  {(boothTasks as any[]).map(task => {
                    const taskBooth = allBooths?.find(b => b.id === task.boothId);
                    const isComplete = !!task.completedAt;
                    const isOverdue = task.dueDate && !isComplete && new Date(task.dueDate) < new Date();
                    return (
                      <div key={task.id} className={`flex items-center gap-3 px-4 py-3 ${isComplete ? 'bg-emerald-50/30' : ''}`}>
                        <div className={`h-5 w-5 rounded border-2 flex items-center justify-center shrink-0 ${
                          isComplete ? 'bg-emerald-500 border-emerald-500' : 'border-border'
                        }`}>
                          {isComplete && <Check className="h-3 w-3 text-white" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-medium ${isComplete ? 'text-muted-foreground line-through' : 'text-foreground'}`}>{task.title}</p>
                          {task.description && <p className="text-xs text-muted-foreground">{task.description}</p>}
                          {taskBooth && (
                            <p className="text-[11px] text-muted-foreground/60 mt-0.5">{boothFloorLabel(taskBooth)}</p>
                          )}
                        </div>
                        {task.dueDate && (
                          <div className={`flex items-center gap-1 text-xs shrink-0 ${
                            isOverdue ? 'text-destructive font-semibold' : isComplete ? 'text-muted-foreground/50' : 'text-muted-foreground'
                          }`}>
                            <Clock className="h-3 w-3" />
                            {new Date(task.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                            {isOverdue && ' ⚠'}
                          </div>
                        )}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => { setEditingTaskId(task.id); setTaskTitle(task.title); setTaskDesc(task.description ?? ""); setTaskDueDate(task.dueDate ? new Date(task.dueDate).toISOString().split('T')[0] : ""); if (task.boothId) setSelectedBoothId(task.boothId); }}
                            className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => deleteTask.mutate({ taskId: task.id })}
                            className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="px-5 py-8 text-center">
                  <CheckSquare className="h-8 w-8 mx-auto mb-2 text-muted-foreground/20" />
                  <p className="text-sm text-muted-foreground">No booth tasks yet.</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">Add tasks above or click "Sync Standard Tasks" to add tasks from Event Settings.</p>
                </div>
              )}
            </div>
          );
        })()}

        {/* ── Row 6: Pass List ── */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <SectionHeader
            label="Attendee Passes"
            action={
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" className="h-7 text-xs gap-1"
                  onClick={handleExportPassCSV}
                  title="Export pass list to CSV">
                  <Download className="h-3.5 w-3.5" /> Export CSV
                </Button>
                <Button variant="ghost" size="sm" className="h-7 text-xs gap-1"
                  onClick={() => setPassRows(r => [...r, { passType: "general_admission", firstName: "", lastName: "", email: "", tshirtSize: "", submittedAt: null }])}>
                  <Plus className="h-3.5 w-3.5" /> Add Row
                </Button>
                <Button variant="ghost" size="sm" className="h-7 text-xs gap-1"
                  onClick={() => bulkSavePass.mutate({ sponsorId, entries: passRows })}
                  disabled={bulkSavePass.isPending}>
                  {bulkSavePass.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  Save Passes
                </Button>
              </div>
            }
          />
          {/* Batch add row */}
          <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-muted/10">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground shrink-0">Batch Add:</span>
            <Select value={batchPassType} onValueChange={setBatchPassType}>
              <SelectTrigger className="h-8 text-xs w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="general_admission">General Admission</SelectItem>
                <SelectItem value="vip_ticket">VIP Ticket</SelectItem>
                <SelectItem value="virtual">Virtual Pass</SelectItem>
              </SelectContent>
            </Select>
            <input type="number" min={1} max={200} value={batchPassCount}
              onChange={e => { const v = parseInt(e.target.value); if (!isNaN(v) && v >= 1) setBatchPassCount(v); }}
              className="w-20 h-8 px-2 text-sm text-center border border-border rounded-md focus:outline-none focus:border-foreground/40" />
            <Button size="sm" variant="outline" className="h-8 text-xs"
              onClick={() => addPassRows.mutate({ sponsorId, passType: batchPassType, count: batchPassCount })}
              disabled={addPassRows.isPending}>
              {addPassRows.isPending ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Plus className="h-3 w-3 mr-1" />}
              Add {batchPassCount} Row{batchPassCount !== 1 ? "s" : ""}
            </Button>
          </div>
          {/* Column headers */}
          <div className="flex items-center border-b border-border bg-muted/30 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            <div className="w-40 px-3 py-2.5 shrink-0">Pass Type</div>
            <div className="flex-1 px-3 py-2.5">First Name</div>
            <div className="flex-1 px-3 py-2.5">Last Name</div>
            <div className="flex-1 px-3 py-2.5">Email</div>
            <div className="w-28 px-3 py-2.5 shrink-0">T-Shirt</div>
            <div className="w-24 px-3 py-2.5 shrink-0 text-right">Status</div>
          </div>
          {passRows.length > 0 ? (
            <div>
              {groupPassRowsByType(passRows, passAllocations).map(group => {
                const filled = group.rows.filter(r => r.firstName || r.lastName || r.email).length;
                const isOver = group.allocated > 0 && group.rows.length > group.allocated;
                const isCollapsed = collapsedGroups.has(group.passType);
                return (
                  <div key={group.passType} className="border-b border-border last:border-0">
                    {/* Group header */}
                    <button
                      type="button"
                      onClick={() => setCollapsedGroups(prev => {
                        const next = new Set(prev);
                        if (next.has(group.passType)) next.delete(group.passType); else next.add(group.passType);
                        return next;
                      })}
                      className="w-full flex items-center gap-3 px-4 py-2 bg-muted/20 hover:bg-muted/40 transition-colors text-left">
                      {isCollapsed
                        ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        : <ChevronUp className="h-3.5 w-3.5 text-muted-foreground shrink-0" />}
                      <span className="text-xs font-semibold text-foreground flex-1">{group.agreementLabel}</span>
                      <span className={`text-[11px] font-medium tabular-nums ${
                        isOver ? 'text-destructive' : 'text-muted-foreground'
                      }`}>
                        {filled}/{group.rows.length} filled
                        {group.allocated > 0 && (
                          <span className={`ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            isOver ? 'bg-destructive/15 text-destructive' : 'bg-muted text-muted-foreground'
                          }`}>
                            {group.rows.length}/{group.allocated} allocated
                            {isOver && ' ⚠ over'}
                          </span>
                        )}
                      </span>
                    </button>
                    {/* Group rows */}
                    {!isCollapsed && group.rows.map((row) => {
                      const i = passRows.findIndex(r => r === row);
                      return (
                        <PassRowEditor key={row.id ?? `pass-${i}`} row={row}
                          onChange={updated => setPassRows(rows => rows.map((r, idx) => idx === i ? updated : r))}
                          onDelete={() => {
                            if (row.id) deletePassRow.mutate({ id: row.id, sponsorId });
                            setPassRows(rows => rows.filter((_, idx) => idx !== i));
                          }}
                          onAdminUnlock={row.id && row.submittedAt ? () => adminUnlockPass.mutate({ passId: row.id!, sponsorId }) : undefined} />
                      );
                    })}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="px-5 py-8 text-center text-sm text-muted-foreground">No passes yet. Click "Add Row" to add attendees.</div>
          )}
        </div>

      </div>
    </div>

    {/* Contract PDF Modal */}
    {sponsor && (
      <ContractPdfModal
        open={showPdfModal}
        onClose={() => setShowPdfModal(false)}
        sponsor={{
          legalName: sponsor.legalName,
          displayName: sponsor.displayName,
          website: sponsor.website,
          primaryContact: sponsor.primaryContact as any,
          billingContact: sponsor.billingContact as any,
          contractAmount: sponsor.contractAmount,
        }}
        contractItems={(contractItems ?? []).map(ci => ({
          id: ci.id,
          label: ci.label,
          quantity: ci.quantity,
          itemCategory: ci.itemCategory,
          unitPrice: ci.unitPrice,
          totalPrice: ci.totalPrice,
          description: ci.description,
        }))}
        payments={(payments ?? []).map((p: any) => ({
          id: p.id,
          label: p.label,
          amount: p.amount,
          dueDate: p.dueDate,
          paidAt: p.paidDate ?? p.receivedAt ?? (p.isPaid ? new Date() : null),
        }))}
        eventName={(eventData as any)?.eventName ?? "VidSummit 2026"}
        eventStartDate={(eventData as any)?.publicStartDate ? new Date((eventData as any).publicStartDate).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "September 29, 2026"}
        eventEndDate={(eventData as any)?.publicEndDate ? new Date((eventData as any).publicEndDate).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "October 1, 2026"}
        venueName={(eventData as any)?.venueName ?? "Irving Convention Center at Las Colinas"}
        venueAddress={(eventData as any)?.venueAddress ?? "500 W Las Colinas Blvd., Irving, TX 75039"}
      />
    )}
    </>
  );
}
