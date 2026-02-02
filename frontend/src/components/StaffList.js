import React from 'react';
import { Button } from '@/components/ui/button';

function StaffList({ staff, onToggle }) {
  return (
    <div className="space-y-3">
      {staff.map((m) => (
        <div key={m.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl" data-testid={`staff-item-${m.id}`}>
          <div className="flex-1">
            <div className="font-semibold">{m.name}</div>
            <div className="text-sm text-gray-600">{m.upi_id}</div>
          </div>
          <div className="flex items-center gap-2">
            <span className={`text-sm px-3 py-1 rounded-full ${m.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-600'}`}>
              {m.is_active ? 'Active' : 'Inactive'}
            </span>
            <Button size="sm" variant="outline" onClick={() => onToggle(m.id, m.is_active)} className="rounded-full">
              {m.is_active ? 'Deactivate' : 'Activate'}
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

export default StaffList;