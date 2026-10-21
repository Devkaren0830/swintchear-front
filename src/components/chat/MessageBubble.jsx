import { formatMessageTime } from "../../utils/messageTimeline.js";

function MessageBubble({
  msg,
  idx,
  activeContact,
  avatarColors,
  newMessageIds,
  setMsgContextMenu,
  currentlyPlayingAudioUrl,
  isPlaying,
  audioDuration,
  audioCurrentTime,
  toggleAudioPlayback,
  handleWaveformClick,
  formatAudioTime,
  handleTranscribeAudio,
  transcriptions,
  setLightboxImg,
  formatFileSize,
}) {
  const isMe = msg.from === "me";
  const senderName = isMe ? "Tú" : (activeContact?.name || "Contacto");
  const senderInitial = senderName.substring(0, 2).toUpperCase();
  const [c1, c2] = avatarColors;
  const whatsappDeliveryLabels = {
    pending: "WhatsApp pendiente",
    sending: "Enviando a WhatsApp",
    sent: "Enviado a WhatsApp",
    failed: "Error en WhatsApp",
  };
  const whatsappDeliveryLabel =
    whatsappDeliveryLabels[msg.whatsappDeliveryStatus];

  return (
    <div
      key={msg.id ?? idx}
      className={`sw-group-msg-row ${isMe ? "me" : "them"} ${msg.from === "them" && !msg.isRead ? "unread" : ""} ${newMessageIds.has(msg.id) ? "new-message" : ""}`}
      onContextMenu={(e) => {
        e.preventDefault();
        if (msg.from === "me") {
          setMsgContextMenu({ x: e.clientX, y: e.clientY, msg, isGroup: false });
        }
      }}
    >
      {!isMe && (
        <div
          className="sw-group-msg-avatar"
          style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}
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
            <div className="sw-voice-message">
              <div className="sw-voice-main-row">
                <button
                  className={`sw-voice-play-btn ${currentlyPlayingAudioUrl === msg.audio ? "active" : ""}`}
                  onClick={() => toggleAudioPlayback(msg.audio)}
                >
                  {currentlyPlayingAudioUrl === msg.audio && isPlaying ? (
                    <i className="ri-pause-line" style={{ fontSize: "18px" }}></i>
                  ) : (
                    <i className="ri-play-large-line" style={{ fontSize: "18px" }}></i>
                  )}
                </button>
                <div
                  className="sw-voice-waveform"
                  onClick={(e) => handleWaveformClick(e, msg.audio)}
                  title="Haz clic para adelantar o retroceder"
                >
                  {Array.from({ length: 28 }, (_, i) => {
                    const isCurrent = currentlyPlayingAudioUrl === msg.audio;
                    const progressRatio =
                      isCurrent && audioDuration > 0
                        ? audioCurrentTime / audioDuration
                        : 0;
                    const barRatio = i / 28;
                    const isPlayed = isCurrent && barRatio <= progressRatio;
                    const barHeight = [
                      40, 70, 30, 90, 60, 80, 45, 100, 50, 75, 35, 85,
                      65, 95, 40, 80, 55, 90, 70, 30, 85, 60, 75, 45,
                      95, 50, 80, 60,
                    ][i % 28];

                    return (
                      <span
                        key={i}
                        className={`sw-voice-bar ${isPlayed ? "played" : ""}`}
                        style={{
                          height: `${barHeight}%`,
                          backgroundColor: isPlayed
                            ? "#ffffff"
                            : "rgba(255, 255, 255, 0.35)",
                        }}
                      />
                    );
                  })}
                </div>
                {currentlyPlayingAudioUrl === msg.audio && (
                  <span className="sw-voice-duration">
                    {formatAudioTime(audioCurrentTime)}
                  </span>
                )}
                <svg
                  className="sw-voice-mic-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  width="14"
                  height="14"
                >
                  <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                  <line x1="12" y1="19" x2="12" y2="23" />
                  <line x1="8" y1="23" x2="16" y2="23" />
                </svg>
                {currentlyPlayingAudioUrl === msg.audio && isPlaying && (
                  <div className="sw-audio-playing-indicator">
                    <div className="sw-audio-wave"></div>
                  </div>
                )}
              </div>
              <button
                className="sw-transcribe-btn"
                onClick={() => handleTranscribeAudio(msg.id, msg.audio)}
                disabled={transcriptions[msg.id]?.loading}
                title="Transcribir mensaje de voz"
              >
                <i className="ri-file-text-line" />
                <span>
                  {transcriptions[msg.id]?.loading
                    ? "Transcribiendo..."
                    : transcriptions[msg.id]?.text
                      ? "Ocultar transcripción"
                      : "Transcribir"}
                </span>
              </button>
              {transcriptions[msg.id]?.text && (
                <div className="sw-transcription-box">
                  <div className="sw-transcription-header">
                    <i className="ri-quill-pen-line" />
                    <span>Transcripción</span>
                  </div>
                  <p className="sw-transcription-text">
                    "{transcriptions[msg.id].text}"
                  </p>
                </div>
              )}
              {transcriptions[msg.id]?.error && (
                <div className="sw-transcription-box sw-transcription-error">
                  <div className="sw-transcription-header">
                    <i className="ri-error-warning-line" />
                    <span>Error de transcripción</span>
                  </div>
                  <p className="sw-transcription-text">
                    {transcriptions[msg.id].error}
                  </p>
                </div>
              )}
            </div>
          ) : msg.type === "image" &&
            (msg.image || (msg.images && msg.images[0])) ? (
            <div className="sw-image-message">
              <img
                src={msg.image || (msg.images && msg.images[0])}
                alt="Imagen"
                className="sw-image-msg"
                onClick={() =>
                  setLightboxImg(msg.image || (msg.images && msg.images[0]))
                }
              />
              {msg.text && <p className="sw-file-caption">{msg.text}</p>}
            </div>
          ) : msg.type === "video" &&
            (msg.video ||
              (msg.videos && msg.videos[0]) ||
              (msg.images && msg.images[0])) ? (
            <div className="sw-video-message">
              <video
                src={
                  msg.video ||
                  (msg.videos && msg.videos[0]) ||
                  (msg.images && msg.images[0])
                }
                controls
                className="sw-video-msg"
                style={{ maxWidth: "100%", borderRadius: "8px" }}
              />
            </div>
          ) : msg.type === "file" && msg.files ? (
            <div className="sw-files-list">
              {(Array.isArray(msg.files) ? msg.files : []).map((file, fi) => (
                <a
                  key={fi}
                  href={file.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sw-file-item"
                  style={{
                    display: "flex", alignItems: "center", gap: "8px",
                    padding: "8px 12px", background: "rgba(255,255,255,0.06)",
                    borderRadius: "8px", textDecoration: "none", color: "#e2e8f0",
                    marginBottom: "4px",
                  }}
                >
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
            </div>
          ) : (
            <span className="sw-group-bubble-text">{msg.text}</span>
          )}
        </div>
        <div className="sw-group-msg-meta">
          <span className="sw-group-msg-time">
            {msg.editedAt ? "editado · " : ""}{formatMessageTime(msg)}
          </span>
          {isMe && (
            <span className={msg.isRead ? "sw-double-check-blue" : "sw-single-check"}>
              {msg.isRead ? "✓✓" : "✓"}
            </span>
          )}
          {isMe && whatsappDeliveryLabel && (
            <span
              className={`sw-whatsapp-delivery-status ${msg.whatsappDeliveryStatus}`}
              title={msg.whatsappDeliveryError || whatsappDeliveryLabel}
            >
              {whatsappDeliveryLabel}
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
                  isGroup: false,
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
      </div>
    </div>
  );
}

export default MessageBubble;
