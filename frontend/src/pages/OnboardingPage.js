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
  const [newStaffRow, setNewStaffRow] = useState({ name: '', upi_id: '', is_active: true });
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

  const handleAddManualStaff = () => {
    if (!newStaffRow.name.trim() || !newStaffRow.upi_id.trim()) {
      toast.error('Please enter both name and UPI ID');
      return;
    }
    setManualStaff([...manualStaff, { ...newStaffRow }]);
    setNewStaffRow({ name: '', upi_id: '', is_active: true });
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
              <h2 className="text-2xl font-semibold mb-6">Additional Settings</h2>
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
                  <div>
                    <Label htmlFor="staff_file">Upload Staff List (Optional)</Label>
                    <Input
                      id="staff_file"
                      type="file"
                      data-testid="staff-file-input"
                      accept=".xlsx,.xls"
                      onChange={(e) => setStaffFile(e.target.files[0])}
                      className="rounded-lg mt-1"
                    />
                    <p className="text-sm text-gray-500 mt-1">Excel file with columns: Name, UPI ID, Active (optional)</p>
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
              <Button
                onClick={handleSubmit}
                disabled={loading}
                className="ml-auto bg-amber-600 hover:bg-amber-700 text-white rounded-full px-8"
                data-testid="submit-button"
              >
                {loading ? 'Setting up...' : 'Complete Setup'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default OnboardingPage;
