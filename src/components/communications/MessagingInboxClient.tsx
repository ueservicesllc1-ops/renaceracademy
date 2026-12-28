"use client";

import * as React from "react";
import { Plus, Send } from "lucide-react";
import type {
  ConversationDocument,
  MessageDocument,
} from "@/lib/db/communications-models";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  Modal,
  Textarea,
  useNotifications,
} from "@/components/ui";

export function MessagingInboxClient({
  currentUserUid,
  portalHint,
}: {
  currentUserUid: string;
  portalHint: string;
}) {
  const { notify } = useNotifications();
  const [conversations, setConversations] = React.useState<ConversationDocument[]>([]);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [messages, setMessages] = React.useState<MessageDocument[]>([]);
  const [search, setSearch] = React.useState("");
  const [loadingConvs, setLoadingConvs] = React.useState(true);
  const [loadingMsgs, setLoadingMsgs] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [replyBody, setReplyBody] = React.useState("");
  const [sending, setSending] = React.useState(false);

  // New conversation modal
  const [composeOpen, setComposeOpen] = React.useState(false);
  const [newRecipientUids, setNewRecipientUids] = React.useState("");
  const [newSubject, setNewSubject] = React.useState("");
  const [newBody, setNewBody] = React.useState("");

  const loadConversations = React.useCallback(async () => {
    setLoadingConvs(true);
    setError(null);
    try {
      const res = await fetch("/api/conversations");
      if (!res.ok) throw new Error("Failed to load conversations");
      const data = await res.json();
      const list = (data.items ?? []) as ConversationDocument[];
      setConversations(list);
      if (!selectedId && list[0]) {
        setSelectedId(list[0].id);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load inbox");
    } finally {
      setLoadingConvs(false);
    }
  }, [selectedId]);

  const loadMessages = React.useCallback(async (conversationId: string) => {
    setLoadingMsgs(true);
    try {
      const res = await fetch(`/api/conversations/${conversationId}/messages?limit=100`);
      if (!res.ok) throw new Error("Failed to load messages");
      const data = await res.json();
      setMessages(data.items ?? []);
      // Mark messages read for current participant
      await fetch(`/api/conversations/${conversationId}/messages`, {
        method: "PATCH",
      }).catch(() => undefined);
    } catch (e) {
      notify({
        title: "Error",
        message: e instanceof Error ? e.message : "Could not load messages",
        tone: "error",
      });
    } finally {
      setLoadingMsgs(false);
    }
  }, [notify]);

  React.useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  React.useEffect(() => {
    if (selectedId) {
      void loadMessages(selectedId);
    }
  }, [selectedId, loadMessages]);

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !replyBody.trim()) return;
    setSending(true);
    try {
      const res = await fetch(`/api/conversations/${selectedId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: replyBody.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to send message");
      setReplyBody("");
      await loadMessages(selectedId);
      await loadConversations();
    } catch (err) {
      notify({
        title: "Send failed",
        message: err instanceof Error ? err.message : "Could not send message",
        tone: "error",
      });
    } finally {
      setSending(false);
    }
  };

  const handleCreateConversation = async (e: React.FormEvent) => {
    e.preventDefault();
    const recipientUids = newRecipientUids
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    setSending(true);
    try {
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: newSubject.trim(),
          recipientUids,
          initialMessage: newBody.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Conversation rejected by access policy");
      notify({
        title: "Conversation started",
        message: "Your institutional message has been sent.",
        tone: "success",
      });
      setComposeOpen(false);
      setNewRecipientUids("");
      setNewSubject("");
      setNewBody("");
      setSelectedId(data.item.id);
      await loadConversations();
    } catch (err) {
      notify({
        title: "Unable to start conversation",
        message: err instanceof Error ? err.message : "Access policy denied",
        tone: "error",
      });
    } finally {
      setSending(false);
    }
  };

  const filteredConvs = conversations.filter(
    (c) =>
      !search.trim() ||
      c.subject.toLowerCase().includes(search.toLowerCase()) ||
      c.lastMessagePreview.toLowerCase().includes(search.toLowerCase())
  );

  const selectedConv =
    conversations.find((c) => c.id === selectedId) ?? null;

  if (loadingConvs) return <LoadingState label="Loading institutional messaging inbox..." />;
  if (error) return <ErrorState title="Inbox unavailable" description={error} onRetry={loadConversations} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input
          placeholder="Search conversations..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-64"
        />
        <Button size="sm" onClick={() => setComposeOpen(true)}>
          <Plus className="mr-1.5 h-4 w-4" />
          New Message
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Conversation List */}
        <Card className="lg:col-span-1" padding="sm">
          <p className="mb-3 px-2 text-xs font-semibold uppercase tracking-wider text-neutral-gray">
            Conversations ({filteredConvs.length})
          </p>
          {filteredConvs.length === 0 ? (
            <EmptyState
              title="No conversations yet"
              description={portalHint}
            />
          ) : (
            <div className="space-y-1.5">
              {filteredConvs.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full rounded border p-3 text-left transition-colors ${
                    selectedId === c.id
                      ? "border-gold-600 bg-warm-ivory"
                      : "border-border-gray hover:bg-warm-ivory/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-charcoal">
                      {c.subject}
                    </span>
                    <span className="shrink-0 text-[11px] text-neutral-gray">
                      {(c.lastMessageAt ?? c.createdAt).slice(0, 10)}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-neutral-gray">
                    {c.lastMessagePreview || "No messages"}
                  </p>
                </button>
              ))}
            </div>
          )}
        </Card>

        {/* Conversation Detail & Message History */}
        <Card className="lg:col-span-2 flex flex-col justify-between min-h-[420px]">
          {!selectedConv ? (
            <EmptyState
              title="Select a conversation"
              description="Choose a conversation from the list or start a new authorized institutional message."
            />
          ) : (
            <>
              <div className="border-b border-border-gray pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-serif text-lg text-charcoal">
                    {selectedConv.subject}
                  </h3>
                  <Badge variant="default">
                    {selectedConv.participantUids.length} participant(s)
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-neutral-gray">
                  Participants: {selectedConv.participantUids.join(", ")}
                </p>
              </div>

              <div className="my-4 flex-1 space-y-3 overflow-y-auto max-h-[340px]">
                {loadingMsgs ? (
                  <LoadingState label="Loading messages..." />
                ) : messages.length === 0 ? (
                  <p className="text-sm text-neutral-gray">No messages in this thread yet.</p>
                ) : (
                  messages.map((m) => {
                    const isOwn = m.senderUid === currentUserUid;
                    return (
                      <div
                        key={m.id}
                        className={`rounded border p-3 text-sm ${
                          isOwn
                            ? "ml-8 border-gold-600/40 bg-warm-ivory"
                            : "mr-8 border-border-gray bg-white"
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between text-[11px] text-neutral-gray">
                          <span className="font-medium text-charcoal">
                            {isOwn ? "You" : m.senderUid} ({m.senderRole.replace(/_/g, " ")})
                          </span>
                          <span>
                            {m.createdAt.slice(0, 16).replace("T", " ")} ·{" "}
                            {m.readByUids.length > 1 ? "Read" : "Sent"}
                          </span>
                        </div>
                        <p className="text-charcoal whitespace-pre-line">{m.body}</p>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={handleSendReply}
                className="flex gap-2 border-t border-border-gray pt-3"
              >
                <Input
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  placeholder="Write a message..."
                  className="flex-1"
                  required
                />
                <Button type="submit" size="sm" disabled={sending}>
                  <Send className="mr-1.5 h-4 w-4" />
                  Send
                </Button>
              </form>
            </>
          )}
        </Card>
      </div>

      <Modal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title="New Institutional Message"
        size="md"
      >
        <form onSubmit={handleCreateConversation} className="space-y-4">
          <p className="text-xs text-neutral-gray">{portalHint}</p>
          <FormField label="Recipient UID(s) (comma-separated)" required>
            <Input
              value={newRecipientUids}
              onChange={(e) => setNewRecipientUids(e.target.value)}
              placeholder="Enter authorized recipient UID"
              required
            />
          </FormField>
          <FormField label="Subject" required>
            <Input
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              placeholder="e.g., Piano lesson practice question"
              required
            />
          </FormField>
          <FormField label="Message" required>
            <Textarea
              rows={4}
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              required
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setComposeOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={sending}>
              {sending ? "Sending..." : "Send Message"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
