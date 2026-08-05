/**
 * ContractPdfModal — VidSummit Sponsorship Agreement Generator
 * Uses the real VidSummit agreement template with smart dynamic fields.
 */
import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Loader2, Download, FileText, AlertCircle } from "lucide-react";
import { toast } from "sonner";

export type ContractPdfSponsor = {
  legalName: string;
  displayName?: string | null;
  website?: string | null;
  primaryContact?: { name?: string; email?: string; phone?: string } | null;
  billingContact?: { name?: string; email?: string; phone?: string } | null;
  contractAmount?: number | null;
};
export type ContractPdfItem = {
  id: number;
  label?: string | null;
  quantity?: number | null;
  itemCategory?: string | null;
  unitPrice?: number | null;
  totalPrice?: number | null;
  description?: string | null;
};
export type ContractPdfPayment = {
  id: number;
  label?: string | null;
  amount?: number | null;
  dueDate?: Date | null;
  paidAt?: Date | null;
};

interface Props {
  open: boolean;
  onClose: () => void;
  sponsor: ContractPdfSponsor;
  contractItems: ContractPdfItem[];
  payments: ContractPdfPayment[];
  eventName?: string;
  eventStartDate?: string;
  eventEndDate?: string;
  venueName?: string;
  venueAddress?: string;
}

type ContractFields = {
  sponsorName: string;
  eventName: string;
  eventDates: string;
  eventCity: string;
  benefitsList: string;
  sponsorshipFee: string;
  paymentSchedule: string;
  finalPaymentDueDate: string;
  billingContactName: string;
  billingContactEmail: string;
  inKindObligations: string;
  includeInsurance: boolean;
  insuranceAmount: string;
};

function fmtMoney(n: number | null | undefined) {
  if (n == null) return "$0.00";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
}

function buildBenefitsList(items: ContractPdfItem[]): string {
  if (!items.length) return "• [No items selected — add agreement items from the sponsor detail page]";
  return items.map(item => {
    const qty = item.quantity && item.quantity > 1 ? `${item.quantity}x ` : "";
    return `• ${qty}${item.label ?? "Item"}`;
  }).join("\n");
}

