import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/StatusBadge";
import { DeadlineChip } from "@/components/DeadlineChip";
import {
  Loader2, Building2, CheckCircle2, Clock, AlertCircle, ChevronRight,
  Package, TrendingUp, Calendar, RotateCcw, ArrowRight
} from "lucide-react";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { Link, useLocation } from "wouter";
import { resolveDeadline } from "@shared/deadlineUtils";

export default function AdminDashboard() {
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();
  const { data: masterData, isLoading } = trpc.admin.masterDashboard.useQuery();
  const { data: eventData } = trpc.event.getSettings.useQuery();

  const reviewMutation = trpc.deliverable.review.useMutation({
    onSuccess: () => {
      utils.admin.masterDashboard.invalidate();
      setReviewOpen(false);
      toast.success("Review saved");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<{
    submissionId: number;
    deliverableName: string;
    sponsorName: string;
  } | null>(null);
  const [reviewStatus, setReviewStatus] = useState<"approved" | "needs_revision">("approved");
  const [reviewComment, setReviewComment] = useState("");

  const anchorMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const a of eventData?.anchors ?? []) map[a.name] = a.calendarDate;
    return map;
  }, [eventData]);

  const totalSponsors = masterData?.length ?? 0;
  const totalDeliverables = masterData?.reduce((s, sp) => s + sp.deliverableSummary.total, 0) ?? 0;
  const totalApproved = masterData?.reduce((s, sp) => s + sp.deliverableSummary.approved, 0) ?? 0;
  const totalSubmitted = masterData?.reduce((s, sp) => s + sp.deliverableSummary.submitted, 0) ?? 0;
  const totalNeedsRevision = masterData?.reduce((s, sp) => s + sp.deliverableSummary.needsRevision, 0) ?? 0;
  const overallProgress = totalDeliverables > 0 ? Math.round((totalApproved / totalDeliverables) * 100) : 0;

  const pendingReview = useMemo(() => {
    if (!masterData) return [];
    return masterData.flatMap((sp) =>
      sp.deliverables
        .filter((d) => d.status === "submitted" && d.latestSubmissionId)
        .map((d) => ({ ...d, sponsorName: sp.displayName || sp.legalName, sponsorId: sp.id }))
    );
  }, [masterData]);

  const chaseList = useMemo(() => {
    if (!masterData) return [];
    const now = Date.now();
    return masterData.flatMap((sp) =>
      sp.deliverables
        .filter((d) => {
          if (d.status === "approved" || d.isLocked) return false;
          if (!d.deadlineAnchorName || d.deadlineOffsetDays == null) return false;
          const resolved = resolveDeadline(d.deadlineAnchorName, d.deadlineOffsetDays, anchorMap);
          if (!resolved) return false;
          return new Date(resolved).getTime() < now;
        })
        .map((d) => ({ ...d, sponsorName: sp.displayName || sp.legalName, sponsorId: sp.id }))
    );
  }, [masterData, anchorMap]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Master Dashboard</h1>
        <p className="text-muted-foreground text-sm mt-1">
          {eventData?.eventName ?? "VidSummit 2026"} — Cross-sponsor overview
        </p>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-card border-border">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Sponsors</p>
                <p className="text-3xl font-bold text-foreground mt-1">{totalSponsors}</p>
              </div>
              <Building2 className="h-8 w-8 text-primary/40" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Approved</p>
                <p className="text-3xl font-bold text-emerald-400 mt-1">{totalApproved}</p>
              </div>
              <CheckCircle2 className="h-8 w-8 text-emerald-500/30" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Pending Review</p>
                <p className="text-3xl font-bold text-amber-400 mt-1">{totalSubmitted}</p>
              </div>
              <Clock className="h-8 w-8 text-amber-500/30" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Needs Revision</p>
                <p className="text-3xl font-bold text-red-400 mt-1">{totalNeedsRevision}</p>
              </div>
              <AlertCircle className="h-8 w-8 text-red-500/30" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Overall progress */}
      <Card className="bg-card border-border">
        <CardContent className="pt-5 pb-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium text-foreground">Overall Deliverable Completion</span>
            </div>
            <span className="text-sm font-bold text-primary">{overallProgress}%</span>
          </div>
          <Progress value={overallProgress} className="h-2" />
          <p className="text-xs text-muted-foreground mt-2">{totalApproved} of {totalDeliverables} deliverables approved</p>
        </CardContent>
      </Card>

      <Tabs defaultValue="sponsors">
        <TabsList className="bg-card border border-border">
          <TabsTrigger value="sponsors">All Sponsors</TabsTrigger>
          <TabsTrigger value="review" className="relative">
            Review Queue
            {pendingReview.length > 0 && (
              <span className="ml-1.5 inline-flex items-center justify-center h-4 w-4 rounded-full bg-amber-500 text-[10px] font-bold text-black">
                {pendingReview.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="chase" className="relative">
            Chase List
            {chaseList.length > 0 && (
              <span className="ml-1.5 inline-flex items-center justify-center h-4 w-4 rounded-full bg-red-500 text-[10px] font-bold text-white">
                {chaseList.length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        {/* ── All Sponsors ── */}
        <TabsContent value="sponsors" className="mt-4">
          <Card className="bg-card border-border">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">All Sponsors</CardTitle>
                <Button variant="ghost" size="sm" className="text-xs gap-1" onClick={() => navigate("/sponsors")}>
                  Manage <ArrowRight className="h-3 w-3" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Sponsor</th>
                      <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Stage</th>
                      <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Progress</th>
                      <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Deliverables</th>
                      <th className="px-4 py-3"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {(masterData ?? []).map((sp) => {
                      const pct = sp.deliverableSummary.total > 0
                        ? Math.round((sp.deliverableSummary.approved / sp.deliverableSummary.total) * 100)
                        : 0;
                      const stage = sp.currentStage;
                      return (
                        <tr key={sp.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                          <td className="px-6 py-3">
                            <div>
                              <p className="font-medium text-foreground">{sp.displayName || sp.legalName}</p>
                              {sp.assignedBoothNumber && (
                                <p className="text-xs text-muted-foreground">Booth {sp.assignedBoothNumber}</p>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {stage ? (
                              <span
                                className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium"
                                style={{ backgroundColor: stage.color + "25", color: stage.color }}
                              >
                                {stage.name}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 min-w-[120px]">
                            <div className="flex items-center gap-2">
                              <Progress value={pct} className="h-1.5 flex-1" />
                              <span className="text-xs text-muted-foreground w-8 text-right">{pct}%</span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {sp.deliverableSummary.approved > 0 && (
                                <span className="text-xs text-emerald-400">{sp.deliverableSummary.approved} ✓</span>
                              )}
                              {sp.deliverableSummary.submitted > 0 && (
                                <span className="text-xs text-amber-400">{sp.deliverableSummary.submitted} pending</span>
                              )}
                              {sp.deliverableSummary.needsRevision > 0 && (
                                <span className="text-xs text-red-400">{sp.deliverableSummary.needsRevision} revision</span>
                              )}
                              {sp.deliverableSummary.notStarted > 0 && (
                                <span className="text-xs text-muted-foreground">{sp.deliverableSummary.notStarted} open</span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => navigate(`/sponsors/${sp.id}`)}>View</Button>
                          </td>
                        </tr>
                      );
                    })}
                    {(masterData ?? []).length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-muted-foreground text-sm">
                          No sponsors yet.{" "}
                          <Link href="/sponsors" className="text-primary hover:underline">Add your first sponsor →</Link>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Review Queue ── */}
        <TabsContent value="review" className="mt-4">
          <div className="space-y-3">
            {pendingReview.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <CheckCircle2 className="h-10 w-10 mx-auto mb-3 opacity-20" />
                <p>No submissions pending review.</p>
              </div>
            ) : (
              pendingReview.map((d) => {
                const resolvedDate = d.deadlineAnchorName && d.deadlineOffsetDays != null
                  ? resolveDeadline(d.deadlineAnchorName, d.deadlineOffsetDays, anchorMap)
                  : null;
                return (
                  <Card key={d.id} className="bg-card border-amber-500/20 border">
                    <CardContent className="py-4 px-5">
                      <div className="flex items-start gap-4">
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-foreground">{d.name}</p>
                          <p className="text-sm text-muted-foreground">{d.sponsorName}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <StatusBadge status="submitted" />
                            {resolvedDate && (
                              <DeadlineChip
                                resolvedDate={resolvedDate}
                                anchorName={d.deadlineAnchorName ?? undefined}
                                offsetDays={d.deadlineOffsetDays ?? undefined}
                              />
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10"
                            onClick={() => {
                              setReviewTarget({
                                submissionId: d.latestSubmissionId!,
                                deliverableName: d.name,
                                sponsorName: d.sponsorName,
                              });
                              setReviewStatus("approved");
                              setReviewComment("");
                              setReviewOpen(true);
                            }}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-red-400 border-red-500/30 hover:bg-red-500/10"
                            onClick={() => {
                              setReviewTarget({
                                submissionId: d.latestSubmissionId!,
                                deliverableName: d.name,
                                sponsorName: d.sponsorName,
                              });
                              setReviewStatus("needs_revision");
                              setReviewComment("");
                              setReviewOpen(true);
                            }}
                          >
                            <RotateCcw className="h-3.5 w-3.5 mr-1" /> Revise
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => navigate(`/sponsors/${d.sponsorId}`)  }>
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>
        </TabsContent>

        {/* ── Chase List ── */}
        <TabsContent value="chase" className="mt-4">
          <div className="space-y-3">
            {chaseList.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Calendar className="h-10 w-10 mx-auto mb-3 opacity-20" />
                <p>No overdue items. All deadlines are on track.</p>
              </div>
            ) : (
              chaseList.map((d) => {
                const resolvedDate = d.deadlineAnchorName && d.deadlineOffsetDays != null
                  ? resolveDeadline(d.deadlineAnchorName, d.deadlineOffsetDays, anchorMap)
                  : null;
                return (
                  <Card key={d.id} className="bg-card border-red-500/20 border">
                    <CardContent className="py-4 px-5">
                      <div className="flex items-start gap-4">
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-foreground">{d.name}</p>
                          <p className="text-sm text-muted-foreground">{d.sponsorName}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <StatusBadge status={d.status as any} />
                            {resolvedDate && (
                              <DeadlineChip
                                resolvedDate={resolvedDate}
                                anchorName={d.deadlineAnchorName ?? undefined}
                                offsetDays={d.deadlineOffsetDays ?? undefined}
                              />
                            )}
                          </div>
                        </div>
                        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-muted-foreground" onClick={() => navigate(`/sponsors/${d.sponsorId}`)}>
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Review dialog */}
      <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle>
              {reviewStatus === "approved" ? "Approve" : "Request Revision"}: {reviewTarget?.deliverableName}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">Sponsor: {reviewTarget?.sponsorName}</p>
            <div className="flex gap-3">
              <Button
                variant={reviewStatus === "approved" ? "default" : "outline"}
                size="sm"
                className={reviewStatus === "approved" ? "bg-emerald-600 hover:bg-emerald-700" : ""}
                onClick={() => setReviewStatus("approved")}
              >
                <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Approve
              </Button>
              <Button
                variant={reviewStatus === "needs_revision" ? "default" : "outline"}
                size="sm"
                className={reviewStatus === "needs_revision" ? "bg-red-600 hover:bg-red-700" : ""}
                onClick={() => setReviewStatus("needs_revision")}
              >
                <RotateCcw className="h-3.5 w-3.5 mr-1" /> Needs Revision
              </Button>
            </div>
            <div className="space-y-1.5">
              <Label>
                Comment{" "}
                {reviewStatus === "needs_revision" && <span className="text-red-400">*</span>}
              </Label>
              <Textarea
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder={
                  reviewStatus === "needs_revision"
                    ? "Explain what needs to be fixed (required)"
                    : "Optional note..."
                }
                className="bg-input border-border min-h-[80px]"
              />
              {reviewStatus === "needs_revision" && !reviewComment.trim() && (
                <p className="text-xs text-red-400">A comment is required when requesting revision.</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewOpen(false)}>Cancel</Button>
            <Button
              disabled={
                reviewMutation.isPending ||
                (reviewStatus === "needs_revision" && !reviewComment.trim()) ||
                !reviewTarget?.submissionId
              }
              onClick={() => {
                if (!reviewTarget) return;
                reviewMutation.mutate({
                  submissionId: reviewTarget.submissionId,
                  reviewStatus,
                  reviewComment: reviewComment || null,
                });
              }}
            >
              {reviewMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Submit Review"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
