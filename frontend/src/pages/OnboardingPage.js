import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const OnboardingPage = () => {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    name: '',
    category: 'casual',
    tipping_mode: 'individual',
    pooled_upi: '',
    google_review_link: ''
  });
  const [staffFile, setStaffFile] = useState(null);
  const [staffInputMethod, setStaffInputMethod] = useState(null);
  const [manualStaff, setManualStaff] = useState([]);
  const [newStaffRow, setNewStaffRow] = useState({ name: '', upi_id: '', is_active: true, photo_url: '' });
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleNext = () => {
    if (step === 1 && !formData.name.trim()) {
      toast.error('Please enter restaurant name');
      return;
    }
    if (step === 3 && formData.tipping_mode === 'pooled' && !formData.pooled_upi.trim()) {
      toast.error('Please enter pooled UPI ID');
      return;
    }
    setStep(step + 1);
  };

  const handleSubmit = async () => {
    if (formData.tipping_mode === 'individual' && !staffFile && manualStaff.length === 0) {
      toast.error('Please add at least one staff member before completing setup');
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(`${API}/restaurant`, formData, {
        headers: { Authorization: `Bearer ${token}` }
      });

      localStorage.setItem('restaurant_id', response.data.id);

      if (staffFile) {
        const formDataFile = new FormData();
        formDataFile.append('file', staffFile);
        await axios.post(`${API}/staff/bulk`, formDataFile, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'multipart/form-data'
          }
        });
      } else if (manualStaff.length > 0) {
        for (const staff of manualStaff) {
          await axios.post(`${API}/staff`, staff, {
            headers: { Authorization: `Bearer ${token}` }
          });
        }
      }

      toast.success('Restaurant setup complete!');
      navigate('/dashboard');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Setup failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAndExit = async () => {
    if (!formData.name.trim()) {
      toast.error('Please enter restaurant name before saving');
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      await axios.post(`${API}/restaurant`, formData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Progress saved! You can complete staff setup from the dashboard.');
      navigate('/dashboard');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to save');
    } finally {
      setLoading(false);
    }
  };

  const handleAddManualStaff = () => {
    if (!newStaffRow.name.trim() || !newStaffRow.upi_id.trim()) {
      toast.error('Please enter both name and UPI ID');
      return;
    }
    setManualStaff([...manualStaff, { ...newStaffRow }]);
    setNewStaffRow({ name: '', upi_id: '', is_active: true, photo_url: '' });
  };

  const handleRemoveStaff = (index) => {
    setManualStaff(manualStaff.filter((_, i) => i !== index));
  };

  const handleToggleStaffStatus = (index) => {
    const updated = [...manualStaff];
    updated[index].is_active = !updated[index].is_active;
    setManualStaff(updated);
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">Set Up Your Restaurant</h1>
          <p className="text-gray-600">Step {step} of 4</p>
        </div>

        <div className="bg-white rounded-2xl shadow-lg p-8">
          {step === 1 && (
            <div data-testid="onboarding-step-1">
              <h2 className="text-2xl font-semibold mb-6">Restaurant Details</h2>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="name">Restaurant Name</Label>
                  <Input
                    id="name"
                    data-testid="restaurant-name-input"
                    value={formData.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    placeholder="Enter restaurant name"
                    className="rounded-lg mt-1"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div data-testid="onboarding-step-2">
              <h2 className="text-2xl font-semibold mb-6">Restaurant Category</h2>
              <RadioGroup value={formData.category} onValueChange={(val) => handleInputChange('category', val)}>
                <div className="space-y-3">
                  <div className="flex items-center space-x-3 p-4 border-2 rounded-xl hover:border-emerald-700 transition-all cursor-pointer" data-testid="category-casual">
                    <RadioGroupItem value="casual" id="casual" />
                    <Label htmlFor="casual" className="cursor-pointer flex-1">
                      <div className="font-semibold">Casual</div>
                      <div className="text-sm text-gray-600">Quick service, cafes, informal dining</div>
                    </Label>
                  </div>
                  <div className="flex items-center space-x-3 p-4 border-2 rounded-xl hover:border-emerald-700 transition-all cursor-pointer" data-testid="category-midrange">
                    <RadioGroupItem value="midrange" id="midrange" />
                    <Label htmlFor="midrange" className="cursor-pointer flex-1">
                      <div className="font-semibold">Mid-range</div>
                      <div className="text-sm text-gray-600">Family restaurants, bistros</div>
                    </Label>
                  </div>
                  <div className="flex items-center space-x-3 p-4 border-2 rounded-xl hover:border-emerald-700 transition-all cursor-pointer" data-testid="category-premium">
                    <RadioGroupItem value="premium" id="premium" />
                    <Label htmlFor="premium" className="cursor-pointer flex-1">
                      <div className="font-semibold">Premium</div>
                      <div className="text-sm text-gray-600">Fine dining, upscale restaurants</div>
                    </Label>
                  </div>
                </div>
              </RadioGroup>
            </div>
          )}

          {step === 3 && (
            <div data-testid="onboarding-step-3">
              <h2 className="text-2xl font-semibold mb-6">Tipping Mode</h2>
              <RadioGroup value={formData.tipping_mode} onValueChange={(val) => handleInputChange('tipping_mode', val)}>
                <div className="space-y-3">
                  <div className="flex items-center space-x-3 p-4 border-2 rounded-xl hover:border-emerald-700 transition-all cursor-pointer" data-testid="mode-individual">
                    <RadioGroupItem value="individual" id="individual" />
                    <Label htmlFor="individual" className="cursor-pointer flex-1">
                      <div className="font-semibold">Individual Server Tips</div>
                      <div className="text-sm text-gray-600">Guests select server and tip directly to their UPI</div>
                    </Label>
                  </div>
                  <div className="flex items-center space-x-3 p-4 border-2 rounded-xl hover:border-emerald-700 transition-all cursor-pointer" data-testid="mode-pooled">
                    <RadioGroupItem value="pooled" id="pooled" />
                    <Label htmlFor="pooled" className="cursor-pointer flex-1">
                      <div className="font-semibold">Pooled Tips</div>
                      <div className="text-sm text-gray-600">All tips go to a shared UPI (team distributes)</div>
                    </Label>
                  </div>
                </div>
              </RadioGroup>

              {formData.tipping_mode === 'pooled' && (
                <div className="mt-6">
                  <Label htmlFor="pooled_upi">Pooled UPI ID</Label>
                  <Input
                    id="pooled_upi"
                    data-testid="pooled-upi-input"
                    value={formData.pooled_upi}
                    onChange={(e) => handleInputChange('pooled_upi', e.target.value)}
                    placeholder="restaurant@upi"
                    className="rounded-lg mt-1"
                  />
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div data-testid="onboarding-step-4">
              <h2 className="text-2xl font-semibold mb-6">Staff & Settings</h2>
              
              <div className="space-y-6">
                <div>
                  <Label htmlFor="google_review_link">Google Review Link (Optional)</Label>
                  <Input
                    id="google_review_link"
                    data-testid="google-review-input"
                    value={formData.google_review_link}
                    onChange={(e) => handleInputChange('google_review_link', e.target.value)}
                    placeholder="https://g.page/r/..."
                    className="rounded-lg mt-1"
                  />
                  <p className="text-sm text-gray-500 mt-1">Guests can leave reviews after tipping (100 free clicks)</p>
                </div>

                {formData.tipping_mode === 'individual' && (
                  <div className="border-t pt-6">
                    <h3 className="text-lg font-semibold mb-4">Add Staff (Required)</h3>
                    
                    {!staffInputMethod ? (
                      <div className="grid grid-cols-2 gap-4">
                        <button
                          onClick={() => setStaffInputMethod('upload')}
                          className="p-6 border-2 border-gray-200 rounded-xl hover:border-emerald-700 hover:bg-emerald-50 transition-all text-center"
                          data-testid="choose-upload-staff"
                        >
                          <svg className="w-12 h-12 mx-auto mb-3 text-emerald-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                          </svg>
                          <div className="font-semibold text-lg mb-1">Upload Excel</div>
                          <div className="text-sm text-gray-600">Upload staff list file</div>
                        </button>

                        <button
                          onClick={() => setStaffInputMethod('manual')}
                          className="p-6 border-2 border-gray-200 rounded-xl hover:border-emerald-700 hover:bg-emerald-50 transition-all text-center"
                          data-testid="choose-manual-staff"
                        >
                          <svg className="w-12 h-12 mx-auto mb-3 text-emerald-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                          </svg>
                          <div className="font-semibold text-lg mb-1">Enter Manually</div>
                          <div className="text-sm text-gray-600">Add staff one by one</div>
                        </button>
                      </div>
                    ) : staffInputMethod === 'upload' ? (
                      <div className="space-y-4">
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                          <h4 className="font-semibold text-blue-900 mb-2">Excel File Format</h4>
                          <p className="text-sm text-blue-800 mb-2">Your Excel file should have these columns:</p>
                          <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
                            <li><strong>Name</strong> - Full name of staff member</li>
                            <li><strong>UPI ID</strong> - Their UPI ID (e.g., john@upi)</li>
                            <li><strong>Active</strong> (Optional) - TRUE/FALSE or Yes/No (default: TRUE)</li>
                          </ul>
                          <p className="text-xs text-blue-700 mt-2">First row should be headers. Data starts from row 2.</p>
                          
                          <a
                            href={`${API}/staff/sample-excel`}
                            download="staff_upload_sample.xlsx"
                            className="inline-flex items-center gap-2 mt-3 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
                            data-testid="download-sample-excel"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            Download Sample Excel
                          </a>
                        </div>

                        <div>
                          <Input
                            type="file"
                            data-testid="staff-file-input"
                            accept=".xlsx,.xls"
                            onChange={(e) => setStaffFile(e.target.files[0])}
                            className="rounded-lg"
                          />
                          {staffFile && (
                            <p className="text-sm text-green-600 mt-2">✓ File selected: {staffFile.name}</p>
                          )}
                        </div>

                        <button
                          onClick={() => { setStaffInputMethod(null); setStaffFile(null); }}
                          className="text-sm text-gray-600 hover:text-gray-900"
                          data-testid="change-staff-input-method"
                        >
                          ← Choose different method
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="bg-gray-50 rounded-lg p-4 border">
                          <div className="space-y-3">
                            <div className="grid grid-cols-2 gap-2">
                              <Input
                                placeholder="Full Name"
                                data-testid="manual-staff-name"
                                value={newStaffRow.name}
                                onChange={(e) => setNewStaffRow({ ...newStaffRow, name: e.target.value })}
                                className="rounded-lg"
                              />
                              <Input
                                placeholder="UPI ID"
                                data-testid="manual-staff-upi"
                                value={newStaffRow.upi_id}
                                onChange={(e) => setNewStaffRow({ ...newStaffRow, upi_id: e.target.value })}
                                className="rounded-lg"
                              />
                            </div>
                            <div className="flex gap-2">
                              <Input
                                placeholder="Photo URL (Optional)"
                                data-testid="manual-staff-photo"
                                value={newStaffRow.photo_url}
                                onChange={(e) => setNewStaffRow({ ...newStaffRow, photo_url: e.target.value })}
                                className="rounded-lg flex-1"
                              />
                              <Button
                                onClick={handleAddManualStaff}
                                className="bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg px-6"
                                data-testid="add-manual-staff-button"
                              >
                                Add
                              </Button>
                            </div>
                          </div>
                        </div>

                        {manualStaff.length > 0 && (
                          <div className="border rounded-lg overflow-hidden">
                            <table className="w-full">
                              <thead className="bg-gray-50 border-b">
                                <tr>
                                  <th className="text-left p-3 text-sm font-semibold">Photo</th>
                                  <th className="text-left p-3 text-sm font-semibold">Full Name</th>
                                  <th className="text-left p-3 text-sm font-semibold">UPI ID</th>
                                  <th className="text-left p-3 text-sm font-semibold">Status</th>
                                  <th className="text-right p-3 text-sm font-semibold">Action</th>
                                </tr>
                              </thead>
                              <tbody>
                                {manualStaff.map((staff, index) => (
                                  <tr key={index} className="border-b last:border-b-0" data-testid={`manual-staff-row-${index}`}>
                                    <td className="p-3">
                                      {staff.photo_url ? (
                                        <img src={staff.photo_url} alt={staff.name} className="w-10 h-10 rounded-full object-cover" />
                                      ) : (
                                        <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center text-gray-600 text-sm font-semibold">
                                          {staff.name.charAt(0)}
                                        </div>
                                      )}
                                    </td>
                                    <td className="p-3">{staff.name}</td>
                                    <td className="p-3 text-sm text-gray-600">{staff.upi_id}</td>
                                    <td className="p-3">
                                      <button
                                        onClick={() => handleToggleStaffStatus(index)}
                                        className={`text-xs px-3 py-1 rounded-full ${staff.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-600'}`}
                                        data-testid={`toggle-staff-${index}`}
                                      >
                                        {staff.is_active ? 'Active' : 'Inactive'}
                                      </button>
                                    </td>
                                    <td className="p-3 text-right">
                                      <button
                                        onClick={() => handleRemoveStaff(index)}
                                        className="text-red-600 hover:text-red-800 text-sm"
                                        data-testid={`remove-staff-${index}`}
                                      >
                                        Remove
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}

                        <button
                          onClick={() => { setStaffInputMethod(null); setManualStaff([]); setNewStaffRow({ name: '', upi_id: '', is_active: true, photo_url: '' }); }}
                          className="text-sm text-gray-600 hover:text-gray-900"
                          data-testid="change-staff-input-method"
                        >
                          ← Choose different method
                        </button>
                      </div>
                    )}

                    {(staffFile || manualStaff.length > 0) && (
                      <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                        <p className="text-sm text-green-800">
                          ✓ {staffFile ? `File ready: ${staffFile.name}` : `${manualStaff.length} staff member(s) added`}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex justify-between mt-8">
            {step > 1 && (
              <Button
                onClick={() => setStep(step - 1)}
                variant="outline"
                className="rounded-full px-8"
                data-testid="back-button"
              >
                Back
              </Button>
            )}
            {step < 4 ? (
              <Button
                onClick={handleNext}
                className="ml-auto bg-emerald-700 hover:bg-emerald-800 text-white rounded-full px-8"
                data-testid="next-button"
              >
                Next
              </Button>
            ) : (
              <div className="ml-auto flex gap-3">
                {formData.tipping_mode === 'individual' && (!staffFile && manualStaff.length === 0) && (
                  <Button
                    onClick={handleSaveAndExit}
                    disabled={loading}
                    variant="outline"
                    className="rounded-full px-8"
                    data-testid="save-exit-button"
                  >
                    {loading ? 'Saving...' : 'Save & Add Staff Later'}
                  </Button>
                )}
                <Button
                  onClick={handleSubmit}
                  disabled={loading}
                  className="bg-amber-600 hover:bg-amber-700 text-white rounded-full px-8"
                  data-testid="submit-button"
                >
                  {loading ? 'Setting up...' : 'Complete Setup'}
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default OnboardingPage;
