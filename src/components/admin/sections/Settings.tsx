'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Settings2, ShieldCheck, Loader2, DatabaseBackup, Info, ShieldOff } from 'lucide-react';
import { toast } from 'sonner';

export function AdminSettings() {
  const [retentionDays, setRetentionDays] = useState<string>('180');
  const [usage, setUsage] = useState<{ totalViewRecords: number; oldestViewRecord: string | null; totalActivityRecords: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [purging, setPurging] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/settings');
      if (res.ok) {
        const data = await res.json();
        setRetentionDays(String(data.settings.viewRetentionDays));
        setUsage(data.usage);
      }
    } catch { /* silent */ }
    setLoading(false);
  }, []);

  useEffect(() => { loadSettings(); }, [loadSettings]);

  const saveSettings = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ viewRetentionDays: Number(retentionDays) }),
      });
      if (res.ok) {
        toast.success('Settings saved');
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || 'Failed to save settings');
      }
    } catch {
      toast.error('Failed to save settings');
    }
    setSaving(false);
  };

  const purgeNow = async () => {
    setPurging(true);
    try {
      const res = await fetch('/api/admin/settings/purge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ days: Number(retentionDays) }),
      });
      if (res.ok) {
        const data = await res.json();
        toast.success(`Purged ${data.viewsDeleted} view record(s) older than ${data.retentionDays} days`);
        loadSettings();
      } else {
        toast.error('Failed to purge old records');
      }
    } catch {
      toast.error('Failed to purge old records');
    }
    setPurging(false);
  };

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Platform info */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2"><Info className="w-4 h-4" /> Platform</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-1">
          <p>Rental Connect admin panel — real-time data from the production database.</p>
          <p>All statistics, tables and actions across this dashboard read and write directly to the Rental Connect database. No sample or demo data is used.</p>
        </CardContent>
      </Card>

      {/* Privacy & retention */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-primary" /> Privacy &amp; Data Retention</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Property-view records help owners understand interest in their listings. Set how long these records are kept. Older records can be purged at any time below. Guests are tracked anonymously (session-level counts only, no personal data); registered tenants are associated with their account ID so they can see their own browsing history.
          </p>
          {loading ? (
            <div className="flex justify-center py-6"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
          ) : (
            <>
              <div className="flex items-center gap-3 flex-wrap">
                <label className="text-sm font-medium">Keep view records for</label>
                <Input
                  type="number" min={7} max={3650}
                  value={retentionDays}
                  onChange={e => setRetentionDays(e.target.value)}
                  className="w-[110px]"
                />
                <span className="text-sm text-muted-foreground">days</span>
                <Button onClick={saveSettings} disabled={saving} size="sm" className="bg-primary hover:bg-primary/90">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null} Save
                </Button>
              </div>

              <Separator />

              {usage && (
                <div className="flex flex-wrap gap-3 text-sm">
                  <Badge variant="outline">View records stored: {usage.totalViewRecords.toLocaleString('en-IN')}</Badge>
                  <Badge variant="outline">Activity events: {usage.totalActivityRecords.toLocaleString('en-IN')}</Badge>
                  {usage.oldestViewRecord && (
                    <Badge variant="outline">Oldest view record: {new Date(usage.oldestViewRecord).toLocaleDateString('en-IN')}</Badge>
                  )}
                </div>
              )}

              <div className="rounded-lg border p-3 flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-start gap-2">
                  <DatabaseBackup className="w-4 h-4 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">Purge old view records now</p>
                    <p className="text-xs text-muted-foreground">Deletes view records and their activity entries older than the retention window above. This cannot be undone.</p>
                  </div>
                </div>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" size="sm" disabled={purging}>
                      {purging ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <ShieldOff className="w-4 h-4 mr-1" />} Purge Now
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Purge Old View Records</AlertDialogTitle>
                      <AlertDialogDescription>
                        This permanently deletes all property-view records older than {retentionDays} days. The action is recorded in the activity log. Continue?
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={purgeNow} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Purge</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4 flex items-start gap-3">
          <Settings2 className="w-5 h-5 text-primary mt-0.5 shrink-0" />
          <p className="text-xs text-muted-foreground">
            Tip: all changes you make here are recorded in the Activity Log with your admin email, so platform configuration changes remain auditable.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
