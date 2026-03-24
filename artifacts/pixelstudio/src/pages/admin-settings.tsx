import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Eye, EyeOff, KeyRound, Mail, User, ShieldCheck, AlertCircle, CheckCircle2, Pencil, X, Trash2, ImageOff } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { changePassword, updateProfile, deleteAllPhotos } from "@/lib/api";

export default function AdminSettings() {
  const { toast } = useToast();

  // ─── Profile ─────────────────────────────────────────────────────────────
  const [storedName,  setStoredName]  = useState(localStorage.getItem("user_name")  || "Admin");
  const storedEmail = localStorage.getItem("user_email") || "";

  const [editingName, setEditingName] = useState(false);
  const [nameInput,   setNameInput]   = useState("");
  const [savingName,  setSavingName]  = useState(false);

  const openNameEdit = () => { setNameInput(storedName); setEditingName(true); };
  const cancelNameEdit = () => setEditingName(false);

  const handleNameSave = async () => {
    const trimmed = nameInput.trim();
    if (!trimmed) {
      toast({ title: "Name required", description: "Please enter a display name.", variant: "destructive" });
      return;
    }
    setSavingName(true);
    try {
      await updateProfile(trimmed);
      localStorage.setItem("user_name", trimmed);
      setStoredName(trimmed);
      setEditingName(false);
      toast({ title: "Name updated", description: `Your display name is now "${trimmed}".` });
    } catch (err: unknown) {
      toast({ title: "Update failed", description: err instanceof Error ? err.message : "Could not update name.", variant: "destructive" });
    } finally {
      setSavingName(false);
    }
  };

  // ─── Change password ──────────────────────────────────────────────────────
  const [currentPw, setCurrentPw]     = useState("");
  const [newPw, setNewPw]             = useState("");
  const [confirmPw, setConfirmPw]     = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew]         = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [savingPw, setSavingPw]       = useState(false);
  const [pwMsg, setPwMsg]             = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handlePasswordSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (!currentPw.trim()) { setPwMsg({ type: "error", text: "Current password is required." }); return; }
    if (newPw.length < 6)  { setPwMsg({ type: "error", text: "New password must be at least 6 characters." }); return; }
    if (newPw !== confirmPw) { setPwMsg({ type: "error", text: "Passwords do not match." }); return; }
    if (newPw === currentPw) { setPwMsg({ type: "error", text: "New password must be different from the current one." }); return; }

    setSavingPw(true);
    try {
      await changePassword(currentPw, newPw);
      setCurrentPw(""); setNewPw(""); setConfirmPw("");
      setPwMsg({ type: "success", text: "Password changed successfully. Use the new password on your next login." });
      toast({ title: "Password updated", description: "Your new password is now active." });
    } catch (err: unknown) {
      setPwMsg({ type: "error", text: err instanceof Error ? err.message : "Failed to change password." });
    } finally {
      setSavingPw(false);
    }
  };

  // ─── Delete all photos ────────────────────────────────────────────────────
  const [deletingPhotos, setDeletingPhotos] = useState(false);

  const handleDeleteAllPhotos = async () => {
    setDeletingPhotos(true);
    try {
      const result = await deleteAllPhotos();
      toast({
        title: "Photos deleted",
        description: `${result.deletedCount} photo record(s) and ${result.filesRemoved} file(s) have been permanently removed.`,
      });
    } catch (err: unknown) {
      toast({ title: "Delete failed", description: err instanceof Error ? err.message : "Could not delete photos.", variant: "destructive" });
    } finally {
      setDeletingPhotos(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-2xl">
      <div>
        <h1 className="text-3xl font-display font-bold tracking-tight">Account Settings</h1>
        <p className="text-muted-foreground mt-1">Manage your admin profile, password, and studio data.</p>
      </div>

      {/* ── Profile Card ── */}
      <Card className="border-border/60 shadow-sm">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
              <User className="w-5 h-5" />
            </div>
            <div>
              <CardTitle className="text-lg font-semibold">Admin Profile</CardTitle>
              <CardDescription>Update your display name shown across the system.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4 mb-6">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-100 to-violet-100 text-primary flex items-center justify-center text-2xl font-bold border border-primary/10 shadow-sm">
              {storedName.charAt(0).toUpperCase() || "A"}
            </div>
            <div className="flex-1 min-w-0">
              {editingName ? (
                <div className="flex items-center gap-2">
                  <Input
                    value={nameInput}
                    onChange={e => setNameInput(e.target.value)}
                    className="h-9 text-sm max-w-xs"
                    placeholder="Your display name"
                    autoFocus
                    onKeyDown={e => { if (e.key === "Enter") handleNameSave(); if (e.key === "Escape") cancelNameEdit(); }}
                  />
                  <Button size="sm" onClick={handleNameSave} disabled={savingName} className="h-9 px-3">
                    {savingName ? "Saving…" : "Save"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={cancelNameEdit} disabled={savingName} className="h-9 px-2">
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-foreground text-lg truncate">{storedName}</p>
                  <button
                    onClick={openNameEdit}
                    className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
                    title="Edit display name"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>
              )}
              {storedEmail && (
                <p className="text-sm text-muted-foreground font-mono flex items-center gap-1.5 mt-1">
                  <Mail className="w-3.5 h-3.5" /> {storedEmail}
                </p>
              )}
            </div>
          </div>
          <div className="bg-slate-50 border border-border/50 rounded-xl p-4 text-sm text-muted-foreground flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <span>Your email address cannot be changed here. Contact a system administrator to update your login email.</span>
          </div>
        </CardContent>
      </Card>

      {/* ── Change Password Card ── */}
      <Card className="border-border/60 shadow-sm">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <CardTitle className="text-lg font-semibold">Change Password</CardTitle>
              <CardDescription>Update your admin login password. You must know your current password to change it.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordSave} className="space-y-5">
            <div className="space-y-2">
              <Label className="text-sm font-semibold">Current Password</Label>
              <div className="relative">
                <Input
                  type={showCurrent ? "text" : "password"}
                  placeholder="Your current password"
                  value={currentPw}
                  onChange={e => { setCurrentPw(e.target.value); setPwMsg(null); }}
                  className="h-11 pr-11"
                  required
                />
                <button type="button" onClick={() => setShowCurrent(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                  {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-semibold">New Password</Label>
                <div className="relative">
                  <Input
                    type={showNew ? "text" : "password"}
                    placeholder="Min 6 characters"
                    value={newPw}
                    onChange={e => { setNewPw(e.target.value); setPwMsg(null); }}
                    className="h-11 pr-11"
                    required
                  />
                  <button type="button" onClick={() => setShowNew(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-semibold">Confirm New Password</Label>
                <div className="relative">
                  <Input
                    type={showConfirm ? "text" : "password"}
                    placeholder="Repeat password"
                    value={confirmPw}
                    onChange={e => { setConfirmPw(e.target.value); setPwMsg(null); }}
                    className="h-11 pr-11"
                    required
                  />
                  <button type="button" onClick={() => setShowConfirm(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            {newPw && (
              <div className="flex gap-1.5 items-center">
                {[1, 2, 3, 4].map(i => (
                  <div key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${
                    newPw.length >= i * 3
                      ? i <= 1 ? "bg-rose-400" : i <= 2 ? "bg-amber-400" : i <= 3 ? "bg-blue-400" : "bg-emerald-500"
                      : "bg-slate-200"
                  }`} />
                ))}
                <span className="text-xs text-muted-foreground ml-1 shrink-0">
                  {newPw.length < 6 ? "Too short" : newPw.length < 9 ? "Fair" : newPw.length < 12 ? "Good" : "Strong"}
                </span>
              </div>
            )}

            {pwMsg && (
              <div className={`flex items-center gap-2.5 text-sm rounded-xl p-3.5 border ${pwMsg.type === "success" ? "text-emerald-700 bg-emerald-50 border-emerald-200" : "text-rose-600 bg-rose-50 border-rose-200"}`}>
                {pwMsg.type === "success" ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                {pwMsg.text}
              </div>
            )}

            <Button type="submit" disabled={savingPw} className="gap-2 bg-amber-500 hover:bg-amber-600 text-white shadow-sm">
              {savingPw
                ? <span className="flex items-center gap-2"><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Saving...</span>
                : <><KeyRound className="w-4 h-4" />Change Password</>
              }
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* ── Danger Zone: Delete All Photos ── */}
      <Card className="border-red-200 shadow-sm">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center">
              <ImageOff className="w-5 h-5" />
            </div>
            <div>
              <CardTitle className="text-lg font-semibold text-red-700">Delete All Uploaded Photos</CardTitle>
              <CardDescription>Permanently remove every photo file and record from the system.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700 flex items-start gap-2.5 mb-5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              This will permanently delete <strong>every uploaded photo</strong> across all clients — including the physical files stored on the server.
              Client gallery links will stop working. <strong>This cannot be undone.</strong>
            </span>
          </div>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                className="gap-2 border-red-300 text-red-600 hover:bg-red-50 hover:text-red-700"
                disabled={deletingPhotos}
              >
                <Trash2 className="w-4 h-4" />
                {deletingPhotos ? "Deleting…" : "Delete All Photos"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete all uploaded photos?</AlertDialogTitle>
                <AlertDialogDescription>
                  Every photo file across all client records will be permanently deleted from the server.
                  Gallery links will stop working. This action <strong>cannot be undone</strong>.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-red-600 hover:bg-red-700 text-white"
                  onClick={handleDeleteAllPhotos}
                >
                  Yes, Delete All Photos
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>

      {/* ── Security tip ── */}
      <Card className="border-border/60 shadow-sm bg-slate-50/50">
        <CardContent className="pt-6">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Security tip</p>
              <p className="text-sm text-muted-foreground mt-0.5">
                Use a strong, unique password that you do not use on other websites.
                Staff members have separate accounts — do not share your admin credentials with anyone.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
