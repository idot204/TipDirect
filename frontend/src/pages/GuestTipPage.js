import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const TIP_AMOUNTS = {
  casual: {
    default: [10, 20, 30, 50],
    under_2000: [10, 20, 30, 40],
    between_2000_5000: [30, 50, 70, 100],
    above_5000: [50, 100, 150, 200]
  },
  midrange: {
    default: [30, 50, 70, 100],
    under_2000: [20, 30, 50, 70],
    between_2000_5000: [50, 70, 100, 150],
    above_5000: [100, 150, 200, 300]
  },
  premium: {
    default: [50, 100, 150, 200],
    under_2000: [30, 50, 70, 100],
    between_2000_5000: [70, 100, 150, 200],
    above_5000: [150, 200, 300, 500]
  }
};

const GuestTipPage = () => {
  const { restaurantId } = useParams();
  const [step, setStep] = useState('loading');
  const [restaurant, setRestaurant] = useState(null);
  const [staff, setStaff] = useState([]);
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [billRange, setBillRange] = useState(null);
  const [tipAmounts, setTipAmounts] = useState([]);
  const [selectedAmount, setSelectedAmount] = useState(null);
  const [customAmount, setCustomAmount] = useState('');
  const [feedback, setFeedback] = useState({ rating: 0, comment: '' });

  useEffect(() => {
    fetchRestaurantData();
  }, [restaurantId]);

  const fetchRestaurantData = async () => {
    try {
      const [restaurantRes, staffRes] = await Promise.all([
        axios.get(`${API}/guest/${restaurantId}`),
        axios.get(`${API}/guest/${restaurantId}/staff`)
      ]);

      setRestaurant(restaurantRes.data);
      setStaff(staffRes.data);

      if (restaurantRes.data.tipping_mode === 'pooled') {
        setStep('tip-selection');
      } else {
        setStep('server-selection');
      }

      const category = restaurantRes.data.category;
      setTipAmounts(TIP_AMOUNTS[category]?.default || TIP_AMOUNTS.casual.default);
    } catch (error) {
      toast.error('Restaurant not found');
      setStep('error');
    }
  };

  const handleBillRangeSelect = (range) => {
    setBillRange(range);
    const category = restaurant.category;
    let amounts;

    if (range === 'under_2000') {
      amounts = TIP_AMOUNTS[category]?.under_2000;
    } else if (range === 'between_2000_5000') {
      amounts = TIP_AMOUNTS[category]?.between_2000_5000;
    } else if (range === 'above_5000') {
      amounts = TIP_AMOUNTS[category]?.above_5000;
    } else {
      amounts = TIP_AMOUNTS[category]?.default;
    }

    setTipAmounts(amounts || TIP_AMOUNTS.casual.default);
  };

  const handleServerSelect = (staffMember) => {
    setSelectedStaff(staffMember);
    setStep('tip-selection');
  };

  const generateUPILink = () => {
    const amount = selectedAmount || parseFloat(customAmount);
    if (!amount || amount <= 0) {
      toast.error('Please select or enter a valid tip amount');
      return;
    }

    let upiId, name;
    if (restaurant.tipping_mode === 'pooled') {
      upiId = restaurant.pooled_upi;
      name = restaurant.name;
    } else {
      upiId = selectedStaff.upi_id;
      name = selectedStaff.name;
    }

    const upiLink = `upi://pay?pa=${upiId}&pn=${encodeURIComponent(name)}&am=${amount}&cu=INR&tn=${encodeURIComponent('Tip via TipDirect')}`;
    
    window.location.href = upiLink;
    
    setTimeout(() => {
      setStep('confirmation');
    }, 2000);
  };

  const handleTipConfirmation = async () => {
    try {
      await axios.post(`${API}/guest/${restaurantId}/tip`, {
        staff_id: selectedStaff?.id,
        amount: selectedAmount || parseFloat(customAmount)
      });
      
      // Track review click and open Google review if available
      if (restaurant?.review_clicks_available && restaurant?.google_review_link) {
        try {
          await axios.post(`${API}/guest/${restaurantId}/review-click`);
          window.open(restaurant.google_review_link, '_blank');
        } catch (error) {
          console.error('Failed to track review click');
        }
      }
      
      setStep('thank-you');
    } catch (error) {
      toast.error('Failed to record tip');
    }
  };

  const handleFeedbackSubmit = async () => {
    try {
      if (feedback.rating > 0 || feedback.comment.trim()) {
        await axios.post(`${API}/guest/${restaurantId}/feedback`, feedback);
      }
      setStep('thank-you');
    } catch (error) {
      toast.error('Failed to submit feedback');
    }
  };

  const handleReviewClick = async () => {
    try {
      await axios.post(`${API}/guest/${restaurantId}/review-click`);
      if (restaurant.google_review_link) {
        window.open(restaurant.google_review_link, '_blank');
      }
    } catch (error) {
      console.error('Failed to track review click');
    }
  };

  if (step === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-xl">Loading...</div>
      </div>
    );
  }

  if (step === 'error') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600 mb-2">Restaurant Not Found</h1>
          <p className="text-gray-600">Please check the QR code and try again</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-md mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-emerald-700 mb-2" data-testid="restaurant-name">{restaurant?.name}</h1>
          <p className="text-gray-600">Digital tipping. Real appreciation.</p>
        </div>

        {step === 'server-selection' && (
          <div data-testid="server-selection-step">
            <h2 className="text-2xl font-semibold text-center mb-6">Select Your Server</h2>
            <div className="grid grid-cols-2 gap-4">
              {staff.map((member) => (
                <Card
                  key={member.id}
                  onClick={() => handleServerSelect(member)}
                  className="p-6 cursor-pointer hover:shadow-lg transition-all hover:border-emerald-700 rounded-xl text-center active:scale-95"
                  data-testid={`staff-card-${member.id}`}
                >
                  <div className="w-16 h-16 bg-emerald-100 rounded-full mx-auto mb-3 flex items-center justify-center">
                    <span className="text-2xl font-bold text-emerald-700">{member.name.charAt(0)}</span>
                  </div>
                  <div className="font-semibold text-gray-900">{member.name}</div>
                </Card>
              ))}
            </div>
          </div>
        )}

        {step === 'tip-selection' && (
          <div data-testid="tip-selection-step">
            {restaurant.tipping_mode === 'pooled' ? (
              <div className="bg-emerald-50 rounded-xl p-4 mb-6 text-center" data-testid="pooled-message">
                <p className="text-emerald-700 font-medium">Tips are shared among the service team</p>
              </div>
            ) : (
              <div className="bg-white rounded-xl p-4 mb-6 text-center shadow-sm" data-testid="selected-staff-info">
                <p className="text-gray-600 text-sm">Tipping</p>
                <p className="text-xl font-bold text-gray-900">{selectedStaff?.name}</p>
              </div>
            )}

            <div className="mb-6">
              <Label className="text-sm text-gray-600 mb-2 block">Approximate bill size (Optional)</Label>
              <RadioGroup value={billRange} onValueChange={handleBillRangeSelect}>
                <div className="grid grid-cols-3 gap-2">
                  <div className={`border-2 rounded-lg p-3 text-center cursor-pointer transition-all ${billRange === 'under_2000' ? 'border-emerald-700 bg-emerald-50' : 'border-gray-200'}`} onClick={() => handleBillRangeSelect('under_2000')} data-testid="bill-range-under-2000">
                    <RadioGroupItem value="under_2000" id="under_2000" className="hidden" />
                    <Label htmlFor="under_2000" className="cursor-pointer text-sm font-medium">Under ₹2,000</Label>
                  </div>
                  <div className={`border-2 rounded-lg p-3 text-center cursor-pointer transition-all ${billRange === 'between_2000_5000' ? 'border-emerald-700 bg-emerald-50' : 'border-gray-200'}`} onClick={() => handleBillRangeSelect('between_2000_5000')} data-testid="bill-range-2000-5000">
                    <RadioGroupItem value="between_2000_5000" id="between_2000_5000" className="hidden" />
                    <Label htmlFor="between_2000_5000" className="cursor-pointer text-sm font-medium">₹2,000-₹5,000</Label>
                  </div>
                  <div className={`border-2 rounded-lg p-3 text-center cursor-pointer transition-all ${billRange === 'above_5000' ? 'border-emerald-700 bg-emerald-50' : 'border-gray-200'}`} onClick={() => handleBillRangeSelect('above_5000')} data-testid="bill-range-above-5000">
                    <RadioGroupItem value="above_5000" id="above_5000" className="hidden" />
                    <Label htmlFor="above_5000" className="cursor-pointer text-sm font-medium">Above ₹5,000</Label>
                  </div>
                </div>
              </RadioGroup>
              {billRange && (
                <button onClick={() => handleBillRangeSelect(null)} className="text-sm text-emerald-700 mt-2" data-testid="reset-bill-range">
                  Reset selection
                </button>
              )}
            </div>

            <h3 className="text-lg font-semibold mb-3">Select Tip Amount</h3>
            <div className="grid grid-cols-2 gap-3 mb-4">
              {tipAmounts.map((amount) => (
                <Button
                  key={amount}
                  onClick={() => { setSelectedAmount(amount); setCustomAmount(''); }}
                  variant={selectedAmount === amount ? 'default' : 'outline'}
                  className={`h-16 text-xl font-semibold rounded-xl transition-all ${selectedAmount === amount ? 'bg-emerald-700 text-white' : 'border-2 hover:border-emerald-700'}`}
                  data-testid={`tip-amount-${amount}`}
                >
                  ₹{amount}
                </Button>
              ))}
            </div>

            <div className="mb-6">
              <Label htmlFor="custom-amount" className="text-sm font-medium mb-2 block">Custom Amount</Label>
              <Input
                id="custom-amount"
                type="number"
                data-testid="custom-amount-input"
                placeholder="Enter custom amount"
                value={customAmount}
                onChange={(e) => { setCustomAmount(e.target.value); setSelectedAmount(null); }}
                className="rounded-lg h-12 text-lg"
              />
            </div>

            <Button
              onClick={generateUPILink}
              className="w-full bg-emerald-700 hover:bg-emerald-800 text-white rounded-full py-6 text-lg font-semibold shadow-lg hover:shadow-xl transition-all active:scale-95"
              data-testid="pay-via-upi-button"
            >
              Pay via UPI
            </Button>
          </div>
        )}

        {step === 'confirmation' && (
          <div className="text-center" data-testid="confirmation-step">
            <div className="bg-white rounded-2xl p-8 shadow-lg">
              <div className="w-20 h-20 bg-amber-100 rounded-full mx-auto mb-4 flex items-center justify-center">
                <svg className="w-10 h-10 text-amber-600" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Complete Your Tip</h2>
              
              <div className="my-6 p-4 bg-gray-50 rounded-xl">
                <p className="text-sm text-gray-600 mb-1">Tip Amount</p>
                <p className="text-3xl font-bold text-emerald-700">₹{selectedAmount || customAmount}</p>
                {restaurant.tipping_mode === 'individual' && selectedStaff && (
                  <p className="text-sm text-gray-600 mt-2">To: {selectedStaff.name}</p>
                )}
              </div>
              
              <p className="text-gray-600 mb-6">Please complete the payment in your UPI app</p>
              <Button
                onClick={handleTipConfirmation}
                className="w-full bg-emerald-700 hover:bg-emerald-800 text-white rounded-full py-6 text-lg font-semibold"
                data-testid="confirm-tip-button"
              >
                I've Completed the Tip
              </Button>
            </div>
          </div>
        )}

        {step === 'feedback' && (
          <div data-testid="feedback-step">
            <div className="bg-white rounded-2xl p-8 shadow-lg">
              <h2 className="text-2xl font-bold text-center mb-6">Thank You!</h2>
              
              <div className="mb-6">
                <Label className="text-sm font-medium mb-3 block">How was your experience? (Optional)</Label>
                <div className="flex justify-center gap-2 mb-4">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      onClick={() => setFeedback({ ...feedback, rating: star })}
                      className="transition-transform hover:scale-110"
                      data-testid={`star-${star}`}
                    >
                      <svg className={`w-10 h-10 ${feedback.rating >= star ? 'text-amber-500' : 'text-gray-300'}`} fill="currentColor" viewBox="0 0 20 20">
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                      </svg>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-6">
                <Label htmlFor="comment" className="text-sm font-medium mb-2 block">Your Comments (Optional)</Label>
                <Textarea
                  id="comment"
                  data-testid="feedback-comment"
                  value={feedback.comment}
                  onChange={(e) => setFeedback({ ...feedback, comment: e.target.value })}
                  placeholder="Share your experience..."
                  className="rounded-lg"
                  rows={3}
                />
              </div>

              {restaurant?.review_clicks_available && restaurant?.google_review_link && (
                <Button
                  onClick={handleReviewClick}
                  variant="outline"
                  className="w-full mb-4 border-2 border-amber-600 text-amber-600 hover:bg-amber-50 rounded-full py-6 text-lg font-semibold"
                  data-testid="google-review-button"
                >
                  Share Your Experience on Google
                </Button>
              )}

              <Button
                onClick={handleFeedbackSubmit}
                className="w-full bg-emerald-700 hover:bg-emerald-800 text-white rounded-full py-6 text-lg font-semibold"
                data-testid="submit-feedback-button"
              >
                Submit
              </Button>
            </div>
          </div>
        )}

        {step === 'thank-you' && (
          <div className="text-center" data-testid="thank-you-step">
            <div className="bg-white rounded-2xl p-8 shadow-lg">
              <div className="w-20 h-20 bg-emerald-100 rounded-full mx-auto mb-4 flex items-center justify-center">
                <svg className="w-10 h-10 text-emerald-700" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" />
                </svg>
              </div>
              <h2 className="text-3xl font-bold text-gray-900 mb-2">Thank You!</h2>
              <p className="text-gray-600 text-lg">Your tip and feedback mean a lot to us</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default GuestTipPage;
