/*
 * Shared drag-and-drop. One payload at a time, readable from any drop zone
 * (dataTransfer contents aren't readable during dragover, so we keep it here).
 *   payload: { kind: 'new', type } | { kind: 'move', id }
 *   target:  { id: sectionId | null, pos: 'before' | 'after' | 'end' }
 */
let payload = null;

function clearMarks() {
  document
    .querySelectorAll('.drop-before, .drop-after, .drop-empty')
    .forEach((el) => el.classList.remove('drop-before', 'drop-after', 'drop-empty'));
}

export const drag = {
  start(e, p) {
    payload = p;
    e.dataTransfer.effectAllowed = 'copyMove';
    e.dataTransfer.setData('text/plain', p.type || p.id);
    document.body.classList.add('is-dragging');
  },
  end() {
    payload = null;
    clearMarks();
    document.body.classList.remove('is-dragging');
  },
};

/**
 * @param root   element that listens for drag events
 * @param zone   (event) => the container whose direct children are droppable items
 * @param items  (zone)  => list of item elements (each has data-id)
 * @param onDrop (payload, target) => void
 */
export function dropZone(root, { zone = () => root, items, onDrop }) {
  let target = null;

  root.addEventListener('dragover', (e) => {
    if (!payload) return;
    const z = zone(e);
    if (!z) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = payload.kind === 'new' ? 'copy' : 'move';

    const list = [...items(z)];
    let el = null;
    let pos = 'end';
    for (const it of list) {
      const r = it.getBoundingClientRect();
      if (e.clientY < r.top + r.height / 2) { el = it; pos = 'before'; break; }
    }
    if (!el && list.length) { el = list[list.length - 1]; pos = 'after'; }

    clearMarks();
    if (el) el.classList.add(pos === 'before' ? 'drop-before' : 'drop-after');
    else z.classList.add('drop-empty');
    target = { id: el?.dataset.id ?? null, pos };
  });

  root.addEventListener('dragleave', (e) => {
    if (!root.contains(e.relatedTarget)) { clearMarks(); target = null; }
  });

  root.addEventListener('drop', (e) => {
    e.preventDefault();
    const p = payload;
    const t = target;
    target = null;
    drag.end(); // the source element may be re-rendered away, so don't rely on dragend
    if (p && t) onDrop(p, t);
  });
}
