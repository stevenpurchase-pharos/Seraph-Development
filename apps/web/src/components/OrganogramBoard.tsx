"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

export type OrganogramPerson = {
  id: string;
  name: string;
  jobTitle: string | null;
  photoPath: string | null;
  principalPlaceOfWork: string | null;
  managerId: string | null;
  departmentId: string | null;
  departmentName: string | null;
};

type TreeNode = OrganogramPerson & { children: TreeNode[] };

function buildTree(people: OrganogramPerson[]): TreeNode[] {
  const byId = new Map<string, TreeNode>();
  for (const p of people) {
    byId.set(p.id, { ...p, children: [] });
  }
  const roots: TreeNode[] = [];
  for (const node of byId.values()) {
    if (node.managerId && byId.has(node.managerId)) {
      byId.get(node.managerId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  const sortRec = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => a.name.localeCompare(b.name));
    nodes.forEach((n) => sortRec(n.children));
  };
  sortRec(roots);
  return roots;
}

function PersonCard({
  person,
  canEdit,
  isDropTarget,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}: {
  person: OrganogramPerson;
  canEdit: boolean;
  isDropTarget: boolean;
  onDragStart: (id: string) => void;
  onDragOver: (id: string) => void;
  onDrop: (targetId: string) => void;
  onDragEnd: () => void;
}) {
  const router = useRouter();
  const [didDrag, setDidDrag] = useState(false);
  const initials = person.name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  function openProfile() {
    if (didDrag) {
      setDidDrag(false);
      return;
    }
    router.push(`/people/${person.id}`);
  }

  return (
    <div
      role="link"
      tabIndex={0}
      className={`org-card org-card-link${isDropTarget ? " org-card-drop" : ""}${canEdit ? " org-card-draggable" : ""}`}
      draggable={canEdit}
      title="Open profile"
      onClick={openProfile}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openProfile();
        }
      }}
      onDragStart={(e) => {
        if (!canEdit) return;
        setDidDrag(true);
        e.dataTransfer.setData("text/plain", person.id);
        e.dataTransfer.effectAllowed = "move";
        onDragStart(person.id);
      }}
      onDragOver={(e) => {
        if (!canEdit) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        onDragOver(person.id);
      }}
      onDrop={(e) => {
        if (!canEdit) return;
        e.preventDefault();
        e.stopPropagation();
        onDrop(person.id);
      }}
      onDragEnd={() => {
        onDragEnd();
        // Keep didDrag true through the following click that browsers fire after drag
        window.setTimeout(() => setDidDrag(false), 0);
      }}
    >
      <div className="org-card-photo">
        {person.photoPath ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={person.photoPath} alt="" />
        ) : (
          <span>{initials}</span>
        )}
      </div>
      <div className="org-card-body">
        <div className="org-card-name">{person.name}</div>
        <div className="org-card-title">{person.jobTitle ?? "No title"}</div>
        <div className="org-card-base">
          {person.principalPlaceOfWork ?? "Base not set"}
        </div>
      </div>
    </div>
  );
}

function TreeBranch({
  node,
  canEdit,
  dragId,
  overId,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}: {
  node: TreeNode;
  canEdit: boolean;
  dragId: string | null;
  overId: string | null;
  onDragStart: (id: string) => void;
  onDragOver: (id: string) => void;
  onDrop: (targetId: string) => void;
  onDragEnd: () => void;
}) {
  const hasChildren = node.children.length > 0;

  return (
    <li className={`org-branch${hasChildren ? " has-children" : ""}`}>
      <PersonCard
        person={node}
        canEdit={canEdit}
        isDropTarget={Boolean(overId === node.id && dragId && dragId !== node.id)}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDrop={onDrop}
        onDragEnd={onDragEnd}
      />
      {hasChildren ? (
        <>
          <span className="org-stem" aria-hidden="true" />
          <ul className="org-children">
            {node.children.map((child) => (
              <TreeBranch
                key={child.id}
                node={child}
                canEdit={canEdit}
                dragId={dragId}
                overId={overId}
                onDragStart={onDragStart}
                onDragOver={onDragOver}
                onDrop={onDrop}
                onDragEnd={onDragEnd}
              />
            ))}
          </ul>
        </>
      ) : null}
    </li>
  );
}

export function OrganogramBoard({
  people,
  canEdit,
  departmentLabel,
}: {
  people: OrganogramPerson[];
  canEdit: boolean;
  departmentLabel: string;
}) {
  const router = useRouter();
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const tree = useMemo(() => buildTree(people), [people]);

  async function movePerson(personId: string, managerId: string | null) {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/organogram", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ personId, managerId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not update reporting line");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
      setDragId(null);
      setOverId(null);
    }
  }

  function handleDropOnPerson(targetId: string) {
    if (!dragId || dragId === targetId) {
      setDragId(null);
      setOverId(null);
      return;
    }
    void movePerson(dragId, targetId);
  }

  function handleDropOnRoot(e: React.DragEvent) {
    e.preventDefault();
    if (!canEdit || !dragId) return;
    void movePerson(dragId, null);
  }

  return (
    <div className="org-board">
      <div className="org-board-meta">
        <strong>{departmentLabel}</strong>
        <span className="muted">
          {people.length} people
          {canEdit
            ? " · Click a person to open their profile. Drag onto a new manager (or the root drop zone) to change reporting lines"
            : " · Click a person to open their profile"}
        </span>
      </div>
      {error ? <div className="error">{error}</div> : null}
      {loading ? <p className="muted">Updating…</p> : null}

      {canEdit ? (
        <div
          className={`org-root-drop${overId === "__root__" ? " org-root-drop-active" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setOverId("__root__");
          }}
          onDragLeave={() => setOverId(null)}
          onDrop={handleDropOnRoot}
        >
          Drop here to make top of chart (no manager)
        </div>
      ) : null}

      {tree.length === 0 ? (
        <p className="muted">No people in this view yet.</p>
      ) : (
        <ul className="org-forest">
          {tree.map((node) => (
            <TreeBranch
              key={node.id}
              node={node}
              canEdit={canEdit}
              dragId={dragId}
              overId={overId}
              onDragStart={setDragId}
              onDragOver={setOverId}
              onDrop={handleDropOnPerson}
              onDragEnd={() => {
                setDragId(null);
                setOverId(null);
              }}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
