import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const StaffItem = ({ member, onToggle }) => (
  <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl" data-testid={`staff-item-${member.id}`}>
    <div className="flex-1">
      <div className="font-semibold">{member.name}</div>
      <div className="text-sm text-gray-600">{member.upi_id}</div>
    </div>
    <div className="flex items-center gap-2">
      <span className={`text-sm px-3 py-1 rounded-full ${member.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-600'}`}>
        {member.is_active ? 'Active' : 'Inactive'}
      </span>
      <Button size="sm" variant="outline" onClick={() => onToggle(member.id, member.is_active)} className="rounded-full">
        {member.is_active ? 'Deactivate' : 'Activate'}
      </Button>
    </div>
  </div>
);

const DashboardPage = () => {
  const [restaurant, setRestaurant] = useState(null);
  const [stats, setStats] = useState(null);
  const [staff, setStaff] = useState([]);
  const [newStaff, setNewStaff] = useState({ name: '', upi_id: '' });
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const token = localStorage.getItem('token');

  useEffect(() => {
    loadData();
    // eslint-disable-next-line
  }, []);

  const loadData = async () => {
    try {
      const h = { Authorization: `Bearer ${token}` };
      const [r1, r2, r3] = await Promise.all([
        axios.get(`${API}/restaurant/me`, { headers: h }),
        axios.get(`${API}/dashboard/stats`, { headers: h }),
        axios.get(`${API}/staff`, { headers: h })
      ]);
      setRestaurant(r1.data);
      setStats(r2.data);
      setStaff(r3.data);
    } catch (e) {
      toast.error('Failed to load');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/auth');
  };

  const handleAddStaff = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API}/staff`, newStaff, { headers: { Authorization: `Bearer ${token}` } });
      toast.success('Staff added');
      setNewStaff({ name: '', upi_id: '' });
      loadData();
    } catch (e) {
      toast.error('Failed');
    }
  };

  const handleToggleStaff = async (id, active) => {
    try {
      await axios.put(`${API}/staff/${id}`, { is_active: !active }, { headers: { Authorization: `Bearer ${token}` } });
      toast.success('Updated');
      loadData();
    } catch (e) {
      toast.error('Failed');
    }
  };

  const handleBulkUpload = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const fd = new FormData();
    fd.append('file', f);
    try {
      await axios.post(`${API}/staff/bulk`, fd, { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' } });
      toast.success('Uploaded');
      loadData();
    } catch (e) {
      toast.error('Failed');
    }
  };

  const downloadQR = () => {
    if (restaurant?.qr_code) {
      const l = document.createElement('a');
      l.href = restaurant.qr_code;
      l.download = `${restaurant.name}-QR.png`;
      l.click();
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center"><div>Loading...</div></div>;

  const activeCount = staff.filter(s => s.is_active).length;

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b px-8 py-4">
        <div className="flex justify-between max-w-7xl mx-auto">
          <div>
            <h1 className="text-2xl font-bold text-emerald-700">TipDirect</h1>
            <p className="text-sm text-gray-600">{restaurant?.name}</p>
          </div>
          <Button onClick={handleLogout} variant="outline" className="rounded-full" data-testid="logout-button">Logout</Button>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto p-8">
        <Tabs defaultValue="overview" className="space-y-8">
          <TabsList className="bg-white border rounded-full p-1">
            <TabsTrigger value="overview" className="rounded-full" data-testid="tab-overview">Overview</TabsTrigger>
            <TabsTrigger value="staff" className="rounded-full" data-testid="tab-staff">Staff</TabsTrigger>
            <TabsTrigger value="qr" className="rounded-full" data-testid="tab-qr">QR Code</TabsTrigger>
            <TabsTrigger value="feedback" className="rounded-full" data-testid="tab-feedback">Feedback</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" data-testid="overview-tab">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card className="rounded-xl">
                <CardHeader><CardTitle className="text-sm text-gray-600">Total Tips</CardTitle></CardHeader>
                <CardContent><div className="text-4xl font-bold text-emerald-700" data-testid="tips-count">{stats?.tips_count || 0}</div></CardContent>
              </Card>
              <Card className="rounded-xl">
                <CardHeader><CardTitle className="text-sm text-gray-600">Review Clicks</CardTitle></CardHeader>
                <CardContent>
                  <div className="text-4xl font-bold text-amber-600" data-testid="review-clicks">{stats?.review_clicks_used || 0} / {stats?.review_clicks_limit || 100}</div>
                  {stats?.review_clicks_used >= 100 && <p className="text-sm text-red-600 mt-2" data-testid="review-limit-message">Review prompts paused. Upgrade to continue.</p>}
                </CardContent>
              </Card>
              <Card className="rounded-xl">
                <CardHeader><CardTitle className="text-sm text-gray-600">Active Staff</CardTitle></CardHeader>
                <CardContent><div className="text-4xl font-bold text-gray-900" data-testid="active-staff-count">{activeCount}</div></CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="staff" data-testid="staff-tab">
            <Card className="rounded-xl">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Staff Management</CardTitle>
                <div>
                  <input type="file" id="bulk-upload" accept=".xlsx,.xls" onChange={handleBulkUpload} className="hidden" data-testid="bulk-upload-input" />
                  <Button onClick={() => document.getElementById('bulk-upload').click()} variant="outline" className="rounded-full" data-testid="bulk-upload-button">Upload Excel</Button>
                </div>
              </CardHeader>
              <CardContent>
                {restaurant?.tipping_mode === 'individual' ? (
                  <>
                    <form onSubmit={handleAddStaff} className="flex gap-4 mb-6" data-testid="add-staff-form">
                      <Input placeholder="Staff Name" data-testid="staff-name-input" value={newStaff.name} onChange={(e) => setNewStaff({ ...newStaff, name: e.target.value })} required className="rounded-lg" />
                      <Input placeholder="UPI ID" data-testid="staff-upi-input" value={newStaff.upi_id} onChange={(e) => setNewStaff({ ...newStaff, upi_id: e.target.value })} required className="rounded-lg" />
                      <Button type="submit" className="bg-emerald-700 hover:bg-emerald-800 text-white rounded-full" data-testid="add-staff-button">Add</Button>
                    </form>
                    <div className="space-y-3">
                      {staff.map((m) => <StaffItem key={m.id} member={m} onToggle={handleToggleStaff} />)}
                    </div>
                  </>
                ) : (
                  <div className="text-center py-8 text-gray-600" data-testid="pooled-mode-message">
                    Staff management not needed for pooled tipping mode.
                    <div className="mt-2 text-sm">Pooled UPI: <span className="font-semibold">{restaurant?.pooled_upi}</span></div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="qr" data-testid="qr-tab">
            <Card className="rounded-xl">
              <CardHeader><CardTitle>Your QR Code</CardTitle></CardHeader>
              <CardContent className="flex flex-col items-center">
                {restaurant?.qr_code && <img src={restaurant.qr_code} alt="QR" className="w-64 h-64" data-testid="qr-code-image" />}
                <p className="text-center text-gray-600 mt-4 mb-6">Guests scan this QR to tip your staff</p>
                <Button onClick={downloadQR} className="bg-emerald-700 hover:bg-emerald-800 text-white rounded-full" data-testid="download-qr-button">Download QR Code</Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="feedback" data-testid="feedback-tab">
            <Card className="rounded-xl">
              <CardHeader><CardTitle>Guest Feedback</CardTitle></CardHeader>
              <CardContent>
                {stats?.feedbacks && stats.feedbacks.length > 0 ? (
                  <div className="space-y-4">
                    {stats.feedbacks.map((fb) => (
                      <div key={fb.id} className="p-4 bg-gray-50 rounded-xl">
                        {fb.rating > 0 && (
                          <div className="flex gap-1 mb-2">
                            <svg className={`w-5 h-5 ${1 <= fb.rating ? 'text-amber-500' : 'text-gray-300'}`} fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>
                            <svg className={`w-5 h-5 ${2 <= fb.rating ? 'text-amber-500' : 'text-gray-300'}`} fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>
                            <svg className={`w-5 h-5 ${3 <= fb.rating ? 'text-amber-500' : 'text-gray-300'}`} fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>
                            <svg className={`w-5 h-5 ${4 <= fb.rating ? 'text-amber-500' : 'text-gray-300'}`} fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>
                            <svg className={`w-5 h-5 ${5 <= fb.rating ? 'text-amber-500' : 'text-gray-300'}`} fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>
                          </div>
                        )}
                        {fb.comment && <p className="text-gray-700">{fb.comment}</p>}
                        <p className="text-xs text-gray-500 mt-2">{new Date(fb.timestamp).toLocaleString()}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-gray-500 py-8" data-testid="no-feedback-message">No feedback yet</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default DashboardPage;
