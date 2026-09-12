import { useState } from "react";

export default function GroupInfoPanel({
  group,
  members,
  myRole,
  myCanAddMembers,
  currentUserPhone,
  onClose,
  onAddMember,
  onRemoveMember,
  onTogglePermission,
  onLeaveGroup,
  onDeleteGroup,
  onEditGroup,
}) {
  const [showConfirmLeave, setShowConfirmLeave] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);

  if (!group) return null;

  const isAdmin = myRole === "admin";
  const canManageMembers = isAdmin || myCanAddMembers;

  return (
    <div className="sw-group-info-panel">
      {/* Header */}
      <div className="sw-group-info-header">
        <button className="sw-icon-btn" onClick={onClose} title="Cerrar">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="20" height="20">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
        <h3 style={{ fontSize: "16px", fontWeight: 700, color: "#f1f5f9", flex: 1 }}>
          Info del grupo
        </h3>
      </div>

      {/* Avatar y nombre */}
      <div className="sw-group-info-profile">
        <div className="sw-group-info-avatar">
          {group.avatar ? (
            <img src={group.avatar} alt={group.name} />
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" width="32" height="32">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          )}
        </div>
        <h4 className="sw-group-info-name">{group.name}</h4>
        {group.description && (
          <p className="sw-group-info-description">{group.description}</p>
        )}
        <span className="sw-group-info-count">
          {members.length} miembro{members.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Acciones del admin */}
      {isAdmin && (
        <div className="sw-group-info-section">
          <button className="sw-group-info-action-btn" onClick={onEditGroup}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
            <span>Editar grupo</span>
          </button>
        </div>
      )}

      {/* Lista de miembros */}
      <div className="sw-group-info-section">
        <div className="sw-group-info-section-header">
          <h5>
            Miembros ({members.length})
          </h5>
          {canManageMembers && (
            <button className="sw-icon-btn" onClick={onAddMember} title="Agregar miembro">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="8.5" cy="7" r="4" />
                <line x1="20" y1="8" x2="20" y2="14" />
                <line x1="23" y1="11" x2="17" y2="11" />
              </svg>
            </button>
          )}
        </div>

        <div className="sw-group-info-members">
          {members.map((member) => {
            const isCurrentUser = member.user_phone === currentUserPhone;
            const isMemberAdmin = member.role === "admin";

            return (
              <div key={member.user_phone} className="sw-group-info-member">
                <div className="sw-group-info-member-avatar">
                  {member.profile_pic ? (
                    <img src={member.profile_pic} alt="" />
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" width="16" height="16">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                  )}
                </div>

                <div className="sw-group-info-member-info">
                  <span className="sw-group-info-member-name">
                    {member.name || member.user_phone}
                    {isCurrentUser && " (Tú)"}
                  </span>
                  <div className="sw-group-info-member-roles">
                    {isMemberAdmin && (
                      <span className="sw-group-info-badge admin">Admin</span>
                    )}
                    {member.can_add_members === 1 && !isMemberAdmin && (
                      <span className="sw-group-info-badge">Puede agregar</span>
                    )}
                  </div>
                </div>

                {/* Acciones para admin sobre otros miembros */}
                {isAdmin && !isCurrentUser && (
                  <div className="sw-group-info-member-actions">
                    {member.role !== "admin" && (
                      <button
                        className="sw-icon-btn"
                        onClick={() => onTogglePermission(member.user_phone, member.can_add_members !== 1)}
                        title={member.can_add_members ? "Quitar permiso de agregar" : "Dar permiso de agregar"}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16">
                          {member.can_add_members ? (
                            <>
                              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                              <polyline points="9 12 11 14 15 10" />
                            </>
                          ) : (
                            <>
                              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                            </>
                          )}
                        </svg>
                      </button>
                    )}
                    <button
                      className="sw-icon-btn"
                      onClick={() => onRemoveMember(member.user_phone)}
                      title="Eliminar miembro"
                      style={{ color: "#ef4444" }}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16">
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Acciones peligrosas */}
      <div className="sw-group-info-section" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        {!showConfirmLeave ? (
          <button
            className="sw-group-info-action-btn"
            onClick={() => setShowConfirmLeave(true)}
            style={{ color: "#f59e0b" }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>Salir del grupo</span>
          </button>
        ) : (
          <div className="sw-group-info-confirm">
            <p>¿Seguro que quieres salir del grupo?</p>
            <div className="sw-group-info-confirm-actions">
              <button className="sw-btn sw-btn-secondary" onClick={() => setShowConfirmLeave(false)}>
                No
              </button>
              <button className="sw-btn sw-btn-danger" onClick={onLeaveGroup}>
                Sí, salir
              </button>
            </div>
          </div>
        )}

        {isAdmin && (
          <>
            {!showConfirmDelete ? (
              <button
                className="sw-group-info-action-btn"
                onClick={() => setShowConfirmDelete(true)}
                style={{ color: "#ef4444", marginTop: "8px" }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                </svg>
                <span>Eliminar grupo</span>
              </button>
            ) : (
              <div className="sw-group-info-confirm">
                <p>¿Seguro que quieres eliminar el grupo? Esta acción no se puede deshacer.</p>
                <div className="sw-group-info-confirm-actions">
                  <button className="sw-btn sw-btn-secondary" onClick={() => setShowConfirmDelete(false)}>
                    No
                  </button>
                  <button className="sw-btn sw-btn-danger" onClick={onDeleteGroup}>
                    Sí, eliminar
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
