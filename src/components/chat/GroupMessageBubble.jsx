import { formatMessageTime } from "../../utils/messageTimeline.js";

const AVATAR_COLORS = [
  ["#10b981", "#059669"],
  ["#06b6d4", "#0891b2"],
  ["#8b5cf6", "#7c3aed"],
  ["#f59e0b", "#d97706"],
  ["#ec4899", "#db2777"],
  ["#ef4444", "#dc2626"],
  ["#3b82f6", "#2563eb"],
  ["#14b8a6", "#0d9488"],
];

export default function GroupMessageBubble({
  msg,
  idx,
  groupMembers,
  phone,
  contacts,
  groupReaders,
  setMsgContextMenu,
  setLightboxImg,
  formatFileSize,
  showReadersFor,
  setShowReadersFor,
}) {
  const isMe = msg.from === "me";

  const resolveName = (p) => {
    const saved = contacts?.find((c) => c.phone === p);
    if (saved && saved.name !== saved.phone) return saved.name;
    const member = groupMembers?.find((m) => m.user_phone === p);
    if (member && member.name) return member.name;
    return p;
  };

  const senderName = isMe ? "Tú" : resolveName(msg.from);
  const senderInitial = senderName.substring(0, 2).toUpperCase();
  const colorIdx = groupMembers?.findIndex((m) => m.user_phone === msg.from) ?? 0;
  const [c1, c2] = AVATAR_COLORS[colorIdx >= 0 ? colorIdx % AVATAR_COLORS.length : 0];

  const readers = groupReaders[msg.id] || [];
  const otherMembers = groupMembers.filter((m) => m.user_phone !== phone);
  const readCount = readers.length;
  const allRead = readCount >= otherMembers.length && otherMembers.length > 0;

  return (
    <div
      key={msg.id || idx}
      className={`sw-group-msg-row ${isMe ? "me" : "them"}`}
      onContextMenu={(e) => {
        e.preventDefault();
        if (isMe) {
          setMsgContextMenu({ x: e.clientX, y: e.clientY, msg, isGroup: true });
        }
      }}
    >
      {!isMe && (
        <div
          className="sw-group-msg-avatar"
          style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}
          title={senderName}
        >
          {senderInitial}
        </div>
      )}
      <div className="sw-group-msg-content">
        {!isMe && (
          <span className="sw-group-msg-sender" style={{ color: c1 }}>
            {senderName}
          </span>
        )}
        <div className={`sw-group-bubble ${isMe ? "me" : "them"} ${msg.type === "audio" ? "sw-bubble-audio" : ""} ${msg.type === "image" ? "sw-bubble-image" : ""}`}>
          {msg.type === "audio" && msg.audio ? (
            <audio controls src={msg.audio} style={{ maxWidth: "240px" }} />
          ) : msg.type === "image" && msg.images ? (
            <>
              {(Array.isArray(msg.images) ? msg.images : [msg.images]).map((img, j) => (
                <img key={j} src={img} alt="" style={{ maxWidth: "240px", borderRadius: "10px", cursor: "pointer", display: "block" }} onClick={() => setLightboxImg(img)} />
              ))}
              {msg.text && <p className="sw-file-caption">{msg.text}</p>}
            </>
          ) : msg.type === "file" && msg.files ? (
            <>
              {(Array.isArray(msg.files) ? msg.files : []).map((file, fi) => (
                <a key={fi} href={file.url} target="_blank" rel="noopener noreferrer" style={{
                  display: "flex", alignItems: "center", gap: "8px",
                  padding: "8px 12px", background: "rgba(255,255,255,0.06)",
                  borderRadius: "8px", textDecoration: "none", color: "#e2e8f0",
                  marginBottom: "4px",
                }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="20" height="20" style={{ flexShrink: 0 }}>
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                  </svg>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: "13px", fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{file.name}</div>
                    <div style={{ fontSize: "11px", opacity: 0.6 }}>{formatFileSize(file.size)}</div>
                  </div>
                </a>
              ))}
              {msg.text && <p className="sw-file-caption">{msg.text}</p>}
            </>
          ) : (
            <span className="sw-group-bubble-text">{msg.text}</span>
          )}
        </div>
        <div className="sw-group-msg-meta">
          <span className="sw-group-msg-time">
            {msg.editedAt ? "editado · " : ""}{formatMessageTime(msg)}
          </span>
          {isMe && (
            <span
              className={allRead ? "sw-double-check-blue" : "sw-single-check"}
              title={allRead ? "Leído por todos" : readCount > 0 ? `Leído por ${readCount}` : "Enviado"}
            >
              {allRead ? "✓✓" : "✓"}
            </span>
          )}
          {isMe && (
            <span
              className="sw-msg-options-btn"
              onClick={(e) => {
                e.stopPropagation();
                const rect = e.currentTarget.getBoundingClientRect();
                setMsgContextMenu({
                  x: Math.min(rect.left, window.innerWidth - 180),
                  y: rect.top - 120,
                  msg,
                  isGroup: true,
                });
              }}
              style={{
                cursor: "pointer", color: "rgba(255,255,255,0.5)",
                fontSize: "14px", padding: "0 2px", marginLeft: "4px",
                lineHeight: 1, userSelect: "none",
              }}
            >⋯</span>
          )}
        </div>
        {isMe && readCount > 0 && (
          <div
            className="sw-group-readers-inline"
            onClick={() => setShowReadersFor(showReadersFor === msg.id ? null : msg.id)}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
              <circle cx="12" cy="12" r="3"/>
            </svg>
            {allRead
              ? "Leído por todos"
              : `Leído por ${readers.map((r) => resolveName(r.user_phone)).join(", ")}`}
          </div>
        )}
        {isMe && showReadersFor === msg.id && (
          <div className="sw-group-readers-popup">
            <div className="sw-group-readers-title">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                <circle cx="12" cy="12" r="3"/>
              </svg>
              Leído por
            </div>
            {readers.map((r, ri) => {
              const name = resolveName(r.user_phone);
              const initial = name.substring(0, 2).toUpperCase();
              const [rc1, rc2] = AVATAR_COLORS[ri % AVATAR_COLORS.length];
              return (
                <div key={ri} className="sw-group-reader-item">
                  <div
                    className="sw-group-reader-avatar"
                    style={{ background: `linear-gradient(135deg, ${rc1}, ${rc2})` }}
                  >
                    {initial}
                  </div>
                  <span className="sw-group-reader-name">{name}</span>
                  {r.read_at && (
                    <span className="sw-group-reader-time">
                      {new Date(r.read_at).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