async function generatePdf(fields: ContractFields) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "letter" });

  const pageW = 215.9;
  const pageH = 279.4;
  const mL = 20, mR = 20, mT = 22, mB = 22;
  const cW = pageW - mL - mR;
  let y = mT;

  function chk(n = 8) {
    if (y + n > pageH - mB) { doc.addPage(); y = mT; }
  }
  function h1(t: string) {
    chk(12); doc.setFont("helvetica", "bold"); doc.setFontSize(15);
    doc.text(t, pageW / 2, y, { align: "center" }); y += 8;
  }
  function h2(t: string) {
    chk(10); doc.setFont("helvetica", "bold"); doc.setFontSize(11);
    doc.text(t, mL, y); y += 6;
  }
  function h3(t: string) {
    chk(7); doc.setFont("helvetica", "bold"); doc.setFontSize(9.5);
    doc.text(t, mL, y); y += 5;
  }
  function body(t: string, indent = 0) {
    doc.setFont("helvetica", "normal"); doc.setFontSize(9.5);
    const lines = doc.splitTextToSize(t, cW - indent);
    for (const l of lines) { chk(5); doc.text(l, mL + indent, y); y += 4.5; }
  }
  function gap(n = 3) { y += n; }
  function hr() {
    chk(4); doc.setDrawColor(200, 200, 200);
    doc.line(mL, y, pageW - mR, y); y += 4;
  }

  // Title
  h1("VIDSUMMIT SPONSORSHIP AGREEMENT");
  gap(2);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9.5);
  const intro = `This agreement becomes effective on the date it is signed, and is between ${fields.sponsorName} ("Sponsor") and VidSummit, LLC ("VidSummit").`;
  body(intro);
  gap(2);
  body(`VidSummit is hosting its annual event for Content Creators & Influencers called ${fields.eventName} ("Event") from ${fields.eventDates} in ${fields.eventCity}. Sponsor is partnering with VidSummit to be a sponsor for the Event. The parties agree as follows:`);
  gap(5);

  // 1. Benefits
  h2("1. Sponsorship Benefits");
  body("Your Partnership Support Includes the Following:");
  gap(1);
  for (const line of fields.benefitsList.split("\n")) { body(line, 4); }
  gap(5);

  // 2. Fee & Payment
  h2("2. Sponsorship Fee & Payment Terms");
  body(`Total Fee: Sponsor agrees to pay a total Sponsorship Fee of ${fields.sponsorshipFee}.`);
  gap(1);
  body(`Payment Schedule: ${fields.paymentSchedule}`);
  gap(1);
  body("Invoicing: Upon execution of this Agreement, VidSummit will invoice Sponsor via email at the following contact:");
  gap(1);
  body(`Name: ${fields.billingContactName}`, 4);
  body(`Email: ${fields.billingContactEmail}`, 4);
  if (fields.inKindObligations.trim()) {
    gap(1);
    body("In-Kind Obligations:");
    body(fields.inKindObligations, 4);
  }
  gap(5);

  // 3. Payment-Gated
  h2("3. Payment-Gated Deliverables");
  body("VidSummit's obligation to perform any sponsorship benefits is expressly conditioned on Sponsor's timely payment as follows:");
  gap(1);
  h3("Pre-Event Deliverables:");
  body("VidSummit shall have no obligation to perform any Pre-Event Deliverables (including but not limited to website listings, app listings, social media mentions, email marketing inclusions, digital promotions, or any other marketing or promotional activity) until at least fifty percent (50%) of the total Sponsorship Fee has been received by VidSummit.", 4);
  gap(1);
  h3("On-Site / At-Event Deliverables:");
  body("VidSummit shall have no obligation to perform any On-Site/At-Event Deliverables (including but not limited to booth setup, signage placement, attendee passes, speaking slots, on-stage mentions, printed materials, or any other in-person activation) until one hundred percent (100%) of the total Sponsorship Fee has been received by VidSummit.", 4);
  gap(1);
  h3("Non-Payment at Event:");
  body("If full payment is not received by the first day of the Event, VidSummit reserves the right to remove Sponsor's booth, signage, and all on-site presence without further notice. VidSummit shall retain any partial payments received.", 4);
  gap(5);

  // 4. Late Payment
  h2("4. Late Payment");
  body(`In the event full payment is not received by ${fields.finalPaymentDueDate}, a late fee will be assessed. The late fee will consist of an interest charge of 2% per month (24% per annum) on the outstanding balance, continuing until the balance is paid in full.`);
  gap(5);

  // 5. Sponsor Deliverables
  h2("5. Sponsor Deliverables & Asset Deadline");
  h3("Digital Assets:");
  body("All necessary digital deliverables (logos, descriptions, images, videos, and any other required materials) shall be sent via email no later than September 18th. Specific submission details will be provided by VidSummit.", 4);
  gap(1);
  h3("Failure to Deliver:");
  body("If Sponsor fails to deliver required materials by the stated deadline, VidSummit shall have no obligation to include Sponsor in any printed materials, digital listings, event signage, or other pre-produced materials. VidSummit will make reasonable efforts to include late submissions where feasible, but makes no guarantees.", 4);
  gap(1);
  h3("In-Kind Items:");
  body("All other sponsored goods and services (\"In-Kind Items\") shall be arranged in a timely manner pursuant to the needs of VidSummit staff and attendees.", 4);
  gap(5);

  // 6. Content Approval
  h2("6. Content Approval");
  body("VidSummit reserves the right, in its sole discretion, to review and approve all Sponsor materials, signage, booth displays, giveaway items, and promotional content prior to display or distribution at the Event. VidSummit may reject or require modifications to any materials that it deems inappropriate, offensive, misleading, or inconsistent with the character and brand of the Event. Sponsor agrees to comply with any such requests in a timely manner.");
  gap(8);

  // ATTACHMENT A
  doc.addPage(); y = mT;
  h1("ATTACHMENT A");
  h1("Terms & Conditions");
  gap(3);

  h2("Sponsor Trademarks / Materials");
  body("Sponsor grants VidSummit the right to use Sponsor's trademarks, trade names, logo designs, and company descriptions as prepared and delivered to VidSummit by Sponsor (\"Sponsor Deliverables\"), in any medium of advertising, social media, marketing materials, and/or promotional goods distributed solely in conjunction with the Event and in accordance with Sponsor's trademark usage guidelines.");
  gap(4);

  h2("VidSummit Trademarks / Materials");
  body("VidSummit grants Sponsor the right to use VidSummit's trademarks, trade names, logo designs, and company descriptions as prepared and delivered to Sponsor by VidSummit, in any medium of advertising, social media, marketing materials, and/or promotional goods distributed solely in conjunction with the Event and in accordance with VidSummit's trademark usage guidelines.");
  gap(4);

  h2("Venue Expectations");
  const venueItems = [
    "Complimentary attendee and sponsor Wi-Fi will be provided courtesy of the Convention Center.",
    "Any sponsor requiring additional networking services will be responsible for ordering such services through the venue.",
    "Convention Center staff are responsible for all connections. Under no circumstances shall anyone other than the designated \"House Technician\" make connections to the facility's system.",
    "All exhibitor move-in and move-out must be coordinated through the Convention Center. Sponsors may use the standard elevator for transporting booth materials and equipment.",
    "The venue is not responsible for any equipment or materials stored at the facility.",
    "Each activation space includes one (1) complimentary 20 amp single phase 120V outlet. Any additional electrical needs beyond the included outlet are the responsibility of the Sponsor and must be arranged through the venue.",
    "All electrical cords should be taped down with gaffer's tape immediately after placement.",
    "All \"rigging\" is exclusive to the convention center and must be approved by VidSummit's Executive Producer at least six (6) weeks prior to the start of the Event.",
    "Signs, decorations, and related materials may not be taped, tacked, stapled, or nailed to painted surfaces, columns, fabrics, ceilings, or decorative walls in the venue.",
    "Overnight parking is not allowed. The venue and VidSummit assume no responsibility for vehicles left at the venue at any time. Any special parking requests must be made in advance and are not guaranteed.",
  ];
  for (const item of venueItems) { body(`• ${item}`, 4); gap(1); }
  gap(3);

  h2("Indemnification");
  body("Sponsor shall indemnify, defend, and hold VidSummit, its officers, directors, employees, agents, and affiliates harmless from and against any and all claims, damages, losses, liabilities, costs, and expenses (including reasonable attorneys' fees) relating to or arising out of the sponsorship proposed in this Agreement, use of Sponsor materials, Sponsor's booth or activation, or Sponsor's connection to the Event.");
  gap(4);

  h2("Limitation of Liability");
  body("In no event shall VidSummit's total liability to Sponsor under this Agreement exceed the total amount of the Sponsorship Fee actually paid by Sponsor to VidSummit. In no event shall VidSummit be liable for any indirect, incidental, special, consequential, or punitive damages, regardless of the cause of action or theory of liability, even if VidSummit has been advised of the possibility of such damages.");
  gap(4);

  if (fields.includeInsurance) {
    h2("Insurance");
    body(`Sponsor shall, at its own expense, maintain comprehensive general liability insurance with limits of not less than ${fields.insuranceAmount} per occurrence during the term of this Agreement. Upon request, Sponsor shall provide VidSummit with a certificate of insurance naming VidSummit, LLC as an additional insured.`);
    gap(4);
  }

  h2("Confidentiality");
  body("Both parties agree to keep confidential any proprietary or confidential information received from the other party during the course of this Agreement, unless required to disclose such information by law.");
  gap(4);

  h2("Term and Termination");
  body("Subject to the terms and conditions herein, this Agreement shall be effective upon signing and shall continue until the conclusion of the Event.");
  gap(1);
  h3("Termination by VidSummit:");
  body("VidSummit shall be entitled to cancel the Event and/or terminate this Agreement at any time for any reason. In the event VidSummit terminates this Agreement for any reason other than Sponsor's breach, VidSummit shall refund any fees received from Sponsor, and at Sponsor's expense, return any materials, equipment, hardware, and/or software loaned by Sponsor for the Event.", 4);
  gap(1);
  body("If VidSummit terminates this Agreement for Sponsor's breach, VidSummit shall retain any fees received from Sponsor, which fees shall be due and payable notwithstanding any such termination.", 4);
  gap(1);
  body("Any equipment, materials, and hardware or software of Sponsor shall be returned at the end of the Event and, in the interim, may be used for the purposes contemplated herein notwithstanding such termination.", 4);
  gap(1);
  h3("Termination by Sponsor:");
  body("Sponsor may terminate this Agreement for breach by VidSummit after giving VidSummit at least ten (10) days' prior written notice specifying the nature of the breach, and giving VidSummit no less than ten (10) days to cure such breach. In the event such breach remains uncured at the end of the notice period, this Agreement shall terminate on the tenth day.", 4);
  gap(1);
  body("If breach occurs fewer than ten (10) days prior to the Event, Sponsor may terminate this Agreement for breach if such breach is not cured by the first day of the Event.", 4);
  gap(1);
  h3("Cancellation by Sponsor:");
  body("If Sponsor cancels this Agreement for any reason other than VidSummit's breach, the following cancellation schedule shall apply:", 4);
  body("• More than ninety (90) days before the Event: 50% refund of fees paid.", 8);
  body("• Sixty (60) to ninety (90) days before the Event: 25% refund of fees paid.", 8);
  body("• Fewer than sixty (60) days before the Event: No refund.", 8);
  gap(1);
  h3("Event Cancellation:");
  body("If the Event is canceled by VidSummit for any reason, Sponsor shall be entitled to a full refund of the Sponsorship Fee, payable no later than fifteen (15) days after receipt of notice of cancellation.", 4);
  gap(4);

  h2("Force Majeure");
  body("Neither party shall be held responsible for any delay or failure in performance of any part of this Agreement to the extent such delay or failure is caused by fire, flood, explosion, war, strike, embargo, government requirement, pandemic, epidemic, civil or military authority, act of God, or other similar causes beyond its control and without the fault or negligence of the delayed or non-performing party.");
  gap(4);

  h2("No Assignment");
  body("Neither party may assign or transfer this Agreement, or any rights or obligations hereunder, without the prior written consent of the other party. Any attempted assignment without such consent shall be void.");
  gap(4);

  h2("Non-Disparagement");
  body("During the term of this Agreement and for a period of one (1) year thereafter, neither party shall make any public statements that disparage, defame, or cast in a negative light the other party, its products, services, officers, directors, or employees.");
  gap(4);

  h2("Governing Law & Jurisdiction");
  body("This Agreement shall be governed by and construed in accordance with the laws of the State of Texas, without regard to its conflicts of law provisions. Any disputes arising under this Agreement shall be resolved in the state or federal courts located in Dallas County, Texas, and both parties consent to the exclusive jurisdiction of such courts.");
  gap(4);

  h2("Entire Agreement");
  body("This Agreement, including Attachment A, constitutes the entire agreement between the parties with respect to the subject matter hereof and supersedes all prior and contemporaneous agreements, understandings, negotiations, and discussions, whether oral or written. No amendment or modification of this Agreement shall be valid unless made in writing and signed by both parties.");
  gap(8);

  body("If you are in agreement with the terms and conditions provided here and in Attachment A, attached hereto, please sign below.");
  gap(10);

  // Signature block
  const sigW = cW / 2 - 8;
  const c2x = mL + cW / 2 + 8;
  doc.setDrawColor(0, 0, 0);
  doc.line(mL, y, mL + sigW, y);
  doc.line(c2x, y, c2x + sigW, y);
  y += 4;
  doc.setFont("helvetica", "normal"); doc.setFontSize(9);
  doc.text(fields.sponsorName, mL, y);
  doc.text("Derral Eves – VidSummit", c2x, y);
  y += 5;
  doc.text("DATE: _______________________", mL, y);
  doc.text("DATE: _______________________", c2x, y);

  const fileName = `${fields.sponsorName.replace(/[^a-zA-Z0-9]/g, "_")}_VidSummit_Agreement.pdf`;
  doc.save(fileName);
}

