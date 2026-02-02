import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Default tip suggestions
const DEFAULT_TIP_AMOUNTS = [50, 100, 200, 300];

// Bill size-based tip suggestions
const BILL_SIZE_TIP_AMOUNTS = {
  under_2000: [50, 100, 150, 200],
  between_2000_5000: [150, 300, 500, 700],
  above_5000: [300, 500, 800, 1000]
};

const GuestTipPage = () => {
  const { restaurantId, slug } = useParams();

  const [step, setStep] = useState('loading');
  const [restaurant, setRestaurant] = useState(null);
  const [staff, setStaff] = useState([]);
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [billRange, setBillRange] = useState(null);
  const [tipAmounts, setTipAmounts] = useState(DEFAULT_TIP_AMOUNTS);
  const [selectedAmount, setSelectedAmount] = useState(null);
  const [customAmount, setCustomAmount] = useState('');

  const confirmedAmountRef = useRef(null);
  const [confirmedAmount, setConfirmedAmount] = useState(null);

  /* ---------- RESTORE TIP AFTER RETURN FROM UPI ---------- */
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem('tipdirect_last_tip');
      if (!saved) return;

      const data = JSON.parse(saved);
      if (data?.amount) {
        confirmedAmountRef.current = Number(data.amount);
        setConfirmedAmount(Number(data.amount));
        setStep('confirmation');
        if (data?.staff) setSelectedStaff(data.staff);
      }
    } catch {}
  }, []);

  /* ---------- FETCH RESTAURANT DATA ---------- */
  useEffect(() => {
    fetchRestaurantData();
    // eslint-disable-next-line
  }, [restaurantId, slug]);

  const fetchRestaurantData = async () => {
    try {
      let restaurantRes, staffRes;

      if (slug) {
        restaurantRes = await axios.get(`${API}/guest/slug/${slug}`);
        staffRes = await axios.get(`${API}/guest/${restaurantRes.data.id}/staff`);
      } else {
        [restaurantRes, staffRes] = await Promise.all([
          axios.get(`${API}/guest/${restaurantId}`),
          axios.get(`${API}/guest/${restaurantId}/staff`)
        ]);
      }

      setRestaurant(restaurantRes.data);
      setStaff(staffRes.data);

      setStep(
        restaurantRes.data.tipping_mode === 'pooled'
          ? 'tip-selection'
          : 'server-selection'
      );
    } catch {
      toast.error('Restaurant not found');
      setStep('error');
    }
  };

  /* ---------- BILL RANGE TOGGLE ---------- */
  const handleBillRangeSelect = (range) => {
    if (billRange === range) {
      setBillRange(null);
      setTipAmounts(DEFAULT_TIP_AMOUNTS);
    } else {
      setBillRange(range);
      setTipAmounts(BILL_SIZE_TIP_AMOUNTS[range]);
    }
  };

  const handleServerSelect = (staffMember) => {
    setSelectedStaff(staffMember);
    setStep('tip-selection');
  };

  /* ---------- UPI LINK + SAVE TIP ---------- */
  const generateUPILink = () => {
    const amount = selectedAmount ?? Number(customAmount);
    if (!amount || amount <= 0) {
      toast.error('Please select or enter a valid tip amount');
      return;
    }

    sessionStorage.setItem(
      'tipdirect_last_tip',
      JSON.stringify({
        amount: Number(amount),
        staff: selectedStaff
          ? { id: selectedStaff.id, name: selectedStaff.name, upi_id: selectedStaff.upi_id }
          : null
      })
    );

    confirmedAmountRef.current = Number(amount);
    setConfirmedAmount(Number(amount));
    setStep('confirmation');

    let upiId, name;
    if (restaurant.tipping_mode === 'pooled') {
      upiId = restaurant.pooled_upi;
      name = restaurant.name;
    } else {
      upiId = selectedStaff?.upi_id;
      name = selectedStaff?.name;
    }

    if (!upiId) {
      toast.error('UPI not configured');
      return;
    }

    const upiLink = `upi://pay?pa=${upiId}&pn=${encodeURIComponent(
      name
    )}&am=${Number(amount)}&cu=INR&tn=${encodeURIComponent('Tip via TipDirect')}`;

    window.location.href = upiLink;
  };

  /* ---------- CONFIRM TIP ---------- */
  const handleTipConfirmation = async () => {
    const tipAmount =
      confirmedAmount ||
      confirmedAmountRef.current ||
      Number(JSON.parse(sessionStorage.getItem('tipdirect_last_tip') || '{}')?.amount);

    if (!tipAmount) {
      toast.error('Tip amount missing');
      return;
    }

    try {
      await axios.post(`${API}/guest/${restaurant.id}/tip`, {
        staff_id: selectedStaff?.id,
        amount: tipAmount
      });

      if (restaurant?.review_clicks_available && restaurant?.google_review_link) {
        await axios.post(`${API}/guest/${restaurant.id}/review-click`);
        window.open(restaurant.google_review_link, '_blank');
      }

      setStep('thank-you');
    } catch {
      toast.error('Failed to record tip');
    }
  };

  const displayAmount = confirmedAmount || confirmedAmountRef.current || 0;

  /* ---------- UI ---------- */

  if (step === 'loading') return <div className="text-center mt-20">Loading…</div>;
  if (step === 'error') return <div className="text-center mt-20">Invalid QR</div>;

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-md mx-auto">

        <h1 className="text-3xl font-bold text-center text-emerald-700 mb-6">
          {restaurant?.name}
        </h1>

        {step === 'server-selection' && (
          <div className="grid grid-cols-2 gap-4">
            {staff.map((s) => (
              <Card key={s.id} onClick={() => handleServerSelect(s)} className="p-6 text-center cursor-pointer">
                <div className="font-semibold">{s.name}</div>
              </Card>
            ))}
          </div>
        )}

        {step === 'tip-selection' && (
          <>
            <Label>Approximate bill size (optional)</Label>
            <div className="grid grid-cols-3 gap-2 my-4">
              {['under_2000', 'between_2000_5000', 'above_5000'].map((r) => (
                <div
                  key={r}
                  onClick={() => handleBillRangeSelect(r)}
                  className={`border p-2 text-center cursor-pointer ${
                    billRange === r ? 'border-emerald-700 bg-emerald-50' : ''
                  }`}
                >
                  {r === 'under_2000' && 'Under ₹2,000'}
                  {r === 'between_2000_5000' && '₹2,000–₹5,000'}
                  {r === 'above_5000' && 'Above ₹5,000'}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
              {tipAmounts.map((amt) => (
                <Button
                  key={amt}
                  variant={selectedAmount === amt ? 'default' : 'outline'}
                  onClick={() => {
                    setSelectedAmount(amt);
                    setCustomAmount('');
                  }}
                >
                  ₹{amt}
                </Button>
              ))}
            </div>

            <Input
              type="number"
              placeholder="Custom amount"
              value={customAmount}
              onChange={(e) => {
                setCustomAmount(e.target.value);
                setSelectedAmount(null);
              }}
            />

            <Button className="w-full mt-4" onClick={generateUPILink}>
              Pay via UPI
            </Button>
          </>
        )}

        {step === 'confirmation' && (
          <div className="text-center">
            <p className="text-2xl font-bold text-emerald-700">₹{displayAmount}</p>
            <Button className="mt-4 w-full" onClick={handleTipConfirmation}>
              I’ve completed the tip
            </Button>
          </div>
        )}

        {step === 'thank-you' && (
          <div className="text-center text-xl font-semibold">
            Thank you for tipping 🙏
          </div>
        )}
      </div>
    </div>
  );
};

export default GuestTipPage;
