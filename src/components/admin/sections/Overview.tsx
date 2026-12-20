'use client';

import { Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { formatRent, timeAgo } from '@/lib/utils';
import {
  Users, Building2, Home, Check, Eye, MessageSquare, Mail, Bell,
  AlertCircle, BarChart3, LogIn, Clock, UserCheck, UserX,
} from 'lucide-react';
import { QueryStatusBadge, ActivityIcon, activityDescription, RoleBadge, type AdminSection } from '../helpers';

interface OverviewData {
  stats: Record<string, number>;
  recentQueries: any[];
  recentProperties: any[];
  mostViewedProperties: any[];
  recentActivity: any[];
  recentUsers: any[];
}

export function AdminOverview({ data, onNavigate }: { data: OverviewData | null; onNavigate: (s: AdminSection) => void }) {
  if (!data) {
    return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-muted-foreground" /></div>;
  }

  const { stats, recentQueries, recentProperties, mostViewedProperties, recentActivity, recentUsers } = data;

  const summaryCards = [
    { label: 'Total Users', value: stats.totalUsers, icon: Users, color: 'text-blue-600', bg: 'bg-blue-500/10' },
    { label: 'Tenants', value: stats.totalSeekers, icon: Users, color: 'text-cyan-600', bg: 'bg-cyan-500/10' },
    { label: 'Property Owners', value: stats.totalOwners, icon: Building2, color: 'text-primary', bg: 'bg-primary/10' },
    { label: 'Total Properties', value: stats.totalProperties, icon: Home, color: 'text-emerald-600', bg: 'bg-emerald-500/10' },
    { label: 'Available Properties', value: stats.activeProperties, icon: Check, color: 'text-green-600', bg: 'bg-green-500/10' },
    { label: 'Rented Properties', value: stats.rentedProperties, icon: Home, color: 'text-slate-600', bg: 'bg-slate-500/10' },
    { label: 'Total Enquiries', value: stats.totalContactQueries, icon: MessageSquare, color: 'text-purple-600', bg: 'bg-purple-500/10' },
    { label: 'Total Property Views', value: stats.totalPropertyViews, icon: Eye, color: 'text-orange-600', bg: 'bg-orange-500/10' },
    { label: 'Tenant Logins', value: stats.tenantLogins, icon: LogIn, color: 'text-indigo-600', bg: 'bg-indigo-500/10' },
    { label: 'Owner Logins', value: stats.ownerLogins, icon: LogIn, color: 'text-teal-600', bg: 'bg-teal-500/10' },
    ...(stats.unreadQueries > 0 ? [{ label: 'Unread Messages', value: stats.unreadQueries, icon: Mail, color: 'text-red-600', bg: 'bg-red-500/10' }] : []),
    ...(stats.pendingProperties > 0 ? [{ label: 'Pending Listings', value: stats.pendingProperties, icon: Clock, color: 'text-amber-600', bg: 'bg-amber-500/10' }] : []),
    ...(stats.rejectedProperties > 0 ? [{ label: 'Rejected Listings', value: stats.rejectedProperties, icon: AlertCircle, color: 'text-rose-600', bg: 'bg-rose-500/10' }] : []),
    ...(stats.deactivatedUsers > 0 ? [{ label: 'Deactivated Users', value: stats.deactivatedUsers, icon: UserX, color: 'text-red-600', bg: 'bg-red-500/10' }] : []),
    { label: 'Activity Events', value: stats.totalActivityEvents, icon: BarChart3, color: 'text-teal-600', bg: 'bg-teal-500/10' },
  ];

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {summaryCards.map((s) => (
          <Card key={s.label}>
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`w-10 h-10 rounded-lg ${s.bg} flex items-center justify-center shrink-0`}>
                <s.icon className={`w-5 h-5 ${s.color}`} />
              </div>
              <div className="min-w-0">
                <p className="text-xl font-bold">{s.value?.toLocaleString('en-IN')}</p>
                <p className="text-xs text-muted-foreground truncate">{s.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Contact Queries */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-base">Recent Enquiries</CardTitle>
          <Button variant="ghost" size="sm" className="text-primary" onClick={() => onNavigate('messages')}>View All</Button>
        </CardHeader>
        <CardContent>
          {recentQueries?.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentQueries.map((q: any) => (
                    <TableRow key={q.id}>
                      <TableCell className="font-medium text-sm">{q.name}</TableCell>
                      <TableCell className="text-sm max-w-[220px] truncate">{q.subject}</TableCell>
                      <TableCell className="text-sm text-muted-foreground whitespace-nowrap">{timeAgo(q.createdAt)}</TableCell>
                      <TableCell><QueryStatusBadge status={q.status} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground py-6 text-center">No enquiries yet</p>
          )}
        </CardContent>
      </Card>

      {/* Recent User Registrations */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-base">Recent Registrations</CardTitle>
          <Button variant="ghost" size="sm" className="text-primary" onClick={() => onNavigate('users')}>View All</Button>
        </CardHeader>
        <CardContent>
          {recentUsers?.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Joined</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentUsers.map((u: any) => (
                    <TableRow key={u.id}>
                      <TableCell className="font-medium text-sm">{u.name}</TableCell>
                      <TableCell className="text-sm">{u.email}</TableCell>
                      <TableCell><RoleBadge role={u.role} /></TableCell>
                      <TableCell className="text-sm text-muted-foreground whitespace-nowrap">{timeAgo(u.createdAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground py-6 text-center">No users yet</p>
          )}
        </CardContent>
      </Card>

      {/* Recently Added Properties */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-base">Recently Added Properties</CardTitle>
          <Button variant="ghost" size="sm" className="text-primary" onClick={() => onNavigate('properties')}>View All</Button>
        </CardHeader>
        <CardContent>
          {recentProperties?.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Owner</TableHead>
                    <TableHead>City</TableHead>
                    <TableHead>Rent</TableHead>
                    <TableHead>Availability</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentProperties.map((p: any) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium text-sm max-w-[200px] truncate">{p.title}</TableCell>
                      <TableCell className="text-sm">{p.ownerName}</TableCell>
                      <TableCell className="text-sm">{p.city}</TableCell>
                      <TableCell className="text-sm font-semibold">₹{formatRent(p.rent)}</TableCell>
                      <TableCell>
                        <Badge variant={p.status === 'available' ? 'default' : 'secondary'} className="text-xs capitalize">
                          {p.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground py-6 text-center">No properties yet</p>
          )}
        </CardContent>
      </Card>

      {/* Most Viewed Properties */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-base">Most Viewed Properties</CardTitle>
          <Button variant="ghost" size="sm" className="text-primary" onClick={() => onNavigate('views')}>Details</Button>
        </CardHeader>
        <CardContent>
          {mostViewedProperties?.length > 0 ? (
            <ul className="space-y-3">
              {mostViewedProperties.map((p: any, i: number) => (
                <li key={p.id} className="flex items-center justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0">{i + 1}</span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium line-clamp-1">{p.title}</p>
                      <p className="text-xs text-muted-foreground">{p.city}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 text-sm text-muted-foreground shrink-0">
                    <Eye className="w-3.5 h-3.5" />
                    {p.views}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground py-6 text-center">No view data yet</p>
          )}
        </CardContent>
      </Card>

      {/* Recent Activity Feed */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-base">Recent User Activity</CardTitle>
          <Button variant="ghost" size="sm" className="text-primary" onClick={() => onNavigate('activity')}>View All</Button>
        </CardHeader>
        <CardContent>
          {recentActivity?.length > 0 ? (
            <ul className="space-y-3">
              {recentActivity.map((ev: any) => (
                <li key={ev.id} className="flex items-start gap-3">
                  <div className="mt-0.5 shrink-0"><ActivityIcon type={ev.type} /></div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm line-clamp-2">{activityDescription(ev)}</p>
                    <p className="text-xs text-muted-foreground">{timeAgo(ev.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground py-6 text-center">No activity yet</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
