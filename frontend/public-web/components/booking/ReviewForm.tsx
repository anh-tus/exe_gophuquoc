'use client';

import { useId, useState, type FormEvent } from 'react';
import type { Lang } from '../../app/catalog';
import { ApiError, sendReview, type Review } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { bookingCopy, serviceErrorText } from '../../lib/i18n';
import { useToast } from '../ui/Toast';

const RATINGS = [1, 2, 3, 4, 5];

export function ReviewSummary({ review, lang }: { review: Review; lang: Lang }) {
  const t = bookingCopy[lang].review;
  return (
    <div className="mt-4 border-t border-line pt-4">
      <p className="font-bold">{t.yours}: <span role="img" aria-label={t.stars(review.rating)}><span className="text-[#a86400]">{'★'.repeat(review.rating)}</span><span className="text-line">{'★'.repeat(5 - review.rating)}</span></span></p>
      {review.comment && <p className="mt-1 whitespace-pre-line break-words">{review.comment}</p>}
    </div>
  );
}

/** `onDone` reloads the bookings, also when another tab already sent the review. */
export default function ReviewForm({ bookingId, lang, onDone }: { bookingId: string; lang: Lang; onDone: () => Promise<void> }) {
  const copy = bookingCopy[lang];
  const t = copy.review;
  const id = useId();
  const toast = useToast();
  const { withToken } = useAuth();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!rating) {
      setError(t.choose);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await withToken((token) => sendReview(token, bookingId, { rating, comment: comment.trim() }));
      toast(t.thanks);
      await onDone();
    } catch (reason) {
      const status = reason instanceof ApiError ? reason.status : undefined;
      if (status === 409) await onDone();
      else setError(serviceErrorText(status, copy));
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="mt-4 border-t border-line pt-4">
      <fieldset aria-describedby={error ? `${id}-error` : undefined}>
        <legend className="font-bold">{t.title}</legend>
        <div className="mt-1 flex items-center">
          {RATINGS.map((value) => (
            <label key={value} className="grid size-11 cursor-pointer place-items-center rounded-lg text-3xl leading-none hover:bg-mist has-focus-visible:outline-3 has-focus-visible:outline-deep">
              <input type="radio" name={`${id}-rating`} className="sr-only" aria-label={t.stars(value)} checked={rating === value} onChange={() => { setRating(value); setError(''); }} />
              <span aria-hidden="true" className={value <= rating ? 'text-[#a86400]' : 'text-[#8fa9bc]'}>{value <= rating ? '★' : '☆'}</span>
            </label>
          ))}
          <span className="ml-2 text-muted">{rating > 0 && t.words[rating - 1]}</span>
        </div>
      </fieldset>
      <label htmlFor={`${id}-comment`} className="mt-3 block text-sm font-semibold">{t.comment}</label>
      <textarea id={`${id}-comment`} className="field mt-1 py-2" rows={3} maxLength={2000} value={comment} onChange={(event) => setComment(event.target.value)} />
      <p className="mt-1 text-sm text-muted">{t.privacy}</p>
      {error && <p id={`${id}-error`} role="alert" className="mt-2 font-semibold text-alert">{error}</p>}
      <button type="submit" className="btn btn-primary mt-3" disabled={busy}>{busy ? t.sending : t.send}</button>
    </form>
  );
}
