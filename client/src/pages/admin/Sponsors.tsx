import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import {
  Plus, Search, Building2, Loader2, ArrowRight, Trash2,
  ChevronRight, ChevronLeft, Check, Ticket, Mic2, Monitor, Tag, Zap,
  CreditCard, Users, Package
} from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { toast } from "sonner";

// ─── Types ────────────────────────────────────────────────────────────────────
type WizardItem = {
  label: string;
  qty: number;
  itemCategory: string;
  isTicketCategory?: boolean;
  catalogSubTasks?: { id: string; title: string; description?: string }[];
  catalogDeliverables?: { id: string; name: string; inputType: string; specifications?: string }[];
  adDurationSeconds?: number;
  discountPercent?: number;
  boothId?: number | null;
};

// ─── Step indicator ───────────────────────────────────────────────────────────
function StepIndicator({ step, total }: { step: number; total: number }) {
  const labels = ["Company Info", "Agreement Items", "Review & Confirm"];
  return (
    <div className="flex items-center justify-between mb-6 w-full">
      {labels.map((label, i) => {
        const idx = i + 1;
        const isActive = idx === step;
        const isDone = idx < step;
        return (
          <div key={idx} className="flex items-center flex-1">
            <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium transition-all whitespace-nowrap ${
              isActive ? "bg-primary text-primary-foreground" :
              isDone ? "bg-primary/20 text-primary" :
              "bg-muted text-muted-foreground"
            }`}>
              {isDone ? <Check className="h-3 w-3 shrink-0" /> : <span className="h-3.5 w-3.5 flex items-center justify-center font-bold shrink-0">{idx}</span>}
              <span className="truncate">{label}</span>
            </div>
            {i < labels.length - 1 && (
              <div className={`flex-1 h-px mx-1 min-w-[8px] ${isDone ? "bg-primary/40" : "bg-border"}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Step 1: Company Info ─────────────────────────────────────────────────────
function Step1CompanyInfo({
  form,
  onChange,
}: {
  form: { legalName: string; displayName: string; website: string; contractAmount: string; primaryContactName: string; primaryContactEmail: string; primaryContactPhone: string; notes: string };
  onChange: (f: typeof form) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Legal Name <span className="text-destructive">*</span></Label>
          <Input
            value={form.legalName}
            onChange={e => onChange({ ...form, legalName: e.target.value })}
            placeholder="Acme Corporation"
            className="bg-input border-border"
          />
        </div>
        <div className="space-y-1.5">
          <Label>Display Name</Label>
          <Input
            value={form.displayName}
            onChange={e => onChange({ ...form, displayName: e.target.value })}
            placeholder="Acme (optional)"
            className="bg-input border-border"
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Website</Label>
          <Input
            value={form.website}
            onChange={e => onChange({ ...form, website: e.target.value })}
            placeholder="https://acme.com"
            className="bg-input border-border"
          />
        </div>
        <div className="space-y-1.5">
          <Label>Contract Amount ($)</Label>
          <Input
            type="number"
            value={form.contractAmount}
            onChange={e => onChange({ ...form, contractAmount: e.target.value })}
            placeholder="25000"
            className="bg-input border-border"
          />
        </div>
      </div>
      <div className="border-t border-border pt-3">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Primary Contact</p>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <Label>Name</Label>
            <Input
              value={form.primaryContactName}
              onChange={e => onChange({ ...form, primaryContactName: e.target.value })}
              placeholder="Jane Smith"
              className="bg-input border-border"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Email</Label>
            <Input
              type="email"
              value={form.primaryContactEmail}
              onChange={e => onChange({ ...form, primaryContactEmail: e.target.value })}
              placeholder="jane@acme.com"
              className="bg-input border-border"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Phone</Label>
            <Input
              value={form.primaryContactPhone}
              onChange={e => onChange({ ...form, primaryContactPhone: e.target.value })}
              placeholder="+1 555 000 0000"
              className="bg-input border-border"
            />
          </div>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label>Notes (internal)</Label>
        <Input
          value={form.notes}
          onChange={e => onChange({ ...form, notes: e.target.value })}
          placeholder="Any internal notes..."
          className="bg-input border-border"
        />
      </div>
    </div>
  );
}

// ─── Step 2: Agreement Items ──────────────────────────────────────────────────
function Step2AgreementItems({
  selectedItems,
  onToggle,
  catalogItems,
}: {
  selectedItems: WizardItem[];
  onToggle: (item: WizardItem) => void;
  catalogItems: any[] | null | undefined;
}) {
  const FALLBACK_CATALOG = [
    { category: "Tickets", icon: <Ticket className="h-3.5 w-3.5" />, items: [
      { label: "General Admission Pass", itemCategory: "ga_tickets", hasQty: true, defaultQty: 5, isTicketCategory: true },
      { label: "VIP Ticket", itemCategory: "vip_tickets", hasQty: true, defaultQty: 2, isTicketCategory: true },
      { label: "Virtual Pass", itemCategory: "virtual_passes", hasQty: true, defaultQty: 5, isTicketCategory: true },
      { label: "Staff Badge", itemCategory: "staff_badge", hasQty: true, defaultQty: 2, isTicketCategory: true },
    ]},
    { category: "Speaking", icon: <Mic2 className="h-3.5 w-3.5" />, items: [
      { label: "Workshop", itemCategory: "workshop" },
      { label: "4th Floor Mainstage", itemCategory: "main_stage" },
      { label: "1st Floor Keynote Stage", itemCategory: "keynote_stage" },
    ]},
    { category: "Digital & Ads", icon: <Monitor className="h-3.5 w-3.5" />, items: [
      { label: "Digital Ad", itemCategory: "ad_slot", customSeconds: true, adDurationSeconds: 15, hasQty: true, defaultQty: 1 },
      { label: "Website Sponsor Listing", itemCategory: "app_listing" },
    ]},
    { category: "Branding", icon: <Tag className="h-3.5 w-3.5" />, items: [
      { label: "Signage Package", itemCategory: "signage" },
      { label: "Swag Bag Item", itemCategory: "swag_bag" },
    ]},
    { category: "Events & Perks", icon: <Zap className="h-3.5 w-3.5" />, items: [
      { label: "VIP Party Co-Sponsor", itemCategory: "vip_party" },
    ]},
  ];

  const effectiveCatalog = catalogItems && catalogItems.length > 0
    ? Object.entries(
        catalogItems.reduce((acc: Record<string, any[]>, item: any) => {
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
              <Zap className="h-3.5 w-3.5" />,
        items: items as any[],
      }))
    : FALLBACK_CATALOG;

  const [activeCat, setActiveCat] = useState(effectiveCatalog[0]?.category ?? "Tickets");
  const [qtys, setQtys] = useState<Record<string, number>>({});
  const [customSecondsMap, setCustomSecondsMap] = useState<Record<string, number>>({});
  const [customLabel, setCustomLabel] = useState("");

  const cat = effectiveCatalog.find(c => c.category === activeCat) ?? effectiveCatalog[0];

  function getQty(label: string, defaultQty?: number) {
    return qtys[label] ?? defaultQty ?? 1;
  }

  function isSelected(label: string) {
    return selectedItems.some(i => i.label === label);
  }

  function handleToggle(item: any) {
    const qty = getQty(item.label, item.defaultQty);
    const isTicketItem = activeCat === "Tickets" && !!item.hasQty;
    const secs = customSecondsMap[item.label] ?? item.adDurationSeconds ?? 15;
    const wi: WizardItem = {
      label: item.label,
      qty,
      itemCategory: item.itemCategory,
      isTicketCategory: isTicketItem || item.isTicketCategory,
      catalogSubTasks: item.subTasks ?? [],
      catalogDeliverables: item.deliverables ?? [],
      adDurationSeconds: item.customSeconds ? secs : item.adDurationSeconds,
      discountPercent: item.discountPercent,
    };
    onToggle(wi);
  }

  function handleAddCustom() {
    if (!customLabel.trim()) return;
    const wi: WizardItem = { label: customLabel.trim(), qty: 1, itemCategory: "custom" };
    onToggle(wi);
    setCustomLabel("");
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Select items for this sponsor's package. Deliverables and pass rows will be auto-created.</p>
      {/* Category tabs */}
      <div className="flex items-center gap-0 border-b border-border overflow-x-auto">
        {effectiveCatalog.map((c, ci) => (
          <button key={c.category || `cat-${ci}`}
            onClick={() => setActiveCat(c.category)}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium whitespace-nowrap border-b-2 transition-all ${
              activeCat === c.category
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}>
            {c.icon} {c.category}
          </button>
        ))}
      </div>
      {/* Items */}
      <div className="flex flex-col gap-1.5 max-h-52 overflow-y-auto pr-1">
        {cat?.items.filter((item: any) => item.label).map((item: any, ii: number) => {
          const selected = isSelected(item.label);
          const qty = getQty(item.label, item.defaultQty);
          const isTicketItem = activeCat === "Tickets" && !!item.hasQty;
          const hasQtyControl = item.hasQty || isTicketItem;
          return (
            <div key={item.label || `item-${ii}`}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs transition-all cursor-pointer ${
                selected
                  ? "bg-primary/10 border-primary/40 text-foreground"
                  : "bg-card border-border text-foreground hover:border-primary/30"
              }`}
              onClick={() => handleToggle(item)}
            >
              <div className={`h-4 w-4 rounded border flex items-center justify-center shrink-0 transition-all ${
                selected ? "bg-primary border-primary" : "border-border"
              }`}>
                {selected && <Check className="h-2.5 w-2.5 text-primary-foreground" />}
              </div>
              <span className="flex-1 min-w-0 font-medium text-sm leading-tight" style={{ wordBreak: "break-word", overflowWrap: "break-word" }}>{item.label}</span>
              {hasQtyControl && (
                <div className="flex items-center gap-1 shrink-0 ml-auto" onClick={e => e.stopPropagation()}>
                  <button onClick={() => setQtys(q => ({ ...q, [item.label]: Math.max(1, qty - 1) }))}
                    className="h-5 w-5 rounded border border-border flex items-center justify-center hover:bg-muted text-xs">−</button>
                  <input
                    type="number"
                    min={1}
                    value={qty}
                    onChange={e => { const v = parseInt(e.target.value); if (!isNaN(v) && v >= 1) setQtys(q => ({ ...q, [item.label]: v })); }}
                    className="w-10 text-center text-xs font-semibold border border-border rounded h-5 focus:outline-none bg-background"
                  />
                  <button onClick={() => setQtys(q => ({ ...q, [item.label]: qty + 1 }))}
                    className="h-5 w-5 rounded border border-border flex items-center justify-center hover:bg-muted text-xs">+</button>
                </div>
              )}
              {item.customSeconds && (
                <div className="flex items-center gap-1 shrink-0" onClick={e => e.stopPropagation()}>
                  <input
                    type="number"
                    min={1}
                    max={600}
                    value={customSecondsMap[item.label] ?? item.adDurationSeconds ?? 15}
                    onChange={e => { const v = parseInt(e.target.value); if (!isNaN(v) && v >= 1) setCustomSecondsMap(m => ({ ...m, [item.label]: v })); }}
                    className="w-12 text-center text-xs font-semibold border border-blue-200 bg-blue-50 text-blue-700 rounded h-5 focus:outline-none focus:border-blue-400"
                    title="Duration in seconds"
                  />
                  <span className="text-[10px] text-blue-600">sec</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {/* Custom item */}
      <div className="flex items-center gap-2 pt-2 border-t border-border">
        <Input
          value={customLabel}
          onChange={e => setCustomLabel(e.target.value)}
          placeholder="Add custom item..."
          className="h-8 text-sm"
          onKeyDown={e => { if (e.key === "Enter") handleAddCustom(); }}
        />
        <Button size="sm" variant="outline" className="h-8 shrink-0" disabled={!customLabel.trim()} onClick={handleAddCustom}>
          <Plus className="h-3.5 w-3.5 mr-1" /> Add
        </Button>
      </div>
      {/* Selected summary */}
      {selectedItems.length > 0 && (
        <div className="bg-muted/50 rounded-lg p-3 space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Selected ({selectedItems.length})</p>
          <div className="flex flex-wrap gap-1.5">
            {selectedItems.map((i, si) => (
              <span key={i.label || `sel-${si}`} className="inline-flex items-center gap-1 bg-primary/10 text-primary text-xs px-2 py-0.5 rounded-full font-medium">
                {i.label}{i.qty > 1 ? ` ×${i.qty}` : ""}
                <button onClick={() => onToggle(i)} className="hover:text-destructive ml-0.5">×</button>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Step 3: Review & Confirm ─────────────────────────────────────────────────
function Step3Review({
  form,
  selectedItems,
  paymentTerms,
  onPaymentTermsChange,
}: {
  form: { legalName: string; displayName: string; website: string; contractAmount: string; primaryContactName: string; primaryContactEmail: string; notes: string };
  selectedItems: WizardItem[];
  paymentTerms: "split_50_50" | "lump_sum" | "none";
  onPaymentTermsChange: (v: "split_50_50" | "lump_sum" | "none") => void;
}) {
  const amount = parseFloat(form.contractAmount) || 0;
  const ticketItems = selectedItems.filter(i => i.isTicketCategory);
  const nonTicketItems = selectedItems.filter(i => !i.isTicketCategory);

  return (
    <div className="space-y-4">
      {/* Company summary */}
      <div className="bg-muted/40 rounded-lg p-3 space-y-1.5">
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Company</p>
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <Building2 className="h-4 w-4 text-primary" />
          </div>
          <div>
            <p className="text-sm font-semibold">{form.legalName}</p>
            <p className="text-xs text-muted-foreground">
              {form.primaryContactName && `${form.primaryContactName} · `}
              {form.website || "No website"}
              {amount > 0 && ` · $${amount.toLocaleString()}`}
            </p>
          </div>
        </div>
      </div>

      {/* Items summary */}
      {selectedItems.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Agreement Items ({selectedItems.length})</p>
          <div className="space-y-1">
            {ticketItems.length > 0 && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Users className="h-3.5 w-3.5 shrink-0" />
                <span>Passes: {ticketItems.map(i => `${i.qty}× ${i.label}`).join(", ")}</span>
              </div>
            )}
            {nonTicketItems.map((i, ni) => (
              <div key={i.label || `nti-${ni}`} className="flex items-center gap-2 text-xs text-muted-foreground">
                <Package className="h-3.5 w-3.5 shrink-0" />
                <span>{i.label}{i.qty > 1 ? ` ×${i.qty}` : ""}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* What will be auto-created */}
      <div className="bg-primary/5 border border-primary/20 rounded-lg p-3 space-y-1.5">
        <p className="text-xs font-bold uppercase tracking-wider text-primary/70">Auto-created on submit</p>
        <div className="space-y-1 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5"><Check className="h-3 w-3 text-green-600" /> Sponsor company record</div>
          {selectedItems.length > 0 && <div className="flex items-center gap-1.5"><Check className="h-3 w-3 text-green-600" /> {selectedItems.length} contract line item{selectedItems.length > 1 ? "s" : ""}</div>}
          {selectedItems.some(i => !i.isTicketCategory && i.catalogDeliverables && i.catalogDeliverables.length > 0) && (
            <div className="flex items-center gap-1.5"><Check className="h-3 w-3 text-green-600" /> Deliverables for each item</div>
          )}
          {ticketItems.length > 0 && (
            <div className="flex items-center gap-1.5"><Check className="h-3 w-3 text-green-600" /> {ticketItems.reduce((s, i) => s + i.qty, 0)} pass rows + attendee list deliverable</div>
          )}
          {paymentTerms !== "none" && amount > 0 && (
            <div className="flex items-center gap-1.5"><Check className="h-3 w-3 text-green-600" />
              {paymentTerms === "split_50_50"
                ? `2 payment milestones ($${(amount * 0.5).toLocaleString()} each)`
                : `1 payment milestone ($${amount.toLocaleString()})`}
            </div>
          )}
        </div>
      </div>

      {/* Payment terms */}
      {amount > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Payment Schedule</p>
          <div className="grid grid-cols-3 gap-2">
            {(["none", "split_50_50", "lump_sum"] as const).map(opt => (
              <button
                key={opt}
                onClick={() => onPaymentTermsChange(opt)}
                className={`p-2.5 rounded-lg border text-xs font-medium text-left transition-all ${
                  paymentTerms === opt
                    ? "bg-primary/10 border-primary/40 text-foreground"
                    : "bg-card border-border text-muted-foreground hover:border-primary/30"
                }`}
              >
                <div className="flex items-center gap-1.5 mb-1">
                  <div className={`h-3.5 w-3.5 rounded-full border flex items-center justify-center ${paymentTerms === opt ? "border-primary bg-primary" : "border-border"}`}>
                    {paymentTerms === opt && <div className="h-1.5 w-1.5 rounded-full bg-white" />}
                  </div>
                  {opt === "none" ? "Skip" : opt === "split_50_50" ? "50/50 Split" : "Lump Sum"}
                </div>
                <p className="text-[10px] text-muted-foreground leading-tight">
                  {opt === "none" ? "Add payments manually later" :
                   opt === "split_50_50" ? `$${(amount * 0.5).toLocaleString()} on signing + $${(amount * 0.5).toLocaleString()} by Sept 26` :
                   `$${amount.toLocaleString()} full payment`}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main Sponsors Page ───────────────────────────────────────────────────────
export default function AdminSponsors() {
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();
  const { data: sponsors, isLoading } = trpc.sponsor.list.useQuery({ includeInactive: false });
  const { data: stages } = trpc.sponsor.listStages.useQuery();
  const { data: eventData } = trpc.event.getSettings.useQuery();

  const createFullMutation = trpc.sponsor.createFull.useMutation({
    onSuccess: (data) => {
      utils.sponsor.list.invalidate();
      utils.admin.masterDashboard.invalidate();
      setWizardOpen(false);
      resetWizard();
      toast.success("Sponsor created successfully!");
      if (data?.id) navigate(`/sponsors/${data.id}`);
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteMutation = trpc.sponsor.delete.useMutation({
    onSuccess: () => {
      utils.sponsor.list.invalidate();
      utils.admin.masterDashboard.invalidate();
      setDeleteTarget(null);
      toast.success("Sponsor deleted");
    },
    onError: (e) => toast.error(e.message),
  });

  const [search, setSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);
  const [companyForm, setCompanyForm] = useState({
    legalName: "", displayName: "", website: "", contractAmount: "",
    primaryContactName: "", primaryContactEmail: "", primaryContactPhone: "", notes: "",
  });
  const [selectedItems, setSelectedItems] = useState<WizardItem[]>([]);
  const [paymentTerms, setPaymentTerms] = useState<"split_50_50" | "lump_sum" | "none">("split_50_50");

  function resetWizard() {
    setWizardStep(1);
    setCompanyForm({ legalName: "", displayName: "", website: "", contractAmount: "", primaryContactName: "", primaryContactEmail: "", primaryContactPhone: "", notes: "" });
    setSelectedItems([]);
    setPaymentTerms("split_50_50");
  }

  function handleItemToggle(item: WizardItem) {
    setSelectedItems(prev => {
      const exists = prev.find(i => i.label === item.label);
      if (exists) return prev.filter(i => i.label !== item.label);
      return [...prev, item];
    });
  }

  function handleSubmit() {
    const amount = companyForm.contractAmount ? parseFloat(companyForm.contractAmount) : undefined;
    const primaryContact = (companyForm.primaryContactName || companyForm.primaryContactEmail || companyForm.primaryContactPhone)
      ? { name: companyForm.primaryContactName || undefined, email: companyForm.primaryContactEmail || undefined, phone: companyForm.primaryContactPhone || undefined }
      : undefined;

    createFullMutation.mutate({
      legalName: companyForm.legalName.trim(),
      displayName: companyForm.displayName.trim() || undefined,
      website: companyForm.website.trim() || undefined,
      primaryContact,
      contractAmount: amount,
      notes: companyForm.notes.trim() || undefined,
      items: selectedItems.map(i => ({
        label: i.label,
        quantity: i.qty,
        itemCategory: i.itemCategory,
        isTicketCategory: i.isTicketCategory,
        catalogSubTasks: i.catalogSubTasks,
        catalogDeliverables: i.catalogDeliverables,
        adDurationSeconds: i.adDurationSeconds,
        discountPercent: i.discountPercent,
        boothId: i.boothId,
      })),
      paymentTerms: paymentTerms !== "none" && amount ? paymentTerms : undefined,
    });
  }

  const filtered = (sponsors ?? []).filter((s) =>
    s.legalName.toLowerCase().includes(search.toLowerCase()) ||
    (s.displayName ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const stageMap = Object.fromEntries((stages ?? []).map((s) => [s.id, s]));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Sponsors</h1>
          <p className="text-muted-foreground text-sm mt-1">{sponsors?.length ?? 0} active sponsors</p>
        </div>
        <Button onClick={() => { resetWizard(); setWizardOpen(true); }} className="gap-2">
          <Plus className="h-4 w-4" /> Add Sponsor
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search sponsors..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9 bg-card border-border"
        />
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center h-48">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : (
        <div className="grid gap-3">
          {filtered.map((sp) => {
            const stage = sp.currentStageId ? stageMap[sp.currentStageId] : null;
            return (
              <Card
                key={sp.id}
                className="bg-card border-border hover:shadow-[0_0_0_1px_hsl(var(--primary)/0.4)] transition-shadow cursor-pointer"
                onClick={() => navigate(`/sponsors/${sp.id}`)}
              >
                <CardContent className="py-4 px-5">
                  <div className="flex items-center gap-4">
                    <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <Building2 className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-medium text-foreground">{sp.displayName || sp.legalName}</p>
                        {sp.displayName && sp.displayName !== sp.legalName && (
                          <span className="text-xs text-muted-foreground">({sp.legalName})</span>
                        )}
                        {stage && (
                          <span
                            className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium"
                            style={{ backgroundColor: stage.color + "25", color: stage.color }}
                          >
                            {stage.name}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                        {sp.assignedBoothNumber && <span>Booth {sp.assignedBoothNumber}</span>}
                        {sp.contractAmount && <span>${sp.contractAmount.toLocaleString()}</span>}
                        {sp.website && <span className="truncate max-w-[200px]">{sp.website}</span>}
                      </div>
                    </div>
                    <button
                      className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors shrink-0"
                      onClick={(e) => { e.stopPropagation(); setDeleteTarget({ id: sp.id, name: sp.displayName || sp.legalName }); }}
                      title="Delete sponsor"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {filtered.length === 0 && (
            <div className="text-center py-16 text-muted-foreground">
              <Building2 className="h-12 w-12 mx-auto mb-3 opacity-20" />
              <p>{search ? "No sponsors match your search." : "No sponsors yet."}</p>
            </div>
          )}
        </div>
      )}

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteTarget?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this sponsor and all their agreement items, deliverables, and passes. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteTarget && deleteMutation.mutate({ id: deleteTarget.id })}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Delete Permanently"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Multi-step wizard dialog */}
      <Dialog open={wizardOpen} onOpenChange={(o) => { if (!o) { setWizardOpen(false); resetWizard(); } }}>
        <DialogContent className="bg-card border-border !max-w-3xl w-full">
          <DialogHeader>
            <DialogTitle>Add New Sponsor</DialogTitle>
          </DialogHeader>
          <div className="py-2">
            <StepIndicator step={wizardStep} total={3} />
            {wizardStep === 1 && (
              <Step1CompanyInfo form={companyForm} onChange={setCompanyForm} />
            )}
            {wizardStep === 2 && (
              <Step2AgreementItems
                selectedItems={selectedItems}
                onToggle={handleItemToggle}
                catalogItems={(eventData?.catalogItems as any[] | null) ?? null}
              />
            )}
            {wizardStep === 3 && (
              <Step3Review
                form={companyForm}
                selectedItems={selectedItems}
                paymentTerms={paymentTerms}
                onPaymentTermsChange={setPaymentTerms}
              />
            )}
          </div>
          <DialogFooter className="flex items-center gap-2">
            <Button variant="outline" onClick={() => { if (wizardStep > 1) setWizardStep(s => s - 1); else { setWizardOpen(false); resetWizard(); } }}>
              {wizardStep > 1 ? <><ChevronLeft className="h-4 w-4 mr-1" /> Back</> : "Cancel"}
            </Button>
            <div className="flex-1" />
            {wizardStep < 3 ? (
              <Button
                disabled={wizardStep === 1 && !companyForm.legalName.trim()}
                onClick={() => setWizardStep(s => s + 1)}
              >
                Next <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            ) : (
              <Button
                disabled={!companyForm.legalName.trim() || createFullMutation.isPending}
                onClick={handleSubmit}
              >
                {createFullMutation.isPending ? (
                  <><Loader2 className="h-4 w-4 animate-spin mr-1.5" /> Creating...</>
                ) : (
                  <><Check className="h-4 w-4 mr-1.5" /> Create Sponsor</>
                )}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
