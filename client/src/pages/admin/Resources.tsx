import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Loader2, Plus, Trash2, FileText, Link as LinkIcon, ExternalLink, Upload } from "lucide-react";
import { useState, useRef } from "react";
import { toast } from "sonner";

type ResourceMode = "link" | "file";

export default function AdminResources() {
  const utils = trpc.useUtils();
  const { data: resources, isLoading } = trpc.resource.list.useQuery();

  const upsertMutation = trpc.resource.upsert.useMutation({
    onSuccess: () => { utils.resource.list.invalidate(); setOpen(false); toast.success("Resource saved"); },
    onError: (e) => toast.error(e.message),
  });

  const uploadMutation = trpc.resource.uploadFile.useMutation({
    onSuccess: () => { utils.resource.list.invalidate(); setOpen(false); toast.success("File uploaded and resource saved"); setUploading(false); },
    onError: (e) => { toast.error(e.message); setUploading(false); },
  });

  const deleteMutation = trpc.resource.delete.useMutation({
    onSuccess: () => { utils.resource.list.invalidate(); toast.success("Resource deleted"); },
    onError: (e) => toast.error(e.message),
  });

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<ResourceMode>("link");
  const [form, setForm] = useState({ id: undefined as number | undefined, title: "", description: "", url: "" });
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function openAdd() {
    setForm({ id: undefined, title: "", description: "", url: "" });
    setMode("link");
    setOpen(true);
  }

  function openEdit(r: any) {
    setForm({ id: r.id, title: r.title, description: r.description ?? "", url: r.url ?? "" });
    // Infer mode from existing record: if it has a fileKey it was uploaded
    setMode(r.fileKey ? "file" : "link");
    setOpen(true);
  }

  function handleSave() {
    if (!form.title.trim()) { toast.error("Title is required"); return; }

    if (mode === "link") {
      if (!form.url.trim()) { toast.error("URL is required for External Link mode"); return; }
      upsertMutation.mutate({
        id: form.id,
        title: form.title.trim(),
        type: "link",
        url: form.url.trim(),
        description: form.description || undefined,
      });
    } else {
      // File upload mode
      if (form.id) {
        // Editing an existing file resource — only update title/description, not the file itself
        upsertMutation.mutate({
          id: form.id,
          title: form.title.trim(),
          type: "document",
          description: form.description || undefined,
        });
        return;
      }
      const file = fileRef.current?.files?.[0];
      if (!file) { toast.error("Select a file to upload"); return; }
      if (file.size > 16 * 1024 * 1024) { toast.error("File must be under 16 MB"); return; }
      setUploading(true);
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = (reader.result as string).split(",")[1];
        uploadMutation.mutate({
          fileName: file.name,
          base64Data: base64,
          mimeType: file.type,
          title: form.title.trim(),
          description: form.description || undefined,
        });
      };
      reader.readAsDataURL(file);
    }
  }

  if (isLoading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Resources</h1>
          <p className="text-muted-foreground text-sm mt-1">Files and links visible to all sponsors.</p>
        </div>
        <Button className="gap-2" onClick={openAdd}>
          <Plus className="h-4 w-4" /> Add Resource
        </Button>
      </div>

      <div className="space-y-3">
        {(resources ?? []).map((r) => (
          <Card key={r.id} className="bg-card border-border">
            <CardContent className="py-3 px-4">
              <div className="flex items-start gap-3">
                <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                  {(r as any).fileKey ? <FileText className="h-4 w-4 text-primary" /> : <LinkIcon className="h-4 w-4 text-primary" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-foreground">{r.title}</p>
                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded uppercase tracking-wide ${
                      (r as any).fileKey ? "bg-blue-50 text-blue-600" : "bg-stone-100 text-stone-500"
                    }`}>
                      {(r as any).fileKey ? "File" : "Link"}
                    </span>
                  </div>
                  {r.description && <p className="text-xs text-muted-foreground mt-0.5">{r.description}</p>}
                  {r.url && (
                    <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline flex items-center gap-1 mt-1">
                      <ExternalLink className="h-3 w-3" /> {r.url.length > 60 ? r.url.slice(0, 60) + "..." : r.url}
                    </a>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(r)}>✏️</Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => deleteMutation.mutate({ id: r.id })}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        {(resources ?? []).length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <FileText className="h-10 w-10 mx-auto mb-3 opacity-20" />
            <p>No resources yet.</p>
          </div>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-card border-border">
          <DialogHeader><DialogTitle>{form.id ? "Edit Resource" : "Add Resource"}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">

            {/* Mode selector — only show when adding new */}
            {!form.id && (
              <div className="space-y-1.5">
                <Label>Mode</Label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMode("link")}
                    className={`flex items-center gap-2 px-4 py-3 rounded-xl border text-sm font-medium transition-all ${
                      mode === "link"
                        ? "border-stone-800 bg-stone-800 text-white"
                        : "border-border text-muted-foreground hover:border-stone-400"
                    }`}
                  >
                    <LinkIcon className="h-4 w-4" /> External Link
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("file")}
                    className={`flex items-center gap-2 px-4 py-3 rounded-xl border text-sm font-medium transition-all ${
                      mode === "file"
                        ? "border-stone-800 bg-stone-800 text-white"
                        : "border-border text-muted-foreground hover:border-stone-400"
                    }`}
                  >
                    <Upload className="h-4 w-4" /> File Upload
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Title *</Label>
              <Input value={form.title} onChange={(e) => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Exhibitor Kit" className="bg-input border-border" />
            </div>

            {mode === "link" ? (
              <div className="space-y-1.5">
                <Label>URL *</Label>
                <Input value={form.url} onChange={(e) => setForm(f => ({ ...f, url: e.target.value }))} placeholder="https://..." className="bg-input border-border" />
              </div>
            ) : (
              <div className="space-y-1.5">
                {form.id ? (
                  <div className="p-3 rounded-lg bg-stone-50 border border-stone-200 text-xs text-stone-500">
                    File already uploaded. To replace the file, delete this resource and re-upload.
                    {form.url && (
                      <a href={form.url} target="_blank" rel="noopener noreferrer" className="ml-1 text-primary hover:underline inline-flex items-center gap-1">
                        View current file <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ) : (
                  <>
                    <Label>File * <span className="text-muted-foreground font-normal">(max 16 MB)</span></Label>
                    <div className="border-2 border-dashed border-border rounded-xl p-6 text-center hover:border-stone-400 transition-colors cursor-pointer"
                      onClick={() => fileRef.current?.click()}>
                      <Upload className="h-7 w-7 mx-auto mb-2 text-muted-foreground/40" />
                      <p className="text-sm text-muted-foreground">Click to select a file</p>
                      <p className="text-xs text-muted-foreground/60 mt-1">PDF, DOC, images, etc.</p>
                      <input ref={fileRef} type="file" className="hidden" />
                    </div>
                  </>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea value={form.description} onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))} className="bg-input border-border min-h-[60px]" placeholder="Optional description visible to sponsors" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              disabled={!form.title.trim() || upsertMutation.isPending || uploadMutation.isPending || uploading}
              onClick={handleSave}
            >
              {(upsertMutation.isPending || uploadMutation.isPending || uploading)
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : mode === "file" && !form.id ? <><Upload className="h-4 w-4 mr-1.5" /> Upload</>
                : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