export default function ContractPdfModal({
  open, onClose, sponsor, contractItems, payments,
  eventName = "VidSummit 2026",
  eventStartDate = "September 29, 2026",
  eventEndDate = "October 1, 2026",
}: Props) {
  const [generating, setGenerating] = useState(false);

  function buildFields(): ContractFields {
    const totalFee = sponsor.contractAmount;
    const half = totalFee ? totalFee / 2 : null;
    const paymentSchedule = totalFee
      ? `Fifty percent (50%) of the Sponsorship Fee (${fmtMoney(half)}) is due upon execution of this Agreement. The remaining fifty percent (50%) (${fmtMoney(half)}) is due no later than September 26th.`
      : "Fifty percent (50%) of the Sponsorship Fee is due upon execution of this Agreement. The remaining fifty percent (50%) is due no later than September 26th.";
    const billing = (sponsor.billingContact as any) ?? (sponsor.primaryContact as any);
    return {
      sponsorName: sponsor.legalName,
      eventName,
      eventDates: `${eventStartDate} \u2013 ${eventEndDate}`,
      eventCity: "Irving, TX",
      benefitsList: buildBenefitsList(contractItems),
      sponsorshipFee: totalFee ? fmtMoney(totalFee) : "[SPONSORSHIP FEE]",
      paymentSchedule,
      finalPaymentDueDate: "September 26th",
      billingContactName: billing?.name ?? "[CONTACT NAME]",
      billingContactEmail: billing?.email ?? "[CONTACT EMAIL]",
      inKindObligations: "",
      includeInsurance: false,
      insuranceAmount: "$1,000,000",
    };
  }

  const [fields, setFields] = useState<ContractFields>(buildFields);

  useEffect(() => {
    if (open) setFields(buildFields());
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sponsor.legalName, sponsor.contractAmount, contractItems.length]);

  function set<K extends keyof ContractFields>(k: K, v: ContractFields[K]) {
    setFields(f => ({ ...f, [k]: v }));
  }

  async function handleGenerate() {
    setGenerating(true);
    try {
      await generatePdf(fields);
      toast.success("Agreement PDF downloaded");
    } catch (e) {
      console.error(e);
      toast.error("Failed to generate PDF");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Generate Sponsorship Agreement
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5 py-2">
          <div className="flex items-start gap-2 bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>Review and customize all fields below. The PDF uses the official VidSummit Sponsorship Agreement template with Attachment A (Terms & Conditions).</span>
          </div>

          <Sec title="Parties">
            <Fld label="Sponsor Legal Name">
              <Input value={fields.sponsorName} onChange={e => set("sponsorName", e.target.value)} />
            </Fld>
            <div className="grid grid-cols-2 gap-3">
              <Fld label="Event Name">
                <Input value={fields.eventName} onChange={e => set("eventName", e.target.value)} />
              </Fld>
              <Fld label="Event City">
                <Input value={fields.eventCity} onChange={e => set("eventCity", e.target.value)} />
              </Fld>
            </div>
            <Fld label="Event Dates">
              <Input value={fields.eventDates} onChange={e => set("eventDates", e.target.value)} />
            </Fld>
          </Sec>

          <Sec title="1. Sponsorship Benefits">
            <p className="text-xs text-muted-foreground">Auto-filled from agreement items. Edit as needed.</p>
            <Fld label="Benefits List (one per line)">
              <Textarea
                value={fields.benefitsList}
                onChange={e => set("benefitsList", e.target.value)}
                rows={Math.max(4, fields.benefitsList.split("\n").length + 1)}
                className="font-mono text-xs"
              />
            </Fld>
          </Sec>

          <Sec title="2. Sponsorship Fee & Payment Terms">
            <div className="grid grid-cols-2 gap-3">
              <Fld label="Total Sponsorship Fee">
                <Input value={fields.sponsorshipFee} onChange={e => set("sponsorshipFee", e.target.value)} />
              </Fld>
              <Fld label="Final Payment Due Date">
                <Input value={fields.finalPaymentDueDate} onChange={e => set("finalPaymentDueDate", e.target.value)} placeholder="e.g. September 26th" />
              </Fld>
            </div>
            <Fld label="Payment Schedule">
              <Textarea value={fields.paymentSchedule} onChange={e => set("paymentSchedule", e.target.value)} rows={3} className="text-xs" />
            </Fld>
            <div className="grid grid-cols-2 gap-3">
              <Fld label="Billing Contact Name">
                <Input value={fields.billingContactName} onChange={e => set("billingContactName", e.target.value)} />
              </Fld>
              <Fld label="Billing Contact Email">
                <Input value={fields.billingContactEmail} onChange={e => set("billingContactEmail", e.target.value)} />
              </Fld>
            </div>
            <Fld label="In-Kind Obligations (leave blank to omit)">
              <Textarea value={fields.inKindObligations} onChange={e => set("inKindObligations", e.target.value)} rows={2} placeholder="e.g. Sponsor to provide 50 product samples for swag bags..." className="text-xs" />
            </Fld>
          </Sec>

          <Sec title="Insurance (Optional)">
            <div className="flex items-center gap-3">
              <Switch checked={fields.includeInsurance} onCheckedChange={v => set("includeInsurance", v)} id="ins-toggle" />
              <Label htmlFor="ins-toggle" className="text-sm cursor-pointer">Include insurance requirement clause</Label>
            </div>
            {fields.includeInsurance ? (
              <Fld label="Minimum Insurance Amount">
                <Input value={fields.insuranceAmount} onChange={e => set("insuranceAmount", e.target.value)} placeholder="e.g. $1,000,000" />
              </Fld>
            ) : (
              <p className="text-xs text-muted-foreground">Recommended for sponsors with larger activations, physical demos, food/beverage, or elevated risk.</p>
            )}
          </Sec>
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-border">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleGenerate} disabled={generating} className="gap-2">
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Download Agreement PDF
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Sec({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold text-foreground">{title}</span>
        <Separator className="flex-1" />
      </div>
      {children}
    </div>
  );
}

function Fld({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
