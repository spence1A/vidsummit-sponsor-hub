import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import {
  Loader2, Check, Save, ExternalLink, LogOut, Building2,
  MapPin, FileText, Link2, Plus, Trash2, Mail, Globe,
  Instagram, Linkedin, Twitter, Calendar, ChevronDown, ChevronUp,
  Ticket, Mic2, Monitor, Tag, Zap, CreditCard, Users, Clock, CheckSquare
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useState, useEffect, useRef } from "react";
import { resolvePassTypeLabel, groupPassRowsByType, KNOWN_PASS_TYPES } from "../../../../shared/passTypes";
import { groupDeliverables } from "../../../../shared/deliverableGroups";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type PassRow = {
  id?: number; passType: string; firstName: string; lastName: string;
  email: string; tshirtSize: string; submittedAt?: Date | string | null;
};
type ContactData = { name?: string; title?: string; email?: string; phone?: string };
type ContactEntry = { type: string; data: ContactData; open: boolean };
const CONTACT_TYPE_OPTIONS = ["Primary", "Billing", "Marketing", "Shipping", "Technical", "PR / Media", "Logistics"];
type SocialHandles = {
  website?: string; instagram?: string; facebook?: string;
  twitter?: string; linkedin?: string; tiktok?: string;
};


// Use shared pass type resolver — KNOWN_PASS_TYPES is the canonical list
const PASS_TYPES = KNOWN_PASS_TYPES;

const TSHIRT_SIZES = ["XS","S","M","L","XL","2XL","3XL"];

