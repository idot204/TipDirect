import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function PlatformAdminDashboard() {
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingRestaurant, setEditingRestaurant] = useState(null);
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
    fetchRestaurants();
    // eslint-disable-next-line
  }, []);

  const fetchRestaurants = async () => {
    try {
      const response = await axios.get(`${API}/platform-admin/restaurants`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setRestaurants(response.data);
    } catch (error) {
      toast.error('Failed to load restaurants');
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
      toast.success('Restaurant created successfully');
      setShowCreateDialog(false);
      setNewRestaurant({
        name: '',
        category: 'casual',
        tipping_mode: 'individual',
        pooled_upi: '',
        google_review_link: ''
      });
      fetchRestaurants();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create restaurant');
    }
  };

  const handleUpdateRestaurant = async (restaurantId, updates) => {
    try {
      await axios.put(`${API}/platform-admin/restaurants/${restaurantId}`, updates, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Restaurant updated');
      setEditingRestaurant(null);
      fetchRestaurants();
    } catch (error) {
      toast.error('Update failed');
    }
  };

  const handleToggleActive = async (restaurantId, currentStatus) => {
    await handleUpdateRestaurant(restaurantId, { is_active: !currentStatus });
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center"><div>Loading...</div></div>;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200 px-8 py-4">
        <div className="flex items-center justify-between max-w-7xl mx-auto">
          <div>
            <h1 className="text-2xl font-bold text-amber-600">Platform Admin</h1>
            <p className="text-sm text-gray-600">TipDirect Management Console</p>
          </div>
          <Button onClick={handleLogout} variant="outline" className="rounded-full" data-testid="admin-logout-button">
            Logout
          </Button>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto p-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h2 className="text-3xl font-bold text-gray-900">All Restaurants</h2>
            <p className="text-gray-600 mt-1">{restaurants.length} restaurant(s) registered</p>
          </div>
          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger asChild>
              <Button className="bg-amber-600 hover:bg-amber-700 text-white rounded-full" data-testid="create-restaurant-button">
                + Create Restaurant
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Create New Restaurant</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div>
                  <Label>Restaurant Name</Label>
                  <Input
                    value={newRestaurant.name}
                    onChange={(e) => setNewRestaurant({ ...newRestaurant, name: e.target.value })}
                    placeholder="Enter name"
                    className="rounded-lg mt-1"
                    data-testid="new-restaurant-name"
                  />
                </div>
                <div>
                  <Label>Category</Label>
                  <Select value={newRestaurant.category} onValueChange={(val) => setNewRestaurant({ ...newRestaurant, category: val })}>
                    <SelectTrigger className="rounded-lg mt-1" data-testid="new-restaurant-category">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="casual">Casual</SelectItem>
                      <SelectItem value="midrange">Mid-range</SelectItem>
                      <SelectItem value="premium">Premium</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Tipping Mode</Label>
                  <Select value={newRestaurant.tipping_mode} onValueChange={(val) => setNewRestaurant({ ...newRestaurant, tipping_mode: val })}>
                    <SelectTrigger className="rounded-lg mt-1" data-testid="new-restaurant-mode">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="individual">Individual</SelectItem>
                      <SelectItem value="pooled">Pooled</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {newRestaurant.tipping_mode === 'pooled' && (
                  <div>
                    <Label>Pooled UPI ID</Label>
                    <Input
                      value={newRestaurant.pooled_upi}
                      onChange={(e) => setNewRestaurant({ ...newRestaurant, pooled_upi: e.target.value })}
                      placeholder="restaurant@upi"
                      className="rounded-lg mt-1"
                      data-testid="new-restaurant-upi"
                    />
                  </div>
                )}
                <div>
                  <Label>Google Review Link (Optional)</Label>
                  <Input
                    value={newRestaurant.google_review_link}
                    onChange={(e) => setNewRestaurant({ ...newRestaurant, google_review_link: e.target.value })}
                    placeholder="https://g.page/r/..."
                    className="rounded-lg mt-1"
                    data-testid="new-restaurant-review"
                  />
                </div>
                <Button onClick={handleCreateRestaurant} className="w-full bg-amber-600 hover:bg-amber-700 text-white rounded-full" data-testid="submit-create-restaurant">
                  Create Restaurant
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {restaurants.map((restaurant) => (
            <Card key={restaurant.id} className="rounded-xl" data-testid={`restaurant-card-${restaurant.id}`}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-xl font-bold text-gray-900">{restaurant.name}</h3>
                      <span className={`text-xs px-3 py-1 rounded-full ${restaurant.is_active !== false ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                        {restaurant.is_active !== false ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                      <div>
                        <p className="text-xs text-gray-500">Category</p>
                        <p className="text-sm font-semibold capitalize">{restaurant.category}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Tipping Mode</p>
                        <p className="text-sm font-semibold capitalize">{restaurant.tipping_mode}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Total Tips</p>
                        <p className="text-sm font-semibold">{restaurant.tips_count || 0}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Review Clicks</p>
                        <p className="text-sm font-semibold">{restaurant.review_clicks_used || 0} / 100</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Active Staff</p>
                        <p className="text-sm font-semibold">{restaurant.active_staff_count || 0}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Created</p>
                        <p className="text-sm font-semibold">{new Date(restaurant.created_at).toLocaleDateString()}</p>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleToggleActive(restaurant.id, restaurant.is_active !== false)}
                      className="rounded-full"
                      data-testid={`toggle-restaurant-${restaurant.id}`}
                    >
                      {restaurant.is_active !== false ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {restaurants.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500">No restaurants yet. Create one to get started.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default PlatformAdminDashboard;
