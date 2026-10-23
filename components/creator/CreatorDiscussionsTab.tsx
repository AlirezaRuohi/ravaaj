"use client";

import { useMemo, useState } from "react";
import { MessageCircle, Pencil, Send, Tags, ThumbsUp, Trash2 } from "lucide-react";
import { IdentityAvatar } from "@/components/identity/IdentityAvatar";
import type { CreatorDiscussion, CreatorDiscussionReply } from "@/lib/data/creator-discussions";

// همان تجربهٔ گفت‌وگوی صفحه محصول (ثبت، فیلتر، پاسخ، لایک، ویرایش و حذف) برای
// صفحه سازنده؛ تنها تفاوت، آدرس API و متن‌های سازگار با پروفایل سازنده است.

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function redirectToLogin() {
  window.location.href = `/auth?next=${encodeURIComponent(window.location.pathname + window.location.search + window.location.hash)}`;
}

function getVisibleDiscussionTags(tags?: string[]) {
  const visibleTags = (tags ?? ["سوال"]).filter((tag) => tag !== "قیمت‌گذاری");
  return visibleTags.length > 0 ? visibleTags : ["سوال"];
}

export default function CreatorDiscussionsTab({
  slug,
  discussions,
}: {
  slug: string;
  discussions: CreatorDiscussion[];
}) {
  const defaultDiscussionTags = useMemo(
    () => ["سوال", "تجربه استفاده", "امکانات", "پشتیبانی"],
    [],
  );

  const [localDiscussions, setLocalDiscussions] = useState<CreatorDiscussion[]>(discussions);
  const [activeFilter, setActiveFilter] = useState("همه");
  const [questionText, setQuestionText] = useState("");
  const [selectedTag, setSelectedTag] = useState("سوال");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [discussionReplies, setDiscussionReplies] = useState<Record<string, CreatorDiscussionReply[]>>({});
  const [openReplyComposer, setOpenReplyComposer] = useState<string | null>(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  const discussionsBase = `/api/creators/${encodeURIComponent(slug)}/discussions`;

  const getDiscussionKey = (discussion: CreatorDiscussion) =>
    discussion.id ?? `${discussion.user}-${discussion.time}-${discussion.question}`;

  const discussionTags = useMemo(() => defaultDiscussionTags, [defaultDiscussionTags]);
  const filterOptions = useMemo(() => ["همه", ...discussionTags], [discussionTags]);

  const filteredDiscussions = useMemo(() => {
    if (activeFilter === "همه") return localDiscussions;
    return localDiscussions.filter((discussion) => getVisibleDiscussionTags(discussion.tags).includes(activeFilter));
  }, [activeFilter, localDiscussions]);

  const submitDiscussion = async () => {
    const normalizedQuestion = questionText.trim();
    if (!normalizedQuestion) return;

    // optimistic insert
    setLocalDiscussions((currentDiscussions) => [
      { id: "", user: "شما", avatar: null, plusBadge: false, role: "کاربر", question: normalizedQuestion, tags: [selectedTag], likes: 0, likedByMe: false, isMine: true, time: "همین الان", replies: [] },
      ...currentDiscussions,
    ]);
    setQuestionText("");
    setActiveFilter(selectedTag);

    try {
      const res = await fetch(discussionsBase, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ question: normalizedQuestion, tag: selectedTag }),
      });
      if (res.status === 401) {
        redirectToLogin();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.discussion) {
        // reconcile the optimistic item with the saved one (gets a real id for replies)
        setLocalDiscussions((current) => [data.discussion as CreatorDiscussion, ...current.slice(1)]);
      }
    } catch {
      /* keep the optimistic item */
    }
  };

  const submitReply = async (discussionKey: string, discussionId?: string) => {
    const normalizedReply = (replyDrafts[discussionKey] ?? "").trim();
    if (!normalizedReply) return;

    setDiscussionReplies((currentReplies) => ({
      ...currentReplies,
      [discussionKey]: [
        { id: "", user: "شما", avatar: null, plusBadge: false, role: "کاربر", text: normalizedReply, time: "همین الان", isMine: true },
        ...(currentReplies[discussionKey] ?? []),
      ],
    }));
    setReplyDrafts((currentDrafts) => ({ ...currentDrafts, [discussionKey]: "" }));
    setOpenReplyComposer(null);

    if (!discussionId) return;
    try {
      const res = await fetch(`${discussionsBase}/${encodeURIComponent(discussionId)}/replies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ text: normalizedReply }),
      });
      if (res.status === 401) {
        redirectToLogin();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.reply) {
        setDiscussionReplies((currentReplies) => ({
          ...currentReplies,
          [discussionKey]: (currentReplies[discussionKey] ?? []).map((reply, index) =>
            index === 0 && reply.text === normalizedReply ? (data.reply as CreatorDiscussionReply) : reply,
          ),
        }));
      }
    } catch {
      /* keep the optimistic reply */
    }
  };

  const patchLocal = (key: string, patch: Partial<CreatorDiscussion>) =>
    setLocalDiscussions((current) => current.map((discussion) => (getDiscussionKey(discussion) === key ? { ...discussion, ...patch } : discussion)));

  const toggleLike = async (discussion: CreatorDiscussion) => {
    if (!discussion.id) return;
    const key = getDiscussionKey(discussion);
    const willLike = !discussion.likedByMe;
    patchLocal(key, { likedByMe: willLike, likes: Math.max(0, discussion.likes + (willLike ? 1 : -1)) });
    try {
      const res = await fetch(`${discussionsBase}/${encodeURIComponent(discussion.id)}/like`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ desiredState: willLike }),
      });
      if (res.status === 401) {
        redirectToLogin();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok) patchLocal(key, { likes: data.likes, likedByMe: data.liked });
    } catch {
      /* مقدار خوش‌بینانه می‌ماند */
    }
  };

  const startEdit = (discussion: CreatorDiscussion) => {
    setEditingKey(getDiscussionKey(discussion));
    setEditText(discussion.question);
  };

  const saveEdit = async (discussion: CreatorDiscussion) => {
    const key = getDiscussionKey(discussion);
    const nextQuestion = editText.trim();
    setEditingKey(null);
    if (!nextQuestion || !discussion.id || nextQuestion === discussion.question) return;
    patchLocal(key, { question: nextQuestion });
    try {
      const res = await fetch(`${discussionsBase}/${encodeURIComponent(discussion.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ question: nextQuestion }),
      });
      if (res.status === 401) redirectToLogin();
    } catch {
      /* nothing */
    }
  };

  const removeDiscussion = async (discussion: CreatorDiscussion) => {
    if (!discussion.id) return;
    if (typeof window !== "undefined" && !window.confirm("این گفت‌وگو حذف شود؟")) return;
    const key = getDiscussionKey(discussion);
    setLocalDiscussions((current) => current.filter((item) => getDiscussionKey(item) !== key));
    try {
      const res = await fetch(`${discussionsBase}/${encodeURIComponent(discussion.id)}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (res.status === 401) redirectToLogin();
    } catch {
      /* nothing */
    }
  };

  return (
    <>
      <div className="mb-4 overflow-hidden rounded-[1.5rem] border border-slate-200 bg-white shadow-[0_12px_32px_rgba(15,23,42,0.04)] sm:mb-5 sm:rounded-[1.75rem] sm:shadow-[0_14px_38px_rgba(15,23,42,0.045)]">
        <div className="border-b border-slate-100 bg-gradient-to-l from-violet-50/70 via-white to-white p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-violet-700 shadow-sm ring-1 ring-violet-100">
                <MessageCircle className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-sm font-black text-slate-950">ثبت گفت‌وگو</h3>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-500">سوال، تجربه یا پیشنهادت را کوتاه و شفاف ثبت کن.</p>
              </div>
            </div>
            <span className="rounded-full bg-white px-3 py-1.5 text-[11px] font-black text-slate-500 ring-1 ring-slate-200">
              {localDiscussions.length} گفت‌وگو
            </span>
          </div>
        </div>

        <div className="p-4">
          <textarea
            value={questionText}
            onChange={(event) => setQuestionText(event.target.value)}
            placeholder="مثلاً: آیا امکان سفارش عمده دارید؟"
            className="min-h-20 w-full resize-none rounded-2xl border border-slate-200 bg-slate-50/80 px-3 py-3 text-sm font-semibold leading-7 text-slate-700 outline-none transition-all duration-300 placeholder:text-slate-400 hover:border-slate-300 focus:border-violet-200 focus:bg-white focus:ring-4 focus:ring-violet-100 sm:min-h-24 sm:px-4"
          />

          <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-3 text-right" dir="rtl">
            <div className="mb-2.5 flex items-center gap-2.5">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700 ring-1 ring-violet-100"><Tags className="h-4 w-4" /></span>
              <div>
                <p className="text-xs font-black text-slate-800">نوع گفت‌وگو</p>
                <p className="text-[11px] font-bold text-slate-400">یک دسته برای گفت‌وگویت انتخاب کن.</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {discussionTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedTag(tag)}
                  className={cn(
                    "cursor-pointer rounded-full px-3.5 py-2 text-xs font-black transition-all duration-200",
                    selectedTag === tag
                      ? "bg-violet-600 text-white shadow-[0_8px_18px_rgba(124,58,237,0.25)]"
                      : "bg-slate-50 text-slate-500 ring-1 ring-slate-200 hover:-translate-y-0.5 hover:bg-violet-50 hover:text-violet-700",
                  )}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={submitDiscussion}
              disabled={!questionText.trim()}
              className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-600 px-5 text-xs font-black text-white shadow-[0_10px_24px_rgba(109,40,217,0.16)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-violet-700 hover:shadow-[0_14px_30px_rgba(109,40,217,0.20)] active:translate-y-0 active:scale-[0.985] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-45 focus:outline-none focus:ring-4 focus:ring-violet-100"
            >
              <Send className="h-4 w-4" />
              ارسال گفت‌وگو
            </button>
          </div>
        </div>
      </div>

      {localDiscussions.length > 0 && (
        <>
          <div className="my-4 flex items-center gap-3 px-2" aria-hidden="true">
            <span className="h-px flex-1 border-t border-dashed border-violet-200/80" />
            <span className="h-1.5 w-1.5 rounded-full bg-violet-200 shadow-[0_0_0_4px_rgba(139,92,246,0.08)]" />
            <span className="h-px flex-1 border-t border-dashed border-violet-200/80" />
          </div>

          <div className="mb-4 rounded-[1.5rem] border border-slate-200 bg-white p-3 shadow-[0_10px_28px_rgba(15,23,42,0.035)]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3 px-1">
              <div className="flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-2xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">
                  <Tags className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-black text-slate-900">فیلتر گفت‌وگوها</h3>
                  <p className="mt-0.5 text-[11px] font-bold text-slate-400">فقط گفت‌وگوهای همان دسته را نمایش بده.</p>
                </div>
              </div>
              <span className="rounded-full bg-slate-50 px-3 py-1.5 text-[11px] font-black text-slate-500 ring-1 ring-slate-200">
                {filteredDiscussions.length} مورد
              </span>
            </div>

            <div className="flex flex-nowrap gap-2 overflow-x-auto pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible sm:pb-0 [&::-webkit-scrollbar]:hidden">
              {filterOptions.map((tag) => {
                const isActive = activeFilter === tag;

                return (
                  <button
                    key={`discussion-filter-${tag}`}
                    type="button"
                    onClick={() => setActiveFilter(tag)}
                    className={cn(
                      "inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-2xl border px-4 text-xs font-black transition-all duration-300 focus:outline-none focus:ring-4 focus:ring-violet-100",
                      isActive
                        ? "border-violet-600 bg-violet-600 text-white shadow-[0_10px_24px_rgba(109,40,217,0.18)]"
                        : "border-slate-200 bg-slate-50 text-slate-500 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700",
                    )}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      <div className="space-y-3">
        {localDiscussions.length === 0 ? (
          <div className="rounded-[1.5rem] border border-dashed border-violet-200 bg-violet-50/45 p-6 text-center">
            <MessageCircle className="mx-auto h-8 w-8 text-violet-500" />
            <p className="mt-3 text-sm font-black text-slate-800">گفت‌وگویی ثبت نشده است.</p>
          </div>
        ) : filteredDiscussions.length > 0 ? (
          filteredDiscussions.map((discussion) => {
            const discussionKey = getDiscussionKey(discussion);
            const extraReplies = [...(discussion.replies ?? []), ...(discussionReplies[discussionKey] ?? [])];
            const totalReplies = extraReplies.length;

            return (
              <article
                key={discussionKey}
                className="group rounded-[1.35rem] border border-slate-200 bg-white p-3 shadow-[0_10px_28px_rgba(15,23,42,0.035)] transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-100 hover:shadow-[0_16px_36px_rgba(88,28,135,0.07)] sm:rounded-[1.5rem] sm:p-4"
              >
                <div className="flex items-start gap-2.5 sm:gap-3">
                  <IdentityAvatar
                    avatar={discussion.avatar}
                    name={discussion.user}
                    plusBadge={discussion.plusBadge === true}
                    className="h-9 w-9 sm:h-11 sm:w-11"
                    avatarClassName="rounded-xl text-xs shadow-sm ring-1 ring-violet-100/70 sm:rounded-2xl sm:text-sm"
                    imgClassName={discussion.avatar?.startsWith("http") || discussion.avatar?.startsWith("/") || discussion.avatar?.startsWith("data:") ? "h-full w-full object-cover" : "h-full w-full object-contain p-1"}
                  />

                  <div className="min-w-0 flex-1 text-right">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-black text-slate-950">{discussion.isMine ? "شما" : discussion.user}</p>
                        {discussion.role && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-black text-slate-500">{discussion.role}</span>}
                      </div>
                      <span className="text-xs font-bold text-slate-400">{discussion.time}</span>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {getVisibleDiscussionTags(discussion.tags).map((tag) => (
                        <span key={`${discussionKey}-${tag}`} className="inline-flex h-6 items-center gap-1 rounded-full bg-slate-50 px-2.5 text-[10px] font-black text-slate-500 ring-1 ring-slate-200/80">
                          <Tags className="h-3 w-3 text-violet-500" />
                          {tag}
                        </span>
                      ))}
                    </div>

                    {editingKey === discussionKey ? (
                      <div className="mt-3">
                        <textarea
                          value={editText}
                          onChange={(event) => setEditText(event.target.value)}
                          className="min-h-20 w-full resize-none rounded-2xl border border-violet-200 bg-white px-3 py-2 text-sm font-semibold leading-7 text-slate-700 outline-none focus:ring-4 focus:ring-violet-100"
                        />
                        <div className="mt-2 flex gap-2">
                          <button type="button" onClick={() => saveEdit(discussion)} className="rounded-xl bg-violet-700 px-4 py-2 text-xs font-black text-white transition hover:bg-violet-800">ذخیره</button>
                          <button type="button" onClick={() => setEditingKey(null)} className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-black text-slate-600 transition hover:bg-slate-200">انصراف</button>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-3 text-sm font-semibold leading-7 text-slate-600">{discussion.question}</p>
                    )}

                    {extraReplies.length > 0 && (
                      <div className="mt-3 space-y-2 border-r-2 border-slate-100 pr-3">
                        {extraReplies.map((reply, index) => (
                          <div key={`${discussionKey}-reply-${index}`} className="rounded-2xl bg-slate-50/80 p-3 ring-1 ring-slate-200/70">
                            <div className="flex items-start gap-2.5">
                              <IdentityAvatar
                                avatar={reply.avatar}
                                name={reply.user}
                                plusBadge={reply.plusBadge === true}
                                className="h-8 w-8"
                                avatarClassName="rounded-xl text-[11px] shadow-sm ring-1 ring-slate-200/80"
                                imgClassName={reply.avatar?.startsWith("http") || reply.avatar?.startsWith("/") || reply.avatar?.startsWith("data:") ? "h-full w-full object-cover" : "h-full w-full object-contain p-1"}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-black text-slate-700">{reply.isMine ? "شما" : reply.user}</span>
                                    {reply.role && <span className="rounded-full bg-white px-2 py-1 text-[10px] font-black text-slate-400 ring-1 ring-slate-200">{reply.role}</span>}
                                  </div>
                                  <span className="text-[11px] font-bold text-slate-400">{reply.time}</span>
                                </div>
                                <p className="mt-2 text-sm font-semibold leading-7 text-slate-600">{reply.text}</p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="mt-4 flex flex-col items-stretch gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                        <button
                          type="button"
                          onClick={() => toggleLike(discussion)}
                          disabled={!discussion.id}
                          aria-pressed={discussion.likedByMe}
                          className={cn(
                            "inline-flex cursor-pointer items-center gap-1 text-xs font-black transition-all duration-300 hover:-translate-y-0.5 focus:outline-none focus:ring-4 focus:ring-violet-100 disabled:opacity-50",
                            discussion.likedByMe ? "text-violet-700" : "text-slate-400 hover:text-violet-700",
                          )}
                        >
                          <ThumbsUp className={cn("h-4 w-4", discussion.likedByMe && "fill-current")} />
                          مفید بود ({discussion.likes})
                        </button>
                        <span className="text-[11px] font-black text-slate-400">{totalReplies} پاسخ</span>
                        {discussion.isMine && editingKey !== discussionKey && (
                          <>
                            <button type="button" onClick={() => startEdit(discussion)} className="inline-flex cursor-pointer items-center gap-1 text-xs font-black text-slate-400 transition hover:text-violet-700">
                              <Pencil className="h-3.5 w-3.5" /> ویرایش
                            </button>
                            <button type="button" onClick={() => removeDiscussion(discussion)} className="inline-flex cursor-pointer items-center gap-1 text-xs font-black text-slate-400 transition hover:text-rose-600">
                              <Trash2 className="h-3.5 w-3.5" /> حذف
                            </button>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setOpenReplyComposer((current) => (current === discussionKey ? null : discussionKey))}
                        className={cn(
                          "inline-flex h-9 cursor-pointer items-center gap-2 rounded-full px-3 text-xs font-black transition-all duration-300 focus:outline-none focus:ring-4 focus:ring-violet-100",
                          openReplyComposer === discussionKey
                            ? "bg-violet-600 text-white shadow-[0_8px_18px_rgba(109,40,217,0.16)]"
                            : "bg-violet-50 text-violet-700 ring-1 ring-violet-100 hover:-translate-y-0.5 hover:bg-violet-100",
                        )}
                      >
                        <MessageCircle className="h-4 w-4" />
                        {openReplyComposer === discussionKey ? "بستن پاسخ" : "ثبت پاسخ"}
                      </button>
                    </div>

                    {openReplyComposer === discussionKey && (
                      <div className="mt-3 rounded-2xl border border-violet-100 bg-violet-50/40 p-2.5">
                        <div className="flex flex-col gap-2 md:flex-row md:items-center">
                          <input
                            value={replyDrafts[discussionKey] ?? ""}
                            onChange={(event) =>
                              setReplyDrafts((currentDrafts) => ({
                                ...currentDrafts,
                                [discussionKey]: event.target.value,
                              }))
                            }
                            placeholder="پاسخ یا تجربه‌ات را بنویس..."
                            className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-violet-200 focus:ring-4 focus:ring-violet-100"
                          />
                          <button
                            type="button"
                            onClick={() => submitReply(discussionKey, discussion.id)}
                            disabled={!(replyDrafts[discussionKey] ?? "").trim()}
                            className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-600 px-4 text-xs font-black text-white transition-all duration-300 hover:-translate-y-0.5 hover:bg-violet-700 active:translate-y-0 active:scale-[0.985] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-45 focus:outline-none focus:ring-4 focus:ring-violet-100"
                          >
                            <Send className="h-4 w-4" />
                            ارسال
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        ) : (
          <div className="rounded-[1.5rem] border border-dashed border-violet-200 bg-violet-50/50 p-6 text-center">
            <MessageCircle className="mx-auto h-8 w-8 text-violet-500" />
            <p className="mt-3 text-sm font-black text-slate-800">برای این فیلتر گفت‌وگویی ثبت نشده است.</p>
            <p className="mt-1 text-xs font-bold leading-6 text-slate-500">یک دسته دیگر را انتخاب کن یا گفت‌وگوی تازه‌ای ثبت کن.</p>
          </div>
        )}
      </div>
    </>
  );
}
