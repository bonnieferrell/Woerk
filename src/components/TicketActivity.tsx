import { useEffect, useId, useState, type FormEvent } from "react";
import { useAppData } from "../context/AppDataContext";
import type { Ticket, TicketComment, TicketEvent } from "../types";
import { describeEvent } from "../utils/describeEvent";
import { errorMessage } from "../utils/errorMessage";
import { formatRelativeTime } from "../utils/formatDate";
import { LIMITS, validateComment } from "../utils/validation";

type Activity =
  | { state: "loading" }
  | { state: "error"; message: string }
  | { state: "ready"; comments: TicketComment[]; events: TicketEvent[] };

/** Comments and history for one ticket. Reloads whenever the ticket changes. */
export function TicketActivity({ ticket }: { ticket: Ticket }) {
  const { fetchComments, fetchEvents, addComment } = useAppData();
  const [activity, setActivity] = useState<Activity>({ state: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  const [draft, setDraft] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isPosting, setIsPosting] = useState(false);
  const commentFieldId = useId();
  const formErrorId = useId();

  // ticket.updatedAt changes on every edit, so the history stays current.
  useEffect(() => {
    let cancelled = false;
    setActivity((prev) => (prev.state === "ready" ? prev : { state: "loading" }));
    Promise.all([fetchComments(ticket.id), fetchEvents(ticket.id)])
      .then(([comments, events]) => {
        if (!cancelled) setActivity({ state: "ready", comments, events });
      })
      .catch((error: unknown) => {
        if (!cancelled) setActivity({ state: "error", message: errorMessage(error) });
      });
    return () => {
      cancelled = true;
    };
  }, [ticket.id, ticket.updatedAt, reloadKey, fetchComments, fetchEvents]);

  // A draft belongs to the ticket it was written for.
  useEffect(() => {
    setDraft("");
    setFormError(null);
    setActivity({ state: "loading" });
  }, [ticket.id]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPosting) return;
    const problem = validateComment(draft);
    if (problem) {
      setFormError(problem);
      return;
    }
    setFormError(null);
    setIsPosting(true);
    try {
      const posted = await addComment(ticket.id, draft);
      // Show the new comment straight away; a later reload replaces the list.
      setActivity((prev) =>
        prev.state === "ready" && !prev.comments.some((c) => c.id === posted.id)
          ? { ...prev, comments: [...prev.comments, posted] }
          : prev
      );
      setDraft("");
    } catch (error) {
      setFormError(errorMessage(error, "Could not post the comment."));
    } finally {
      setIsPosting(false);
    }
  }

  return (
    <div className="ticket-activity">
      <section aria-labelledby={`${commentFieldId}-comments`}>
        <h3 id={`${commentFieldId}-comments`}>Comments</h3>
        {activity.state === "ready" &&
          (activity.comments.length === 0 ? (
            <p className="empty-state">No comments yet.</p>
          ) : (
            <ol className="comment-list">
              {activity.comments.map((comment) => (
                <li key={comment.id}>
                  <p className="comment-meta">
                    <strong>{comment.author?.name ?? "Deleted user"}</strong>{" "}
                    <time dateTime={comment.createdAt} title={comment.createdAt}>
                      {formatRelativeTime(comment.createdAt)}
                    </time>
                  </p>
                  <p className="comment-body">{comment.body}</p>
                </li>
              ))}
            </ol>
          ))}

        <form className="comment-form" onSubmit={handleSubmit} noValidate aria-busy={isPosting}>
          <label htmlFor={commentFieldId}>Add a comment</label>
          <textarea
            id={commentFieldId}
            rows={3}
            value={draft}
            maxLength={LIMITS.commentMaxLength}
            aria-invalid={formError !== null}
            aria-describedby={formError ? formErrorId : undefined}
            onChange={(e) => setDraft(e.target.value)}
          />
          {formError && (
            <p id={formErrorId} className="form-error" role="alert">
              {formError}
            </p>
          )}
          <button type="submit" disabled={isPosting}>
            {isPosting ? "Posting…" : "Post comment"}
          </button>
        </form>
      </section>

      <section aria-labelledby={`${commentFieldId}-history`}>
        <h3 id={`${commentFieldId}-history`}>History</h3>
        {activity.state === "loading" && <p aria-live="polite">Loading activity&hellip;</p>}
        {activity.state === "error" && (
          <div role="alert">
            <p>Could not load activity: {activity.message}</p>
            <button type="button" onClick={() => setReloadKey((k) => k + 1)}>
              Try again
            </button>
          </div>
        )}
        {activity.state === "ready" && (
          <ol className="history-list">
            {[...activity.events].reverse().map((event) => (
              <li key={event.id}>
                <span>{describeEvent(event)}</span>{" "}
                <time className="detail-meta" dateTime={event.createdAt} title={event.createdAt}>
                  {formatRelativeTime(event.createdAt)}
                </time>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