// Category icon map for agreement items
function categoryIcon(label: string) {
  const l = label.toLowerCase();
  if (l.includes("ticket") || l.includes("pass") || l.includes("admission")) return <Ticket className="h-3.5 w-3.5" />;
  if (l.includes("booth") || l.includes("activation")) return <Building2 className="h-3.5 w-3.5" />;
  if (l.includes("workshop") || l.includes("panel") || l.includes("stage") || l.includes("fireside") || l.includes("speaking")) return <Mic2 className="h-3.5 w-3.5" />;
  if (l.includes("ad") || l.includes("replay") || l.includes("whova") || l.includes("app") || l.includes("website")) return <Monitor className="h-3.5 w-3.5" />;
  if (l.includes("signage") || l.includes("swag") || l.includes("lanyard") || l.includes("badge") || l.includes("branding")) return <Tag className="h-3.5 w-3.5" />;
  if (l.includes("party") || l.includes("dinner") || l.includes("discount") || l.includes("vip")) return <Zap className="h-3.5 w-3.5" />;
  if (l.includes("payment")) return <CreditCard className="h-3.5 w-3.5" />;
  return <Check className="h-3.5 w-3.5" />;
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    approved:       { label: "Complete",   cls: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" },
    submitted:      { label: "In Review",  cls: "bg-amber-50 text-amber-700 ring-1 ring-amber-200" },
    needs_revision: { label: "Needs Work", cls: "bg-red-50 text-red-600 ring-1 ring-red-200" },
    not_started:    { label: "Pending",    cls: "bg-stone-50 text-stone-500 ring-1 ring-stone-200" },
  };
  const s = map[status] ?? map.not_started;
  return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${s.cls}`}>{s.label}</span>;
}

function SectionHeader({ n, title, sub, action }: { n?: string; title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-6 py-4 border-b border-stone-100">
      {n && <span className="flex items-center justify-center h-6 w-6 rounded-full bg-stone-100 text-[11px] font-bold text-stone-500 shrink-0">{n}</span>}
      <div className="flex-1 min-w-0">
        <h2 className="text-sm font-semibold text-stone-800">{title}</h2>
        {sub && <p className="text-xs text-stone-400 mt-0.5">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

function ContactBlock({ label, data, onChange, isLocked }: {
  label: string; data: ContactData; onChange: (d: ContactData) => void; isLocked?: boolean;
}) {
  return (
    <div className="space-y-2">
      {(["name","title","email","phone"] as const).map(k => (
        <div key={k} className="space-y-1">
          <label className="text-[10px] font-medium text-stone-400 uppercase tracking-wide">{k}</label>
          <input
            value={data[k] ?? ""}
            onChange={e => { if (!isLocked) onChange({ ...data, [k]: e.target.value }); }}
            placeholder={k.charAt(0).toUpperCase() + k.slice(1)}
            disabled={isLocked}
            className="w-full h-8 px-3 text-sm bg-white border border-stone-200 rounded-lg focus:outline-none focus:border-stone-400 transition-colors disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-stone-50"
          />
        </div>
      ))}
    </div>
  );
}

function DeliverableCard({ d, onSubmit, isLocked }: { d: any; onSubmit: (data: any, fileMeta?: any) => void; isLocked?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const [val, setVal] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const uploadFile = trpc.deliverable.uploadFile.useMutation({
    onSuccess: (result, vars) => {
      const file = fileRef.current?.files?.[0];
      onSubmit(
        { url: result.url, fileName: result.fileName, key: result.key },
        { fileName: result.fileName, mimeType: vars.mimeType, sizeBytes: file?.size ?? 0 }
      );
      setUploading(false);
      setExpanded(false);
    },
    onError: (e) => { setUploading(false); toast.error(e.message); },
  });

  function submit() {
    if (d.inputType === "acknowledgment") { onSubmit({ acknowledged: true }); setExpanded(false); return; }
    if (d.inputType === "link") {
      if (!val.trim()) { toast.error("Enter a URL"); return; }
      onSubmit({ url: val.trim() });
      setExpanded(false); setVal(""); return;
    } else if (d.inputType === "file_upload") {
      const file = fileRef.current?.files?.[0];
      if (!file) { toast.error("Select a file"); return; }
      if (file.size > 16 * 1024 * 1024) { toast.error("File must be under 16MB"); return; }
      setUploading(true);
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = (reader.result as string).split(",")[1];
        uploadFile.mutate({ deliverableId: d.id, fileName: file.name, base64Data: base64, mimeType: file.type });
      };
      reader.readAsDataURL(file);
      return;
    } else {
      if (!val.trim()) { toast.error("Enter content"); return; }
      onSubmit({ text: val.trim() });
    }
    setExpanded(false); setVal("");
  }

  const isComplete = d.status === "approved";
  const isSubmitted = d.status === "submitted";
  const needsRevision = d.status === "needs_revision";
  const canExpand = !isComplete && !isSubmitted && !isLocked;

  // Icon based on input type
  const typeIcon = d.inputType === "file_upload" ? <FileText className="h-4 w-4" />
    : d.inputType === "link" ? <Link2 className="h-4 w-4" />
    : d.inputType === "acknowledgment" ? <CheckSquare className="h-4 w-4" />
    : <FileText className="h-4 w-4" />;

  // Type label
  const typeLabel = d.inputType === "file_upload" ? "File Upload"
    : d.inputType === "link" ? "Link / URL"
    : d.inputType === "acknowledgment" ? "Acknowledgment"
    : "Text Entry";

  return (
    <div className={`rounded-xl border transition-all duration-200 ${
      isComplete ? "border-emerald-200 bg-emerald-50/40" :
      isSubmitted ? "border-amber-200 bg-amber-50/30" :
      needsRevision ? "border-red-200 bg-red-50/30" :
      expanded ? "border-stone-300 bg-white shadow-md" :
      "border-stone-200 bg-white hover:border-stone-300 hover:shadow-sm"
    }`}>
      {/* Header row — always visible */}
      <div
        role="button" tabIndex={0}
        onClick={() => { if (canExpand) setExpanded(o => !o); }}
        onKeyDown={e => { if ((e.key === "Enter" || e.key === " ") && canExpand) setExpanded(o => !o); }}
        className={`flex items-center gap-3 px-5 py-4 ${canExpand ? "cursor-pointer" : "cursor-default"}`}
      >
        {/* Status indicator */}
        <div className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${
          isComplete ? "bg-emerald-100 text-emerald-600" :
          isSubmitted ? "bg-amber-100 text-amber-600" :
          needsRevision ? "bg-red-100 text-red-500" :
          "bg-stone-100 text-stone-400"
        }`}>
          {isComplete ? <Check className="h-4 w-4" /> : typeIcon}
        </div>

        {/* Name + type label */}
        <div className="flex-1 min-w-0">
          <p className={`text-sm font-semibold leading-tight ${
            isComplete ? "text-stone-400 line-through" : "text-stone-800"
          }`}>{d.name}</p>
          <p className="text-[11px] text-stone-400 mt-0.5">{typeLabel}{d.specifications ? ` — ${d.specifications}` : ""}</p>
        </div>

        {/* Status pill */}
        <StatusPill status={d.status} />

        {/* Expand indicator */}
        {canExpand && (
          <div className="shrink-0 text-stone-400">
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </div>
        )}
      </div>

      {/* Expanded content — form area */}
      {expanded && canExpand && (
        <div className="px-5 pb-5 pt-0">
          <div className="border-t border-stone-100 pt-4">
            {/* Instructions */}
            {d.specifications && (
              <div className="mb-4 p-3 rounded-lg bg-stone-50 border border-stone-100">
                <p className="text-[11px] font-semibold text-stone-500 uppercase tracking-wide mb-1">Instructions</p>
                <p className="text-sm text-stone-600 leading-relaxed">{d.specifications}</p>
              </div>
            )}

            {/* Sub-tasks checklist */}
            {d.subTasks && (d.subTasks as any[]).length > 0 && (
              <div className="mb-4">
                <p className="text-[11px] font-semibold text-stone-500 uppercase tracking-wide mb-2">Checklist</p>
                <div className="space-y-1.5">
                  {(d.subTasks as any[]).map((st: any, i: number) => (
                    <div key={i} className="flex items-center gap-2 text-sm text-stone-600">
                      <div className={`h-4 w-4 rounded border flex items-center justify-center shrink-0 ${
                        st.completed ? "bg-emerald-500 border-emerald-500" : "border-stone-300"
                      }`}>
                        {st.completed && <Check className="h-2.5 w-2.5 text-white" />}
                      </div>
                      <span className={st.completed ? "line-through text-stone-400" : ""}>{st.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Input area */}
            {d.inputType === "acknowledgment" ? (
              <div className="flex items-center gap-3">
                <p className="text-sm text-stone-600 flex-1">Click to confirm you acknowledge this item.</p>
                <Button size="sm" onClick={submit}
                  className="h-9 px-4 text-xs font-semibold bg-stone-800 hover:bg-stone-700 text-white gap-1.5">
                  <Check className="h-3.5 w-3.5" /> Acknowledge
                </Button>
              </div>
            ) : d.inputType === "file_upload" ? (
              <div className="space-y-3">
                <div className="border-2 border-dashed border-stone-200 rounded-lg p-6 text-center hover:border-stone-300 transition-colors">
                  <FileText className="h-8 w-8 mx-auto mb-2 text-stone-300" />
                  <p className="text-sm text-stone-500 mb-1">Drag and drop or click to upload</p>
                  <p className="text-[11px] text-stone-400">Max 16MB</p>
                  <input ref={fileRef} type="file" className="absolute inset-0 opacity-0 cursor-pointer" style={{ position: 'relative', marginTop: '8px' }} />
                </div>
                <div className="flex justify-end">
                  <Button size="sm" onClick={submit} disabled={uploading}
                    className="h-9 px-4 text-xs font-semibold bg-stone-800 hover:bg-stone-700 text-white gap-1.5">
                    {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                    {uploading ? "Uploading..." : "Submit"}
                  </Button>
                </div>
              </div>
            ) : d.inputType === "link" ? (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-stone-500 uppercase tracking-wide">URL / Link</label>
                  <input value={val} onChange={e => setVal(e.target.value)}
                    placeholder="https://..."
                    className="w-full h-10 px-4 text-sm bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-stone-200 focus:border-stone-400 transition-all" />
                </div>
                <div className="flex justify-end">
                  <Button size="sm" onClick={submit}
                    className="h-9 px-4 text-xs font-semibold bg-stone-800 hover:bg-stone-700 text-white gap-1.5">
                    <Check className="h-3.5 w-3.5" /> Submit
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-stone-500 uppercase tracking-wide">Your Response</label>
                  <textarea value={val} onChange={e => setVal(e.target.value)}
                    placeholder="Enter your response..."
                    rows={4}
                    className="w-full px-4 py-3 text-sm bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-stone-200 focus:border-stone-400 transition-all resize-none" />
                </div>
                <div className="flex justify-end">
                  <Button size="sm" onClick={submit}
                    className="h-9 px-4 text-xs font-semibold bg-stone-800 hover:bg-stone-700 text-white gap-1.5">
                    <Check className="h-3.5 w-3.5" /> Submit
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Needs revision message */}
      {needsRevision && !expanded && (
        <div className="px-5 pb-3 -mt-1">
          <p className="text-xs text-red-500 font-medium">Revision requested — click to expand and resubmit</p>
        </div>
      )}
    </div>
  );
}

export default function SponsorDashboard({ overrideSponsorId }: { overrideSponsorId?: number } = {}) {
  const { user, logout } = useAuth();
  const utils = trpc.useUtils();
  const sponsorId = overrideSponsorId ?? user?.sponsorCompanyId;

  const { data: sponsor, isLoading } = trpc.sponsor.getById.useQuery({ id: sponsorId! }, { enabled: !!sponsorId });
  const { data: deliverables } = trpc.deliverable.listBySponsor.useQuery({ sponsorId: sponsorId! }, { enabled: !!sponsorId });
  const { data: contractItems } = trpc.sponsor.getContractItems.useQuery({ sponsorId: sponsorId! }, { enabled: !!sponsorId });
  const { data: passEntries } = trpc.passList.listBySponsor.useQuery({ sponsorId: sponsorId! }, { enabled: !!sponsorId });
  const { data: eventData } = trpc.event.getSettings.useQuery();
  const { data: floors } = trpc.venue.listFloors.useQuery();
  const { data: resources } = trpc.resource.list.useQuery();
  const { data: payments } = trpc.sponsor.listPayments.useQuery({ sponsorId: sponsorId! }, { enabled: !!sponsorId });
  const { data: boothTasks } = trpc.boothTasks.getBySponsor.useQuery({ sponsorId: sponsorId! }, { enabled: !!sponsorId });
  const { data: sponsorBooths } = trpc.venue.getBoothsBySponsor.useQuery({ sponsorId: sponsorId! }, { enabled: !!sponsorId });
  const toggleTask = trpc.boothTasks.toggle.useMutation({ onSuccess: () => utils.boothTasks.getBySponsor.invalidate({ sponsorId: sponsorId! }) });

  const [contacts, setContacts] = useState<ContactEntry[]>([]);
  const [socialHandles, setSocialHandles] = useState<SocialHandles>({});
  const [contactsDirty, setContactsDirty] = useState(false);
  const [addContactOpen, setAddContactOpen] = useState(false);
  const [addContactType, setAddContactType] = useState("Primary");
  const [customContactType, setCustomContactType] = useState("");
  const [passRows, setPassRows] = useState<PassRow[]>([]);
  const [socialOpen, setSocialOpen] = useState(false);

  useEffect(() => {
    if (!sponsor) return;
    const parse = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v) ?? {};
    // Load contacts: prefer contactsJson (supports all types), fall back to legacy 4 columns
    const loaded: ContactEntry[] = [];
    const rawJson = sponsor.contactsJson;
    const parsedJson = Array.isArray(rawJson) ? rawJson : (typeof rawJson === "string" ? JSON.parse(rawJson) : null);
    if (parsedJson && Array.isArray(parsedJson) && parsedJson.length > 0) {
      parsedJson.forEach((c: { type: string; name?: string; title?: string; email?: string; phone?: string }) => {
        loaded.push({ type: c.type, data: { name: c.name, title: c.title, email: c.email, phone: c.phone }, open: false });
      });
    } else {
      // Legacy fallback: read from the 4 fixed columns
      const pc = parse(sponsor.primaryContact); if (pc.name || pc.email) loaded.push({ type: "Primary", data: pc, open: false });
      const bc = parse(sponsor.billingContact); if (bc.name || bc.email) loaded.push({ type: "Billing", data: bc, open: false });
      const mc = parse(sponsor.marketingContact); if (mc.name || mc.email) loaded.push({ type: "Marketing", data: mc, open: false });
      const sc = parse(sponsor.shippingContact); if (sc.name || sc.email) loaded.push({ type: "Shipping", data: sc, open: false });
    }
    setContacts(loaded);
    setSocialHandles(parse(sponsor.socialHandles));
    setContactsDirty(false);
  }, [sponsor]);

  // Pre-populate pass rows from contract items (allocated quantities) + existing DB entries
  useEffect(() => {
    if (!contractItems) return;
    const catToPassType: Record<string, string> = {
      ga_tickets: "general_admission",
      vip_tickets: "vip_ticket",
      virtual_passes: "virtual",
    };
    // Build ordered list of required pass types from contract items
    const required: { passType: string; count: number }[] = [];
    for (const item of (contractItems as any[])) {
      const pt = catToPassType[item.itemCategory ?? ""];
      if (pt && (item.quantity ?? 1) > 0) {
        const existing = required.find(r => r.passType === pt);
        if (existing) existing.count += item.quantity ?? 1;
        else required.push({ passType: pt, count: item.quantity ?? 1 });
      }
    }
    // Sort: vip first, then general_admission, then virtual
    const order = ["vip_ticket", "general_admission", "virtual"];
    required.sort((a, b) => order.indexOf(a.passType) - order.indexOf(b.passType));
    // Build rows: fill from existing DB entries, pad with empty rows to reach required count
    const dbRows = (passEntries ?? []).map(e => ({
      id: e.id, passType: e.passType,
      firstName: e.firstName ?? "", lastName: e.lastName ?? "",
      email: e.email ?? "", tshirtSize: e.tshirtSize ?? "",
      submittedAt: (e as any).submittedAt ?? null,
    }));
    const result: PassRow[] = [];
    for (const { passType, count } of required) {
      const existingOfType = dbRows.filter(r => r.passType === passType);
      // Use existing rows first (preserve their data + IDs)
      for (let i = 0; i < count; i++) {
        if (i < existingOfType.length) {
          result.push(existingOfType[i]);
        } else {
          // Empty placeholder row (no id = not yet in DB)
          result.push({ passType, firstName: "", lastName: "", email: "", tshirtSize: "", submittedAt: null });
        }
      }
    }
    // Also include any DB rows that don't match a contract type (e.g. manually added)
    const usedIds = new Set(result.filter(r => r.id).map(r => r.id!));
    for (const r of dbRows) {
      if (r.id && !usedIds.has(r.id)) result.push(r);
    }
    setPassRows(result);
  }, [passEntries, contractItems]);

  const updateSponsor = trpc.sponsor.update.useMutation({
    onSuccess: () => { utils.sponsor.getById.invalidate({ id: sponsorId! }); setContactsDirty(false); toast.success("Saved"); },
    onError: (e) => toast.error(e.message),
  });
  const bulkSave = trpc.passList.bulkSave.useMutation({
    onSuccess: () => { utils.passList.listBySponsor.invalidate({ sponsorId: sponsorId! }); toast.success("Passes saved"); },
    onError: (e) => toast.error(e.message),
  });
  const deletePass = trpc.passList.delete.useMutation({
    onSuccess: () => utils.passList.listBySponsor.invalidate({ sponsorId: sponsorId! }),
  });
  const submitPasses = trpc.passList.submitPasses.useMutation({
    onSuccess: (data) => {
      utils.passList.listBySponsor.invalidate({ sponsorId: sponsorId! });
      toast.success(`${data.submitted} pass${data.submitted !== 1 ? 'es' : ''} submitted successfully!`);
    },
    onError: (e) => toast.error(e.message),
  });
  const submitSinglePass = trpc.passList.submitSinglePass.useMutation({
    onSuccess: () => {
      utils.passList.listBySponsor.invalidate({ sponsorId: sponsorId! });
      toast.success("Pass locked in!");
    },
    onError: (e) => toast.error(e.message),
  });
  const saveAndLockPass = trpc.passList.saveAndLockPass.useMutation({
    onSuccess: () => {
      utils.passList.listBySponsor.invalidate({ sponsorId: sponsorId! });
      toast.success("Pass locked in!");
    },
    onError: (e) => toast.error(e.message),
  });
  const unlockPass = trpc.passList.unlockPass.useMutation({
    onSuccess: () => {
      utils.passList.listBySponsor.invalidate({ sponsorId: sponsorId! });
      toast.success("Pass unlocked — you can now edit it.");
    },
    onError: (e) => toast.error(e.message),
  });
  const submitDeliverable = trpc.deliverable.submit.useMutation({
    onSuccess: () => { utils.deliverable.listBySponsor.invalidate({ sponsorId: sponsorId! }); toast.success("Submitted for review!"); },
    onError: (e) => toast.error(e.message),
  });

  function saveContacts() {
    if (!sponsorId) return;
    const get = (type: string) => contacts.find(c => c.type === type)?.data ?? {};
    // Save all contacts as contactsJson array (supports any type)
    const contactsJsonArr = contacts.map(c => ({ type: c.type, ...c.data }));
    updateSponsor.mutate({
      id: sponsorId,
      // Keep legacy columns in sync for backward compat
      primaryContact: get("Primary"),
      billingContact: get("Billing"),
      marketingContact: get("Marketing"),
      shippingContact: get("Shipping"),
      contactsJson: contactsJsonArr,
      socialHandles,
    });
  }
  function addContact() {
    const type = addContactType === "__custom__" ? customContactType.trim() : addContactType;
    if (!type) return;
    if (contacts.find(c => c.type === type)) { toast.error(`${type} contact already added`); return; }
    setContacts(cs => [...cs, { type, data: {}, open: true }]);
    setContactsDirty(true);
    setAddContactOpen(false);
    setAddContactType("Primary");
    setCustomContactType("");
  }
  function savePasses() {
    if (!sponsorId) return;
    bulkSave.mutate({
      sponsorId,
      entries: passRows.map(r => ({
        id: r.id, passType: r.passType || "general_admission",
        firstName: r.firstName || null, lastName: r.lastName || null,
        email: r.email || null, tshirtSize: r.tshirtSize || null,
      })),
    });
  }

  const total = deliverables?.length ?? 0;
  const done = deliverables?.filter((d: any) => d.status === "approved").length ?? 0;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const assignedFloor = floors?.find(f => f.id === sponsor?.assignedFloor);

  // ── Loading ──────────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-stone-50">
        <Loader2 className="h-6 w-6 animate-spin text-stone-400" />
      </div>
    );
  }
  if (!sponsorId || !sponsor) {
    return (
      <div className="flex h-screen items-center justify-center bg-stone-50">
        <div className="text-center max-w-sm px-4">
          <Building2 className="h-10 w-10 mx-auto mb-3 text-stone-300" />
          <p className="text-sm font-medium text-stone-600 mb-1">No sponsor account linked</p>
          <p className="text-xs text-stone-400 mb-4">Your account hasn't been linked to a sponsor company yet. Contact your event coordinator.</p>
          <Button variant="outline" size="sm" onClick={logout} className="gap-1.5">
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </Button>
        </div>
      </div>
    );
  }

  // ── Main render ──────────────────────────────────────────────────────────────
  const isLocked = !!(sponsor as any)?.paymentLocked;
  return (
    <div className="min-h-screen bg-stone-50">
      {/* ── Payment lock banner ── */}
      {isLocked && (
        <div className="bg-red-600 text-white text-center py-2.5 px-4 flex items-center justify-center gap-3">
          <span className="text-base">🔒</span>
          <span className="text-sm font-semibold">Your account is locked pending first payment.</span>
          <span className="text-sm text-red-200">Please contact your event coordinator to complete payment and unlock your profile.</span>
        </div>
      )}
      {/* ── Top header bar ── */}
      <header className="sticky top-0 z-20 bg-white border-b border-stone-200 shadow-sm">
        <div className="flex items-center gap-4 px-8 h-14">
          <div className="flex-1 min-w-0">
            <h1 className="text-base font-semibold text-stone-900 truncate">{sponsor.legalName}</h1>
            {(eventData as any)?.eventName && (
              <p className="text-xs text-stone-400">{(eventData as any).eventName}</p>
            )}
          </div>
          {/* Progress pill */}
          {total > 0 && (
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-full">
              <div className="h-1.5 w-20 bg-stone-200 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
              </div>
              <span className="text-xs font-semibold text-stone-600">{pct}% deliverables complete</span>
            </div>
          )}
          <Button variant="ghost" size="sm" onClick={logout} className="gap-1.5 text-stone-500 hover:text-stone-800">
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </Button>
        </div>
      </header>

      {/* ── Body: three-column layout ── */}
      <div className="flex gap-0 min-h-[calc(100vh-3.5rem)]">

        {/* ── Left sidebar ── */}
        <aside className="w-64 shrink-0 border-r border-stone-200 bg-white sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto">
          <div className="p-5 space-y-5">

            {/* Agreement items — always visible */}
            <div>
              <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest mb-3">Your Agreement</p>
              {contractItems && (contractItems as any[]).length > 0 ? (
                <div className="space-y-1.5">
                  {(contractItems as any[]).map((item) => (
                    <div key={item.id} className="flex items-start gap-2.5 py-1.5 px-2 rounded-lg hover:bg-stone-50 transition-colors">
                      <span className="mt-0.5 text-stone-400 shrink-0">{categoryIcon(item.label ?? "")}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-stone-700 font-medium leading-snug">{item.label}</p>
                        {item.quantity && item.quantity > 1 && (
                          <p className="text-[10px] text-stone-400">Qty: {item.quantity}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-stone-300 italic px-2">Your agreement items will appear here once your coordinator sets them up.</p>
              )}
            </div>

            {/* Booth — always visible */}
            <div>
              <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest mb-3">Your Booth</p>
              {sponsorBooths && (sponsorBooths as any[]).length > 0 ? (
                <div className="space-y-1.5">
                  {(sponsorBooths as any[]).map((booth: any) => {
                    const floor = floors?.find((f: any) => f.id === booth.venueFloorId);
                    return (
                      <div key={booth.id} className="flex items-center gap-2.5 p-3 bg-stone-50 rounded-xl border border-stone-100">
                        <MapPin className="h-4 w-4 text-stone-400 shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-stone-800">Booth {booth.boothNumber}</p>
                          {floor && <p className="text-xs text-stone-400">{floor.name ?? `Floor ${floor.floorNumber}`}</p>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[11px] text-stone-300 italic px-2">Booth assignment pending.</p>
              )}
            </div>

            {/* Resources */}
            {resources && (resources as any[]).length > 0 && (
              <div>
                <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest mb-3">Resources</p>
                <div className="space-y-1">
                  {(resources as any[]).map((r) => (
                    <a key={r.id} href={r.url ?? "#"} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-2 py-1.5 px-2 rounded-lg text-xs text-stone-600 hover:bg-stone-50 hover:text-stone-900 transition-colors group">
                      <FileText className="h-3.5 w-3.5 text-stone-400 group-hover:text-stone-600 shrink-0" />
                      <span className="flex-1 truncate">{r.title}</span>
                      <ExternalLink className="h-3 w-3 text-stone-300 group-hover:text-stone-500 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Event info */}
            {(eventData as any)?.publicStartDate && (
              <div>
                <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest mb-3">Event Dates</p>
                <div className="space-y-1">
                  {(() => {
                    // Parse YYYY-MM-DD as local date to avoid UTC timezone shift
                    const parseLocalDate = (s: string) => {
                      const [y, m, d] = s.split('-').map(Number);
                      return new Date(y, m - 1, d);
                    };
                    const startStr = (eventData as any).publicStartDate as string;
                    const endStr = (eventData as any).publicEndDate as string | undefined;
                    const start = parseLocalDate(startStr);
                    const end = endStr ? parseLocalDate(endStr) : null;
                    const fmt = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
                    return (
                      <div className="flex items-center gap-2.5 text-xs text-stone-600">
                        <Calendar className="h-3.5 w-3.5 text-stone-400 shrink-0" />
                        <span>{end ? `${fmt(start)} – ${fmt(end)}` : fmt(start)}</span>
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* Support */}
            <div>
              <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest mb-3">Need Help?</p>
              <p className="text-xs text-stone-400 leading-relaxed mb-2">Contact your sponsorship coordinator for any questions.</p>
              {(eventData as any)?.supportContactPrimary && (() => {
                const c = typeof (eventData as any).supportContactPrimary === 'string'
                  ? (() => { try { return JSON.parse((eventData as any).supportContactPrimary); } catch { return {}; } })()
                  : ((eventData as any).supportContactPrimary ?? {});
                return (
                  <div className="space-y-1">
                    {c?.name && <p className="text-xs font-medium text-stone-600">{c.name}</p>}
                    {c?.email && (
                      <a href={`mailto:${c.email}`}
                        className="flex items-center gap-1.5 text-xs text-stone-500 hover:text-stone-900 transition-colors">
                        <Mail className="h-3.5 w-3.5 text-stone-400" />
                        {c.email}
                      </a>
                    )}
                    {c?.phone && <p className="text-xs text-stone-400">{c.phone}</p>}
                  </div>
                );
              })()}
            </div>
          </div>
        </aside>

        {/* ── Main content ── */}
        <main className="flex-1 min-w-0 overflow-y-auto">
          <div className="px-8 py-8 space-y-6">

            {/* ── Section 1: Contact Information ── */}
            <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
              <SectionHeader n="1" title="Contact Information" sub="Add your team's contact details" action={
                <div className="flex items-center gap-2">
                  {isLocked ? (
                    <span className="text-xs text-red-500 font-medium">🔒 Locked</span>
                  ) : contactsDirty ? (
                    <Button size="sm" onClick={saveContacts} disabled={updateSponsor.isPending}
                      className="h-8 text-xs gap-1.5 bg-stone-800 hover:bg-stone-700 text-white">
                      {updateSponsor.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                      Save
                    </Button>
                  ) : null}
                  {!isLocked && (
                    <Button size="sm" variant="outline" onClick={() => setAddContactOpen(true)}
                      className="h-8 text-xs gap-1.5">
                      <Plus className="h-3.5 w-3.5" /> Add Contact
                    </Button>
                  )}
                </div>
              } />

              {contacts.length === 0 ? (
                <div className="px-6 py-8 text-center">
                  <Users className="h-8 w-8 mx-auto mb-2 text-stone-200" />
                  <p className="text-sm text-stone-400">No contacts added yet.</p>
                  {!isLocked && <p className="text-xs text-stone-300 mt-1">Click "+ Add Contact" to add Primary, Billing, Marketing, Shipping, or other contacts.</p>}
                </div>
              ) : (
                <div className="divide-y divide-stone-100">
                  {contacts.map((c, idx) => (
                    <div key={c.type} className="overflow-hidden">
                      <div
                        role="button" tabIndex={0}
                        onClick={() => setContacts(cs => cs.map((x, i) => i === idx ? { ...x, open: !x.open } : x))}
                        onKeyDown={e => { if (e.key === "Enter" || e.key === " ") setContacts(cs => cs.map((x, i) => i === idx ? { ...x, open: !x.open } : x)); }}
                        className="w-full flex items-center gap-3 px-6 py-3 text-left hover:bg-stone-50 transition-colors cursor-pointer select-none">
                        <span className="text-xs font-semibold text-stone-600 uppercase tracking-wide flex-1">{c.type} Contact</span>
                        {c.data.name && <span className="text-xs text-stone-400 truncate max-w-[140px]">{c.data.name}</span>}
                        {!isLocked && (
                          <button onClick={e => { e.stopPropagation(); setContacts(cs => cs.filter((_, i) => i !== idx)); setContactsDirty(true); }}
                            className="p-1 rounded text-stone-300 hover:text-red-500 hover:bg-red-50 transition-colors mr-1">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {c.open ? <ChevronUp className="h-4 w-4 text-stone-400 shrink-0" /> : <ChevronDown className="h-4 w-4 text-stone-400 shrink-0" />}
                      </div>
                      {c.open && (
                        <div className="px-6 pb-5">
                          <ContactBlock label={c.type} data={c.data} isLocked={isLocked}
                            onChange={v => { setContacts(cs => cs.map((x, i) => i === idx ? { ...x, data: v } : x)); setContactsDirty(true); }} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Social handles (collapsible) */}
              <div className="border-t border-stone-100">
                <button onClick={() => setSocialOpen(o => !o)}
                  className="w-full flex items-center gap-2 px-6 py-3 text-xs font-medium text-stone-500 hover:text-stone-700 hover:bg-stone-50 transition-colors">
                  <Globe className="h-3.5 w-3.5" />
                  Social Media Handles
                  {socialOpen ? <ChevronUp className="h-3.5 w-3.5 ml-auto" /> : <ChevronDown className="h-3.5 w-3.5 ml-auto" />}
                </button>
                {socialOpen && (
                  <div className="px-6 pb-5 grid grid-cols-3 lg:grid-cols-6 gap-4">
                    {(["website","instagram","facebook","twitter","linkedin","tiktok"] as const).map(k => (
                      <div key={k} className="space-y-1">
                        <label className="text-[10px] font-medium text-stone-400 uppercase tracking-wide">{k}</label>
                        <input
                          value={socialHandles[k] ?? ""}
                          onChange={e => { if (!isLocked) { setSocialHandles(s => ({ ...s, [k]: e.target.value })); setContactsDirty(true); } }}
                          placeholder={k === "website" ? "https://" : "@handle"}
                          disabled={isLocked}
                          className="w-full h-8 px-3 text-sm bg-white border border-stone-200 rounded-lg focus:outline-none focus:border-stone-400 transition-colors disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-stone-50"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Add Contact dialog */}
              {addContactOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setAddContactOpen(false)}>
                  <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-sm mx-4" onClick={e => e.stopPropagation()}>
                    <h3 className="text-sm font-semibold text-stone-800 mb-4">Add Contact</h3>
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-semibold text-stone-500 uppercase tracking-wide">Contact Type</label>
                        <div className="flex flex-wrap gap-2">
                          {CONTACT_TYPE_OPTIONS.map(t => (
                            <button key={t} onClick={() => { setAddContactType(t); setCustomContactType(""); }}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                                addContactType === t ? "bg-stone-800 text-white border-stone-800" : "bg-white text-stone-600 border-stone-200 hover:border-stone-400"
                              }`}>{t}</button>
                          ))}
                          <button onClick={() => setAddContactType("__custom__")}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                              addContactType === "__custom__" ? "bg-stone-800 text-white border-stone-800" : "bg-white text-stone-600 border-stone-200 hover:border-stone-400"
                            }`}>Custom...</button>
                        </div>
                        {addContactType === "__custom__" && (
                          <input value={customContactType} onChange={e => setCustomContactType(e.target.value)}
                            placeholder="e.g. Legal, Finance, Operations..."
                            className="w-full h-9 px-3 text-sm bg-white border border-stone-200 rounded-lg focus:outline-none focus:border-stone-400 mt-2" />
                        )}
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 mt-5">
                      <button onClick={() => setAddContactOpen(false)}
                        className="px-4 py-2 text-xs font-medium text-stone-600 border border-stone-200 rounded-lg hover:bg-stone-50 transition-colors">Cancel</button>
                      <button onClick={addContact}
                        className="px-4 py-2 text-xs font-medium bg-stone-800 text-white rounded-lg hover:bg-stone-700 transition-colors">Add</button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* ── Payment Schedule (right after contacts) ── */}
            {payments && payments.length > 0 && (
              <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
                <SectionHeader title="Payment Schedule" sub="Set by your account manager" />
                <div className="divide-y divide-stone-100">
                  {payments.map((p: any) => (
                    <div key={p.id} className="flex items-center gap-4 px-5 py-3.5">
                      <div className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${
                        p.isPaid ? "bg-emerald-100 text-emerald-600" : "bg-stone-100 text-stone-400"
                      }`}>
                        {p.isPaid ? <Check className="h-4 w-4" /> : <CreditCard className="h-4 w-4" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-stone-800">{p.label}</p>
                        {p.dueDate && <p className="text-xs text-stone-400">Due: {new Date(p.dueDate).toLocaleDateString()}</p>}
                      </div>
                      <div className="text-right shrink-0">
                        {p.amount != null && <p className="text-sm font-semibold text-stone-800">${p.amount.toLocaleString()}</p>}
                        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                          p.isPaid ? "bg-emerald-100 text-emerald-700" : "bg-amber-50 text-amber-600"
                        }`}>{p.isPaid ? "Paid" : "Pending"}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── Section 2: Deliverables (grouped by agreement item) ── */}
            <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
              {(() => {
                const hasDeliverables = deliverables && (deliverables as any[]).length > 0;
                const total = (deliverables as any[])?.length ?? 0;
                const completed = (deliverables as any[])?.filter((d: any) => d.status === 'approved').length ?? 0;
                const submitted = (deliverables as any[])?.filter((d: any) => d.status === 'submitted').length ?? 0;
                const sub = total === 0 ? "No deliverables yet" : `${completed} done · ${submitted} in review · ${total - completed - submitted} remaining`;
                // Group deliverables under their parent agreement items
                const groups = groupDeliverables(
                  (deliverables as any[] ?? []),
                  (contractItems as any[] ?? []).map((ci: any) => ({
                    id: ci.id, label: ci.label ?? "", sortOrder: ci.sortOrder ?? 0
                  }))
                );
                return (
                  <>
                    <SectionHeader n="2" title="Deliverables" sub={sub} />
                    {!hasDeliverables ? (
                      <div className="px-6 py-12 text-center">
                        <FileText className="h-8 w-8 mx-auto mb-3 text-stone-200" />
                        <p className="text-sm text-stone-400">No deliverables yet.</p>
                        <p className="text-xs text-stone-300 mt-1">Your coordinator will assign deliverables here once your agreement is finalized.</p>
                      </div>
                    ) : (
                      <div className="px-5 pb-5 pt-3 space-y-5">
                        {/* Progress bar */}
                        <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
                          <div className="h-full rounded-full bg-emerald-500 transition-all duration-500" style={{ width: `${total > 0 ? (completed / total) * 100 : 0}%` }} />
                        </div>
                        {/* Grouped sections */}
                        {groups.map(group => {
                          const groupDone = group.deliverables.filter((d: any) => d.status === 'approved').length;
                          const groupTotal = group.deliverables.length;
                          return (
                            <div key={group.contractItemId} className="space-y-2">
                              {/* Group header */}
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-stone-500 uppercase tracking-wide">{group.label}</span>
                                <span className="text-[11px] text-stone-400 tabular-nums">{groupDone}/{groupTotal} done</span>
                              </div>
                              {/* Cards */}
                              {group.deliverables.map((d: any) => (
                                <DeliverableCard key={d.id} d={d} isLocked={isLocked} onSubmit={(data: any, fileMeta?: any) => {
                                  submitDeliverable.mutate({ deliverableId: d.id, submissionData: data, fileMeta });
                                }} />
                              ))}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            {/* ── Section 3: Booth Location Map ── */}
            {sponsorBooths && (sponsorBooths as any[]).length > 0 && floors && (() => {
              const floorIds = Array.from(new Set((sponsorBooths as any[]).map((b: any) => b.venueFloorId).filter(Boolean)));
              return floorIds.map((floorId: number) => {
                const floor = floors.find(f => f.id === floorId);
                if (!floor?.imageUrl) return null;
                const myBooths = (sponsorBooths as any[]).filter((b: any) => b.venueFloorId === floorId && b.coordinates);
                const iw = (floor as any).imageWidth ?? 1000;
                const ih = (floor as any).imageHeight ?? 700;
                return (
                  <div key={floorId} id="section-map" className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
                    <SectionHeader n="3" title="Your Booth Location" sub={floor.name ?? `Floor ${(floor as any).floorNumber}`} />
                    <div className="p-4">
                      <div className="relative w-full rounded-xl overflow-hidden border border-stone-200">
                        <img src={floor.imageUrl} alt={floor.name ?? "Floor plan"} className="w-full h-auto block" />
                        {myBooths.map((booth: any) => {
                          const coords = (() => { try { return typeof booth.coordinates === 'string' ? JSON.parse(booth.coordinates) : booth.coordinates; } catch { return null; } })();
                          if (!coords) return null;
                          return (
                            <div key={booth.id} className="absolute" style={{
                              left: `${(coords.x / iw) * 100}%`,
                              top: `${(coords.y / ih) * 100}%`,
                              width: `${(coords.w / iw) * 100}%`,
                              height: `${(coords.h / ih) * 100}%`,
                              transform: `rotate(${coords.rotation ?? 0}deg)`,
                              transformOrigin: 'center center',
                            }}>
                              <div className="absolute inset-0 flex flex-col items-center justify-center rounded text-white font-bold shadow-lg"
                                style={{ backgroundColor: '#2563eb', border: '3px solid #1d4ed8', boxShadow: '0 0 0 3px rgba(37,99,235,0.3)', fontSize: 'clamp(7px, 1.8cqw, 13px)', containerType: 'size' }}>
                                <span>{booth.boothNumber}</span>
                                <span style={{ fontSize: 'clamp(5px, 1.2cqw, 9px)', opacity: 0.8 }}>YOUR BOOTH</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      {myBooths.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {myBooths.map((booth: any) => (
                            <div key={booth.id} className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 border border-blue-200 rounded-lg">
                              <div className="h-3 w-3 rounded-sm bg-blue-600" />
                              <span className="text-xs font-semibold text-blue-800">Booth {booth.boothNumber}</span>
                              {booth.label && <span className="text-xs text-blue-600">{booth.label}</span>}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              });
            })()}

            {/* ── Section 4: Attendee Passes ── */}
            <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
              <SectionHeader n="4" title="Attendee Passes"
                sub={(() => {
                  const lockedIn = passRows.filter(r => r.submittedAt).length;
                  const readyToLock = passRows.filter(r => !r.submittedAt && r.firstName?.trim() && r.lastName?.trim() && r.email?.trim()).length;
                  const total = passRows.length;
                  if (lockedIn === total && total > 0) return `All ${total} passes locked in ✓`;
                  if (lockedIn > 0) return `${lockedIn}/${total} locked in · ${readyToLock} ready`;
                  return `${readyToLock}/${total} ready to lock in`;
                })()}
                action={
                  <div className="flex items-center gap-2">
                    {isLocked ? (
                      <span className="text-xs text-red-500 font-medium">🔒 Locked</span>
                    ) : (
                      <>
                        {passRows.some(r => !r.submittedAt && (r.firstName?.trim() || r.lastName?.trim())) && (
                          <Button size="sm" className="h-8 text-xs gap-1.5 bg-stone-800 hover:bg-stone-700 text-white"
                            onClick={savePasses} disabled={bulkSave.isPending}>
                            {bulkSave.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                            Save
                          </Button>
                        )}
                        {passRows.some(r => !r.submittedAt && r.firstName?.trim() && r.lastName?.trim()) && (
                          <Button size="sm" className="h-8 text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                            onClick={() => submitPasses.mutate({ sponsorId: sponsorId! })} disabled={submitPasses.isPending}>
                            {submitPasses.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                            Submit All
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                }
              />
              {passRows.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-stone-100 bg-stone-50/50">
                        {["","Pass Type","First Name","Last Name","Email","T-Shirt",""].map(h => (
                          <th key={h} className="text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-stone-400 whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {passRows.map((row, i) => {
                        const isComplete = !!(row.firstName?.trim() && row.lastName?.trim() && row.email?.trim());
                        const isRowLocked = !!(row.submittedAt);
                        return (
                        <tr key={i} className={`border-b border-stone-100 last:border-0 transition-colors ${
                          isRowLocked ? 'bg-emerald-50/40' : isComplete ? 'bg-green-50/30 hover:bg-green-50/50' : 'hover:bg-stone-50/50'
                        }`}>
                          {/* Status dot */}
                          <td className="pl-4 pr-1 py-2 w-8">
                            {isRowLocked ? (
                              <div className="h-5 w-5 rounded-full bg-emerald-500 flex items-center justify-center" title="Submitted">
                                <Check className="h-3 w-3 text-white" />
                              </div>
                            ) : isComplete ? (
                              <div className="h-5 w-5 rounded-full bg-green-400 flex items-center justify-center" title="Ready to submit">
                                <Check className="h-3 w-3 text-white" />
                              </div>
                            ) : (
                              <div className="h-5 w-5 rounded-full border-2 border-stone-200" title="Incomplete" />
                            )}
                          </td>
                          <td className="px-4 py-2">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-stone-100 text-stone-600 border border-stone-200 whitespace-nowrap">
                              {resolvePassTypeLabel(row.passType || "general_admission")}
                            </span>
                          </td>
                          {(["firstName","lastName","email"] as const).map(k => (
                            <td key={k} className="px-4 py-2">
                              <input value={row[k]} disabled={isLocked || isRowLocked}
                                onChange={e => setPassRows(rows => rows.map((r, idx) => idx === i ? { ...r, [k]: e.target.value } : r))}
                                className={`h-8 px-2.5 text-xs border rounded-lg w-full focus:outline-none focus:border-stone-400 transition-colors ${
                                  isLocked || isRowLocked ? 'bg-stone-50 border-stone-100 text-stone-500 cursor-not-allowed' : 'bg-white border-stone-200'
                                }`} />
                            </td>
                          ))}
                          <td className="px-4 py-2">
                            <Select value={row.tshirtSize || "none"} disabled={isLocked || isRowLocked} onValueChange={v => setPassRows(rows => rows.map((r, idx) => idx === i ? { ...r, tshirtSize: v === "none" ? "" : v } : r))}>
                              <SelectTrigger className="h-8 text-xs border-stone-200 w-20">
                                <SelectValue placeholder="Size" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">—</SelectItem>
                                {TSHIRT_SIZES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          </td>
                          <td className="px-4 py-2">
                            <div className="flex items-center gap-1">
                              {!isLocked && !isRowLocked && isComplete && (
                                <button
                                  title="Lock in this pass"
                                  disabled={saveAndLockPass.isPending || bulkSave.isPending}
                                  onClick={() => {
                                    const entries = passRows.map(r => ({
                                      id: r.id, passType: r.passType || "general_admission",
                                      firstName: r.firstName || null, lastName: r.lastName || null,
                                      email: r.email || null, tshirtSize: r.tshirtSize || null,
                                    }));
                                    if (row.id) {
                                      // Row already in DB — save all then lock this one
                                      bulkSave.mutate({ sponsorId: sponsorId!, entries }, {
                                        onSuccess: () => submitSinglePass.mutate({ passId: row.id!, sponsorId: sponsorId! }),
                                      });
                                    } else {
                                      // Placeholder row — save all + lock by index in one call
                                      saveAndLockPass.mutate({ sponsorId: sponsorId!, entries, lockIndex: i });
                                    }
                                  }}
                                  className="flex items-center justify-center h-7 px-2 text-xs font-medium text-emerald-600 hover:text-white hover:bg-emerald-600 transition-colors rounded-lg border border-emerald-200 hover:border-emerald-600 gap-1 disabled:opacity-50 disabled:cursor-not-allowed">
                                  <Check className="h-3 w-3" /> Lock In
                                </button>
                              )}
                              {isRowLocked && (
                                <>
                                  <span className="text-[10px] text-emerald-600 font-semibold px-2 py-1 bg-emerald-50 rounded-lg border border-emerald-100">Locked</span>
                                  {row.id && (
                                    <button
                                      title="Unlock this pass to make changes"
                                      disabled={unlockPass.isPending}
                                      onClick={() => unlockPass.mutate({ passId: row.id!, sponsorId: sponsorId! })}
                                      className="flex items-center justify-center h-7 px-2 text-xs font-medium text-stone-400 hover:text-amber-600 hover:bg-amber-50 transition-colors rounded-lg border border-stone-200 hover:border-amber-200 gap-1 disabled:opacity-50">
                                      Unlock
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="px-6 py-12 text-center">
                  <Users className="h-8 w-8 mx-auto mb-3 text-stone-200" />
                  <p className="text-sm text-stone-400">No passes assigned yet.</p>
                  <p className="text-xs text-stone-300 mt-1">Passes will appear here once ticket quantities are added to your agreement.</p>
                </div>
              )}
            </div>


          </div>
        </main>
        {/* ── Right sidebar ── */}
        <aside className="w-56 shrink-0 border-l border-stone-200 bg-white sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto">
          <div className="p-5 space-y-5">

            {/* Deliverables summary */}
            {total > 0 && (
              <div>
                <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest mb-3">Deliverables</p>
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-bold text-stone-800">{pct}%</span>
                    <span className="text-xs text-stone-400">{done}/{total} done</span>
                  </div>
                  <div className="h-2 bg-stone-100 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="space-y-1 pt-1">
                    {(deliverables as any[])?.map(d => (
                      <div key={d.id} className="flex items-center gap-2 text-xs">
                        <div className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                          d.status === "approved" ? "bg-emerald-500" :
                          d.status === "submitted" ? "bg-amber-400" :
                          d.status === "needs_revision" ? "bg-red-400" : "bg-stone-200"
                        }`} />
                        <span className={`truncate ${
                          d.status === "approved" ? "text-stone-400 line-through" :
                          d.status === "needs_revision" ? "text-red-500 font-medium" :
                          d.status === "submitted" ? "text-amber-600" : "text-stone-600 font-medium"
                        }`}>{d.name}</span>
                        {d.status === "needs_revision" && (
                          <span className="shrink-0 text-[9px] bg-red-100 text-red-600 px-1 rounded">Revise</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Pass summary — shows agreement-allocated vs filled-in */}
            {(() => {
              // Compute allocated quantities from agreement items
              const allocMap: Record<string, number> = {};
              const catToPassType: Record<string, string> = {
                ga_tickets: "general_admission",
                vip_tickets: "vip_ticket",
                virtual_passes: "virtual",
              };
              (contractItems as any[])?.forEach(item => {
                const pt = catToPassType[item.itemCategory ?? ""];
                if (pt) allocMap[pt] = (allocMap[pt] ?? 0) + (item.quantity ?? 1);
              });
              // Only count locked-in (submittedAt set) passes as "filled"
              const filledMap: Record<string, number> = {};
              passRows.forEach(r => { if (r.submittedAt) filledMap[r.passType] = (filledMap[r.passType] ?? 0) + 1; });
              const allTypes = Array.from(new Set([...Object.keys(allocMap), ...Object.keys(filledMap)]));
              if (allTypes.length === 0) return null;
              const totalLockedIn = passRows.filter(r => r.submittedAt).length;
              const totalAlloc = Object.values(allocMap).reduce((a, b) => a + b, 0);
              return (
                <div>
                  <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest mb-3">Pass Summary</p>
                  <div className="space-y-1.5">
                    {allTypes.map(pt => {
                      const label = resolvePassTypeLabel(pt);
                      const alloc = allocMap[pt] ?? 0;
                      const locked = filledMap[pt] ?? 0;
                      return (
                        <div key={pt} className="space-y-0.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-stone-500 truncate">{label}</span>
                            <span className={`font-semibold ml-2 shrink-0 ${
                              alloc > 0 ? (locked >= alloc ? "text-emerald-600" : "text-amber-600") : "text-stone-800"
                            }`}>{locked}{alloc > 0 ? `/${alloc}` : ""}</span>
                          </div>
                          {alloc > 0 && (
                            <div className="h-1 bg-stone-100 rounded-full overflow-hidden">
                              <div className="h-full bg-emerald-400 rounded-full transition-all" style={{ width: `${Math.min(100, Math.round((locked / alloc) * 100))}%` }} />
                            </div>
                          )}
                        </div>
                      );
                    })}
                    <div className="pt-1.5 border-t border-stone-100 flex items-center justify-between text-xs font-semibold">
                      <span className="text-stone-600">Total Locked In</span>
                      <span className="text-stone-800">{totalLockedIn}{totalAlloc > 0 ? `/${totalAlloc}` : ""}</span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Quick links */}
            <div>
              <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest mb-3">Quick Links</p>
              <div className="space-y-1">
                <a href="/venue"
                  className="w-full flex items-center gap-2 py-1.5 px-2 rounded-lg text-xs text-stone-500 hover:bg-stone-50 hover:text-stone-800 transition-colors">
                  <MapPin className="h-3.5 w-3.5 text-stone-400" />
                  Venue Map
                </a>
                {resources && (resources as any[]).length > 0 && (resources as any[]).map((r: any) => (
                  <a key={r.id} href={r.url ?? "#"} target="_blank" rel="noopener noreferrer"
                    className="w-full flex items-center gap-2 py-1.5 px-2 rounded-lg text-xs text-stone-500 hover:bg-stone-50 hover:text-stone-800 transition-colors">
                    <FileText className="h-3.5 w-3.5 text-stone-400" />
                    {r.title}
                    <ExternalLink className="h-3 w-3 ml-auto text-stone-300" />
                  </a>
                ))}
              </div>
            </div>

          </div>
        </aside>

      </div>
    </div>
  );
}
