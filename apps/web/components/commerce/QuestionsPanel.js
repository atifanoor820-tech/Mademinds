"use client";

import { useState } from "react";
import { MessageCircleQuestion, Trash2 } from "lucide-react";
import { api, Badge, Banners, Card, Empty, Field, fmtDate, Modal, PlanNote, TableSkeleton, useAction, useApiResource, usePlan } from "./commerceUi";

function AnswerModal({ question, onClose, onSaved }) {
  const [answer, setAnswer] = useState(question.answer || "");
  const { busy, error, run } = useAction();
  const send = () =>
    run(async () => {
      const res = await api(`product-questions/${question.id}`, { method: "PATCH", body: { answer, status: "published" } });
      onSaved(res.emailed ? "Answer published and emailed to the shopper." : "Answer published.");
    });
  return (
    <Modal title={question.productTitle || "Question"} onClose={onClose} footer={<button type="button" className="shopifyBtnPrimary" disabled={busy || !answer.trim()} onClick={send}>{busy ? "Saving…" : "Publish answer"}</button>}>
      <Banners error={error} />
      <div className="pcQuote">{question.question}</div>
      <Field label="Your answer" hint="Everyone sees the question and the answer on the product page.">
        <textarea className="shopifyInput" rows={5} maxLength={2000} value={answer} onChange={(e) => setAnswer(e.target.value)} />
      </Field>
    </Modal>
  );
}

export default function QuestionsPanel() {
  const plan = usePlan();
  const [status, setStatus] = useState("pending");
  const { data, loading, error, reload } = useApiResource(`product-questions?status=${status}`);
  const [answering, setAnswering] = useState(null);
  const action = useAction(reload);
  const counts = data?.counts || {};
  const questions = data?.questions || [];
  return (
    <>
      <PlanNote plan={plan} feature="productQuestions">Product questions and photo reviews start on the Growth plan.</PlanNote>
      <Banners error={error || action.error} notice={action.notice} onClear={action.clear} />
      <Card>
        <div className="pcRowWrap">
          {[["pending", "Waiting for an answer"], ["published", "On the store"], ["hidden", "Hidden"]].map(([id, label]) => (
            <button key={id} type="button" className={`pcChip ${status === id ? "isActive" : ""}`} aria-pressed={status === id} onClick={() => setStatus(id)}>{label} ({counts[id] || 0})</button>
          ))}
        </div>
        {loading && !data ? (
          <TableSkeleton rows={3} cols={3} />
        ) : questions.length === 0 ? (
          <Empty icon={MessageCircleQuestion} title="No questions here" text="Shoppers ask from the product page. Answers show there for everyone, so the next shopper does not need to ask." />
        ) : (
          <div className="pcReviewList">
            {questions.map((q) => (
              <article key={q.id} className="pcReview">
                <div className="pcReviewMain">
                  <div className="pcRowBetween"><b>{q.question}</b><Badge status={q.status === "published" ? "approved" : q.status === "hidden" ? "rejected" : "pending"}>{q.status}</Badge></div>
                  {q.answer && <div className="pcReply"><b>Your answer:</b> {q.answer}</div>}
                  <div className="pcMeta">
                    <span>{q.authorName}</span>
                    <span>on <b>{q.productTitle}</b></span>
                    <span>{fmtDate(q.createdAt)}</span>
                    <button type="button" className="shopifyRowBtn" onClick={() => setAnswering(q)}>{q.answer ? "Edit answer" : "Answer"}</button>
                    {q.status !== "hidden" ? (
                      <button type="button" className="shopifyRowBtn" disabled={action.busy} onClick={() => action.run(() => api(`product-questions/${q.id}`, { method: "PATCH", body: { status: "hidden" } }), "Question hidden.")}>Hide</button>
                    ) : (
                      q.answer && <button type="button" className="shopifyRowBtn" disabled={action.busy} onClick={() => action.run(() => api(`product-questions/${q.id}`, { method: "PATCH", body: { status: "published" } }), "Question published.")}>Show</button>
                    )}
                    <button type="button" className="shopifyRowBtn danger" disabled={action.busy} aria-label="Delete question" onClick={() => window.confirm("Delete this question?") && action.run(() => api(`product-questions/${q.id}`, { method: "DELETE" }), "Question deleted.")}><Trash2 size={13} /></button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </Card>
      {answering && <AnswerModal question={answering} onClose={() => setAnswering(null)} onSaved={(m) => { setAnswering(null); action.run(async () => {}, m); }} />}
    </>
  );
}
