import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
import { QRCodeSVG } from 'qrcode.react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const DashboardPage = () => {
  const [restaurant, setRestaurant] = useState(null);
  const [stats, setStats] = useState(null);
  const [staff, setStaff] = useState([]);
  const [newStaff, setNewStaff] = useState({ name: '', upi_id: '' });
  const [editingStaff, setEditingStaff] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const token = localStorage.getItem('token');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [restaurantRes, statsRes, staffRes] = await Promise.all([
        axios.get(`${API}/restaurant/me`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`${API}/dashboard/stats`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`${API}/staff`, { headers: { Authorization: `Bearer ${token}` } })
      ]);

      setRestaurant(restaurantRes.data);
      setStats(statsRes.data);
      setStaff(staffRes.data);
    } catch (error) {
      toast.error('Failed to load dashboard data');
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
      await axios.post(`${API}/staff`, newStaff, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Staff added successfully');
      setNewStaff({ name: '', upi_id: '' });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to add staff');
    }
  };

  const handleUpdateStaff = async (staffId, updates) => {
    try {
      await axios.put(`${API}/staff/${staffId}`, updates, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Staff updated');
      setEditingStaff(null);
      fetchData();
    } catch (error) {
      toast.error('Failed to update staff');
    }
  };

  const handleToggleActive = async (staffId, currentStatus) => {
    await handleUpdateStaff(staffId, { is_active: !currentStatus });
  };

  const handleBulkUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      await axios.post(`${API}/staff/bulk`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      });
      toast.success('Staff uploaded successfully');
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Upload failed');
    }
  };

  const downloadQR = () => {
    const svg = document.getElementById('qr-code');
    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();

    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      const pngFile = canvas.toDataURL('image/png');
      const downloadLink = document.createElement('a');
      downloadLink.download = `${restaurant.name}-QR.png`;
      downloadLink.href = pngFile;
      downloadLink.click();
    };

    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-xl">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200 px-8 py-4">
        <div className="flex items-center justify-between max-w-7xl mx-auto">
          <div>
            <h1 className="text-2xl font-bold text-emerald-700">TipDirect</h1>
            <p className="text-sm text-gray-600">{restaurant?.name}</p>
          </div>
          <Button onClick={handleLogout} variant="outline" className="rounded-full" data-testid="logout-button">
            Logout
          </Button>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto p-8">
        <Tabs defaultValue="overview" className="space-y-8">
          <TabsList className="bg-white border border-gray-200 rounded-full p-1">
            <TabsTrigger value="overview" className="rounded-full" data-testid="tab-overview">Overview</TabsTrigger>
            <TabsTrigger value="staff" className="rounded-full" data-testid="tab-staff">Staff Management</TabsTrigger>
            <TabsTrigger value="qr" className="rounded-full" data-testid="tab-qr">QR Code</TabsTrigger>
            <TabsTrigger value="feedback" className="rounded-full" data-testid="tab-feedback">Feedback</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" data-testid="overview-tab">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card className="rounded-xl shadow-sm">
                <CardHeader>
                  <CardTitle className="text-sm text-gray-600">Total Tips</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-4xl font-bold text-emerald-700" data-testid="tips-count">{stats?.tips_count || 0}</div>
                </CardContent>
              </Card>

              <Card className="rounded-xl shadow-sm">
                <CardHeader>
                  <CardTitle className="text-sm text-gray-600">Review Clicks</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-4xl font-bold text-amber-600" data-testid="review-clicks">
                    {stats?.review_clicks_used || 0} / {stats?.review_clicks_limit || 100}
                  </div>
                  {stats?.review_clicks_used >= 100 && (
                    <p className="text-sm text-red-600 mt-2" data-testid="review-limit-message">Review prompts paused. Upgrade to continue.</p>
                  )}
                </CardContent>
              </Card>

              <Card className="rounded-xl shadow-sm">
                <CardHeader>
                  <CardTitle className="text-sm text-gray-600">Active Staff</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-4xl font-bold text-gray-900" data-testid="active-staff-count">
                    {staff.filter(s => s.is_active).length}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="staff" data-testid="staff-tab">
            <Card className="rounded-xl shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Staff Management</CardTitle>
                <div>
                  <input
                    type="file"
                    id="bulk-upload"
                    accept=".xlsx,.xls"
                    onChange={handleBulkUpload}
                    className="hidden"
                    data-testid="bulk-upload-input"
                  />
                  <Button
                    onClick={() => document.getElementById('bulk-upload').click()}
                    variant="outline"
                    className="rounded-full"
                    data-testid="bulk-upload-button"
                  >
                    Upload Excel
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {restaurant?.tipping_mode === 'individual' ? (
                  <>
                    <form onSubmit={handleAddStaff} className="flex gap-4 mb-6" data-testid="add-staff-form">
                      <Input
                        placeholder="Staff Name"
                        data-testid="staff-name-input"
                        value={newStaff.name}
                        onChange={(e) => setNewStaff({ ...newStaff, name: e.target.value })}
                        required
                        className="rounded-lg"
                      />
                      <Input
                        placeholder="UPI ID"
                        data-testid="staff-upi-input"
                        value={newStaff.upi_id}
                        onChange={(e) => setNewStaff({ ...newStaff, upi_id: e.target.value })}
                        required
                        className="rounded-lg"
                      />
                      <Button type="submit" className="bg-emerald-700 hover:bg-emerald-800 text-white rounded-full" data-testid="add-staff-button">
                        Add
                      </Button>
                    </form>

                    <div className="space-y-3">
                      {staff.map((member) => (
                        <div key={member.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl" data-testid={`staff-item-${member.id}`}>
                          <div className="flex-1">
                            <div className="font-semibold">{member.name}</div>
                            <div className="text-sm text-gray-600">{member.upi_id}</div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`text-sm px-3 py-1 rounded-full ${member.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-600'}`} data-testid={`staff-status-${member.id}`}>
                              {member.is_active ? 'Active' : 'Inactive'}
                            </span>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleToggleActive(member.id, member.is_active)}
                              className="rounded-full"
                              data-testid={`toggle-staff-${member.id}`}
                            >
                              {member.is_active ? 'Deactivate' : 'Activate'}
                            </Button>
                          </div>
                        </div>
                      ))}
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
            <Card className="rounded-xl shadow-sm">
              <CardHeader>
                <CardTitle>Your QR Code</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col items-center">
                {restaurant?.qr_code ? (
                  <img src={restaurant.qr_code} alt="QR Code" className="w-64 h-64" data-testid="qr-code-image" />
                ) : (
                  <QRCodeSVG
                    id="qr-code"
                    value={`${BACKEND_URL}/tip/${restaurant?.id}`}
                    size={256}
                    level="H"
                    data-testid="qr-code"
                  />
                )}
                <p className="text-center text-gray-600 mt-4 mb-6">Guests scan this QR to tip your staff</p>
                <Button onClick={downloadQR} className="bg-emerald-700 hover:bg-emerald-800 text-white rounded-full" data-testid="download-qr-button">
                  Download QR Code
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="feedback" data-testid="feedback-tab">
            <Card className="rounded-xl shadow-sm">
              <CardHeader>
                <CardTitle>Guest Feedback</CardTitle>
              </CardHeader>
              <CardContent>
                {stats?.feedbacks && stats.feedbacks.length > 0 ? (
                  <div className="space-y-4">
                    {stats.feedbacks.map((feedback) => (
                      <div key={feedback.id} className="p-4 bg-gray-50 rounded-xl" data-testid={`feedback-${feedback.id}`}>
                        {feedback.rating && (
                          <div className="flex items-center gap-1 mb-2">
                            {[...Array(5)].map((_, i) => (
                              <svg key={i} className={`w-5 h-5 ${i < feedback.rating ? 'text-amber-500' : 'text-gray-300'}`} fill="currentColor" viewBox="0 0 20 20">
                                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                              </svg>
                            ))}
                          </div>
                        )}
                        {feedback.comment && <p className="text-gray-700">{feedback.comment}</p>}
                        <p className="text-xs text-gray-500 mt-2">{new Date(feedback.timestamp).toLocaleString()}</p>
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
