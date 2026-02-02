import React from 'react';

function FeedbackList({ feedbacks }) {
  if (!feedbacks || feedbacks.length === 0) {
    return <p className="text-center text-gray-500 py-8" data-testid="no-feedback-message">No feedback yet</p>;
  }

  return (
    <div className="space-y-4">
      {feedbacks.map((fb) => (
        <div key={fb.id} className="p-4 bg-gray-50 rounded-xl">
          {fb.rating > 0 && (
            <div className="flex gap-1 mb-2 text-xl">
              <span className="text-amber-500">{'★'.repeat(fb.rating)}</span>
              <span className="text-gray-300">{'★'.repeat(5 - fb.rating)}</span>
            </div>
          )}
          {fb.comment && <p className="text-gray-700">{fb.comment}</p>}
          <p className="text-xs text-gray-500 mt-2">{new Date(fb.timestamp).toLocaleString()}</p>
        </div>
      ))}
    </div>
  );
}

export default FeedbackList;