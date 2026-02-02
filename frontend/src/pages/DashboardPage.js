import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import StaffList from '@/components/StaffList';
import FeedbackList from '@/components/FeedbackList';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function DashboardPage() {
  const [restaurant, setRestaurant] = useState(null);
  const [stats, setStats] = useState(null);
  const [staff, setStaff] = useState([]);
  const [newStaff, setNewStaff] = useState({ name: '', upi_id: '' });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [modeChangeRequest, setModeChangeRequest] = useState(null);
  const [showModeChangeDialog, setShowModeChangeDialog] = useState(false);
  const printRef = useRef(null);
  const navigate = useNavigate();
  const token = localStorage.getItem('token');

  useEffect(() => {
    loadData();
    // eslint-disable-next-line
  }, []);

  async function loadData() {
    try {
      const h = { Authorization: `Bearer ${token}` };
      const responses = await Promise.all([
        axios.get(`${API}/restaurant/me`, { headers: h }),
        axios.get(`${API}/dashboard/stats`, { headers: h }),
        axios.get(`${API}/staff`, { headers: h }),
        axios.get(`${API}/restaurant/mode-change-request`, { headers: h })
      ]);
      setRestaurant(responses[0].data);
      setStats(responses[1].data);
      setStaff(responses[2].data);
      setModeChangeRequest(responses[3].data);
    } catch (e) {
      toast.error('Failed to load');
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    localStorage.clear();
    navigate('/auth');
  }

  async function handleAddStaff(e) {
    e.preventDefault();
    try {
      await axios.post(`${API}/staff`, newStaff, { headers: { Authorization: `Bearer ${token}` } });
      toast.success('Staff added');
      setNewStaff({ name: '', upi_id: '' });
      loadData();
    } catch (e) {
      toast.error('Failed');
    }
  }

  async function handleToggleStaff(id, active) {
    try {
      await axios.put(`${API}/staff/${id}`, { is_active: !active }, { headers: { Authorization: `Bearer ${token}` } });
      toast.success('Updated');
      loadData();
    } catch (e) {
      toast.error('Failed');
    }
  }

  async function handleBulkUpload(e) {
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
  }

  function downloadQR() {
    if (restaurant?.qr_code) {
      const l = document.createElement('a');
      l.href = restaurant.qr_code;
      l.download = `${restaurant.name}-QR.png`;
      l.click();
    }
  }

  function printQR() {
    const printContent = `
      <html>
        <head>
          <title>Print QR Code - ${restaurant?.name}</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              min-height: 100vh;
              margin: 0;
              padding: 20px;
            }
            .container {
              text-align: center;
              max-width: 400px;
            }
            h1 {
              color: #047857;
              margin-bottom: 10px;
            }
            .qr-image {
              width: 300px;
              height: 300px;
              margin: 20px 0;
            }
            .tip-link {
              font-size: 18px;
              font-weight: bold;
              color: #047857;
              padding: 15px 20px;
              background-color: #d1fae5;
              border-radius: 10px;
              margin-top: 15px;
            }
            .tagline {
              color: #666;
              margin-top: 10px;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <h1>${restaurant?.name}</h1>
            <p class="tagline">Scan to tip our amazing staff!</p>
            <img src="${restaurant?.qr_code}" class="qr-image" alt="QR Code" />
            <div class="tip-link">${restaurant?.tip_link || ''}</div>
            <p style="margin-top: 20px; color: #888; font-size: 14px;">Powered by TipDirect</p>
          </div>
        </body>
      </html>
    `;
    
    const printWindow = window.open('', '_blank');
    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  }

  async function requestModeChange() {
    const newMode = restaurant?.tipping_mode === 'pooled' ? 'individual' : 'pooled';
    try {
      await axios.post(`${API}/restaurant/mode-change-request`, 
        { requested_mode: newMode },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success('Mode change request submitted! Awaiting admin approval.');
      setShowModeChangeDialog(false);
      loadData();
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Failed to submit request');
    }
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center"><div>Loading...</div></div>;

  const activeStaffCount = staff.filter(s => s.is_active).length;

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
        <div className="bg-white border rounded-full p-1 mb-8 inline-flex">
          <button onClick={() => setActiveTab('overview')} className={`px-6 py-2 rounded-full ${activeTab === 'overview' ? 'bg-gray-100' : ''}`} data-testid="tab-overview">Overview</button>
          <button onClick={() => setActiveTab('staff')} className={`px-6 py-2 rounded-full ${activeTab === 'staff' ? 'bg-gray-100' : ''}`} data-testid="tab-staff">Staff</button>
          <button onClick={() => setActiveTab('qr')} className={`px-6 py-2 rounded-full ${activeTab === 'qr' ? 'bg-gray-100' : ''}`} data-testid="tab-qr">QR Code</button>
          <button onClick={() => setActiveTab('feedback')} className={`px-6 py-2 rounded-full ${activeTab === 'feedback' ? 'bg-gray-100' : ''}`} data-testid="tab-feedback">Feedback</button>
        </div>

        {activeTab === 'overview' && (
          <div data-testid="overview-tab">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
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
                  <CardTitle className="text-sm text-gray-600">Active Staff</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-4xl font-bold text-gray-900" data-testid="active-staff-count">{activeStaffCount}</div>
                </CardContent>
              </Card>

              <Card className="rounded-xl shadow-sm">
                <CardHeader>
                  <CardTitle className="text-sm text-gray-600">Current Plan</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-emerald-700 capitalize" data-testid="plan-type">{stats?.plan_type || 'Freemium'}</div>
                </CardContent>
              </Card>
            </div>

            <Card className="rounded-xl shadow-sm">
              <CardHeader>
                <CardTitle>Review Redirects Usage</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-600">Used</p>
                      <p className="text-3xl font-bold text-amber-600" data-testid="review-clicks-display">
                        {stats?.review_clicks_used || 0} <span className="text-lg text-gray-500">of {stats?.review_clicks_limit || 100}</span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-gray-600">Remaining</p>
                      <p className="text-2xl font-bold text-emerald-700" data-testid="review-clicks-remaining">
                        {(stats?.review_clicks_limit || 100) - (stats?.review_clicks_used || 0)}
                      </p>
                    </div>
                  </div>

                  <div className="w-full bg-gray-200 rounded-full h-3">
                    <div 
                      className={`h-3 rounded-full transition-all ${
                        ((stats?.review_clicks_used || 0) / (stats?.review_clicks_limit || 100) * 100) >= 100 
                          ? 'bg-red-600' 
                          : ((stats?.review_clicks_used || 0) / (stats?.review_clicks_limit || 100) * 100) >= 80 
                          ? 'bg-amber-500' 
                          : 'bg-emerald-600'
                      }`}
                      style={{ width: `${Math.min(((stats?.review_clicks_used || 0) / (stats?.review_clicks_limit || 100) * 100), 100)}%` }}
                      data-testid="review-usage-bar"
                    ></div>
                  </div>

                  <div>
                    {((stats?.review_clicks_used || 0) / (stats?.review_clicks_limit || 100) * 100) >= 100 ? (
                      <div className="p-3 bg-red-50 border border-red-200 rounded-lg" data-testid="limit-reached-message">
                        <p className="text-sm text-red-800 font-medium">Review limit reached. Please contact TipDirect to continue collecting reviews.</p>
                      </div>
                    ) : ((stats?.review_clicks_used || 0) / (stats?.review_clicks_limit || 100) * 100) >= 80 ? (
                      <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg" data-testid="limit-warning-message">
                        <p className="text-sm text-amber-800 font-medium">
                          You have used {stats?.review_clicks_used || 0} of {stats?.review_clicks_limit || 100} review redirects. 
                          {(stats?.review_clicks_limit || 100) - (stats?.review_clicks_used || 0)} redirects remaining.
                        </p>
                      </div>
                    ) : (
                      <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg" data-testid="limit-normal-message">
                        <p className="text-sm text-emerald-800">
                          You have used {stats?.review_clicks_used || 0} of {stats?.review_clicks_limit || 100} review redirects. 
                          {(stats?.review_clicks_limit || 100) - (stats?.review_clicks_used || 0)} redirects remaining.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {activeTab === 'staff' && (
          <div data-testid="staff-tab">
            <Card className="rounded-xl">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Staff Management</CardTitle>
                {restaurant?.tipping_mode === 'individual' && (
                  <div className="flex gap-2">
                    <Button 
                      onClick={() => window.open(`${API}/staff/sample-excel`, '_blank')} 
                      variant="ghost" 
                      className="rounded-full text-sm"
                      data-testid="download-sample-button"
                    >
                      Download Sample
                    </Button>
                    <input type="file" id="bulk-upload" accept=".xlsx,.xls" onChange={handleBulkUpload} className="hidden" data-testid="bulk-upload-input" />
                    <Button onClick={() => document.getElementById('bulk-upload').click()} variant="outline" className="rounded-full" data-testid="bulk-upload-button">Upload Excel</Button>
                  </div>
                )}
              </CardHeader>
              <CardContent>
                {restaurant?.tipping_mode === 'individual' ? (
                  <>
                    <form onSubmit={handleAddStaff} className="flex gap-4 mb-6" data-testid="add-staff-form">
                      <Input placeholder="Staff Name" data-testid="staff-name-input" value={newStaff.name} onChange={(e) => setNewStaff({ ...newStaff, name: e.target.value })} required className="rounded-lg" />
                      <Input placeholder="UPI ID" data-testid="staff-upi-input" value={newStaff.upi_id} onChange={(e) => setNewStaff({ ...newStaff, upi_id: e.target.value })} required className="rounded-lg" />
                      <Button type="submit" className="bg-emerald-700 hover:bg-emerald-800 text-white rounded-full" data-testid="add-staff-button">Add</Button>
                    </form>
                    <StaffList staff={staff} onToggle={handleToggleStaff} />
                  </>
                ) : (
                  <div className="text-center py-8 text-gray-600" data-testid="pooled-mode-message">
                    <p className="mb-2">Staff management not available for pooled tipping mode.</p>
                    <div className="mt-2 text-sm">Pooled UPI: <span className="font-semibold">{restaurant?.pooled_upi}</span></div>
                  </div>
                )}
                
                {/* Mode Change Section */}
                <div className="mt-6 pt-6 border-t">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-semibold text-gray-900">Tipping Mode</h4>
                      <p className="text-sm text-gray-600">
                        Current: <span className="font-medium capitalize">{restaurant?.tipping_mode}</span>
                      </p>
                    </div>
                    {restaurant?.mode_change_used ? (
                      <div className="text-sm text-gray-500 bg-gray-100 px-3 py-2 rounded-lg" data-testid="mode-change-used">
                        Mode change already used
                      </div>
                    ) : modeChangeRequest?.status === 'pending' ? (
                      <div className="text-sm text-amber-600 bg-amber-50 px-3 py-2 rounded-lg" data-testid="mode-change-pending">
                        Request pending approval
                      </div>
                    ) : (
                      <Button 
                        onClick={() => setShowModeChangeDialog(true)}
                        variant="outline"
                        className="rounded-full"
                        data-testid="request-mode-change-button"
                      >
                        Request Mode Change
                      </Button>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mt-2">
                    Note: Tipping mode can only be changed once. This requires platform admin approval.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {activeTab === 'qr' && (
          <div data-testid="qr-tab">
            <Card className="rounded-xl">
              <CardHeader><CardTitle>Your QR Code & Tip Link</CardTitle></CardHeader>
              <CardContent className="flex flex-col items-center">
                <div ref={printRef}>
                  {restaurant?.qr_code && <img src={restaurant.qr_code} alt="QR" className="w-64 h-64" data-testid="qr-code-image" />}
                </div>
                <p className="text-center text-gray-600 mt-4 mb-2">Guests scan this QR to tip your staff</p>
                
                {restaurant?.tip_link && (
                  <div className="w-full max-w-md mt-4 p-4 bg-emerald-50 border-2 border-emerald-200 rounded-xl">
                    <p className="text-xs text-emerald-700 font-medium mb-1">Or share this easy link:</p>
                    <p className="text-lg font-bold text-emerald-900 text-center" data-testid="tip-link">{restaurant.tip_link}</p>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(restaurant.tip_link);
                        toast.success('Link copied!');
                      }}
                      className="mt-2 text-sm text-emerald-700 hover:text-emerald-900 underline"
                      data-testid="copy-link-button"
                    >
                      Click to copy
                    </button>
                  </div>
                )}
                
                <div className="flex gap-4 mt-6">
                  <Button onClick={downloadQR} className="bg-emerald-700 hover:bg-emerald-800 text-white rounded-full" data-testid="download-qr-button">Download QR</Button>
                  <Button onClick={printQR} variant="outline" className="rounded-full" data-testid="print-qr-button">
                    <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                    </svg>
                    Print QR
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {activeTab === 'feedback' && (
          <div data-testid="feedback-tab">
            <Card className="rounded-xl">
              <CardHeader><CardTitle>Guest Feedback</CardTitle></CardHeader>
              <CardContent>
                <FeedbackList feedbacks={stats?.feedbacks} />
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      {/* Mode Change Dialog */}
      <Dialog open={showModeChangeDialog} onOpenChange={setShowModeChangeDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Request Mode Change</DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
              <p className="text-sm text-amber-800">
                <strong>Important:</strong> This action can only be performed once. After approval, you cannot change the mode again.
              </p>
            </div>
            <div className="space-y-2">
              <p><strong>Current Mode:</strong> <span className="capitalize">{restaurant?.tipping_mode}</span></p>
              <p><strong>New Mode:</strong> <span className="capitalize">{restaurant?.tipping_mode === 'pooled' ? 'individual' : 'pooled'}</span></p>
            </div>
            {restaurant?.tipping_mode === 'pooled' ? (
              <p className="text-sm text-gray-600">
                Switching to Individual mode will allow you to add staff members and let guests tip specific servers.
              </p>
            ) : (
              <p className="text-sm text-gray-600">
                Switching to Pooled mode will direct all tips to a single UPI ID, shared among your team.
              </p>
            )}
            <div className="flex gap-3 mt-4">
              <Button
                onClick={() => setShowModeChangeDialog(false)}
                variant="outline"
                className="flex-1 rounded-full"
              >
                Cancel
              </Button>
              <Button
                onClick={requestModeChange}
                className="flex-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-full"
                data-testid="confirm-mode-change"
              >
                Submit Request
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default DashboardPage;
