import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function PlatformAdminDashboard() {
  const [restaurants, setRestaurants] = useState([]);
  const [insights, setInsights] = useState(null);
  const [restaurantInsights, setRestaurantInsights] = useState([]);
  const [modeChangeRequests, setModeChangeRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [filterNearLimit, setFilterNearLimit] = useState(false);
  const [newRestaurant, setNewRestaurant] = useState({
    name: '',
    category: 'casual',
    tipping_mode: 'individual',
    pooled_upi: '',
    google_review_link: ''
  });
  const navigate = useNavigate();
  const token = localStorage.getItem('platform_admin_token');

  useEffect(() => {
    if (!token) {
      navigate('/admin');
      return;
    }
    fetchData();
    // eslint-disable-next-line
  }, []);

  const fetchData = async () => {
    try {
      const [restaurantsRes, insightsRes, restaurantInsightsRes, modeChangeRes] = await Promise.all([
        axios.get(`${API}/platform-admin/restaurants`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`${API}/platform-admin/insights`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`${API}/platform-admin/restaurants/insights`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`${API}/platform-admin/mode-change-requests`, { headers: { Authorization: `Bearer ${token}` } })
      ]);
      setRestaurants(restaurantsRes.data);
      setInsights(insightsRes.data);
      setRestaurantInsights(restaurantInsightsRes.data);
      setModeChangeRequests(modeChangeRes.data);
    } catch (error) {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('platform_admin_token');
    localStorage.removeItem('is_platform_admin');
    navigate('/admin');
  };

  const handleCreateRestaurant = async () => {
    try {
      await axios.post(`${API}/platform-admin/restaurants`, newRestaurant, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Restaurant created');
      setShowCreateDialog(false);
      setNewRestaurant({ name: '', category: 'casual', tipping_mode: 'individual', pooled_upi: '', google_review_link: '' });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create');
    }
  };

  const handleUpdatePlan = async () => {
    try {
      await axios.put(`${API}/platform-admin/restaurants/${editingPlan.id}`, {
        plan_type: editingPlan.plan_type,
        review_click_limit: parseInt(editingPlan.review_click_limit),
        enforce_review_limit: editingPlan.enforce_review_limit
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Plan updated');
      setEditingPlan(null);
      fetchData();
    } catch (error) {
      toast.error('Update failed');
    }
  };

  const handleToggleActive = async (restaurantId, currentStatus) => {
    try {
      await axios.put(`${API}/platform-admin/restaurants/${restaurantId}`, { is_active: !currentStatus }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Updated');
      fetchData();
    } catch (error) {
      toast.error('Failed');
    }
  };

  const handleModeChangeRequest = async (requestId, action) => {
    try {
      await axios.put(`${API}/platform-admin/mode-change-requests/${requestId}?action=${action}`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success(`Request ${action}d`);
      fetchData();
    } catch (error) {
      toast.error('Failed to process request');
    }
  };

  const handleCheckInactivity = async () => {
    try {
      const res = await axios.get(`${API}/platform-admin/check-inactivity`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const { reminders_sent, deactivated } = res.data;
      if (reminders_sent.length === 0 && deactivated.length === 0) {
        toast.success('All restaurants are active!');
      } else {
        toast.success(`Reminders: ${reminders_sent.length}, Deactivated: ${deactivated.length}`);
      }
      fetchData();
    } catch (error) {
      toast.error('Failed to check inactivity');
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const filteredInsights = filterNearLimit 
    ? restaurantInsights.filter(r => r.usage_percentage >= 80)
    : restaurantInsights;

  if (loading) return <div className="min-h-screen flex items-center justify-center"><div>Loading...</div></div>;

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b px-8 py-4">
        <div className="flex items-center justify-between max-w-7xl mx-auto">
          <div>
            <h1 className="text-2xl font-bold text-amber-600">Platform Admin</h1>
            <p className="text-sm text-gray-600">TipDirect Management Console</p>
          </div>
          <Button onClick={handleLogout} variant="outline" className="rounded-full" data-testid="admin-logout">Logout</Button>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto p-8">
        <Tabs defaultValue="insights" className="space-y-6">
          <TabsList className="bg-white border rounded-full p-1">
            <TabsTrigger value="insights" className="rounded-full" data-testid="tab-insights">Insights</TabsTrigger>
            <TabsTrigger value="restaurants" className="rounded-full" data-testid="tab-restaurants">Restaurants</TabsTrigger>
            <TabsTrigger value="requests" className="rounded-full relative" data-testid="tab-requests">
              Requests
              {modeChangeRequests.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                  {modeChangeRequests.length}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="insights">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
              <Card className="rounded-xl bg-gradient-to-br from-amber-500 to-amber-600 text-white">
                <CardHeader><CardTitle className="text-sm font-medium opacity-90">Total Tips</CardTitle></CardHeader>
                <CardContent><div className="text-3xl font-bold" data-testid="global-tips">{insights?.total_tips_count || 0}</div></CardContent>
              </Card>
              <Card className="rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 text-white">
                <CardHeader><CardTitle className="text-sm font-medium opacity-90">Review Clicks</CardTitle></CardHeader>
                <CardContent><div className="text-3xl font-bold" data-testid="global-review-clicks">{insights?.total_review_clicks || 0}</div></CardContent>
              </Card>
              <Card className="rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 text-white">
                <CardHeader><CardTitle className="text-sm font-medium opacity-90">Active Restaurants</CardTitle></CardHeader>
                <CardContent><div className="text-3xl font-bold" data-testid="global-active-restaurants">{insights?.active_restaurants || 0}</div></CardContent>
              </Card>
              <Card className="rounded-xl bg-gradient-to-br from-purple-500 to-purple-600 text-white">
                <CardHeader><CardTitle className="text-sm font-medium opacity-90">Total Restaurants</CardTitle></CardHeader>
                <CardContent><div className="text-3xl font-bold" data-testid="global-total-restaurants">{insights?.total_restaurants || 0}</div></CardContent>
              </Card>
            </div>

            <div className="flex justify-between items-center mb-4">
              <div>
                <h2 className="text-2xl font-bold">Restaurant Insights</h2>
                <p className="text-sm text-gray-600">Detailed usage per restaurant</p>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={filterNearLimit} onCheckedChange={setFilterNearLimit} data-testid="filter-near-limit" />
                <Label>Show only >80% usage</Label>
              </div>
            </div>

            <div className="space-y-3">
              {filteredInsights.map((r) => (
                <Card key={r.id} className="rounded-xl" data-testid={`insight-${r.id}`}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="font-bold text-lg">{r.name}</h3>
                          <span className="text-xs px-2 py-1 rounded-full bg-gray-100 text-gray-700 capitalize">{r.plan_type}</span>
                          {r.usage_percentage >= 80 && (
                            <span className={`text-xs px-2 py-1 rounded-full ${r.usage_percentage >= 100 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                              {r.usage_percentage >= 100 ? 'Limit Reached' : 'Near Limit'}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-4 gap-4 text-sm">
                          <div><span className="text-gray-600">Tips:</span> <span className="font-semibold">{r.tips_count}</span></div>
                          <div><span className="text-gray-600">Staff:</span> <span className="font-semibold">{r.active_staff_count}</span></div>
                          <div><span className="text-gray-600">Review Usage:</span> <span className="font-semibold">{r.review_clicks_used}/{r.review_click_limit}</span></div>
                          <div><span className="text-gray-600">Usage:</span> <span className={`font-semibold ${r.usage_percentage >= 100 ? 'text-red-600' : r.usage_percentage >= 80 ? 'text-amber-600' : 'text-emerald-600'}`}>{r.usage_percentage}%</span></div>
                        </div>
                        <div className="mt-2 w-full bg-gray-200 rounded-full h-2">
                          <div className={`h-2 rounded-full ${r.usage_percentage >= 100 ? 'bg-red-600' : r.usage_percentage >= 80 ? 'bg-amber-500' : 'bg-emerald-600'}`} style={{ width: `${Math.min(r.usage_percentage, 100)}%` }}></div>
                        </div>
                      </div>
                      <Button size="sm" onClick={() => setEditingPlan({
                        id: r.id,
                        name: r.name,
                        plan_type: r.plan_type,
                        review_click_limit: r.review_click_limit,
                        enforce_review_limit: r.enforce_review_limit
                      })} className="ml-4 bg-amber-600 hover:bg-amber-700 rounded-full" data-testid={`edit-plan-${r.id}`}>Edit Plan</Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="restaurants">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold">All Restaurants</h2>
              <div className="flex gap-3">
                <Button onClick={handleCheckInactivity} variant="outline" className="rounded-full" data-testid="check-inactivity">
                  Check Inactivity
                </Button>
                <Button onClick={() => setShowCreateDialog(true)} className="bg-amber-600 hover:bg-amber-700 rounded-full" data-testid="create-restaurant">+ Create Restaurant</Button>
              </div>
            </div>

            <p className="text-sm text-gray-600 mb-4">Sorted by registration date (newest first)</p>

            <div className="grid gap-4">
              {restaurants.map((r) => (
                <Card key={r.id} className="rounded-xl" data-testid={`restaurant-${r.id}`}>
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-bold">{r.name}</h3>
                          <span className={`text-xs px-2 py-1 rounded-full ${r.is_active !== false ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>{r.is_active !== false ? 'Active' : 'Inactive'}</span>
                          {r.mode_change_used && (
                            <span className="text-xs px-2 py-1 rounded-full bg-purple-100 text-purple-700">Mode Changed</span>
                          )}
                        </div>
                        <div className="grid grid-cols-6 gap-3 text-sm mt-2">
                          <div><span className="text-gray-600">Joined:</span> <span className="font-semibold">{formatDate(r.created_at)}</span></div>
                          <div><span className="text-gray-600">Category:</span> <span className="font-semibold capitalize">{r.category}</span></div>
                          <div><span className="text-gray-600">Mode:</span> <span className="font-semibold capitalize">{r.tipping_mode}</span></div>
                          <div><span className="text-gray-600">Tips:</span> <span className="font-semibold">{r.tips_count || 0}</span></div>
                          <div><span className="text-gray-600">Reviews:</span> <span className="font-semibold">{r.review_clicks_used || 0}/{r.review_click_limit || 100}</span></div>
                          <div><span className="text-gray-600">Staff:</span> <span className="font-semibold">{r.active_staff_count || 0}</span></div>
                        </div>
                        {r.last_tip_date && (
                          <p className="text-xs text-gray-500 mt-2">Last tip: {formatDate(r.last_tip_date)}</p>
                        )}
                      </div>
                      <Button size="sm" variant="outline" onClick={() => handleToggleActive(r.id, r.is_active !== false)} className="rounded-full" data-testid={`toggle-${r.id}`}>
                        {r.is_active !== false ? 'Deactivate' : 'Activate'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="requests">
            <div className="mb-6">
              <h2 className="text-2xl font-bold">Mode Change Requests</h2>
              <p className="text-sm text-gray-600">Restaurants requesting to change their tipping mode</p>
            </div>

            {modeChangeRequests.length === 0 ? (
              <Card className="rounded-xl">
                <CardContent className="p-8 text-center">
                  <p className="text-gray-500">No pending requests</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {modeChangeRequests.map((req) => (
                  <Card key={req.id} className="rounded-xl" data-testid={`request-${req.id}`}>
                    <CardContent className="p-4">
                      <div className="flex justify-between items-center">
                        <div>
                          <h3 className="font-bold text-lg">{req.restaurant_name}</h3>
                          <div className="flex items-center gap-4 mt-2 text-sm">
                            <span className="px-3 py-1 bg-gray-100 rounded-full capitalize">{req.current_mode}</span>
                            <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                            </svg>
                            <span className="px-3 py-1 bg-amber-100 text-amber-800 rounded-full capitalize">{req.requested_mode}</span>
                          </div>
                          <p className="text-xs text-gray-500 mt-2">Requested: {formatDate(req.created_at)}</p>
                        </div>
                        <div className="flex gap-2">
                          <Button 
                            size="sm" 
                            variant="outline" 
                            onClick={() => handleModeChangeRequest(req.id, 'reject')}
                            className="rounded-full text-red-600 border-red-200 hover:bg-red-50"
                            data-testid={`reject-${req.id}`}
                          >
                            Reject
                          </Button>
                          <Button 
                            size="sm" 
                            onClick={() => handleModeChangeRequest(req.id, 'approve')}
                            className="rounded-full bg-emerald-600 hover:bg-emerald-700"
                            data-testid={`approve-${req.id}`}
                          >
                            Approve
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>

        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle>Create New Restaurant</DialogTitle></DialogHeader>
            <div className="space-y-4 py-4">
              <div><Label>Name</Label><Input value={newRestaurant.name} onChange={(e) => setNewRestaurant({ ...newRestaurant, name: e.target.value })} className="mt-1" data-testid="new-name" /></div>
              <div><Label>Category</Label><Select value={newRestaurant.category} onValueChange={(val) => setNewRestaurant({ ...newRestaurant, category: val })}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="casual">Casual</SelectItem><SelectItem value="midrange">Mid-range</SelectItem><SelectItem value="premium">Premium</SelectItem></SelectContent></Select></div>
              <div><Label>Tipping Mode</Label><Select value={newRestaurant.tipping_mode} onValueChange={(val) => setNewRestaurant({ ...newRestaurant, tipping_mode: val })}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="individual">Individual</SelectItem><SelectItem value="pooled">Pooled</SelectItem></SelectContent></Select></div>
              {newRestaurant.tipping_mode === 'pooled' && <div><Label>Pooled UPI</Label><Input value={newRestaurant.pooled_upi} onChange={(e) => setNewRestaurant({ ...newRestaurant, pooled_upi: e.target.value })} className="mt-1" data-testid="new-upi" /></div>}
              <div><Label>Google Review Link</Label><Input value={newRestaurant.google_review_link} onChange={(e) => setNewRestaurant({ ...newRestaurant, google_review_link: e.target.value })} className="mt-1" data-testid="new-review" /></div>
              <Button onClick={handleCreateRestaurant} className="w-full bg-amber-600 hover:bg-amber-700 rounded-full" data-testid="submit-create">Create</Button>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={!!editingPlan} onOpenChange={() => setEditingPlan(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle>Edit Plan: {editingPlan?.name}</DialogTitle></DialogHeader>
            {editingPlan && (
              <div className="space-y-4 py-4">
                <div><Label>Plan Type</Label><Select value={editingPlan.plan_type} onValueChange={(val) => setEditingPlan({ ...editingPlan, plan_type: val })}><SelectTrigger className="mt-1" data-testid="edit-plan-type"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="freemium">Freemium</SelectItem><SelectItem value="paid">Paid</SelectItem><SelectItem value="pilot">Pilot</SelectItem></SelectContent></Select></div>
                <div><Label>Review Click Limit</Label><Input type="number" value={editingPlan.review_click_limit} onChange={(e) => setEditingPlan({ ...editingPlan, review_click_limit: e.target.value })} className="mt-1" data-testid="edit-limit" /></div>
                <div className="flex items-center gap-2"><Switch checked={editingPlan.enforce_review_limit} onCheckedChange={(val) => setEditingPlan({ ...editingPlan, enforce_review_limit: val })} data-testid="edit-enforce" /><Label>Enforce Review Limit</Label></div>
                <Button onClick={handleUpdatePlan} className="w-full bg-amber-600 hover:bg-amber-700 rounded-full" data-testid="submit-plan">Update Plan</Button>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

export default PlatformAdminDashboard;
